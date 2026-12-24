import { makeQuickMatchPassage } from '../shared/passageLibrary.js';
import assert from 'node:assert/strict';
import { RoomManager } from '../server/roomManager.js';
const manager = new RoomManager({ roomCleanupDelayMs: 1 });
assert.equal(manager._raceTimeLimit({}), 60);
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
room.raceStartMs -= 60000;
// Keep one unfinished human so the time limit determines the result.
room.racers.push({ isSimulated: false, ws: null, speed: 0, z: 0, finished: false });
const finished = await result;
assert.equal(finished.reason, 'timeout');
assert.ok(finished.elapsed >= 60 && finished.elapsed < 61);
console.log('Quick Match 60-second limit and private-room isolation passed.');

for (let i = 0; i < 100; i++) {
  const passage = makeQuickMatchPassage();
  assert.match(passage, /^[a-z0-9 ]+$/);
  const words = passage.split(' ').length;
  assert.ok(words >= 25 && words <= 32, 'Public passage should be beginner friendly');
}
