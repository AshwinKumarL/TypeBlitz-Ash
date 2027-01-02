/**
 * src/network.js
 * Client-side Auth & WebSocket networking for Type To Drive multiplayer.
 */

const STORAGE_TOKEN_KEY = 'ttd_auth_token';
const STORAGE_REFRESH_TOKEN_KEY = 'ttd_auth_refresh_token';
const STORAGE_GUEST_KEY = 'ttd_guest_name';
const STORAGE_CLIENT_ID_KEY = 'ttd_client_id';
const QUEUE_ACK_TIMEOUT_MS = 15000;
// A sleeping Render instance can take substantially longer to open a socket.
const QUEUE_CONNECT_TIMEOUT_MS = 90000;
const SOCKET_HANDSHAKE_TIMEOUT_MS = 20000;

function getOrCreateClientId() {
  if (typeof localStorage === 'undefined') return `node-${Math.random().toString(36).slice(2, 10)}`;
  let existing = localStorage.getItem(STORAGE_CLIENT_ID_KEY);
  if (existing && existing.length >= 6) return existing;
  const generated =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  localStorage.setItem(STORAGE_CLIENT_ID_KEY, generated);
  return generated;
}

export class NetworkClient {
  constructor() {
    this.ws = null;
    this.connected = false;
    this.reconnectTimer = null;
    this.socketHandshakeTimer = null;
    this.reconnectAttempts = 0;
    this.pingTimer = null;
    this.queueAckTimer = null;
    this.queueJoinInFlight = null;
    this.queueJoinDeadline = 0;

    this.clientId = getOrCreateClientId();
    this.token = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_TOKEN_KEY) : null;
    this.refreshToken = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_REFRESH_TOKEN_KEY) : null;
    this.sessionRefreshTimer = setInterval(() => {
      if (this.token && this.refreshToken) this.refreshSession();
    }, 45 * 60 * 1000);
    this.guestName = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_GUEST_KEY) : null;
    this.user = null;

    // Pending queue join buffered while socket is connecting
    this.pendingJoinPayload = null;

    // Active room session for reconnect recovery
    this.activeSession = null; // { roomId, racerId, reconnectToken }

    // Callbacks
    this.onOnlineCount = null;
    this.onQueueUpdate = null;
    this.onQueueError = null;
    this.onMatchFound = null;
    this.onCountdown = null;
    this.onRaceState = null;
    this.onMatchEnd = null;
    this.onRaceStatsUpdated = null;
    this.onRoomRestored = null;
    this.onRoomLost = null;
    this.onConnectionChange = null;
  }

  // -------------------------------------------------------------------------
  // Auth & Profile Methods
  // -------------------------------------------------------------------------
  async restoreSession() {
    if (!this.token || typeof fetch === 'undefined') return null;
    try {
      const jwtParts = this.token.split('.');
      if (this.refreshToken && jwtParts.length === 3) {
        const payload = JSON.parse(atob(jwtParts[1].replace(/-/g, '+').replace(/_/g, '/')));
        if (payload.exp && payload.exp * 1000 < Date.now() + 60_000) {
          const refreshed = await this.refreshSession();
          if (!refreshed) return null;
        }
      }
      const res = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${this.token}` },
      });
      if (!res.ok) {
        this.clearAuth();
        return null;
      }
      const data = await res.json();
      this.user = data.user || null;
      return this.user;
    } catch {
      return null;
    }
  }

  async fetchRecentRaces() {
    if (!this.token || typeof fetch === 'undefined') return [];
    try {
      const res = await fetch('/api/races/recent?limit=20', {
        headers: { Authorization: `Bearer ${this.token}` },
      });
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data.races) ? data.races : [];
    } catch {
      return [];
    }
  }

  async register({ name, email, password }) {
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return { error: data.error || 'Registration failed.' };
      if (data.requiresConfirmation || !data.token) {
        return {
          requiresConfirmation: true,
          message:
            data.message ||
            'Account created! Please check your email to confirm your address before signing in.',
        };
      }
      this._saveAuth(data.token, data.user, data.refreshToken);
      return { user: data.user };
    } catch {
      return { error: 'Network error while creating account. Please try again.' };
    }
  }

  async login({ email, password }) {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return { error: data.error || 'Login failed.' };
      if (!data.token || !data.user) {
        return { error: 'Sign in did not return a valid session.' };
      }
      this._saveAuth(data.token, data.user, data.refreshToken);
      return { user: data.user };
    } catch {
      return { error: 'Network error while signing in. Please try again.' };
    }
  }

  async refreshSession() {
    if (!this.refreshToken) return false;
    try {
      const res = await fetch('/api/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: this.refreshToken }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        this.clearAuth();
        return false;
      }
      if (!res.ok || !data.token || !data.refreshToken || !data.user) return false;
      this._saveAuth(data.token, data.user, data.refreshToken);
      return true;
    } catch {
      return false;
    }
  }

  async logout() {
    let revoked = false;
    if (this.token && this.refreshToken && typeof fetch !== 'undefined') {
      try {
        const res = await fetch('/api/auth/logout', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.token}`,
          },
          body: JSON.stringify({ refreshToken: this.refreshToken }),
        });
        const data = await res.json().catch(() => ({}));
        revoked = Boolean(res.ok && data.revoked);
      } catch {
        // Clear the local session even if Supabase cannot be reached.
      }
    }
    this.clearAuth();
    return { revoked };
  }

  setGuestName(name) {
    const clean = String(name || 'Guest').trim().slice(0, 18) || 'Guest';
    this.guestName = clean;
    this.user = null;
    this.token = null;
    this.refreshToken = null;
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(STORAGE_TOKEN_KEY);
      localStorage.removeItem(STORAGE_REFRESH_TOKEN_KEY);
      localStorage.setItem(STORAGE_GUEST_KEY, clean);
    }
    return clean;
  }

  getDisplayName() {
    if (this.user && this.user.name) return this.user.name;
    if (this.guestName) return this.guestName;
    return 'Guest';
  }

  _saveAuth(token, user, refreshToken = null) {
    this.token = token;
    this.user = user;
    this.refreshToken = refreshToken || null;
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_TOKEN_KEY, token);
      if (this.refreshToken) localStorage.setItem(STORAGE_REFRESH_TOKEN_KEY, this.refreshToken);
      else localStorage.removeItem(STORAGE_REFRESH_TOKEN_KEY);
      localStorage.removeItem(STORAGE_GUEST_KEY);
    }
  }

  clearAuth() {
    this.token = null;
    this.refreshToken = null;
    this.user = null;
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(STORAGE_TOKEN_KEY);
      localStorage.removeItem(STORAGE_REFRESH_TOKEN_KEY);
    }
  }

  async recordTypingTestResult(result) {
    if (!this.token) return null;
    try {
      const res = await fetch('/api/typing-tests', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.token}`,
        },
        body: JSON.stringify(result),
      });
      if (!res.ok) return null;
      const data = await res.json().catch(() => ({}));
      if (data.user) this.user = data.user;
      return data.user || null;
    } catch {
      return null;
    }
  }

  // -------------------------------------------------------------------------
  // WebSocket Connection, Queue Buffering & Reconnect Recovery
  // -------------------------------------------------------------------------
  connect() {
    if (typeof window === 'undefined' || typeof WebSocket === 'undefined') return;
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws?clientId=${encodeURIComponent(this.clientId)}`;

    try {
      this.ws = new WebSocket(wsUrl);
    } catch {
      this._scheduleReconnect();
      return;
    }

    const socket = this.ws;
    this.socketHandshakeTimer = setTimeout(() => {
      if (this.ws === socket && socket.readyState === WebSocket.CONNECTING) socket.close();
    }, SOCKET_HANDSHAKE_TIMEOUT_MS);
    this.ws.onopen = () => {
      if (this.ws !== socket) return;
      clearTimeout(this.socketHandshakeTimer);
      this.socketHandshakeTimer = null;
      this.reconnectAttempts = 0;
      this.connected = true;
      if (this.onConnectionChange) this.onConnectionChange(true);
      this._startPing();
      this._send({ type: 'HELLO', clientId: this.clientId });

      // Flush buffered queue join or attempt room restoration
      if (this.pendingJoinPayload) {
        this._sendPendingJoin();
      } else if (this.activeSession) {
        this._send({
          type: 'REJOIN_ROOM',
          clientId: this.clientId,
          roomId: this.activeSession.roomId,
          racerId: this.activeSession.racerId,
          reconnectToken: this.activeSession.reconnectToken,
        });
      }
    };

    this.ws.onmessage = (event) => {
      let msg;
      try {
        msg = JSON.parse(event.data);
      } catch {
        return;
      }
      if (!msg || !msg.type) return;

      switch (msg.type) {
        case 'ONLINE_COUNT':
          if (this.onOnlineCount) {
            this.onOnlineCount({
              online: msg.online ?? msg.count ?? 1,
              active: msg.active ?? 0,
            });
          }
          break;
        case 'QUEUE_ERROR':
          this._clearQueueAckTimer();
          this.pendingJoinPayload = null;
          if (this.onQueueError) this.onQueueError(msg.message || 'Unable to join room.');
          break;
        case 'QUEUE_UPDATE':
          this._clearQueueAckTimer();
          if (msg.roomId && msg.yourId && msg.yourReconnectToken) {
            this.activeSession = {
              roomId: msg.roomId,
              racerId: msg.yourId,
              reconnectToken: msg.yourReconnectToken,
            };
          }
          if (this.onQueueUpdate) this.onQueueUpdate(msg);
          break;
        case 'MATCH_FOUND':
          this._clearQueueAckTimer();
          if (msg.roomId && msg.yourId && msg.yourReconnectToken) {
            this.activeSession = {
              roomId: msg.roomId,
              racerId: msg.yourId,
              reconnectToken: msg.yourReconnectToken,
            };
          }
          if (this.onMatchFound) this.onMatchFound(msg);
          break;
        case 'COUNTDOWN':
          if (this.onCountdown) this.onCountdown(msg.value);
          break;
        case 'MATCH_CANCELLED':
          this.activeSession = null;
          this.onMatchCancelled?.(msg.reason);
          break;
        case 'RACE_STATE':
          if (this.onRaceState) this.onRaceState(msg);
          break;
        case 'RACE_STATS_UPDATED':
          if (this.onRaceStatsUpdated) this.onRaceStatsUpdated(msg.stats);
          break;
        case 'MATCH_END':
          this.activeSession = null;
          if (this.onMatchEnd) this.onMatchEnd(msg);
          break;
        case 'ROOM_RESTORED':
          this._clearQueueAckTimer();
          if (msg.roomId && msg.yourId && msg.yourReconnectToken) {
            this.activeSession = {
              roomId: msg.roomId,
              racerId: msg.yourId,
              reconnectToken: msg.yourReconnectToken,
            };
          }
          if (this.onRoomRestored) this.onRoomRestored(msg);
          break;
        case 'ROOM_LOST':
          this._clearQueueAckTimer();
          this.activeSession = null;
          if (this.onRoomLost) this.onRoomLost(msg);
          break;
      }
    };

    this.ws.onclose = () => {
      if (this.ws !== socket) return;
      clearTimeout(this.socketHandshakeTimer);
      this.socketHandshakeTimer = null;
      if (this.queueJoinInFlight) {
        this.pendingJoinPayload = this.queueJoinInFlight;
        this.queueJoinInFlight = null;
        this._armQueueConnectTimeout();
      }
      this.connected = false;
      this._stopPing();
      if (this.onConnectionChange) this.onConnectionChange(false);
      this._scheduleReconnect();
    };

    this.ws.onerror = () => {
      // onclose handles reconnect
    };
  }

  _clearQueueAckTimer() {
    if (this.queueAckTimer) clearTimeout(this.queueAckTimer);
    this.queueAckTimer = null;
    this.queueJoinInFlight = null;
    this.queueJoinDeadline = 0;
  }

  _armQueueConnectTimeout() {
    if (this.queueAckTimer) clearTimeout(this.queueAckTimer);
    this.queueAckTimer = setTimeout(() => {
      this.queueAckTimer = null;
      this.pendingJoinPayload = null;
      this.queueJoinInFlight = null;
      this.queueJoinDeadline = 0;
      this.onQueueError?.('Could not connect to matchmaking. Please retry.');
    }, Math.max(1, this.queueJoinDeadline - Date.now()));
  }

  _sendPendingJoin() {
    const payload = this.pendingJoinPayload;
    if (!payload || !this._send(payload)) return false;
    this.pendingJoinPayload = null;
    this.queueJoinInFlight = payload;
    if (this.queueAckTimer) clearTimeout(this.queueAckTimer);
    this.queueAckTimer = setTimeout(() => {
      this.queueAckTimer = null;
      this.queueJoinInFlight = null;
      this.queueJoinDeadline = 0;
      this._send({ type: 'LEAVE_QUEUE' });
      this.onQueueError?.('Matchmaking did not respond. Please retry.');
    }, QUEUE_ACK_TIMEOUT_MS);
    return true;
  }

  _startPing() {
    this._stopPing();
    this.pingTimer = setInterval(() => {
      this._send({ type: 'PING' });
    }, 20000);
  }

  _stopPing() {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  _scheduleReconnect() {
    if (this.reconnectTimer) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, Math.min(1500 * 2 ** Math.min(this.reconnectAttempts++, 4), 15000));
  }

  _send(payload) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }

  joinQueue({ carId, paintHex, mapId, roomAction, roomCode }) {
    const payload = {
      type: 'JOIN_QUEUE',
      clientId: this.clientId,
      name: this.getDisplayName(),
      token: this.token,
      carId,
      paintHex,
      mapId,
      roomAction,
      roomCode,
      waitsForWorld: true,
    };

    this.activeSession = null;
    this._clearQueueAckTimer();
    this.pendingJoinPayload = payload;
    this.queueJoinDeadline = Date.now() + QUEUE_CONNECT_TIMEOUT_MS;
    this._armQueueConnectTimeout();
    this.connect();
    this._sendPendingJoin();
  }

  startPrivateRoom() {
    return this._send({ type: 'START_PRIVATE' });
  }

  leaveQueue() {
    this.pendingJoinPayload = null;
    this.activeSession = null;
    this._clearQueueAckTimer();
    return this._send({ type: 'LEAVE_QUEUE' });
  }

  sendPlayerState(state) {
    return this._send({
      type: 'PLAYER_STATE',
      ...state,
    });
  }

  worldReady() {
    return this._send({ type: 'WORLD_READY' });
  }
}
