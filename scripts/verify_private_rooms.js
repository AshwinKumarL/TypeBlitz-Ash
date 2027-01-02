import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';
import { createAppServer } from '../server/index.js';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tb-private-test-'));
const server = createAppServer({ port: 0, dataDir: dir, queueWaitSeconds: 60 });
const { port } = await server.start();
const clients = [];
async function connect() {
  const ws = new WebSocket('ws://127.0.0.1:' + port + '/ws?clientId=' + randomUUID());
  const messages = [];
  ws.on('message', raw => messages.push(JSON.parse(raw.toString())));
  clients.push(ws);
  await new Promise((resolve, reject) => { ws.once('open', resolve); ws.once('error', reject); });
  return { ws, messages, send: msg => ws.send(JSON.stringify(msg)) };
}
async function wait(client, predicate, label, timeout = 8000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    const msg = client.messages.find(predicate);
    if (msg) return msg;
    await new Promise(resolve => setTimeout(resolve, 25));
  }
  throw Error('Timed out: ' + label);
}
const join = (c, roomAction, roomCode) => c.send({ type: 'JOIN_QUEUE', waitsForWorld: true, name: 'Guest', carId: 'race-car', roomAction, roomCode });
try {
  const host = await connect(), friend = await connect(), publicPlayer = await connect();
  join(host, 'create');
  const created = await wait(host, m => m.type === 'QUEUE_UPDATE' && m.privateCode, 'create');
  assert.match(created.privateCode, /^[A-Z2-9]{10}$/);
  assert.equal(created.isHost, true);
  assert.equal(created.canStart, false);
  join(friend, 'join', 'INVALID');
  await wait(friend, m => m.type === 'QUEUE_ERROR', 'invalid code');
  join(publicPlayer);
  const publicRoom = await wait(publicPlayer, m => m.type === 'QUEUE_UPDATE', 'public queue');
  assert.notEqual(publicRoom.roomId, created.roomId);
  join(friend, 'join', created.privateCode.toLowerCase());
  const joined = await wait(friend, m => m.type === 'QUEUE_UPDATE' && m.privateCode, 'join');
  assert.equal(joined.roomId, created.roomId);
  assert.equal(joined.isHost, false);
  await wait(host, m => m.type === 'QUEUE_UPDATE' && m.canStart, 'host ready');
  friend.send({ type: 'START_PRIVATE' });
  await wait(friend, m => m.type === 'QUEUE_ERROR' && m.message.includes('host'), 'reject non-host start');
  host.send({ type: 'START_PRIVATE' });
  const [a, b] = await Promise.all([host, friend].map(c => wait(c, m => m.type === 'MATCH_FOUND', 'match')));
  assert.equal(a.roomId, b.roomId);
  assert.equal(a.racers.length, 2);
  assert.equal(a.mapId, b.mapId);
  assert.equal(a.worldSeed, b.worldSeed);
  host.send({ type: 'WORLD_READY' });
  await new Promise(resolve => setTimeout(resolve, 2100));
  assert.equal(host.messages.some(m => m.type === 'COUNTDOWN'), false);
  friend.send({ type: 'WORLD_READY' });
  await wait(host, m => m.type === 'COUNTDOWN' && m.value === 0, 'start');
  assert.equal(publicPlayer.messages.some(m => m.type === 'MATCH_FOUND'), false);
  console.log('PASS: private create, invalid code, public isolation, join, host authorization, two-friend race and countdown');
} finally {
  for (const ws of clients) ws.terminate();
  await server.close();
  fs.rmSync(dir, { recursive: true, force: true });
}
