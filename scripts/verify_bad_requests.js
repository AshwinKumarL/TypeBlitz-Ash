// Malformed HTTP bodies and socket fields must be rejected cleanly.
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createAppServer } from '../server/index.js';
import { RoomManager } from '../server/roomManager.js';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ttd-bad-'));
const app = createAppServer({ port: 0, dataDir });
const { port } = await app.start();
const post = body => fetch(`http://127.0.0.1:${port}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });

for (const [body, status] of [['{bad json', 400], [JSON.stringify({ email: 'x'.repeat(70000) }), 413]]) {
  const res = await post(body);
  assert.strictEqual(res.status, status);
  const text = await res.text();
  assert.ok(JSON.parse(text).error);
  assert.ok(!text.includes('node_modules'), 'no stack trace');
}
console.log('✅ malformed and oversized bodies get a JSON error');
await app.close();

const rooms = new RoomManager({ authStore: {} });
const sent = [];
const ws = { readyState: 1, send: m => sent.push(JSON.parse(m)) };
rooms.joinQueue(ws, { name: { toString: 1 }, roomAction: 'create' });
assert.ok(rooms.clientToRoom.has(ws), 'non-text name falls back to Guest');
rooms.joinQueue(ws, { roomAction: 'join', roomCode: { toString: 1 } });
assert.strictEqual(sent.at(-1).type, 'QUEUE_ERROR');
rooms.destroyAll();
console.log('✅ non-text socket fields are ignored');
fs.rmSync(dataDir, { recursive: true, force: true });
process.exit(0);
