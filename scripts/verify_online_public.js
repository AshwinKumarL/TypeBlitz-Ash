import WebSocket from 'ws';
import { randomUUID } from 'node:crypto';

const base = process.argv[2];
if (!base) {
  console.error('Usage: node scripts/verify_online_public.js https://your-service.onrender.com');
  process.exit(1);
}
const origin = new URL(base);
if (!['http:', 'https:'].includes(origin.protocol)) throw new Error('Expected an HTTP(S) URL');
const wsUrl = new URL('/ws', origin);
wsUrl.protocol = origin.protocol === 'https:' ? 'wss:' : 'ws:';
const sockets = [];
const timeoutMs = 45000;

function connect(name) {
  const clientId = randomUUID();
  const url = new URL(wsUrl);
  url.searchParams.set('clientId', clientId);
  const socket = new WebSocket(url);
  sockets.push(socket);
  const messages = [];
  socket.on('message', raw => {
    try { messages.push(JSON.parse(raw.toString())); } catch { /* ignore malformed messages */ }
  });
  socket.on('error', () => {});
  return { socket, messages, clientId, name };
}

async function waitFor(check, label, limit = timeoutMs) {
  const end = Date.now() + limit;
  while (Date.now() < end) {
    const value = check();
    if (value) return value;
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  throw new Error('Timed out waiting for ' + label);
}

try {
  const response = await fetch(new URL('/api/health', origin), { signal: AbortSignal.timeout(timeoutMs) });
  if (!response.ok || !(await response.json()).ok) throw new Error('Health endpoint failed');
  const page = await fetch(origin, { signal: AbortSignal.timeout(timeoutMs) });
  if (!page.ok || !(await page.text()).includes('<html')) throw new Error('Game page failed');
  const clients = [connect('ConnectionTestA'), connect('ConnectionTestB')];
  await waitFor(() => clients.every(c => c.socket.readyState === WebSocket.OPEN), 'WebSocket connections');
  for (const c of clients) {
    c.socket.send(JSON.stringify({ type: 'HELLO', clientId: c.clientId }));
    c.socket.send(JSON.stringify({ type: 'JOIN_QUEUE', clientId: c.clientId, name: c.name, carId: 'race-car' }));
  }
  const found = await waitFor(() => {
    const matches = clients.map(c => c.messages.find(m => m.type === 'MATCH_FOUND'));
    return matches.every(Boolean) && matches;
  }, 'both matchmaking responses');
  if (found[0].roomId !== found[1].roomId) throw new Error('Test clients joined different rooms');
  await waitFor(() => clients.every(c => c.messages.some(m => m.type === 'COUNTDOWN' && m.value === 0)), 'race start');
  console.log('PASS: game page, health, two WebSockets, shared Quick Match room and race start.');
} catch (error) {
  console.error('FAIL:', error.message);
  process.exitCode = 1;
} finally {
  for (const socket of sockets) {
    if (socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: 'LEAVE_QUEUE' }));
      socket.close();
    } else if (socket.readyState === WebSocket.CONNECTING) socket.terminate();
  }
}
