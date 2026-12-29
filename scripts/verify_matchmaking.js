import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import WebSocket from 'ws';
import { createAppServer } from '../server/index.js';
import { AuthStore, TOKEN_TTL_MS } from '../server/authStore.js';
import { CAR_SUMMARY_LIST } from '../shared/raceConfig.js';
import { CAR_CATALOG } from '../src/carCatalog.js';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ttd-test-'));

function connectClient(port, clientId = null) {
  const qs = clientId ? `?clientId=${encodeURIComponent(clientId)}` : '';
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws${qs}`);
    const messages = [];
    ws.on('message', (raw) => {
      messages.push(JSON.parse(raw.toString()));
    });
    ws.on('open', () => resolve({ ws, messages }));
    ws.on('error', reject);
  });
}

async function waitForMsg(messages, predicate, label = 'message', timeoutMs = 6000) {
  const fn = typeof predicate === 'string' ? (m) => m.type === predicate : predicate;
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const found = messages.find(fn);
    if (found) return found;
    await new Promise((r) => setTimeout(r, 30));
  }
  throw new Error(`Timed out waiting for ${label}`);
}

async function run() {
  console.log('Testing Reliability, Car Parity, Auth, Matchmaking & Validation...');

  // 1. Car ID Parity Check (#1)
  assert.strictEqual(
    CAR_SUMMARY_LIST.length,
    CAR_CATALOG.length,
    'CAR_SUMMARY_LIST and CAR_CATALOG must have identical length'
  );
  for (const summary of CAR_SUMMARY_LIST) {
    const match = CAR_CATALOG.find((c) => c.id === summary.id);
    assert(match, `Car ID "${summary.id}" in raceConfig.js missing from CAR_CATALOG`);
    assert.strictEqual(match.name, summary.name, `Car name mismatch for "${summary.id}"`);
  }
  console.log('✅ PASSED: Car ID & name parity verified across the current catalog models');

  // 2. Local Auth Token Expiry & Production Secret Guard (#12)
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
  const originalAuthEnv = Object.fromEntries(
    authEnvKeys.map((key) => [key, process.env[key]])
  );
  try {
    process.env.NODE_ENV = 'production';
    process.env.ALLOW_LOCAL_AUTH = 'true';
    delete process.env.SESSION_SECRET;
    for (const key of authEnvKeys.slice(3)) delete process.env[key];
    assert.throws(
      () => new AuthStore(path.join(tmpDir, 'prod-guard')),
      /SESSION_SECRET/,
      'Production local auth must fail without SESSION_SECRET'
    );
  } finally {
    for (const key of authEnvKeys) {
      if (originalAuthEnv[key] === undefined) delete process.env[key];
      else process.env[key] = originalAuthEnv[key];
    }
  }

  const originalTestAuthEnv = Object.fromEntries(
    authEnvKeys.map((key) => [key, process.env[key]])
  );
  process.env.NODE_ENV = 'test';
  process.env.ALLOW_LOCAL_AUTH = 'true';
  for (const key of authEnvKeys.slice(3)) delete process.env[key];

  let srv;
  try {
  const authCheckStore = new AuthStore(path.join(tmpDir, 'auth-ttl'));
  const regLocal = await authCheckStore.register({
    name: 'TokenTester',
    email: 'ttl@example.com',
    password: 'password123',
  });
  assert(await authCheckStore.verifyToken(regLocal.token), 'Fresh token must verify');
  const expiredToken = authCheckStore._signToken(
    regLocal.user.id,
    Date.now() - TOKEN_TTL_MS - 10000
  );
  assert.strictEqual(
    await authCheckStore.verifyToken(expiredToken),
    null,
    'Expired 7-day token must be rejected'
  );
  console.log('✅ PASSED: Production SESSION_SECRET guard & 7-day token expiry enforced');

  const typingProgress = await authCheckStore.recordTypingTestResult(regLocal.user.id, {
    durationSec: 60,
    avgWpm: 42.3,
    peakWpm: 58.6,
    accuracy: 97.4,
    wordsTyped: 211,
  });
  assert.strictEqual(typingProgress.stats.typingTests, 1, 'A completed typing test increments its count');
  assert.strictEqual(typingProgress.stats.bestWpm, 59, 'Peak typing-test WPM updates the best WPM stat');
  assert.strictEqual(typingProgress.stats.bestAccuracy, 97.4, 'Typing-test accuracy updates the best accuracy');
  assert.strictEqual(typingProgress.recentTypingTests[0].durationSec, 60, 'Recent typing-test history is returned');
  assert.strictEqual(
    await authCheckStore.recordTypingTestResult(regLocal.user.id, { durationSec: 15 }),
    null,
    'Unsupported typing-test durations are rejected'
  );
  console.log('✅ PASSED: Timed typing-test stats, history, and validation verified');

  // 3. Spin up Live Server for Matchmaking, Validation, Deduplication & Reconnect Tests
  srv = createAppServer({
    port: 0,
    dataDir: tmpDir,
    queueWaitSeconds: 2,
    reconnectGraceMs: 2000,
    raceTimeoutSec: 3,
  });
  const { port } = await srv.start();

  const account = await srv.authStore.register({
    name: 'IntegrationRacer',
    email: 'integration@example.com',
    password: 'password123',
  });
  const loginResponse = await fetch(`http://127.0.0.1:${port}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'integration@example.com', password: 'password123' }),
  });
  const loginData = await loginResponse.json();
  assert(loginResponse.ok && loginData.token, 'HTTP login returns a local-auth session');
  const accountToken = loginData.token;
  const sessionResponse = await fetch(`http://127.0.0.1:${port}/api/auth/me`, {
    headers: { Authorization: `Bearer ${accountToken}` },
  });
  assert(sessionResponse.ok, 'Session restoration endpoint validates the login token');

  const typingResponse = await fetch(`http://127.0.0.1:${port}/api/typing-tests`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accountToken}` },
    body: JSON.stringify({ durationSec: 60, avgWpm: 44.5, peakWpm: 62.2, accuracy: 98.1, wordsTyped: 222 }),
  });
  const typingData = await typingResponse.json();
  assert(typingResponse.ok, 'Authenticated typing-test result is accepted');
  assert.strictEqual(typingData.user.stats.typingTests, 1, 'Typing-test aggregate is returned');
  const invalidTypingResponse = await fetch(`http://127.0.0.1:${port}/api/typing-tests`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accountToken}` },
    body: JSON.stringify({ durationSec: 15, avgWpm: 44, peakWpm: 60, accuracy: 99, wordsTyped: 220 }),
  });
  assert.strictEqual(invalidTypingResponse.status, 400, 'Unsupported typing-test durations are rejected');
  console.log('✅ PASSED: Login, session restore, and typing-test API persistence verified');

    // 3a. Client-ID Deduplication Check (#8)
    const tab1 = await connectClient(port, 'same-browser-client-1');
    const tab2 = await connectClient(port, 'same-browser-client-1');
    await waitForMsg(tab1.messages, 'ONLINE_COUNT', 'ONLINE_COUNT');
    await new Promise((r) => setTimeout(r, 80));
    const latestCountMsg = tab1.messages.filter((m) => m.type === 'ONLINE_COUNT').pop();
    assert.strictEqual(latestCountMsg.online, 1, 'Duplicate sockets for same clientId must count as 1');
    const tab3 = await connectClient(port, 'second-browser-client-2');
    await waitForMsg(
      tab1.messages,
      (m) => m.type === 'ONLINE_COUNT' && m.online === 2,
      'ONLINE_COUNT=2'
    );
    tab1.ws.close();
    tab2.ws.close();
    tab3.ws.close();
    await new Promise((r) => setTimeout(r, 120));
    console.log('✅ PASSED: Online player count deduplicates multiple tabs per clientId');

    // 3b. 10-Player Queue, Circular Map Queue (map1->map2->map3->map1) & No START_NOW
    const tenPlayers = [];
    for (let i = 0; i < 10; i++) {
      tenPlayers.push(await connectClient(port, `ten-p-${i}`));
    }
    const queueStartMs = Date.now();
    for (let i = 0; i < 10; i++) {
      tenPlayers[i].ws.send(JSON.stringify({
        type: 'JOIN_QUEUE',
        name: `P${i + 1}`,
        carId: 'race-car',
      }));
    }

    // First 8 players fill 2 rooms (4 each) and start immediately without waiting for queueWaitSeconds
    const first8Matches = await Promise.all(
      tenPlayers.slice(0, 8).map((c) => waitForMsg(c.messages, 'MATCH_FOUND', 'immediate MATCH_FOUND', 1200))
    );
    const immediateElapsedMs = Date.now() - queueStartMs;
    assert(immediateElapsedMs < 1200, `First 2 rooms must start immediately, took ${immediateElapsedMs}ms`);

    const room1Ids = new Set(first8Matches.slice(0, 4).map((m) => m.roomId));
    const room2Ids = new Set(first8Matches.slice(4, 8).map((m) => m.roomId));
    assert.strictEqual(room1Ids.size, 1, 'Players 1-4 share Room 1');
    assert.strictEqual(room2Ids.size, 1, 'Players 5-8 share Room 2');
    assert.notStrictEqual(first8Matches[0].roomId, first8Matches[4].roomId, 'Room 1 and Room 2 are distinct');
    assert.strictEqual(first8Matches[0].mapId, 'alpine', 'Match 1 uses map1 (alpine)');
    assert.strictEqual(first8Matches[4].mapId, 'forest', 'Match 2 uses map2 (forest)');

    // Remaining 2 players (9 & 10) cannot force-start with START_NOW
    tenPlayers[8].ws.send(JSON.stringify({ type: 'START_NOW' }));
    const startNowErr = await waitForMsg(tenPlayers[8].messages, 'ERROR', 'START_NOW disabled error');
    assert(startNowErr.message.includes('disabled'), 'START_NOW must be rejected');

    // Remaining 2 players wait for queueWaitSeconds (~2000ms) and backfill with 2 bots on map3 (nightcity)
    const last2Matches = await Promise.all(
      tenPlayers.slice(8, 10).map((c) => waitForMsg(c.messages, 'MATCH_FOUND', 'backfilled MATCH_FOUND', 5000))
    );
    const backfillElapsedMs = Date.now() - queueStartMs;
    assert(backfillElapsedMs >= 1600, `Remaining 2 players must wait for queueWaitSeconds (~2000ms), got ${backfillElapsedMs}ms`);
    assert.strictEqual(last2Matches[0].roomId, last2Matches[1].roomId, 'Players 9-10 share Room 3');
    assert.strictEqual(last2Matches[0].racers.length, 4, 'Room 3 backfilled to 4 racers');
    assert.strictEqual(last2Matches[0].mapId, 'nightcity', 'Match 3 uses map3 (nightcity)');
    assert(!JSON.stringify(last2Matches[0].racers).toLowerCase().includes('bot'), 'Zero bot strings in racers');
    assert(!JSON.stringify(last2Matches[0].racers).includes('reconnectToken'), 'Reconnect tokens never leak in racers[]');

    for (const c of tenPlayers) c.ws.close();
    await new Promise((r) => setTimeout(r, 150));
    console.log('✅ PASSED: 10-player queue (2 instant + 1 bot-backfilled), START_NOW disabled & circular map queue verified');

    // 3c. Server-Side Progress Validation, Reconnect Recovery & Timeout Results (#2, #4, #5)
    const cheater = await connectClient(port, 'client-cheater');
    cheater.ws.send(
      JSON.stringify({
        type: 'JOIN_QUEUE',
        name: 'CheatCheck',
        carId: 'rally-car',
        paintHex: 0x475569,
        mapId: 'nightcity',
        token: accountToken,
      })
    );

    const queueAck = await waitForMsg(cheater.messages, 'QUEUE_UPDATE');
    assert(queueAck.yourReconnectToken, 'Owning client receives private reconnectToken');

    const matchFound = await waitForMsg(cheater.messages, 'MATCH_FOUND');
    assert.strictEqual(matchFound.mapId, 'snowworld', 'Match 4 uses Snow World');
    assert(typeof matchFound.worldSeed === 'string' && matchFound.worldSeed.length > 0, 'Snow World supplies a shared seed');
    assert.strictEqual(matchFound.timedQuickMatch, true, 'Public Snow World matches use the timed trial');
    const origToken = matchFound.yourReconnectToken;
    const ownedRacer = srv.roomManager.rooms.get(matchFound.roomId).racers.find(r => r.id === matchFound.yourId);
    assert.strictEqual(ownedRacer.userId, account.user.id, 'WebSocket identity comes from the validated token');

    // Wait for GO!
    await waitForMsg(cheater.messages, (m) => m.type === 'COUNTDOWN' && m.value === 0, 'GO countdown');

    // Send spoofed early finish + teleport z=1250 at charIndex=0 (no typedText)
    cheater.ws.send(
      JSON.stringify({
        type: 'PLAYER_STATE',
        charIndex: 0,
        z: 1250,
        speed: 999,
        wpm: 500,
        accuracy: 100,
        finished: true,
      })
    );

    await new Promise((r) => setTimeout(r, 140));
    const afterCheatState = cheater.messages.filter((m) => m.type === 'RACE_STATE').pop();
    const serverSelf = afterCheatState.racers.find((r) => r.id === matchFound.yourId);
    assert.strictEqual(serverSelf.finished, false, 'Server must ignore client finished flag & spoofed z');
    assert(serverSelf.z < 50, `Server clamped teleport z (got ${serverSelf.z})`);
    assert.strictEqual(serverSelf.wpm, 0, 'Server derived WPM=0 for charIndex=0');

    // Valid passage text advances progress
    const validPrefix = matchFound.passage.slice(0, 12);
    cheater.ws.send(
      JSON.stringify({
        type: 'PLAYER_STATE',
        charIndex: 12,
        typedText: validPrefix,
        z: 18,
        speed: 14,
      })
    );
    await new Promise((r) => setTimeout(r, 100));
    assert.strictEqual(ownedRacer.charIndex, 12, 'Valid passage text advances server charIndex');

    // Wrong text must be rejected
    cheater.ws.send(
      JSON.stringify({
        type: 'PLAYER_STATE',
        charIndex: 20,
        typedText: validPrefix + 'zzzzzzzz',
        z: 25,
        speed: 14,
      })
    );
    await new Promise((r) => setTimeout(r, 80));
    assert.strictEqual(ownedRacer.charIndex, 12, 'Wrong passage text must not advance charIndex');

    // Skipped text must be rejected
    cheater.ws.send(
      JSON.stringify({
        type: 'PLAYER_STATE',
        charIndex: 20,
        typedText: matchFound.passage.slice(2, 22),
        z: 30,
        speed: 14,
      })
    );
    await new Promise((r) => setTimeout(r, 80));
    assert.strictEqual(ownedRacer.charIndex, 12, 'Skipped passage text must not advance charIndex');

    // Paced fabricated charIndex without matching passage text must be rejected
    cheater.ws.send(
      JSON.stringify({
        type: 'PLAYER_STATE',
        charIndex: 25,
        z: 500,
        speed: 40,
      })
    );
    await new Promise((r) => setTimeout(r, 80));
    assert.strictEqual(ownedRacer.charIndex, 12, 'Fabricated charIndex without typedText must not advance');
    assert(ownedRacer.z < 120, `Progress-coupled z cap prevents 12-char teleport (got ${ownedRacer.z})`);
    console.log('✅ PASSED: Server validates passage characters & rejects wrong/skipped/fabricated progress');

    // Disconnect mid-race and restore with REJOIN_ROOM
    cheater.ws.close();
    await new Promise((r) => setTimeout(r, 120));

    const reconnected = await connectClient(port, 'client-cheater');
    reconnected.ws.send(
      JSON.stringify({
        type: 'REJOIN_ROOM',
        clientId: 'client-cheater',
        roomId: matchFound.roomId,
        racerId: matchFound.yourId,
        reconnectToken: origToken,
      })
    );
    const restored = await waitForMsg(reconnected.messages, 'ROOM_RESTORED');
    assert.strictEqual(restored.roomId, matchFound.roomId);
    assert.notStrictEqual(restored.yourReconnectToken, origToken, 'Reconnect token rotated on use');

    // Verify old token cannot be reused
    const attacker = await connectClient(port, 'client-attacker');
    attacker.ws.send(
      JSON.stringify({
        type: 'REJOIN_ROOM',
        roomId: matchFound.roomId,
        racerId: matchFound.yourId,
        reconnectToken: origToken,
      })
    );
    const rejected = await waitForMsg(attacker.messages, 'ROOM_LOST');
    assert(rejected.reason, 'Old token rejected with ROOM_LOST');
    attacker.ws.close();
    console.log('✅ PASSED: Drop recovery via REJOIN_ROOM & one-time token rotation verified');

    // Wait for the configured short test deadline to complete the timed match.
    const timeoutEnd = await waitForMsg(reconnected.messages, 'MATCH_END', 'timeout MATCH_END', 5000);
    assert.strictEqual(timeoutEnd.reason, 'completed', 'Timed Quick Match completes at the deadline');
    assert.strictEqual(timeoutEnd.timedQuickMatch, true);
    assert.strictEqual(timeoutEnd.standings.length, 4, 'Standings include all 4 racers');
    const updatedRaceStats = await waitForMsg(reconnected.messages, 'RACE_STATS_UPDATED', 'race stats update');
    assert.strictEqual(updatedRaceStats.stats.races, 1, 'Authenticated multiplayer finish updates career races once');
    const careerResponse = await fetch(`http://127.0.0.1:${port}/api/auth/me`, {
      headers: { Authorization: `Bearer ${accountToken}` },
    });
    const careerData = await careerResponse.json();
    assert.strictEqual(careerData.user.stats.races, 1, 'Career profile reflects the completed online race');
    assert.strictEqual(careerData.user.stats.typingTests, 1, 'Career profile retains the typing-test total');
    const logoutResponse = await fetch(`http://127.0.0.1:${port}/api/auth/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accountToken}` },
      body: JSON.stringify({}),
    });
    const logoutData = await logoutResponse.json();
    assert(logoutResponse.ok && logoutData.ok, 'Logout endpoint completes and allows local session clearing');
    reconnected.ws.close();
    console.log('✅ PASSED: Server race timeout emits MATCH_END cleanly');

    console.log('ALL RELIABILITY & MATCHMAKING TESTS PASSED!');
  } finally {
    srv?.wss.clients.forEach(client => client.terminate());
    if (srv) await srv.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
    for (const key of authEnvKeys) {
      if (originalTestAuthEnv[key] === undefined) delete process.env[key];
      else process.env[key] = originalTestAuthEnv[key];
    }
  }
}

run().catch((err) => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
