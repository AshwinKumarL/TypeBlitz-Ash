import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createAppServer } from '../server/index.js';
import { storySegment, validCheckpoint, upgradeCheckpoint } from '../shared/meridianStory.js';
import { makePassage } from '../shared/passageLibrary.js';
import { StoryStore, rankedText } from '../server/storyStore.js';
import { TypingEngine } from '../src/typingEngine.js';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tb-story-'));
const server = createAppServer({ port: 0, dataDir: dir });
const { port } = await server.start();
const base = 'http://127.0.0.1:' + port;
async function call(url, method = 'GET', token, body) {
  const response = await fetch(base + url, { method, headers: {
    'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {})
  }, ...(body ? { body: JSON.stringify(body) } : {}) });
  return { status: response.status, data: await response.json() };
}
try {
  const register = async (name, email) => (await call('/api/auth/register', 'POST', null, { name, email, password: 'test-password-123' })).data.token;
  const a = await register('Alpha', 'alpha@example.com');
  const b = await register('Bravo', 'bravo@example.com');
  assert.ok(a && b);
  const checkpoint = { version: 2, segment: 3, charIndex: 12, elapsedMs: 32000, correctChars: 400, attempts: 410, wordsCompleted: 65 };
  assert.ok(validCheckpoint(checkpoint));
  assert.equal((await call('/api/story/progress')).status, 401);
  assert.equal((await call('/api/story/progress', 'PUT', a, { checkpoint, revision: 0 })).data.progress.revision, 1);
  assert.equal((await call('/api/story/progress', 'GET', a)).data.progress.checkpoint.segment, 3);
  assert.equal((await call('/api/story/progress', 'GET', b)).data.progress, null);
  assert.equal((await call('/api/story/progress', 'PUT', a, { checkpoint, revision: 0 })).status, 409);
  assert.equal((await call('/api/story/progress', 'PUT', a, { checkpoint: { ...checkpoint, charIndex: -1 }, revision: 1 })).status, 400);
  assert.equal((await call('/api/story/progress', 'PUT', a, { checkpoint, revision: 1 })).data.progress.revision, 2);
  assert.match(storySegment(0).text, /^[a-z0-9 ]+$/);
  assert.match(makePassage({ targetWords: 85 }), /^[a-z0-9 ]+$/);
  const legacy = { ...checkpoint, version: 1, segment: 0, charIndex: 'At midnight, '.length };
  const upgraded = upgradeCheckpoint(legacy);
  assert.equal(upgraded.version, 2);
  assert.equal(upgraded.charIndex, 'at midnight '.length);
  assert.ok(validCheckpoint(upgraded));
  assert.equal(storySegment(100).text, storySegment(100).text);
  assert.ok(makePassage({ targetWords: 85 }).split(/\s+/).length >= 85);
  const engine = new TypingEngine();
  engine.reset(storySegment(0).text);
  engine.nextPassage = () => storySegment(1).text;
  engine.setActive(true);
  for (const key of storySegment(0).text) engine.processKey(key, 1000);
  assert.equal(engine.getCurrentSentence(), storySegment(1).text);
  const store = new StoryStore(server.authStore);
  const userId = (await server.authStore.verifyToken(a)).id;
  const session = store.startRanked(userId);
  assert.equal(await store.finishRanked('other-user', session.id, 'The'), null);
  assert.equal(await store.finishRanked(userId, session.id, 'The'), null);
  store.sessions.get(session.id).started -= 61000;
  assert.equal(await store.finishRanked(userId, session.id, 'wrong'), null);
  assert.equal(session.text, rankedText());
  assert.equal((await store.finishRanked(userId, session.id, rankedText().slice(0, 11))).wpm, 2.2);
  assert.equal(await store.finishRanked(userId, session.id, rankedText().slice(0, 11)), null);
  assert.equal((await store.leaderboard())[0].name, 'Alpha');
  console.log('PASS: story isolation, revision conflicts, checkpoints, passage selection, continuation and ranked validation');
} finally {
  await server.close();
  fs.rmSync(dir, { recursive: true, force: true });
}
