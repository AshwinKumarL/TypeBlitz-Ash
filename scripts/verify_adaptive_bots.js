import { adaptiveBotTarget } from '../shared/adaptiveBotPace.js';
import assert from 'node:assert/strict';
import { createSimulatedRacer, stepSimulatedRacer, updateHumanTypingPace } from '../server/botSimulator.js';
import { RoomManager } from '../server/roomManager.js';

assert.equal(adaptiveBotTarget({ pace: 0, leaderProgress: 100, botProgress: 0 }), 0);
assert.ok(adaptiveBotTarget({ pace: 5, leaderProgress: 100, botProgress: 90 }) > adaptiveBotTarget({ pace: 5, leaderProgress: 100, botProgress: 110 }));

function simulate(charsPerSecond, seconds = 30, length = 100000) {
  const human = { charIndex: 0 };
  const bots = [0, 1, 2].map(i => {
    const bot = createSimulatedRacer('bot-' + i, i, new Set());
    Object.assign(bot, { skillMultiplier: 1, leadOffset: 0, variationPhase: 0,
      mistakeCooldown: Infinity, boostCooldown: Infinity });
    return bot;
  });
  for (let tick = 1; tick <= seconds * 20; tick++) {
    const t = tick / 20;
    human.charIndex = Math.floor(Math.min(t, 15) * charsPerSecond);
    updateHumanTypingPace(human, 0.05);
    for (const bot of bots) stepSimulatedRacer(bot, 0.05, t, human, length);
  }
  return { human, bots };
}
const slow = simulate(2), fast = simulate(8);
for (let i = 0; i < 3; i++) {
  assert.ok(fast.bots[i].charIndex > slow.bots[i].charIndex * 3);
  assert.ok(slow.bots[i].typingRate < 0.1, 'Bots should slow when typing stops');
  assert.equal(slow.bots[i].finished, false);
}
const short = simulate(8, 10, 20);
assert.ok(short.bots.every(bot => bot.finished && bot.charIndex === 20));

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
  await new Promise(resolve => setTimeout(resolve, 600));
  assert.equal(bot.charIndex, 0, 'No typing means no automatic racing');
  const start = Date.now();
  const typing = setInterval(() => { human.charIndex = Math.floor((Date.now() - start) / 100); }, 50);
  try { await new Promise(resolve => setTimeout(resolve, 1600)); }
  finally { clearInterval(typing); }
  assert.ok(bot.charIndex > 0, 'Live race loop advances adaptive bots');
  assert.ok(bot.charIndex < 30, 'Bot follows the human pace');
} finally { clearInterval(room.tickTimer); }
console.log('Adaptive bot pacing and live race loop checks passed.');
