// Predict between snapshots and reconcile with bounded acceleration.
export function stepRemoteMotion(state, dt) {
  if (!Number.isFinite(dt) || dt <= 0) return;
  state.snapshotAge = (state.snapshotAge || 0) + dt;
  const age = state.snapshotAge;
  const reportedSpeed = Math.max(0, state.targetSpeed || 0);
  const predicted = state.targetZ + reportedSpeed * Math.min(age, 0.15);
  const error = predicted - state.z;
  const desiredSpeed = age > 0.5 ? 0 : Math.max(0, reportedSpeed + Math.max(-8, Math.min(8, error * 3)));
  const speed = state.speed || 0;
  state.speed = speed + Math.max(-8 * dt, Math.min(12 * dt, desiredSpeed - speed));
  state.z += Math.max(0, state.speed) * dt;
}
