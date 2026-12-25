import { BotManager } from '../src/bots.js';
import { adaptiveBotTarget, racePositionForProgress, smoothRacePosition, selectLeadingHuman } from '../shared/adaptiveBotPace.js';
import assert from 'node:assert/strict';
import { createSimulatedRacer, stepSimulatedRacer, updateHumanTypingPace } from '../server/botSimulator.js';
import { RoomManager } from '../server/roomManager.js';


const humanA = { id: 'a', ws: {}, charIndex: 20 };
const humanB = { id: 'b', ws: {}, charIndex: 35 };
const leadingBot = { id: 'bot', ws: {}, isSimulated: true, charIndex: 90 };
assert.equal(selectLeadingHuman([leadingBot, humanA, humanB]), humanB);
assert.equal(selectLeadingHuman([leadingBot, { ...humanB, ws: null }, humanA]), humanA);
assert.equal(selectLeadingHuman([leadingBot, { ...humanA, finished: true }]), null);
assert.equal(racePositionForProgress(50, 100, 1250), 625);
assert.equal(racePositionForProgress(200, 100, 1250), 1250);
assert.equal(racePositionForProgress(0, 0, 1250), 0);
assert.ok(smoothRacePosition(0, 625, 0.05) > 0 && smoothRacePosition(0, 625, 0.05) < 625);

// Exercise acceleration, player stopping (bots KEEP racing!), and restarting.
const movingHuman = { charIndex: 0 };
const follower = createSimulatedRacer('follower', 1, new Set());
Object.assign(follower, { skillMultiplier: 1, leadOffset: 0, variationPhase: 0,
  mistakeCooldown: Infinity, boostCooldown: Infinity });
for (let tick = 1; tick <= 100; tick++) {
  movingHuman.charIndex = Math.floor(tick * 0.4);
  updateHumanTypingPace(movingHuman, 0.05);
  stepSimulatedRacer(follower, 0.05, tick * 0.05, movingHuman, 1000);
}
assert.ok(follower.typingRate > 4, 'Follower accelerates with the human');
const progressAtStop = follower.typedProgress;
for (let tick = 101; tick <= 150; tick++) {
  updateHumanTypingPace(movingHuman, 0.05);
  stepSimulatedRacer(follower, 0.05, tick * 0.05, movingHuman, 1000);
}
assert.ok(follower.typingRate >= 2.0, 'Follower keeps racing independently when the human stops');
assert.ok(follower.typedProgress > progressAtStop + 4, 'Follower keeps advancing down the track while human is idle');
for (let tick = 151; tick <= 200; tick++) {
  movingHuman.charIndex = 40 + Math.floor((tick - 150) * 0.4);
  updateHumanTypingPace(movingHuman, 0.05);
  stepSimulatedRacer(follower, 0.05, tick * 0.05, movingHuman, 1000);
}
assert.ok(follower.typingRate > 4, 'Follower resumes adaptive pacing with the human');
assert.equal(follower.z, racePositionForProgress(follower.typedProgress, 1000, 1250));

assert.ok(adaptiveBotTarget({ pace: 0, leaderProgress: 100, botProgress: 0 }) > 2.0, 'Bots keep cruising even when pace is 0');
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
  assert.ok(fast.bots[i].charIndex > slow.bots[i].charIndex * 1.3, 'Fast human drives faster adaptive bots');
  assert.ok(slow.bots[i].typingRate >= 2.0, 'Bots keep racing independently even after a slow human stops');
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
  await new Promise(resolve => setTimeout(resolve, 1000));
  assert.ok(bot.charIndex > 0, 'Bots launch and race even before the human starts typing');
  const start = Date.now();
  const typing = setInterval(() => { human.charIndex = Math.floor((Date.now() - start) / 100); }, 50);
  try { await new Promise(resolve => setTimeout(resolve, 1600)); }
  finally { clearInterval(typing); }
  assert.ok(bot.charIndex > 0, 'Live race loop advances adaptive bots');
  assert.ok(bot.charIndex < 40, 'Bot keeps a reasonable competitive pace');
} finally { clearInterval(room.tickTimer); }
console.log('Adaptive bot pacing and live race loop checks passed.');

// Solo uses independent cruise when stopped and resets between races.
const soloBot = { mesh: { userData: {}, position: { x: 0, y: 0, z: 0, set(x,y,z) { Object.assign(this,{x,y,z}); } }, rotation: { set() {} } },
  laneX: 0, wheelRadius: 1, wheelSpin: 0, acceleration: 9, leadOffset: 0,
  variationAmp: 1, variationFreq: 1, variationPhase: 0, skillMultiplier: 1,
  boostCooldown: Infinity, mistakeCooldown: Infinity };
const solo = Object.create(BotManager.prototype);
solo.bots = [soloBot];
const soloHuman = { charIndex: 0 };
for (let i=1;i<=100;i++) {
  soloHuman.charIndex = Math.floor(i*0.4);
  updateHumanTypingPace(soloHuman, 0.05);
  solo.update(0.05,i*0.05,true,0,0,0,null,soloHuman,1000);
}
assert.ok(soloBot.typedProgress > 20);
const soloProgressAtStop = soloBot.typedProgress;
for (let i=101;i<=170;i++) {
  updateHumanTypingPace(soloHuman,0.05);
  solo.update(0.05,i*0.05,true,0,0,0,null,soloHuman,1000);
}
assert.ok(soloBot.typingRate >= 2.0, 'Solo bot keeps cruising when the player stops');
assert.ok(soloBot.typedProgress > soloProgressAtStop + 6, 'Solo bot keeps moving down the track when the player stops');
solo.reset();
assert.equal(soloBot.typedProgress,0,'Restart clears bot progress');
