import 'dotenv/config';
import http from 'http';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import express from 'express';
import { WebSocketServer } from 'ws';
import { AuthStore } from './authStore.js';
import { StoryStore } from './storyStore.js';
import { isStoryId } from '../shared/storyCatalog.js';
import { RoomManager } from './roomManager.js';
import { createAuthRateLimiter } from './rateLimiter.js';
import { TYPING_TEST_DURATIONS } from '../shared/raceConfig.js';

export function createAppServer({
  port = Number(process.env.PORT || 3001),
  dataDir = path.join(process.cwd(), 'server', 'data'),
  distDir = path.join(process.cwd(), 'dist'),
  queueWaitSeconds,
  reconnectGraceMs,
  raceTimeoutSec,
  persistRetryDelaysMs,
  roomCleanupDelayMs,
  trustProxy = (process.env.TRUST_PROXY === '1' || process.env.TRUST_PROXY === 'true') ? 1 : false,
  authRateLimit = {},
} = {}) {
  const app = express();
  if (trustProxy) {
    app.set('trust proxy', trustProxy);
  }
  app.use(express.json({ limit: '64kb' }));
  // A malformed or oversized body gets a JSON error, not Express's HTML stack trace.
  app.use((err, _req, res, next) => {
    if (res.headersSent) return next(err);
    const status = err.status === 413 ? 413 : 400;
    return res.status(status).json({ error: status === 413 ? 'Request is too large.' : 'Invalid request body.' });
  });

  const authStore = new AuthStore(dataDir);
  const storyStore = new StoryStore(authStore);
  const authLimiter = createAuthRateLimiter(authRateLimit);

  // Deduplicated client tracking: clientId -> Set<ws>
  const clientSockets = new Map();
  const wsToClientId = new Map();

  let wss;
  let roomManager;

  const getPlayerCounts = () => {
    const online = clientSockets.size;
    const activeClients = new Set();
    if (roomManager) {
      for (const ws of roomManager.clientToRoom.keys()) {
        const cid = wsToClientId.get(ws);
        if (cid) activeClients.add(cid);
      }
    }
    return { online, active: activeClients.size };
  };

  const broadcastOnlineCount = () => {
    if (!wss) return;
    const { online, active } = getPlayerCounts();
    const msg = JSON.stringify({
      type: 'ONLINE_COUNT',
      count: online,
      online,
      active,
    });
    for (const client of wss.clients) {
      if (client.readyState === 1) client.send(msg);
    }
  };

  roomManager = new RoomManager({
    authStore,
    queueWaitSeconds,
    reconnectGraceMs,
    raceTimeoutSec,
    persistRetryDelaysMs,
    roomCleanupDelayMs,
    onRoomActivityChange: broadcastOnlineCount,
  });

  // -------------------------------------------------------------------------
  // Auth & Health REST Endpoints
  // -------------------------------------------------------------------------
  app.get('/api/health', (_req, res) => {
    const { online, active } = getPlayerCounts();
    res.json({ ok: true, online, active });
  });

  // Render checks database readiness as well as HTTP availability.
  app.get('/api/ready', async (_req, res) => {
    if (!authStore.useSupabase) return res.json({ ok: true, storage: 'local' });
    try {
      const checks = [['profiles','id,display_name,typing_tests,best_accuracy'], ['race_results','id,race_id'],
        ['typing_test_results','id,user_id'], ['story_progress','user_id,checkpoint,revision'], ['story_ranked_scores','id,user_id,wpm'], ['story_collection_progress','user_id,story_id,checkpoint,revision']];
      const results = await Promise.all(checks.map(([table, columns]) =>
        authStore.supabaseAdmin.from(table).select(columns).limit(0).abortSignal(AbortSignal.timeout(5000))));
      if (results.some(result => result.error)) return res.status(503).json({ ok: false });
      return res.json({ ok: true, storage: 'supabase' });
    } catch { return res.status(503).json({ ok: false });
    }
  });
  app.post('/api/auth/register', authLimiter.middleware('register'), async (req, res) => {
    try {
      const result = await authStore.register(req.body || {});
      if (result.error) return res.status(400).json(result);
      return res.json(result);
    } catch (err) {
      console.error('[Server] Register error:', err.message);
      return res.status(500).json({ error: 'Registration failed due to a server error.' });
    }
  });

  app.post('/api/auth/login', authLimiter.middleware('login'), async (req, res) => {
    try {
      const result = await authStore.login(req.body || {});
      if (result.error) return res.status(401).json(result);
      return res.json(result);
    } catch (err) {
      console.error('[Server] Login error:', err.message);
      return res.status(500).json({ error: 'Sign in failed due to a server error.' });
    }
  });

  app.get('/api/auth/me', async (req, res) => {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    const user = await authStore.verifyToken(token);
    if (!user) return res.status(401).json({ error: 'Invalid or expired session.' });
    return res.json({ user });
  });

  app.post('/api/auth/refresh', authLimiter.middleware('refresh'), async (req, res) => {
    try {
      const result = await authStore.refreshSession(req.body?.refreshToken);
      if (result.error) return res.status(401).json(result);
      return res.json(result);
    } catch (err) {
      console.error('[Server] Session refresh error:', err.message);
      return res.status(500).json({ error: 'Session refresh failed.' });
    }
  });

  app.post('/api/auth/logout', async (req, res) => {
    const header = req.headers.authorization || '';
    const accessToken = header.startsWith('Bearer ') ? header.slice(7) : '';
    try {
      const result = await authStore.signOut(accessToken, req.body?.refreshToken);
      return res.json({ ok: true, revoked: result.revoked });
    } catch (err) {
      console.error('[Server] Sign out error:', err.message);
      return res.json({ ok: true, revoked: false });
    }
  });

  app.get('/api/races/recent', async (req, res) => {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    const user = await authStore.verifyToken(token);
    if (!user) return res.status(401).json({ error: 'Invalid or expired session.' });
    try {
      const races = await authStore.listRecentRaces(user.id, req.query.limit);
      return res.json({ races });
    } catch (err) {
      console.error('[Server] Recent races error:', err.message);
      return res.status(503).json({ error: 'Recent races are temporarily unavailable.' });
    }
  });


  const storyUser = async (req, res) => {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    const user = await authStore.verifyToken(token);
    if (!user) res.status(401).json({ error: 'Sign in to sync story progress.' });
    return user;
  };
  const storyRoute = action => async (req, res) => {
    try { await action(req, res); }
    catch (err) {
      console.error('[Story] Service error:', err.message);
      if (!res.headersSent) res.status(503).json({ error: 'Story cloud service is unavailable. Please try again.' });
    }
  };
  const readStory = id => storyRoute(async (req, res) => {
    const user = await storyUser(req, res); if (!user) return;
    const storyId = id || req.params.storyId;
    if (!isStoryId(storyId)) return res.status(400).json({ error: 'Unknown story.' });
    res.json({ progress: await storyStore.read(user.id, storyId) });
  });
  const saveStory = id => storyRoute(async (req, res) => {
    const user = await storyUser(req, res); if (!user) return;
    const storyId = id || req.params.storyId;
    if (!isStoryId(storyId)) return res.status(400).json({ error: 'Unknown story.' });
    const result = await storyStore.save(user.id, req.body?.checkpoint, req.body?.revision, storyId);
    if (result.invalid) return res.status(400).json({ error: 'Invalid checkpoint.' });
    if (result.conflict) return res.status(409).json({ error: 'A newer checkpoint exists on another device.' });
    res.json({ progress: result });
  });
  app.get('/api/story/progress', readStory('meridian'));
  app.put('/api/story/progress', saveStory('meridian'));
  app.get('/api/story/collections/:storyId/progress', readStory());
  app.put('/api/story/collections/:storyId/progress', saveStory());
  app.post('/api/story/ranked/start', storyRoute(async (req, res) => {
    const user = await storyUser(req, res); if (!user) return;
    res.json(storyStore.startRanked(user.id));
  }));
  app.post('/api/story/ranked/finish', storyRoute(async (req, res) => {
    const user = await storyUser(req, res); if (!user) return;
    const score = await storyStore.finishRanked(user.id, req.body?.id, req.body?.typedText);
    if (!score) return res.status(400).json({ error: 'Ranked session expired or invalid.' });
    res.json({ score });
  }));
  app.get('/api/story/leaderboard', storyRoute(async (_req, res) => {
    res.json({ scores: await storyStore.leaderboard() });
  }));

  app.post('/api/typing-tests', async (req, res) => {
    try {
      const header = req.headers.authorization || '';
      const token = header.startsWith('Bearer ') ? header.slice(7) : '';
      const user = await authStore.verifyToken(token);
      if (!user) return res.status(401).json({ error: 'Sign in to sync typing test records.' });

      const { durationSec, avgWpm, peakWpm, accuracy, wordsTyped } = req.body || {};
      if (!TYPING_TEST_DURATIONS.includes(durationSec)
        || !Number.isFinite(avgWpm) || avgWpm < 0 || avgWpm > 500
        || !Number.isFinite(peakWpm) || peakWpm < 0 || peakWpm > 500
        || !Number.isFinite(accuracy) || accuracy < 0 || accuracy > 100
        || !Number.isInteger(wordsTyped) || wordsTyped < 0 || wordsTyped > 10000) {
        return res.status(400).json({ error: 'Invalid typing test result.' });
      }

      const progress = await authStore.recordTypingTestResult(user.id, {
        durationSec,
        avgWpm,
        peakWpm,
        accuracy,
        wordsTyped,
      });
      if (!progress) return res.status(500).json({ error: 'Could not save typing test result.' });
      return res.json({ user: { ...user, ...progress } });
    } catch (err) {
      console.error('[Server] Typing test save error:', err.message);
      return res.status(500).json({ error: 'Could not save typing test result.' });
    }
  });

  // API misses must never fall through to the SPA HTML response.
  app.use('/api', (_req, res) => res.status(404).json({ error: 'API endpoint not found.' }));

  // Serve static assets from public folder
  const publicDir = path.join(process.cwd(), 'public');
  if (fs.existsSync(publicDir)) {
    app.use(express.static(publicDir));
  }

  // Serve built Vite static website in production
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api') || req.path.startsWith('/ws')) {
        return next();
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);
  wss = new WebSocketServer({ server, path: '/ws' });

  const registerClientId = (ws, rawClientId) => {
    const cleanId =
      typeof rawClientId === 'string' && rawClientId.trim().length > 0
        ? rawClientId.trim().slice(0, 64)
        : `anon-${crypto.randomUUID()}`;

    const prevId = wsToClientId.get(ws);
    if (prevId && prevId !== cleanId) {
      const prevSet = clientSockets.get(prevId);
      if (prevSet) {
        prevSet.delete(ws);
        if (prevSet.size === 0) clientSockets.delete(prevId);
      }
    }

    wsToClientId.set(ws, cleanId);
    if (!clientSockets.has(cleanId)) {
      clientSockets.set(cleanId, new Set());
    }
    clientSockets.get(cleanId).add(ws);
  };

  wss.on('connection', (ws, req) => {
    let urlClientId = null;
    try {
      const parsed = new URL(req.url || '/ws', 'http://localhost');
      urlClientId = parsed.searchParams.get('clientId');
    } catch {
      urlClientId = null;
    }

    registerClientId(ws, urlClientId);
    broadcastOnlineCount();

    ws.on('error', (err) => {
      console.error('[WS] Socket error:', err?.message || 'Socket error');
    });

    ws.on('message', async (raw) => {
      let msgType = 'UNKNOWN';
      try {
        let msg;
        try {
          msg = JSON.parse(raw.toString());
        } catch {
          return;
        }

        if (!msg || typeof msg.type !== 'string') return;
        msgType = msg.type.slice(0, 32);

        switch (msg.type) {
          case 'HELLO':
            if (msg.clientId) {
              registerClientId(ws, msg.clientId);
              broadcastOnlineCount();
            }
            break;
          case 'JOIN_QUEUE': {
            let userId = null;
            if (msg.token) {
              const verified = await authStore.verifyToken(msg.token);
              if (verified) userId = verified.id;
            }
            if (msg.clientId) {
              registerClientId(ws, msg.clientId);
            }
            roomManager.joinQueue(ws, {
              name: msg.name,
              carId: msg.carId,
              paintHex: msg.paintHex,
              mapId: msg.mapId,
              userId,
              waitsForWorld: msg.waitsForWorld,
              roomAction: msg.roomAction,
              roomCode: msg.roomCode,
            });
            break;
          }
          case 'WORLD_READY':
            roomManager.worldReady(ws);
            break;
          case 'REJOIN_ROOM':
            if (msg.clientId) registerClientId(ws, msg.clientId);
            roomManager.rejoinRoom(ws, {
              roomId: msg.roomId,
              racerId: msg.racerId,
              reconnectToken: msg.reconnectToken,
            });
            break;
          case 'LEAVE_QUEUE':
            roomManager.leaveRoom(ws);
            break;
          case 'START_PRIVATE':
            roomManager.startPrivateRoom(ws);
            break;
          case 'START_NOW':
            if (ws.readyState === 1) {
              ws.send(JSON.stringify({ type: 'ERROR', message: 'Manual start is disabled.' }));
            }
            break;
          case 'PLAYER_STATE':
            roomManager.updatePlayerState(ws, msg);
            break;
          case 'PING':
            if (ws.readyState === 1) ws.send(JSON.stringify({ type: 'PONG' }));
            break;
        }
      } catch (err) {
        console.error(`[WS] Message handler error (type=${msgType}):`, err?.message || 'Internal error');
        if (ws.readyState === 1) {
          const payload =
            msgType === 'JOIN_QUEUE'
              ? { type: 'QUEUE_ERROR', message: 'Unable to join queue right now. Please try again.' }
              : { type: 'ERROR', message: 'Request could not be processed.' };
          ws.send(JSON.stringify(payload));
        }
      }
    });

    ws.on('close', () => {
      const cid = wsToClientId.get(ws);
      wsToClientId.delete(ws);
      if (cid && clientSockets.has(cid)) {
        const set = clientSockets.get(cid);
        set.delete(ws);
        if (set.size === 0) clientSockets.delete(cid);
      }
      roomManager.handleDisconnect(ws);
      broadcastOnlineCount();
    });
  });

  return {
    app,
    server,
    wss,
    authStore,
    roomManager,
    start: () =>
      new Promise((resolve) => {
        server.listen(port, '0.0.0.0', () => {
          const addr = server.address();
          resolve({ port: typeof addr === 'object' && addr ? addr.port : port });
        });
      }),
    close: () =>
      new Promise((resolve) => {
        roomManager.destroyAll();
        wss.close(() => {
          server.close(() => resolve());
        });
      }),
  };
}

// Auto-start when invoked directly (`node server/index.js`)
const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  const srv = createAppServer();
  srv.start().then(({ port }) => {
    console.log(`🚀 Type To Drive Multiplayer Server running on http://localhost:${port}`);
  });
}
