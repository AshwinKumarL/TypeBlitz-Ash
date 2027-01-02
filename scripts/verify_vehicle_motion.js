import assert from 'node:assert/strict';
import { stepVelocity } from '../shared/vehicleMotion.js';

for (const fps of [30, 60, 144]) {
  const dt = 1 / fps;
  const car = { speed: 0, longitudinalAcceleration: 0, z: 0 };
  let lastSpeed = 0;
  for (let i = 0; i < fps * 8; i++) {
    const target = i < fps * 3 ? 25 : i < fps * 6 ? 0 : 15;
    car.z += stepVelocity(car, target, dt);
    assert.ok(car.z >= 0 && car.speed >= 0);
    assert.ok(car.speed - lastSpeed <= 14 * dt + 1e-8);
    assert.ok(lastSpeed - car.speed <= 10 * dt + 1e-8);
    if (i === fps * 6 - 1) assert.ok(car.speed < 0.1, 'Coasts to rest');
    lastSpeed = car.speed;
  }
}
console.log('Vehicle motion checks passed at 30/60/144 fps.');
