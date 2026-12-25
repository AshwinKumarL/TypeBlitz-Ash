import assert from 'node:assert/strict';
import { stepBotTypingRate, adaptiveBotTarget } from '../shared/adaptiveBotPace.js';
import { stepRemoteMotion } from '../shared/remoteMotion.js';

for (const fps of [30, 60, 144]) {
  const dt = 1 / fps, bot = { typingRate: 0 }, remote = { z: 0, targetZ: 0, speed: 0, targetSpeed: 0, snapshotAge: 0 };
  let previousRate = 0, previousZ = 0, serverZ = 0, serverSpeed = 0, nextSnapshot = 0;
  let peak = 0, pausedRate = 0;
  for (let frame = 0; frame < fps * 16; frame++) {
    const t = frame * dt;
    const target = t < 5 ? 7 : t < 11 ? 0.8 : 9;
    bot.typingRate = stepBotTypingRate(bot.typingRate, target, dt);
    assert.ok(bot.typingRate >= Math.min(previousRate, target) - 1e-9 && bot.typingRate <= Math.max(previousRate, target) + 1e-9, 'Develop throttle approaches its target without overshoot');
    previousRate = bot.typingRate;
    if (t < 5) peak = bot.typingRate;
    if (t > 10.8 && t < 10.9) pausedRate = bot.typingRate;
    serverSpeed = bot.typingRate * 3;
    serverZ += serverSpeed * dt;
    if (t >= nextSnapshot) {
      remote.targetZ = serverZ;
      remote.targetSpeed = serverSpeed;
      remote.snapshotAge = 0;
      nextSnapshot += 0.05;
    }
    const oldSpeed = remote.speed;
    stepRemoteMotion(remote, dt);
    assert.ok(remote.z >= previousZ, 'Remote cars never reverse');
    assert.ok(remote.speed - oldSpeed <= 12 * dt + 1e-9 && oldSpeed - remote.speed <= 8 * dt + 1e-9);
    previousZ = remote.z;
  }
  assert.ok(pausedRate > 0 && pausedRate < peak / 2, 'Pause slows the bot');
  assert.ok(bot.typingRate > pausedRate * 2, 'Bot accelerates again');
  assert.ok(Math.abs(remote.z - serverZ) < 5, 'Rendered car stays near server position');
}
assert.ok(adaptiveBotTarget({ pace: 0, leaderProgress: 10, botProgress: 10 }) > 0);
console.log('Smooth acceleration, braking, restart and remote motion checks passed at 30/60/144 fps.');
