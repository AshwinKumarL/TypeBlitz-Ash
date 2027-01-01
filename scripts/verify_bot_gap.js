import assert from 'node:assert/strict';
import * as THREE from 'three';
import { VehicleController } from '../src/car.js';
import { TypingEngine } from '../src/typingEngine.js';
import * as wpm from '../src/wpmCalculator.js';
import { generateRandomPassage } from '../shared/raceConfig.js';
import { createDriver, stepDriver, stepDrive, RACE_DISTANCE_M } from '../shared/raceDrive.js';

const WpmCalculator = Object.values(wpm).find(value => value.prototype?.getLiveWpm);

// Repeatable random numbers, so a failure here is a real change in how rivals drive.
let seed = 7;
Math.random = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
};

// Rivals tail a moving player, then race on without them when they stop.
const STOP_AT = 25;
for (const fps of [30, 60, 144]) {
  const dt = 1 / fps;
  for (let run = 0; run < 10; run++) {
    const player = { speed: 0, z: 0 };
    const bots = Array.from({ length: 3 }, createDriver);
    const speeds = bots.map(() => []);
    let gap = 0, slowest = Infinity;
    for (let i = 0; i < 200 * fps && bots.some(bot => bot.distance < RACE_DISTANCE_M); i++) {
      const t = i * dt;
      player.z += stepDrive(player, t < STOP_AT ? 33 + 3 * Math.sin(t) : 0, dt);
      bots.forEach((bot, n) => {
        if (bot.distance >= RACE_DISTANCE_M) return;
        const before = bot.distance;
        stepDriver(bot, dt, t, 60, player);
        assert.ok(bot.distance >= before, 'Rivals never roll backwards');
        if (t > 6) slowest = Math.min(slowest, bot.speed);
        if (t > 12 && t < STOP_AT) {
          gap = Math.max(gap, Math.abs(bot.distance - player.z));
          speeds[n].push(bot.speed);
        }
      });
    }
    assert.ok(gap < 90, `Rivals stay close to a moving player, got ${gap.toFixed(1)} m`);
    assert.ok(slowest > 4, `Rivals never stop, slowest ${slowest.toFixed(1)} m/s`);
    assert.ok(speeds.every(s => Math.max(...s) - Math.min(...s) > 2), 'Each rival changes speed');
    assert.ok(bots.every(bot => bot.distance >= RACE_DISTANCE_M), 'Rivals finish without the player');
  }
  console.log(`${fps} fps: rivals tail the player, and race on when they stop.`);
}

// Share of races a simulated typist wins, using the game's own typing, speed and car code.
function winShare(typingWpm, typoChance) {
  const RACES = 200, dt = 1 / 30;
  let wins = 0;
  for (let race = 0; race < RACES; race++) {
    const engine = new TypingEngine(generateRandomPassage(900));
    engine.isRaceMode = true;
    engine.setActive(true);
    const calc = new WpmCalculator();
    calc.reset();
    calc.start(0);
    const car = new VehicleController(new THREE.Object3D());
    car.raceMode = true;
    car.reset(0);
    engine.onCorrectKey = (key, index, now) => calc.recordKeystroke(true, now);
    engine.onIncorrectKey = (expected, key, index, now) => {
      calc.recordKeystroke(false, now);
      car.applyMistakePenalty();
    };
    engine.onBoostTriggered = boost => car.applyBoost(boost.durationSec, boost.speedBonus);
    const bots = Array.from({ length: 3 }, createDriver);
    let nextKey = 1, form = 1;
    for (let i = 1; car.position.z < RACE_DISTANCE_M && bots.every(bot => bot.distance < RACE_DISTANCE_M); i++) {
      const t = i * dt;
      if (i % 120 === 0) form = 0.9 + Math.random() * 0.2;
      while (nextKey <= t) {
        const key = engine.getExpectedChar();
        assert.ok(key, 'The passage lasts the whole race');
        engine.processKey(Math.random() < typoChance ? '#' : key, nextKey * 1000);
        nextKey += 12 / (typingWpm * form) * (0.6 + Math.random() * 0.8);
      }
      car.updateTargetSpeed(calc.getLiveWpm(t * 1000), calc.getAccuracy());
      car.step(dt);
      for (const bot of bots) stepDriver(bot, dt, t, 0, { z: car.position.z, speed: car.speed });
    }
    if (car.position.z >= RACE_DISTANCE_M) wins++;
  }
  return Math.round(wins / RACES * 100);
}

// Good typists get a contest, casual ones usually win, and poor ones have a real chance.
for (const [who, typingWpm, typoChance, least, most] of [
  ['60 WPM', 60, 0.02, 35, 75],
  ['25 WPM', 25, 0.02, 60, 92],
  ['25 WPM with many typos', 25, 0.08, 45, 85],
  ['15 WPM with many typos', 15, 0.08, 30, 75],
]) {
  const share = winShare(typingWpm, typoChance);
  console.log(`${who}: wins ${share}% of races.`);
  assert.ok(share >= least && share <= most, `${who} wins ${share}%, expected ${least} to ${most}%`);
}
