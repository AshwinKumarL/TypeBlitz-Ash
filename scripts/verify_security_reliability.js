/**
 * verify_security_reliability.js
 * Isolated tests for:
 *  - Race-result persistence retry/recovery & idempotency (Fix 3)
 *  - UI mojibake static check (Fix 4)
 *  - Auth endpoint rate limiting, proxy IP isolation, email isolation & window reset (Fix 5)
 *  - WebSocket async handler failure containment (Fix 6)
 */

import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import WebSocket from 'ws';
import { createAppServer } from '../server/index.js';
import { FixedWindowStore } from '../server/rateLimiter.js';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ttd-sec-'));

function connectClient(port, clientId = null) {
  const qs = clientId ? `?clientId=${encodeURIComponent(clientId)}` : '';
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws${qs}`);
    const messages = [];
    ws.on('message', (raw) => {
      try {
        messages.push(JSON.parse(raw.toString()));
      } catch {}
    });
    ws.on('open', () => resolve({ ws, messages }));
    ws.on('error', reject);
  });
}

async function waitForMsg(messages, predicate, label = 'message', timeoutMs = 4000) {
  const fn = typeof predicate === 'string' ? (m) => m.type === predicate : predicate;
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const found = messages.find(fn);
    if (found) return found;
    await new Promise((r) => setTimeout(r, 25));
  }
  throw new Error(`Timed out waiting for ${label}`);
}

async function run() {
  console.log('Testing Security, Persistence Recovery, Rate Limiting, Mojibake & WS Containment...');

  // 1. Fix 4: Static Mojibake Check across src/, server/, shared/
  const dirsToScan = ['src', 'server', 'shared'];
  for (const dir of dirsToScan) {
    const fullDir = path.join(process.cwd(), dir);
    for (const file of fs.readdirSync(fullDir)) {
      if (!file.endsWith('.js')) continue;
      const content = fs.readFileSync(path.join(fullDir, file), 'utf8');
      assert(
        !content.includes('ΓÇ'),
        `Found mojibake sequence "ΓÇ" in ${dir}/${file}`
      );
    }
  }
  console.log('✅ PASSED: Zero UI/source mojibake sequences found across src/, server/, shared/');

  // 2. Fix 5: FixedWindowStore reset & expiry unit test
  {
    const store = new FixedWindowStore({ maxEntries: 10 });
    let t = 1000;
    assert.strictEqual(store.consume('k1', 2, 5000, t).allowed, true);
    assert.strictEqual(store.consume('k1', 2, 5000, t + 100).allowed, true);
    const blocked = store.consume('k1', 2, 5000, t + 200);
    assert.strictEqual(blocked.allowed, false);
    assert(blocked.retryAfterSec >= 4, 'Retry-After must be positive when throttled');
    // After window expiry, bucket resets
    const afterExpiry = store.consume('k1', 2, 5000, t + 5001);
    assert.strictEqual(afterExpiry.allowed, true);
    console.log('✅ PASSED: Rate limiter window expiry & reset verified');
  }

  // 3. Spin up isolated server with trustProxy + tight auth rate limits + fast persist retries
  let mockNow = 100_000;
  const authEnvKeys = [
    'NODE_ENV',
    'SESSION_SECRET',
    'ALLOW_LOCAL_AUTH',
    'SUPABASE_URL',
    'SUPABASE_PUBLISHABLE_KEY',
    'SUPABASE_SECRET_KEY',
    'SUPABASE_ANON_KEY',
    'SUPABASE_SERVICE_ROLE_KEY',
  ];
  const originalEnv = Object.fromEntries(
    authEnvKeys.map((key) => [key, process.env[key]])
  );
  let srv;
  try {
    process.env.NODE_ENV = 'test';
    process.env.ALLOW_LOCAL_AUTH = 'true';
    for (const key of authEnvKeys.slice(1)) delete process.env[key];

    srv = createAppServer({
      port: 0,
      dataDir: path.join(tmpDir, 'data'),
      queueWaitSeconds: 1,
      reconnectGraceMs: 1000,
      raceTimeoutSec: 2,
      persistRetryDelaysMs: [60, 100, 150],
      roomCleanupDelayMs: 500,
      trustProxy: 1,
      authRateLimit: {
        windowMs: 10_000,
        loginIpMax: 10,
        loginAccountMax: 2,
        registerIpMax: 3,
        registerAccountMax: 2,
        refreshIpMax: 2,
        nowFn: () => mockNow,
      },
    });

    const { port } = await srv.start();
    const baseUrl = `http://127.0.0.1:${port}`;

    // 3a. Auth rate limit: register throttling + proxy IP separation
    const r1 = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.0.0.1' },
      body: JSON.stringify({ name: 'Alice', email: 'alice@example.com', password: 'password123' }),
    });
    assert.strictEqual(r1.status, 200);
    const aliceReg = await r1.json();

    const r2 = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.0.0.1' },
      body: JSON.stringify({ name: 'Bob', email: 'bob@example.com', password: 'password123' }),
    });
    assert.strictEqual(r2.status, 200);

    // 3rd register from same IP (10.0.0.1) succeeds (registerIpMax=3), 4th is throttled (429)
    await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.0.0.1' },
      body: JSON.stringify({ name: 'Charlie', email: 'charlie@example.com', password: 'password123' }),
    });
    const r4 = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.0.0.1' },
      body: JSON.stringify({ name: 'Dave', email: 'dave@example.com', password: 'password123' }),
    });
    assert.strictEqual(r4.status, 429, '4th register from same IP should return 429');
    assert(r4.headers.get('retry-after'), '429 response includes Retry-After header');

    // Different proxy IP (10.0.0.2) is NOT blocked by 10.0.0.1
    const rOtherIp = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.0.0.2' },
      body: JSON.stringify({ name: 'Eve', email: 'eve@example.com', password: 'password123' }),
    });
    assert.strictEqual(rOtherIp.status, 200, 'Different forwarded IP should have its own bucket');

    // Login account-level throttling on same proxy IP does not lock out another account
    for (let i = 0; i < 2; i++) {
      const l = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.0.0.5' },
        body: JSON.stringify({ email: 'alice@example.com', password: 'wrong' }),
      });
      assert.strictEqual(l.status, 401);
    }
    const aliceBlocked = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.0.0.5' },
      body: JSON.stringify({ email: 'alice@example.com', password: 'wrong' }),
    });
    assert.strictEqual(aliceBlocked.status, 429, 'Alice login throttled after loginAccountMax=2');

    const bobAllowed = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.0.0.5' },
      body: JSON.stringify({ email: 'bob@example.com', password: 'password123' }),
    });
    assert.strictEqual(bobAllowed.status, 200, 'Bob behind same IP is not locked out by Alice');

    // Refresh endpoint throttling
    for (let i = 0; i < 2; i++) {
      await fetch(`${baseUrl}/api/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.0.0.9' },
        body: JSON.stringify({ refreshToken: 'bad' }),
      });
    }
    const refreshBlocked = await fetch(`${baseUrl}/api/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.0.0.9' },
      body: JSON.stringify({ refreshToken: 'bad' }),
    });
    assert.strictEqual(refreshBlocked.status, 429, 'Refresh endpoint throttled after refreshIpMax=2');

    // Advance mock clock past windowMs -> Alice can log in again
    mockNow += 10_001;
    const aliceReset = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.0.0.5' },
      body: JSON.stringify({ email: 'alice@example.com', password: 'password123' }),
    });
    assert.strictEqual(aliceReset.status, 200, 'Alice login succeeds after window reset');
    console.log('✅ PASSED: Auth endpoint throttling, proxy IP isolation, email isolation & reset verified');

    // 3b. Fix 3: Race-result persistence failure, retry recovery & idempotency
    const origRecord = srv.authStore.recordRaceResult.bind(srv.authStore);
    let callCount = 0;
    srv.authStore.recordRaceResult = async (userId, result) => {
      callCount++;
      if (callCount === 1) throw new Error('Simulated DB timeout');
      if (callCount === 2) return null; // Simulated transient RPC failure
      return origRecord(userId, result);
    };

    const racerClient = await connectClient(port, 'persist-retry-client');
    racerClient.ws.send(JSON.stringify({
      type: 'JOIN_QUEUE',
      name: 'Alice',
      carId: 'race-car',
      mapId: 'nightcity',
      token: aliceReg.token,
    }));
    const mf = await waitForMsg(racerClient.messages, 'MATCH_FOUND');
    const room = srv.roomManager.rooms.get(mf.roomId);
    const owned = room.racers.find((r) => r.id === mf.yourId);
    await waitForMsg(racerClient.messages, (m) => m.type === 'COUNTDOWN' && m.value === 0);
    await waitForMsg(racerClient.messages, 'MATCH_END', 'MATCH_END', 4000);
    const statsUpdated = await waitForMsg(racerClient.messages, 'RACE_STATS_UPDATED', 'RACE_STATS_UPDATED', 3000);
    assert.strictEqual(callCount, 3, 'Persistence retried after rejection and null before succeeding on attempt 3');
    assert.strictEqual(owned.statsRecorded, true, 'statsRecorded is true only after DB success');
    assert.strictEqual(statsUpdated.stats.races, 1, 'Idempotent persistence counts race exactly once');

    // Verify duplicate recordRaceResult with same raceId does not double-count
    const dupStats = await origRecord(aliceReg.user.id, {
      raceId: room.raceId,
      rank: 1,
      wpm: 80,
      accuracy: 99,
      finishTimeSec: 20,
      mapId: 'nightcity',
      carId: 'race-car',
    });
    assert.strictEqual(dupStats.races, 1, 'Duplicate raceId must not increment races twice');
    racerClient.ws.close();
    console.log('✅ PASSED: Race-result persistence retry recovery & idempotency verified');

    // 3c. Fix 6: WebSocket async handler failure containment
    const origVerify = srv.authStore.verifyToken.bind(srv.authStore);
    srv.authStore.verifyToken = async () => {
      throw new Error('SECRET_TOKEN_LEAK_GUARD: simulated verifyToken rejection');
    };

    const badClient = await connectClient(port, 'ws-fail-client');
    const goodClient = await connectClient(port, 'ws-healthy-client');
    badClient.ws.send(JSON.stringify({
      type: 'JOIN_QUEUE',
      name: 'CrashTest',
      token: 'super-secret-jwt-value',
    }));

    const queueErr = await waitForMsg(badClient.messages, 'QUEUE_ERROR', 'QUEUE_ERROR');
    assert(queueErr.message && !queueErr.message.includes('SECRET_TOKEN_LEAK_GUARD'), 'Error response must be bounded and not leak internal details');

    // Healthy client still works cleanly
    goodClient.ws.send(JSON.stringify({ type: 'PING' }));
    await waitForMsg(goodClient.messages, 'PONG', 'PONG');

    srv.authStore.verifyToken = origVerify;
    badClient.ws.close();
    goodClient.ws.close();
    console.log('✅ PASSED: WebSocket async failure contained without crashing server or leaking secrets');

    console.log('ALL SECURITY & RELIABILITY TESTS PASSED!');
  } finally {
    srv?.wss.clients.forEach(client => client.terminate());
    await srv?.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
    for (const [k, v] of Object.entries(originalEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

run().catch((err) => {
  console.error('❌ SECURITY/RELIABILITY TEST FAILED:', err);
  process.exit(1);
});
