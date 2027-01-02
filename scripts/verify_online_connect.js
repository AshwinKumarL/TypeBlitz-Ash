import assert from 'node:assert/strict';
import { NetworkClient } from '../src/network.js';

const timers = new Map();
let nextTimer = 1;
globalThis.setTimeout = (fn, ms) => { const id = nextTimer++; timers.set(id, { fn, ms }); return id; };
globalThis.clearTimeout = id => timers.delete(id);
globalThis.setInterval = () => nextTimer++;
globalThis.clearInterval = () => {};
globalThis.window = { location: { protocol: 'https:', host: 'example.test' } };
const storage = new Map();
globalThis.localStorage = { getItem: k => storage.get(k) ?? null, setItem: (k,v) => storage.set(k,v) };
class Socket {
  static OPEN = 1;
  static CONNECTING = 0;
  constructor(url) { this.url = url; this.readyState = 0; this.sent = []; }
  send(message) { this.sent.push(JSON.parse(message)); }
  open() { this.readyState = 1; this.onopen(); }
  close() { this.readyState = 3; this.onclose(); }
}
globalThis.WebSocket = Socket;
const client = new NetworkClient();
const errors = [];
client.onQueueError = message => errors.push(message);
client.joinQueue({ carId: 'test' });
assert.match(client.ws.url, /^wss:\/\/example\.test\/ws\?/);
assert.ok(timers.get(client.queueAckTimer).ms >= 60000, 'Cold start must allow time to connect');
assert.equal(client.ws.sent.length, 0);
client.ws.open();
assert.deepEqual(client.ws.sent.map(m => m.type), ['HELLO', 'JOIN_QUEUE']);
assert.equal(timers.get(client.queueAckTimer).ms, 15000);
client.ws.close();
assert.ok(client.pendingJoinPayload, 'Unacknowledged join survives disconnect');
client.connect(); client.ws.open();
assert.deepEqual(client.ws.sent.map(m => m.type), ['HELLO', 'JOIN_QUEUE']);
client.ws.onmessage({ data: JSON.stringify({ type: 'QUEUE_UPDATE', roomId: 'room', yourId: 'racer', yourReconnectToken: 'token' }) });
assert.equal(client.queueAckTimer, null);
assert.equal(client.queueJoinInFlight, null);
assert.equal(errors.length, 0);
console.log('Online cold-start and reconnect checks passed.');
