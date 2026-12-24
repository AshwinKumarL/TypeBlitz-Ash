import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
for (const key of ['SUPABASE_URL','SUPABASE_PUBLISHABLE_KEY','SUPABASE_SECRET_KEY','SUPABASE_ANON_KEY','SUPABASE_SERVICE_ROLE_KEY']) delete process.env[key];
process.env.NODE_ENV = 'test';
const { createAppServer } = await import('../server/index.js');
const { createServer } = await import('vite');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tb-proxy-'));
const app = createAppServer({ port: 0, dataDir: dir, queueWaitSeconds: 2 });
let vite;
try {
  const { port } = await app.start();
  process.env.TYPEBLITZ_API_ORIGIN = 'http://127.0.0.1:' + port;
  vite = await createServer({ server: { host: '127.0.0.1', port: 0, strictPort: true } });
  await vite.listen();
  const address = vite.httpServer.address();
  const url = 'http://127.0.0.1:' + address.port;
  const code = await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['scripts/verify_online_public.js', url], { stdio: 'inherit' });
    child.once('error', reject);
    child.once('exit', resolve);
  });
  if (code !== 0) throw Error('WebSocket proxy integration check failed');
} finally {
  if (vite) await vite.close();
  await app.close();
  fs.rmSync(dir, { recursive: true, force: true });
}
