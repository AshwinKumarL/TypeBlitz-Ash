import assert from 'node:assert/strict';
import { createDriver, stepDriver, stepDrive } from '../shared/raceDrive.js';

for (const fps of [30, 60, 144]) {
  const dt = 1 / fps;
  const player = { speed: 0, z: 0 };
  const bots = Array.from({ length: 3 }, (_, i) => ({
    ...createDriver(), phase: 2 * i, frequency: 0.5 + i * 0.1, mistakeIn: 7 + i, boostIn: 10 + i,
  }));
  let worstGap = 0;
  for (let i = 0; i < 65 * fps; i++) {
    const t = i * dt;
    const target = t < 14 ? 52 : t < 20 ? 8 : t < 26 ? 46 : 0;
    player.z += stepDrive(player, target, dt);
    for (const bot of bots) {
      const before = bot.distance;
      stepDriver(bot, dt, t, 60, player);
      assert.ok(bot.distance >= before);
      worstGap = Math.max(worstGap, Math.abs(bot.distance - player.z));
    }
  }
  assert.ok(worstGap < 5, 'Maximum gap ' + worstGap);
  assert.ok(bots.every(bot => bot.speed < 0.1));
  console.log(fps + ' fps, maximum gap ' + worstGap.toFixed(2) + ' m');
}
