import { makeQuickMatchPassage, QUICK_MATCH_WORD_COUNT } from '../shared/passageLibrary.js';
import assert from 'node:assert/strict';
import { RoomManager } from '../server/roomManager.js';
const manager = new RoomManager({ roomCleanupDelayMs: 1 });
assert.equal(manager._raceTimeLimit({}), 240);
assert.equal(manager._raceTimeLimit({ privateCode: 'FRIENDS' }), 360);
assert.equal(new RoomManager({ raceTimeoutSec: 2 })._raceTimeLimit({}), 2);
const room = { id: 'test', status: 'COUNTDOWN', racers: [], passage: 'test' };
manager.rooms.set(room.id, room);
const result = new Promise(resolve => {
  manager._finishRoom = async (r, elapsed, reason) => {
    clearInterval(r.tickTimer);
    resolve({ elapsed, reason });
  };
});
manager._startRace(room);
room.raceStartMs -= 240000;
// Keep one unfinished human so the time limit determines the result.
room.racers.push({ isSimulated: false, ws: null, speed: 0, z: 0, finished: false });
const finished = await result;
assert.equal(finished.reason, 'timeout');
assert.ok(finished.elapsed >= 240 && finished.elapsed < 241);
console.log('Quick Match 4-minute safety limit and private-room isolation passed.');

for (const selection of [0, 0.25, 0.5, 0.75]) {
  const passage = makeQuickMatchPassage(() => selection);
  assert.match(passage, /^[a-z0-9 ]+$/);
  const words = passage.split(' ').length;
  assert.equal(words, QUICK_MATCH_WORD_COUNT, 'Quick Match must contain exactly 60 words');
}
