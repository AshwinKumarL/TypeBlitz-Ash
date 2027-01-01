import { selectLeadingHuman } from '../shared/adaptiveBotPace.js';
import assert from 'node:assert/strict';
import { BotManager } from '../src/bots.js';
import { createSimulatedRacer } from '../server/botSimulator.js';
import { RoomManager } from '../server/roomManager.js';

const humanA = { id: 'a', ws: {}, charIndex: 20 };
const humanB = { id: 'b', ws: {}, charIndex: 35 };
const leadingBot = { id: 'bot', ws: {}, isSimulated: true, charIndex: 90 };
assert.equal(selectLeadingHuman([leadingBot, humanA, humanB]), humanB);
assert.equal(selectLeadingHuman([leadingBot, { ...humanB, ws: null }, humanA]), humanA);
assert.equal(selectLeadingHuman([leadingBot, { ...humanA, finished: true }]), null);
// Exercise the actual race loop with a connected human and a simulated seat.
const manager = new RoomManager({ raceTimeoutSec: 60 });
const ws = { readyState: 1, send() {} };
const human = { id: 'human', ws, charIndex: 0, finished: false };
const bot = createSimulatedRacer('bot', 1, new Set());
Object.assign(bot, { skillMultiplier: 1, leadOffset: 0, mistakeCooldown: Infinity, boostCooldown: Infinity });
const room = { id: 'test', status: 'COUNTDOWN', passage: 'a'.repeat(1000), racers: [human, bot] };
manager.rooms.set(room.id, room);
try {
  manager._startRace(room);
  await new Promise(resolve => setTimeout(resolve, 5000));
  assert.ok(bot.z > 0 && bot.charIndex > 0, 'Rivals launch and race even before the human types');
} finally { clearInterval(room.tickTimer); }
console.log('Rival pacing and live race loop checks passed.');

// Solo rivals keep driving without the player, and restart cleanly.
const soloBot = { mesh: { userData: {}, position: { x: 0, y: 0, z: 0, set(x,y,z) { Object.assign(this,{x,y,z}); } }, rotation: { set() {} } },
  laneX: 0, wheelRadius: 1, wheelSpin: 0 };
const solo = Object.create(BotManager.prototype);
solo.bots = [soloBot];
for (let i = 1; i <= 200; i++) solo.update(0.05, i * 0.05, true, 0);
assert.ok(soloBot.mesh.position.z > 30 && soloBot.speed > 5);
solo.reset();
assert.equal(soloBot.mesh.position.z, 0, 'Restart puts rivals back on the line');
