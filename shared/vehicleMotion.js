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
