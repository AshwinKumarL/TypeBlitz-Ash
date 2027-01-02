import assert from 'node:assert/strict';
import { stepRemoteMotion } from '../shared/remoteMotion.js';

for (const fps of [30, 60, 144]) {
  const dt = 1 / fps, remote = { z: 0, targetZ: 0, speed: 0, targetSpeed: 0, snapshotAge: 0 };
  let previousZ = 0, serverZ = 0, nextSnapshot = 0;
  for (let frame = 0; frame < fps * 16; frame++) {
    const t = frame * dt;
    const serverSpeed = Math.min(30, t * 6) * (t > 11 ? 0.5 : 1);
    serverZ += serverSpeed * dt;
    if (t >= nextSnapshot) {
      Object.assign(remote, { targetZ: serverZ, targetSpeed: serverSpeed, snapshotAge: 0 });
      nextSnapshot += 0.05;
    }
    const oldSpeed = remote.speed;
    stepRemoteMotion(remote, dt);
    assert.ok(remote.z >= previousZ, 'Remote cars never reverse');
    assert.ok(remote.speed - oldSpeed <= 12 * dt + 1e-9 && oldSpeed - remote.speed <= 8 * dt + 1e-9);
    previousZ = remote.z;
  }
  assert.ok(Math.abs(remote.z - serverZ) < 20, 'Rendered car stays near server position');
}
console.log('Remote car motion checks passed at 30/60/144 fps.');
