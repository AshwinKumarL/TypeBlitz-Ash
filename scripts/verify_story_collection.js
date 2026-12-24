import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createAppServer } from '../server/index.js';
import { STORY_CATALOG, storySegmentFor, validStoryCheckpoint } from '../shared/storyCatalog.js';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tb-collection-'));
const server = createAppServer({ port: 0, dataDir: dir });
const { port } = await server.start();
async function call(url, method = 'GET', token, body) {
  const response = await fetch('http://127.0.0.1:' + port + url, {
    method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  return { status: response.status, data: await response.json() };
}
try {
  assert.equal(STORY_CATALOG.length, 4);
  const token = (await call('/api/auth/register', 'POST', null, {
    name: 'Story Tester', email: 'stories@example.com', password: 'test-password-123'
  })).data.token;
  assert.ok(token);
  const checkpoints = {};
  for (const { id } of STORY_CATALOG) {
    const first = storySegmentFor(id, 0);
    assert.match(first.text, /^[a-z0-9 ]+$/);
    assert.deepEqual(storySegmentFor(id, 100), storySegmentFor(id, 100));
    const checkpoint = { version: 2, segment: 0, charIndex: 12, elapsedMs: 1000, correctChars: 12, attempts: 12, wordsCompleted: 2 };
    checkpoints[id] = checkpoint;
    assert.ok(validStoryCheckpoint(id, checkpoint));
    assert.equal(validStoryCheckpoint(id, { ...checkpoint, charIndex: first.text.length + 1 }), false);
    const url = id === 'meridian' ? '/api/story/progress' : '/api/story/collections/' + id + '/progress';
    assert.equal((await call(url)).status, 401);
    assert.equal((await call(url, 'GET', token)).data.progress, null);
    assert.equal((await call(url, 'PUT', token, { checkpoint, revision: 0 })).data.progress.revision, 1);
    assert.equal((await call(url, 'PUT', token, { checkpoint, revision: 0 })).status, 409);
  }
  for (const { id } of STORY_CATALOG) {
    const url = id === 'meridian' ? '/api/story/progress' : '/api/story/collections/' + id + '/progress';
    assert.deepEqual((await call(url, 'GET', token)).data.progress.checkpoint, checkpoints[id]);
  }
  assert.equal((await call('/api/story/collections/unknown/progress', 'GET', token)).status, 400);
  console.log('Story collection checks passed.');
} finally {
  await server.close();
  fs.rmSync(dir, { recursive: true, force: true });
}
