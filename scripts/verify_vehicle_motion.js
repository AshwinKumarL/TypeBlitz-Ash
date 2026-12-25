import assert from 'node:assert/strict';
import { stepVelocity, stepRouteMotion } from '../shared/vehicleMotion.js';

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
  const route = {};
  let lastDistance = 0;
  for (let i = 0; i < fps * 12; i++) {
    const time = i / fps;
    const target = Math.floor(Math.min(time, 4) / 0.12) * 3.5;
    const distance = stepRouteMotion(route, target, dt);
    assert.ok(distance >= lastDistance - 1e-8, 'Route never reverses');
    assert.ok(distance <= target + 1.50001, 'Route stays near typed progress');
    if (time > 10) assert.ok(route.speed < 0.1, 'Route settles after typing stops');
    lastDistance = distance;
  }
  stepRouteMotion(route, 1750, dt);
  for (let i = 0; i < fps * 60; i++) stepRouteMotion(route, 1750, dt);
  assert.ok(Math.abs(route.distance - 1750) < 0.01, 'Finish reaches the line');
}
console.log('Vehicle and Snow World motion checks passed at 30/60/144 fps.');
