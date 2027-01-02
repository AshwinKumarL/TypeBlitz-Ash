import { shuffledRaceMaps } from '../shared/raceMaps.js';
import crypto from 'crypto';
import {
  CAR_SUMMARY_LIST,
  MATCH_SIZE,
  QUEUE_WAIT_SECONDS,
} from '../shared/raceConfig.js';
import { selectLeadingHuman } from '../shared/adaptiveBotPace.js';
import { RACE_DISTANCE_M, MAX_RACE_SPEED } from '../shared/raceDrive.js';
import { makePassage, makeQuickMatchTimeTrialPassage } from '../shared/passageLibrary.js';
import { createSimulatedRacer, stepSimulatedRacer } from './botSimulator.js';

const TICK_MS = 50; // 20 Hz server tick
const MAX_CHARS_PER_SEC = 28; // ~336 WPM ceiling
const DEFAULT_RECONNECT_GRACE_MS = 20000;
const DEFAULT_RACE_TIMEOUT_SEC = 360;
const QUICK_MATCH_TIMEOUT_SEC = 240;
const FINISH_GRACE_SEC = 45; // time left for the others once someone has finished
// Generous limit on the distance validated typing can earn, coasting included.
const MAX_METERS_PER_CHAR = 14;
const COASTING_ALLOWANCE_M = 150;

export class RoomManager {
  constructor({
    authStore = null,
    queueWaitSeconds = QUEUE_WAIT_SECONDS,
    reconnectGraceMs = DEFAULT_RECONNECT_GRACE_MS,
    raceTimeoutSec,
    persistRetryDelaysMs = [250, 750, 2000],
    roomCleanupDelayMs = 15000,
    onRoomActivityChange = null,
  } = {}) {
    this.authStore = authStore;
    this.queueWaitSeconds = queueWaitSeconds;
    this.reconnectGraceMs = reconnectGraceMs;
    this.raceTimeoutSec = raceTimeoutSec;
    this.persistRetryDelaysMs = Array.isArray(persistRetryDelaysMs)
      ? persistRetryDelaysMs
      : [250, 750, 2000];
    this.roomCleanupDelayMs = roomCleanupDelayMs;
    this.onRoomActivityChange = onRoomActivityChange;
    this.rooms = new Map(); // roomId -> room
    this.clientToRoom = new Map(); // ws -> roomId
    this.reconnectGrants = new Map(); // token -> { roomId, racerId, expiresAt }
    this.mapQueue = [];
    this.lastMap = null;
  }

  _raceTimeLimit(room) {
    return this.raceTimeoutSec ?? (room.privateCode ? DEFAULT_RACE_TIMEOUT_SEC : QUICK_MATCH_TIMEOUT_SEC);
  }

  _nextQueuedMap() {
    if (!this.mapQueue.length) this.mapQueue = shuffledRaceMaps(this.lastMap);
    this.lastMap = this.mapQueue.shift();
    return this.lastMap;
  }

  _send(ws, payload) {
    if (ws && ws.readyState === 1) {
      ws.send(JSON.stringify(payload));
    }
  }

  _broadcast(room, payload) {
    const raw = JSON.stringify(payload);
    for (const r of room.racers) {
      if (r.ws && r.ws.readyState === 1) {
        r.ws.send(raw);
      }
    }
  }

  _notifyActivity() {
    if (typeof this.onRoomActivityChange === 'function') {
      this.onRoomActivityChange();
    }
  }

  _issueReconnectToken(roomId, racer) {
    if (racer.reconnectToken) {
      this.reconnectGrants.delete(racer.reconnectToken);
    }
    const token = crypto.randomBytes(24).toString('hex');
    racer.reconnectToken = token;
    this.reconnectGrants.set(token, {
      roomId,
      racerId: racer.id,
      expiresAt: Date.now() + this.reconnectGraceMs * 6,
    });
    return token;
  }

  _invalidateReconnectToken(racer) {
    if (racer && racer.reconnectToken) {
      this.reconnectGrants.delete(racer.reconnectToken);
      racer.reconnectToken = null;
    }
  }

  _publicRacerSummary(r) {
    return {
      id: r.id,
      laneIndex: r.laneIndex,
      name: r.name,
      carId: r.carId,
      carName: r.carName,
      paintHex: r.paintHex,
      z: Number((r.z || 0).toFixed(2)),
      motionZ: Number((r.motionZ ?? r.z ?? 0).toFixed(3)),
      speed: Number((r.speed || 0).toFixed(2)),
      wpm: Math.round(r.wpm || 0),
      accuracy: Math.round(r.accuracy ?? 100),
      isBoosting: Boolean(r.isBoosting),
      isStumbling: Boolean(r.isStumbling),
      finished: Boolean(r.finished),
      finishTime:
        r.finishTime !== null && r.finishTime !== undefined ? Number(r.finishTime.toFixed(2)) : null,
    };
  }

  _findOpenWaitingRoom() {
    for (const room of this.rooms.values()) {
      if (!room.privateCode && room.status === 'WAITING' && room.racers.length < MATCH_SIZE) {
        return room;
      }
    }
    return null;
  }

  joinQueue(ws, { name, carId, paintHex, mapId, userId = null, roomAction, roomCode, waitsForWorld = false } = {}) {
    // Socket fields are untrusted: anything that is not text is ignored.
    if (typeof name !== 'string') name = '';
    let privateRoom = null;
    if (roomAction === 'join') {
      const code = (typeof roomCode === 'string' ? roomCode : '').trim().toUpperCase();
      privateRoom = Array.from(this.rooms.values()).find(r => r.privateCode === code && r.status === 'WAITING');
      if (!privateRoom || privateRoom.racers.length >= MATCH_SIZE) {
        this._send(ws, { type: 'QUEUE_ERROR', message: 'Room not found, already started, or full.' });
        return;
      }
    } else if (roomAction && roomAction !== 'create') {
      this._send(ws, { type: 'QUEUE_ERROR', message: 'Invalid room request.' });
      return;
    }
    if (privateRoom && this.clientToRoom.get(ws) === privateRoom.id) {
      this._broadcastQueueUpdate(privateRoom);
      return;
    }
    // Explicit queue join leaves any prior room immediately
    this.leaveRoom(ws);

    const cleanName = String(name || 'Guest').trim().slice(0, 18) || 'Guest';
    const validCar = CAR_SUMMARY_LIST.find(c => c.id === carId) || CAR_SUMMARY_LIST[0];
    const cleanPaint = typeof paintHex === 'number' ? paintHex : validCar.defaultColor;

    let room = roomAction === 'create' ? null : (privateRoom || this._findOpenWaitingRoom());
    if (!room) {
      const roomId = crypto.randomUUID().slice(0, 8);
      room = {
        id: roomId,
        raceId: crypto.randomUUID(),
        status: 'WAITING', // 'WAITING' | 'COUNTDOWN' | 'RACING' | 'FINISHED'
        mapId: this._nextQueuedMap(),
        passage: makePassage({ difficulty: 'easy', targetWords: 85 }),
        racers: [],
        queueRemaining: this.queueWaitSeconds,
        currentCountdown: 2,
        queueTimer: null,
        countdownTimer: null,
        tickTimer: null,
        cleanupTimer: null,
        persistRetryTimers: new Set(),
        raceStartMs: 0,
      };
      if (roomAction === 'create') {
        const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        do {
          room.privateCode = Array.from(crypto.randomBytes(10), n => alphabet[n & 31]).join('');
        } while (Array.from(this.rooms.values()).some(r => r.privateCode === room.privateCode));
      }
      this.rooms.set(roomId, room);
      if (!room.privateCode) this._startQueueTimer(room);
    }

    const usedLanes = new Set(room.racers.map(r => r.laneIndex));
    const laneOrder = [1, 2, 0, 3];
    const laneIndex = laneOrder.find(l => !usedLanes.has(l)) ?? room.racers.length;

    const racer = {
      id: crypto.randomUUID().slice(0, 8),
      ws,
      userId,
      laneIndex,
      name: cleanName,
      carId: validCar.id,
      carName: validCar.name,
      paintHex: cleanPaint,
      isSimulated: false,
      charIndex: 0,
      z: 0,
      speed: 0,
      wpm: 0,
      accuracy: 100,
      isBoosting: false,
      isStumbling: false,
      finished: false,
      finishTime: null,
      lastUpdateMs: 0,
      statsRecorded: false,
      statsInFlight: false,
      reconnectToken: null,
      waitsForWorld: Boolean(waitsForWorld),
      worldReady: false,
      disconnectTimer: null,
    };

    this._issueReconnectToken(room.id, racer);
    room.racers.push(racer);
    if (room.privateCode && !room.hostRacerId) room.hostRacerId = racer.id;
    this.clientToRoom.set(ws, room.id);

    this._broadcastQueueUpdate(room);
    this._notifyActivity();

    if (!room.privateCode && room.racers.length >= MATCH_SIZE) {
      this._launchRoom(room);
    }
  }

  startPrivateRoom(ws) {
    const room = this.rooms.get(this.clientToRoom.get(ws));
    const racer = room?.racers.find(r => r.ws === ws);
    if (!room?.privateCode || room.status !== 'WAITING' || !racer || racer.id !== room.hostRacerId
      || room.racers.length < 2 || room.racers.some(r => !r.ws)) {
      this._send(ws, { type: 'QUEUE_ERROR', message: 'Only the host can start with at least two connected friends.' });
      return;
    }
    this._launchRoom(room);
  }

  _startQueueTimer(room) {
    room.queueTimer = setInterval(() => {
      if (room.status !== 'WAITING') {
        clearInterval(room.queueTimer);
        room.queueTimer = null;
        return;
      }
      room.queueRemaining -= 1;
      if (room.queueRemaining <= 0) {
        this._launchRoom(room);
      } else {
        this._broadcastQueueUpdate(room);
      }
    }, 1000);
  }

  _broadcastQueueUpdate(room) {
    const publicRacers = room.racers.map(r => this._publicRacerSummary(r));
    for (const r of room.racers) {
      if (r.ws) {
        this._send(r.ws, {
          type: 'QUEUE_UPDATE',
          roomId: room.id,
          mapId: room.mapId,
          worldSeed: room.worldSeed || null,
          countdown: Math.max(0, room.queueRemaining),
          yourId: r.id,
          yourReconnectToken: r.reconnectToken,
          privateCode: room.privateCode || null,
          isHost: Boolean(room.privateCode && room.hostRacerId === r.id),
          canStart: Boolean(room.privateCode && room.hostRacerId === r.id && room.racers.filter(p => p.ws).length >= 2 && room.racers.every(p => p.ws)),
          racers: publicRacers,
        });
      }
    }
  }

  _launchRoom(room) {
    if (room.status !== 'WAITING') return;
    room.status = 'COUNTDOWN';
    // Long enough that nobody runs out of words before the 2 km line.
    room.passage = makeQuickMatchTimeTrialPassage();
    room.worldSeed = crypto.randomUUID();
    room.currentCountdown = 2;
    if (room.queueTimer) {
      clearInterval(room.queueTimer);
      room.queueTimer = null;
    }

    const usedLanes = new Set(room.racers.map(r => r.laneIndex));
    const usedNames = new Set(room.racers.map(r => r.name.toLowerCase()));
    const allLanes = [0, 1, 2, 3];

    for (const laneIndex of room.privateCode ? [] : allLanes) {
      if (!usedLanes.has(laneIndex)) {
        const simId = `racer-${crypto.randomUUID().slice(0, 6)}`;
        const simRacer = createSimulatedRacer(simId, laneIndex, usedNames);
        room.racers.push(simRacer);
        usedLanes.add(laneIndex);
      }
    }

    room.racers.sort((a, b) => a.laneIndex - b.laneIndex);
    const publicRacers = room.racers.map(r => this._publicRacerSummary(r));

    for (const r of room.racers) {
      if (r.ws || !r.isSimulated) {
        const token = r.reconnectToken || this._issueReconnectToken(room.id, r);
        if (r.ws) {
          this._send(r.ws, {
            type: 'MATCH_FOUND',
            roomId: room.id,
            mapId: room.mapId,
            worldSeed: room.worldSeed || null,
            passage: room.passage,
            raceDistance: RACE_DISTANCE_M,
            yourId: r.id,
            yourLaneIndex: r.laneIndex,
            yourReconnectToken: token,
            racers: publicRacers,
          });
        }
      }
    }

    if (room.racers.some(r => r.ws && r.waitsForWorld)) {
      room.waitingForWorlds = true;
      room.worldTimer = setTimeout(() => {
        this._broadcast(room, { type: 'MATCH_CANCELLED', reason: 'A player could not load the environment in time.' });
        this._cleanupRoom(room.id);
      }, 60000);
    } else this._beginCountdown(room);
  }

  worldReady(ws) {
    const room = this.rooms.get(this.clientToRoom.get(ws));
    if (!room?.waitingForWorlds || room.status !== 'COUNTDOWN') return;
    const racer = room.racers.find(r => r.ws === ws);
    if (!racer) return;
    racer.worldReady = true;
    if (room.racers.every(r => !r.waitsForWorld || r.worldReady)) {
      clearTimeout(room.worldTimer);
      room.worldTimer = null;
      room.waitingForWorlds = false;
      this._startRace(room);
    }
  }

  _beginCountdown(room) {
    this._broadcast(room, { type: 'COUNTDOWN', value: room.currentCountdown });

    room.countdownTimer = setInterval(() => {
      room.currentCountdown -= 1;
      if (room.currentCountdown > 0) {
        this._broadcast(room, { type: 'COUNTDOWN', value: room.currentCountdown });
      } else {
        clearInterval(room.countdownTimer);
        room.countdownTimer = null;
        this._startRace(room);
      }
    }, 1000);
  }

  _startRace(room) {
    if (room.status !== 'COUNTDOWN') return;
    room.status = 'RACING';
    room.raceStartMs = Date.now();
    for (const r of room.racers) {
      r.lastUpdateMs = room.raceStartMs;
    }
    this._broadcast(room, { type: 'COUNTDOWN', value: 0 }); // 0 = GO!

    let lastTickMs = Date.now();
    room.tickTimer = setInterval(() => {
      if (room.status !== 'RACING') {
        clearInterval(room.tickTimer);
        room.tickTimer = null;
        return;
      }

      const now = Date.now();
      const deadlineMs = room.raceStartMs + this._raceTimeLimit(room) * 1000;
      const dt = Math.max(0, Math.min(0.1, (now - lastTickMs) / 1000, (deadlineMs - lastTickMs) / 1000));
      lastTickMs = now;
      const elapsedSec = (now - room.raceStartMs) / 1000;

      const humanSlots = room.racers.filter(r => !r.isSimulated);
      const refHuman = selectLeadingHuman(room.racers);

      for (const r of room.racers) {
        if (r.isSimulated) {
          stepSimulatedRacer(r, dt, elapsedSec, refHuman);
        } else if (!r.finished && (!r.ws || now - r.lastUpdateMs > 600)) {
          r.speed = 0; // Disconnected or silent players cannot advance.
        }
      }

      this._broadcast(room, {
        type: 'RACE_STATE',
        elapsedSec: Number(elapsedSec.toFixed(2)),
        racers: this._sortedRacers(room).map((r, i) => ({ ...this._publicRacerSummary(r), rank: i + 1 })),
      });

      const allHumansFinished =
        humanSlots.length === 0 || humanSlots.every(h => h.finished);
      const firstFinish = Math.min(...room.racers.filter(r => r.finished).map(r => r.finishTime));
      const timedOut = elapsedSec >= this._raceTimeLimit(room) || elapsedSec >= firstFinish + FINISH_GRACE_SEC;
      if (allHumansFinished || timedOut) {
        const reason = allHumansFinished ? 'completed' : 'timeout';
        this._finishRoom(room, elapsedSec, reason).catch((err) => {
          console.error('[RoomManager] Failed finishing room:', err.message);
        });
      }
    }, TICK_MS);
  }

  updatePlayerState(ws, state) {
    const roomId = this.clientToRoom.get(ws);
    if (!roomId) return;
    const room = this.rooms.get(roomId);
    if (!room || room.status !== 'RACING') return;

    const racer = room.racers.find(r => r.ws === ws);
    if (!racer || racer.finished || Date.now() - room.raceStartMs >= this._raceTimeLimit(room) * 1000) return;

    const now = Date.now();
    const dt = Math.max(0.02, (now - (racer.lastUpdateMs || room.raceStartMs)) / 1000);
    const elapsedSec = Math.max(0.05, (now - room.raceStartMs) / 1000);
    racer.lastUpdateMs = now;

    // 1. Validate typing progress against actual passage characters + rate limit.
    // Client-supplied charIndex alone is never trusted without matching passage text.
    const maxDeltaChars = Math.ceil(dt * MAX_CHARS_PER_SEC + 12);
    const maxTotalChars = Math.ceil(elapsedSec * MAX_CHARS_PER_SEC + 15);
    if (typeof state.typedText === 'string') {
      const candidateLen = state.typedText.length;
      if (
        candidateLen > racer.charIndex &&
        candidateLen <= room.passage.length &&
        room.passage.startsWith(state.typedText)
      ) {
        const clampedIdx = Math.min(
          candidateLen,
          racer.charIndex + maxDeltaChars,
          maxTotalChars
        );
        racer.charIndex = Math.max(racer.charIndex, clampedIdx);
      }
    } else if (typeof state.typedDelta === 'string' && state.typedDelta.length > 0) {
      const candidateLen = racer.charIndex + state.typedDelta.length;
      if (
        candidateLen <= room.passage.length &&
        room.passage.startsWith(state.typedDelta, racer.charIndex)
      ) {
        const clampedIdx = Math.min(
          candidateLen,
          racer.charIndex + maxDeltaChars,
          maxTotalChars
        );
        racer.charIndex = Math.max(racer.charIndex, clampedIdx);
      }
    }

    // The client drives the car, so the race matches what the player sees. The server
    // only accepts distance that the validated typing and the top speed allow.
    const reportedZ = Number(state.z);
    if (racer.charIndex > 0 && Number.isFinite(reportedZ)) {
      const limit = Math.min(RACE_DISTANCE_M,
        racer.charIndex * MAX_METERS_PER_CHAR + COASTING_ALLOWANCE_M,
        elapsedSec * MAX_RACE_SPEED,
        racer.z + dt * (MAX_RACE_SPEED + 10) + 2);
      racer.z = Math.max(racer.z, Math.min(reportedZ, limit));
    }
    racer.speed = Math.max(0, Math.min(MAX_RACE_SPEED + 8, Number(state.speed) || 0));

    // 3. Derive server-authoritative WPM from validated progress & elapsed server time
    racer.wpm = racer.charIndex > 0 ? Math.round((racer.charIndex / 5) / (elapsedSec / 60)) : 0;

    const incomingAcc = Number(state.accuracy);
    if (Number.isFinite(incomingAcc)) {
      racer.accuracy = Math.min(100, Math.max(0, incomingAcc));
    }

    racer.isBoosting = Boolean(state.isBoosting);
    racer.isStumbling = Boolean(state.isStumbling);

    // 4. The race is over for a player who reaches the line.
    if (racer.z >= RACE_DISTANCE_M) {
      racer.finished = true;
      racer.finishTime = Math.max(0.1, elapsedSec);
      racer.speed = 0;
      racer.isBoosting = false;
      racer.isStumbling = false;
    }
  }

  _sortedRacers(room) {
    return [...room.racers].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return (b.z || 0) - (a.z || 0);
    });
  }

  async _finishRoom(room, elapsedSec, reason = 'completed') {
    if (room.status === 'FINISHED') return;
    room.status = 'FINISHED';

    if (room.tickTimer) {
      clearInterval(room.tickTimer);
      room.tickTimer = null;
    }

    for (const r of room.racers) {
      if (r.disconnectTimer) {
        clearTimeout(r.disconnectTimer);
        r.disconnectTimer = null;
      }
      this._invalidateReconnectToken(r);
    }

    const sorted = this._sortedRacers(room);

    const standings = sorted.map((r, idx) => ({ rank: idx + 1, ...this._publicRacerSummary(r) }));

    this._broadcast(room, {
      type: 'MATCH_END',
      reason,
      elapsedSec: Number(elapsedSec.toFixed(2)),
      standings,
    });

    this._notifyActivity();

    if (this.authStore) {
      await this._persistRaceResults(room, standings, 0);
    } else {
      this._scheduleRoomCleanup(room);
    }
  }

  _scheduleRoomCleanup(room) {
    if (!room || room.cleanupTimer || !this.rooms.has(room.id)) return;
    room.cleanupTimer = setTimeout(() => {
      room.cleanupTimer = null;
      this._cleanupRoom(room.id);
    }, this.roomCleanupDelayMs);
  }

  async _persistRaceResults(room, standings, attempt = 0) {
    if (!this.authStore || !this.rooms.has(room.id)) return;

    const writes = [];
    for (const entry of standings) {
      const orig = room.racers.find(r => r.id === entry.id);
      if (orig && orig.userId && !orig.statsRecorded && !orig.statsInFlight) {
        orig.statsInFlight = true;
        writes.push({
          racer: orig,
          promise: Promise.resolve().then(() =>
            this.authStore.recordRaceResult(orig.userId, {
              raceId: room.raceId,
              rank: entry.rank,
              wpm: entry.wpm,
              accuracy: entry.accuracy,
              finishTimeSec: entry.finishTime,
              mapId: room.mapId,
              carId: entry.carId,
            })
          ),
        });
      }
    }

    if (writes.length === 0) {
      this._scheduleRoomCleanup(room);
      return;
    }

    const results = await Promise.allSettled(writes.map((w) => w.promise));
    let anyPendingRetry = false;

    results.forEach((result, index) => {
      const { racer } = writes[index];
      racer.statsInFlight = false;
      if (result.status === 'fulfilled' && result.value) {
        racer.statsRecorded = true;
        if (racer.ws) {
          this._send(racer.ws, { type: 'RACE_STATS_UPDATED', stats: result.value });
        }
      } else {
        anyPendingRetry = true;
        const reason =
          result.status === 'rejected'
            ? (result.reason?.message || 'Unknown error')
            : 'Persistence returned empty result';
        console.error(
          `[RoomManager] Race result persistence failed (room=${room.id}, attempt=${attempt + 1}): ${reason}`
        );
      }
    });

    if (anyPendingRetry && attempt < this.persistRetryDelaysMs.length && this.rooms.has(room.id)) {
      const delayMs = this.persistRetryDelaysMs[attempt];
      const timer = setTimeout(() => {
        room.persistRetryTimers?.delete(timer);
        this._persistRaceResults(room, standings, attempt + 1).catch((err) => {
          console.error('[RoomManager] Retry persistence error:', err?.message || err);
          this._scheduleRoomCleanup(room);
        });
      }, delayMs);
      room.persistRetryTimers?.add(timer);
      return;
    }

    this._scheduleRoomCleanup(room);
  }

  rejoinRoom(ws, { roomId, racerId, reconnectToken } = {}) {
    if (!reconnectToken || typeof reconnectToken !== 'string') {
      this._send(ws, { type: 'ROOM_LOST', reason: 'Missing reconnect token.' });
      return;
    }

    const grant = this.reconnectGrants.get(reconnectToken);
    if (
      !grant ||
      grant.roomId !== roomId ||
      grant.racerId !== racerId ||
      grant.expiresAt <= Date.now()
    ) {
      if (grant) this.reconnectGrants.delete(reconnectToken);
      this._send(ws, { type: 'ROOM_LOST', reason: 'Reconnect session expired.' });
      return;
    }

    const room = this.rooms.get(roomId);
    if (!room || room.status === 'FINISHED') {
      this.reconnectGrants.delete(reconnectToken);
      this._send(ws, { type: 'ROOM_LOST', reason: 'That race has already finished.' });
      return;
    }

    const racer = room.racers.find(r => r.id === racerId && r.reconnectToken === reconnectToken);
    if (!racer || racer.isSimulated) {
      this.reconnectGrants.delete(reconnectToken);
      this._send(ws, { type: 'ROOM_LOST', reason: 'Seat is no longer available.' });
      return;
    }

    if (racer.disconnectTimer) {
      clearTimeout(racer.disconnectTimer);
      racer.disconnectTimer = null;
    }

    // Detach old ws mapping if any and rotate token immediately (one-time use)
    if (racer.ws && racer.ws !== ws) {
      this.clientToRoom.delete(racer.ws);
    }
    racer.ws = ws;
    racer.lastUpdateMs = Date.now();
    this.clientToRoom.set(ws, room.id);

    const newToken = this._issueReconnectToken(room.id, racer);
    const elapsedSec =
      room.status === 'RACING' && room.raceStartMs
        ? Number(((Date.now() - room.raceStartMs) / 1000).toFixed(2))
        : 0;

    this._send(ws, {
      type: 'ROOM_RESTORED',
      waitingForWorlds: Boolean(room.waitingForWorlds),
      roomId: room.id,
      status: room.status,
      privateCode: room.privateCode || null,
      isHost: Boolean(room.privateCode && room.hostRacerId === racer.id),
      canStart: Boolean(room.privateCode && room.hostRacerId === racer.id && room.racers.length >= 2 && room.racers.every(p => p.ws)),
      mapId: room.mapId,
      worldSeed: room.worldSeed || null,
      passage: room.passage,
      raceDistance: RACE_DISTANCE_M,
      countdown:
        room.status === 'WAITING'
          ? Math.max(0, room.queueRemaining)
          : room.status === 'COUNTDOWN'
          ? Math.max(1, room.currentCountdown)
          : 0,
      elapsedSec,
      yourId: racer.id,
      yourLaneIndex: racer.laneIndex,
      yourReconnectToken: newToken,
      yourCharIndex: racer.charIndex || 0,
      yourZ: Number((racer.z || 0).toFixed(2)),
      racers: room.racers.map(r => this._publicRacerSummary(r)),
    });
    if (room.privateCode && room.status === 'WAITING') this._broadcastQueueUpdate(room);
    this._notifyActivity();
  }

  handleDisconnect(ws) {
    const roomId = this.clientToRoom.get(ws);
    if (!roomId) return;
    this.clientToRoom.delete(ws);

    const room = this.rooms.get(roomId);
    if (!room || room.status === 'FINISHED') return;

    const racer = room.racers.find(r => r.ws === ws);
    if (!racer) return;

    racer.ws = null;
    if (room.privateCode && room.status === 'WAITING') this._broadcastQueueUpdate(room);
    if (racer.disconnectTimer) clearTimeout(racer.disconnectTimer);

    // Refresh grant expiration for the 20s reconnect grace period
    if (racer.reconnectToken && this.reconnectGrants.has(racer.reconnectToken)) {
      this.reconnectGrants.get(racer.reconnectToken).expiresAt =
        Date.now() + this.reconnectGraceMs;
    }

    racer.disconnectTimer = setTimeout(() => {
      racer.disconnectTimer = null;
      this._invalidateReconnectToken(racer);

      if (room.status === 'WAITING') {
        room.racers = room.racers.filter(r => r.id !== racer.id);
        if (room.racers.length === 0) {
          this._cleanupRoom(roomId);
        } else {
          if (room.privateCode && !room.racers.some(r => r.id === room.hostRacerId)) room.hostRacerId = room.racers[0].id;
          this._broadcastQueueUpdate(room);
        }
      } else if (room.status !== 'FINISHED') {
        racer.isSimulated = true;
        racer.baseSpeed = racer.baseSpeed || 12.5;
        racer.minFloorSpeed = racer.minFloorSpeed || 10.0;
        racer.acceleration = racer.acceleration || 8.5;
        racer.leadOffset = racer.leadOffset || 0;
        racer.variationAmp = racer.variationAmp || 1.2;
        racer.variationFreq = racer.variationFreq || 0.8;
        racer.variationPhase = racer.variationPhase || 0;
        racer.boostCooldown = 999;
        racer.mistakeCooldown = 999;

        const anyHumansLeft = room.racers.some(r => !r.isSimulated);
        if (!anyHumansLeft) {
          this._cleanupRoom(roomId);
        }
      }
      this._notifyActivity();
    }, this.reconnectGraceMs);

    this._notifyActivity();
  }

  leaveRoom(ws) {
    const roomId = this.clientToRoom.get(ws);
    if (!roomId) return;
    this.clientToRoom.delete(ws);

    const room = this.rooms.get(roomId);
    if (!room) return;

    if (room.waitingForWorlds) {
      this._broadcast(room, { type: 'MATCH_CANCELLED', reason: 'A player left while the environment was loading.' });
      this._cleanupRoom(roomId);
      return;
    }

    const racer = room.racers.find(r => r.ws === ws);
    if (racer) {
      if (racer.disconnectTimer) {
        clearTimeout(racer.disconnectTimer);
        racer.disconnectTimer = null;
      }
      this._invalidateReconnectToken(racer);
    }

    if (room.status === 'WAITING') {
      room.racers = room.racers.filter(r => r.ws !== ws);
      if (room.racers.length === 0) {
        this._cleanupRoom(roomId);
      } else {
        if (room.privateCode && !room.racers.some(r => r.id === room.hostRacerId)) room.hostRacerId = room.racers[0].id;
        this._broadcastQueueUpdate(room);
      }
    } else if (racer) {
      racer.ws = null;
      racer.isSimulated = true;
      racer.baseSpeed = racer.baseSpeed || 12.5;
      racer.minFloorSpeed = racer.minFloorSpeed || 10.0;
      racer.acceleration = racer.acceleration || 8.5;
      racer.leadOffset = racer.leadOffset || 0;
      racer.variationAmp = racer.variationAmp || 1.2;
      racer.variationFreq = racer.variationFreq || 0.8;
      racer.variationPhase = racer.variationPhase || 0;
      racer.boostCooldown = 999;
      racer.mistakeCooldown = 999;

      const anyHumansLeft = room.racers.some(r => !r.isSimulated && r.ws);
      if (!anyHumansLeft) {
        this._cleanupRoom(roomId);
      }
    }
    this._notifyActivity();
  }

  _cleanupRoom(roomId) {
    const room = this.rooms.get(roomId);
    if (!room) return;
    if (room.queueTimer) clearInterval(room.queueTimer);
    if (room.worldTimer) clearTimeout(room.worldTimer);
    if (room.countdownTimer) clearInterval(room.countdownTimer);
    if (room.tickTimer) clearInterval(room.tickTimer);
    if (room.cleanupTimer) clearTimeout(room.cleanupTimer);
    if (room.persistRetryTimers) {
      for (const t of room.persistRetryTimers) clearTimeout(t);
      room.persistRetryTimers.clear();
    }
    for (const r of room.racers) {
      if (r.disconnectTimer) clearTimeout(r.disconnectTimer);
      this._invalidateReconnectToken(r);
      if (r.ws) this.clientToRoom.delete(r.ws);
    }
    this.rooms.delete(roomId);
    this._notifyActivity();
  }

  destroyAll() {
    for (const roomId of Array.from(this.rooms.keys())) {
      this._cleanupRoom(roomId);
    }
    this.reconnectGrants.clear();
  }
}
