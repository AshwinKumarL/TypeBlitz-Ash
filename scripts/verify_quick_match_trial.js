import assert from 'node:assert/strict';
import * as THREE from 'three';
import { RoomManager } from '../server/roomManager.js';
import { VehicleController } from '../src/car.js';
import { makeQuickMatchTimeTrialPassage } from '../shared/passageLibrary.js';
import { quickMatchDistance } from '../shared/adaptiveBotPace.js';

const passage = makeQuickMatchTimeTrialPassage();
assert.ok(passage.length > 28 * 60 + 15, 'Passage covers the maximum validated pace');
const messages = [];
const socket = () => ({ readyState: 1, send(raw) { messages.push(JSON.parse(raw)); } });
const a = socket(), b = socket();
const racers = [
  { id: 'slow', ws: a, charIndex: 0, z: 0, finished: false },
  { id: 'fast', ws: b, charIndex: 0, z: 0, finished: false }
];
const room = { id: 'trial', status: 'COUNTDOWN', timedQuickMatch: true, passage, racers };
const manager = new RoomManager({ roomCleanupDelayMs: 1 });
manager.rooms.set(room.id, room);
manager.clientToRoom.set(a, room.id);
manager.clientToRoom.set(b, room.id);
const realNow = Date.now, start = realNow();
let now = start;
Date.now = () => now;
try {
  manager._startRace(room);
  now = start + 10000;
  manager.updatePlayerState(a, { typedText: passage.slice(0, 30) });
  manager.updatePlayerState(b, { typedText: passage.slice(0, 60) });
  assert.equal(racers[1].z, quickMatchDistance(60));
  assert.equal(room.status, 'RACING');
  now = start + 59999;
  manager.updatePlayerState(a, { typedText: passage.slice(0, 31) });
  assert.equal(room.status, 'RACING');
  now = start + 60000;
  manager.updatePlayerState(a, { typedText: passage.slice(0, 100) });
  assert.equal(racers[0].charIndex, 31, 'Late input is rejected');
  await new Promise(resolve => setTimeout(resolve, 80));
  const end = messages.find(m => m.type === 'MATCH_END');
  assert.ok(end);
  assert.equal(end.elapsedSec, 60);
  assert.equal(end.reason, 'completed');
  assert.deepEqual(end.standings.map(r => [r.id, r.rank]), [['fast', 1], ['slow', 2]]);
} finally {
  Date.now = realNow;
  clearInterval(room.tickTimer);
}

const car = new VehicleController(new THREE.Scene());
car.reset();
for (let i=0; i<240; i++) { car.updateTargetSpeed(60); car.step(1/60); }
const speed = car.speed, position = car.position.z, index = Math.floor(239 * 8/60);
assert.ok(speed > 5);
for (let i=0; i<6; i++) { car.updateTargetSpeed(0); car.step(1/60); }
assert.ok(car.speed > 0 && car.position.z > position, 'Car coasts after input stops');
for (let i=0; i<900; i++) { car.updateTargetSpeed(0); car.step(1/60); }
assert.equal(car.speed, 0, 'Car eventually comes to rest');
console.log('Timed Quick Match ranking, deadline and coasting checks passed.');
