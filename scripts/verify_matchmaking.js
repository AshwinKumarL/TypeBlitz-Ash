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
  console.log('✅ PASSED: Car ID & name parity verified across all 12 catalog models');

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

  // 3. Spin up Live Server for Matchmaking, Validation, Deduplication & Reconnect Tests
  srv = createAppServer({
    port: 0,
    dataDir: tmpDir,
    queueWaitSeconds: 2,
    reconnectGraceMs: 2000,
    raceTimeoutSec: 3,
  });
  const { port } = await srv.start();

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

    // 3b. Map-Separated Matchmaking Check (#7)
    const forestA = await connectClient(port, 'map-forest-a');
    const alpineB = await connectClient(port, 'map-alpine-b');
    const forestC = await connectClient(port, 'map-forest-c');

    forestA.ws.send(JSON.stringify({ type: 'JOIN_QUEUE', name: 'FA', carId: 'pickup-truck', mapId: 'forest' }));
    alpineB.ws.send(JSON.stringify({ type: 'JOIN_QUEUE', name: 'AB', carId: 'city-bus', mapId: 'alpine' }));
    forestC.ws.send(JSON.stringify({ type: 'JOIN_QUEUE', name: 'FC', carId: 'delivery-van', mapId: 'forest' }));

    const [mfA, mfB, mfC] = await Promise.all([
      waitForMsg(forestA.messages, 'MATCH_FOUND'),
      waitForMsg(alpineB.messages, 'MATCH_FOUND'),
      waitForMsg(forestC.messages, 'MATCH_FOUND'),
    ]);
    assert.strictEqual(mfA.roomId, mfC.roomId, 'Same-map (forest) players must match together');
    assert.notStrictEqual(mfA.roomId, mfB.roomId, 'Different-map (alpine vs forest) players must not mix');
    assert.strictEqual(mfA.mapId, 'forest');
    assert.strictEqual(mfB.mapId, 'alpine');
    assert(!JSON.stringify(mfA.racers).toLowerCase().includes('bot'), 'Zero bot strings in racers');
    assert(!JSON.stringify(mfA.racers).includes('reconnectToken'), 'Reconnect tokens never leak in racers[]');

    forestA.ws.close();
    alpineB.ws.close();
    forestC.ws.close();
    await new Promise((r) => setTimeout(r, 150));
    console.log('✅ PASSED: Map-separated queues & private reconnect token isolation verified');

    // 3c. Server-Side Progress Validation, Reconnect Recovery & Timeout Results (#2, #4, #5)
    const cheater = await connectClient(port, 'client-cheater');
    cheater.ws.send(
      JSON.stringify({
        type: 'JOIN_QUEUE',
        name: 'CheatCheck',
        carId: 'box-truck',
        paintHex: 0x475569,
        mapId: 'nightcity',
      })
    );

    const queueAck = await waitForMsg(cheater.messages, 'QUEUE_UPDATE');
    assert(queueAck.yourReconnectToken, 'Owning client receives private reconnectToken');

    const matchFound = await waitForMsg(cheater.messages, 'MATCH_FOUND');
    const origToken = matchFound.yourReconnectToken;

    // Wait for GO!
    await waitForMsg(cheater.messages, (m) => m.type === 'COUNTDOWN' && m.value === 0, 'GO countdown');

    // Send spoofed early finish + teleport z=1250 at charIndex=0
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
    console.log('✅ PASSED: Server rejects spoofed finished flag, teleport z, and spoofed WPM');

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

    // Wait for short 3s server raceTimeoutSec -> MATCH_END with reason: 'timeout'
    const timeoutEnd = await waitForMsg(reconnected.messages, 'MATCH_END', 'timeout MATCH_END', 5000);
    assert.strictEqual(timeoutEnd.reason, 'timeout', 'Timeout emits MATCH_END with reason=timeout');
    assert.strictEqual(timeoutEnd.standings.length, 4, 'Standings include all 4 racers');
    reconnected.ws.close();
    console.log('✅ PASSED: Server race timeout emits MATCH_END cleanly');

    console.log('ALL RELIABILITY & MATCHMAKING TESTS PASSED!');
  } finally {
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
