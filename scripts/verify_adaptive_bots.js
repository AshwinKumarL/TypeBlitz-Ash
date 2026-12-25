import assert from 'node:assert/strict';
import { createSimulatedRacer, stepSimulatedRacer } from '../server/botSimulator.js';
import { stepRaceBot } from '../server/botRaceAdapter.js';
import { stepHumanChase } from '../shared/adaptiveBotPace.js';
import { stepVelocity } from '../shared/vehicleMotion.js';
import { FINISH_LINE_Z } from '../shared/raceConfig.js';

for (const fps of [20, 30, 60, 144]) {
  const dt = 1 / fps, human = { speed: 0, longitudinalAcceleration: 0, z: 0 };
  const bots = [-1.5, 0, 1.5].map(leadOffset => Object.assign(
    createSimulatedRacer('bot', 1, new Set()), {
      leadOffset, mistakeCooldown: Infinity, boostCooldown: Infinity
    }));
  let stoppingSpeed = 0, restingSpeed = 0;
  for (let i = 0; i < fps * 22; i++) {
    const t = i * dt;
    const target = t < 5 ? 24 : t < 13 ? 0 : t < 18 ? 35 : 5;
    human.z += stepVelocity(human, target, dt);
    for (const bot of bots) {
      const oldZ = bot.z, oldSpeed = bot.speed;
      stepRaceBot(bot, dt, t, human, 100000, true);
      assert.ok(bot.z >= oldZ - 1e-8, 'No reverse motion');
      assert.ok(Math.abs(bot.z - human.z) <= 5 + 1e-8, 'Five metre window');
      assert.ok(bot.speed - oldSpeed <= Math.max(10, bot.acceleration) * dt + 1e-8);
      assert.ok(oldSpeed - bot.speed <= 13 * dt + 1e-8, 'Gradual braking');
      if (t >= 5 && t < 5 + dt) stoppingSpeed = bot.speed;
      if (t >= 12 && t < 12 + dt) restingSpeed = Math.max(restingSpeed, bot.speed);
    }
  }
  assert.ok(stoppingSpeed > 5 && restingSpeed < 1, 'Coasts to rest and restarts');
}
const ahead = { speed: 12, motionZ: 103 }, behind = { speed: 12, motionZ: 97 };
stepHumanChase(ahead, { humanZ: 100, humanSpeed: 12 }, 0.05);
stepHumanChase(behind, { humanZ: 100, humanSpeed: 12 }, 0.05);
assert.ok(ahead.targetSpeed < behind.targetSpeed);
const finish = createSimulatedRacer('finish', 1, new Set());
Object.assign(finish, { z: FINISH_LINE_Z - 0.1, speed: 20, leadOffset: 1,
  mistakeCooldown: Infinity, boostCooldown: Infinity });
stepRaceBot(finish, 0.1, 50, { z: FINISH_LINE_Z, speed: 20 }, 1000, false);
assert.ok(finish.finished && finish.finishTime === 50);
const timed = createSimulatedRacer('timed', 1, new Set());
Object.assign(timed, { z: 1249, speed: 20, mistakeCooldown: Infinity, boostCooldown: Infinity });
stepRaceBot(timed, 0.1, 50, { z: 1250, speed: 20 }, 10000, true);
assert.ok(timed.z > 1250 && !timed.finished);
console.log('Adaptive pursuit, five-metre bounds, smooth braking and race protocol passed.');
