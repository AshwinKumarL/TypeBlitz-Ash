/** Bounded acceleration with a jerk limit, integrated using average velocity. */
export function stepVelocity(state, target, dt, {
  acceleration = 14, braking = 10, jerk = 60
} = {}) {
  if (!Number.isFinite(dt) || dt <= 0) return 0;
  target = Math.max(0, Number.isFinite(target) ? target : 0);
  const speed = Math.max(0, state.speed || 0);
  const previous = state.longitudinalAcceleration || 0;
  const desired = target === 0 && speed > 0
    ? -Math.min(braking, Math.max(2.5, speed * 3.5))
    : Math.max(-braking, Math.min(acceleration, (target - speed) * 3.5));
  const accel = previous + Math.max(-jerk * dt, Math.min(jerk * dt, desired - previous));
  let next = Math.max(0, speed + accel * dt);
  if ((target - speed) * (target - next) <= 0) {
    next = target;
    state.longitudinalAcceleration = 0;
  } else state.longitudinalAcceleration = accel;
  state.speed = next;
  return (speed + next) * 0.5 * dt;
}

/** Follow discrete passage progress without stepping the scenery per key. */
export function stepRouteMotion(state, target, dt, limit = 1750, maxSpeed = 65) {
  target = Math.max(0, Math.min(limit, target));
  if (!state.initialized) {
    Object.assign(state, { initialized: true, distance: target, speed: 0,
      targetSpeed: 0, lastTarget: target, longitudinalAcceleration: 0 });
    return target;
  }
  if (!Number.isFinite(dt) || dt <= 0) return state.distance;
  const sample = Math.max(0, (target - state.lastTarget) / dt);
  state.lastTarget = target;
  state.targetSpeed += (Math.min(maxSpeed + 5, sample) - state.targetSpeed) * (1 - Math.exp(-dt / 0.3));
  const gap = target - state.distance;
  const desired = Math.max(0, Math.min(maxSpeed, state.targetSpeed + gap * 2.2));
  const advance = stepVelocity(state, desired, dt, { acceleration: 16, braking: 13, jerk: 65 });
  // A small allowance between keystrokes avoids visible stop/start motion.
  const ceiling = target >= limit ? limit : Math.min(limit, target + 1.5);
  state.distance = Math.min(ceiling, state.distance + advance);
  if (state.distance >= limit - 0.001) {
    state.distance = limit;
    state.speed = 0;
    state.longitudinalAcceleration = 0;
  }
  return state.distance;
}
