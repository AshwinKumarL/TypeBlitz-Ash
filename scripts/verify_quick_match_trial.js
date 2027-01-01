import assert from 'node:assert/strict';
import * as THREE from 'three';
import { RoomManager } from '../server/roomManager.js';
import { VehicleController } from '../src/car.js';
import { makeQuickMatchTimeTrialPassage } from '../shared/passageLibrary.js';
import { RACE_DISTANCE_M, raceSpeedForWpm } from '../shared/raceDrive.js';

const passage = makeQuickMatchTimeTrialPassage();
const messages = [];
const socket = () => ({ readyState: 1, send(raw) { messages.push(JSON.parse(raw)); } });
const a = socket(), b = socket();
const racers = [
  { id: 'slow', ws: a, charIndex: 0, z: 0, finished: false },
  { id: 'fast', ws: b, charIndex: 0, z: 0, finished: false },
];
const room = { id: 'race', status: 'COUNTDOWN', passage, racers };
const manager = new RoomManager({ roomCleanupDelayMs: 1 });
manager.rooms.set(room.id, room);
manager.clientToRoom.set(a, room.id);
manager.clientToRoom.set(b, room.id);
const realNow = Date.now, start = realNow();
let now = start;
Date.now = () => now;
const send = (ws, chars, z) => manager.updatePlayerState(ws, { typedText: passage.slice(0, chars), z, speed: 30 });
try {
  manager._startRace(room);
  now = start + 1000;
  send(b, 5, RACE_DISTANCE_M);
  assert.ok(racers[1].z < 100 && !racers[1].finished, 'A spoofed position cannot jump to the line');
  for (let second = 2; second <= 70; second++) {
    now = start + second * 1000;
    send(a, second * 3, second * 20);
    send(b, second * 5, second * 33);
  }
  assert.equal(racers[1].z, RACE_DISTANCE_M);
  assert.ok(racers[1].finished && racers[1].finishTime <= 62, 'First to 2 km finishes with its own time');
  assert.equal(room.status, 'RACING', 'The others keep racing');
  for (let second = 71; second <= 101; second++) {
    now = start + second * 1000;
    send(a, second * 3, second * 20);
  }
  await new Promise(resolve => setTimeout(resolve, 80));
  const end = messages.find(m => m.type === 'MATCH_END');
  assert.ok(end);
  assert.equal(end.reason, 'completed');
  assert.deepEqual(end.standings.map(r => [r.id, r.rank]), [['fast', 1], ['slow', 2]]);
} finally {
  Date.now = realNow;
  clearInterval(room.tickTimer);
}

// Typing drives the car: it builds speed, coasts slowly, and brakes smoothly.
assert.ok(raceSpeedForWpm(80) / raceSpeedForWpm(40) > 2, 'Faster typing covers more road per word');
const car = new VehicleController(new THREE.Scene());
car.raceMode = true;
car.reset();
for (let i = 0; i < 600; i++) { car.updateTargetSpeed(60); car.step(1 / 60); }
const cruise = car.speed;
assert.ok(Math.abs(cruise - raceSpeedForWpm(60)) < 0.5);
for (let i = 0; i < 120; i++) { car.updateTargetSpeed(0); car.step(1 / 60); }
assert.ok(car.speed > cruise * 0.7, 'Two seconds without typing only slows the car a little');
for (let i = 0; i < 1800; i++) { car.updateTargetSpeed(0); car.step(1 / 60); }
assert.equal(car.speed, 0, 'Car eventually comes to rest');
console.log('2 km Quick Match finish order, spoofing limit and driving checks passed.');
