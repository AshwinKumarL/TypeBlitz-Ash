import { stepVelocity } from './vehicleMotion.js';

// Each opponent tracks the human independently, with its own pace ceiling.
export function adaptiveBotTarget({ pace, leaderProgress, botProgress, leadOffset = 0, wave = 0, skillMultiplier = 1, maxPace = 11 }) {
  const humanPace = Math.max(0, Number(pace) || 0);
  // A slow cruising pace keeps the race moving during a pause.
  const base = Math.max(0.8, humanPace) * Math.max(0.7, Math.min(1.2, skillMultiplier));
  const desired = Math.max(0, leaderProgress + humanPace * ((skillMultiplier - 1) * 0.9 + leadOffset * 0.10 + wave * 0.08));
  const correction = Math.max(-base * 0.25, Math.min(base * 0.30, (desired - botProgress) * 0.45));
  return Math.max(0.4, Math.min(maxPace, base + correction));
}

// Online cars share one authoritative road coordinate derived from validated
// passage progress. The visual position reaches the finish with the passage.
export function racePositionForProgress(chars, length, finishZ) {
  if (!Number.isFinite(length) || length <= 0) return 0;
  return Math.max(0, Math.min(1, (Number(chars) || 0) / length)) * finishZ;
}

// Public Quick Match scores validated characters as distance over 60 seconds.
export const QUICK_MATCH_SECONDS = 60;
export const QUICK_METERS_PER_CHAR = 1250 / 360;
export function quickMatchDistance(chars) {
  return Math.max(0, Number(chars) || 0) * QUICK_METERS_PER_CHAR;
}

export function smoothRacePosition(current, target, dt) {
  return Math.min(target, current + Math.max(0, target - current) * (1 - Math.exp(-18 * Math.max(0, dt))));
}

// Only connected, unfinished human racers may influence online opponents.
export function selectLeadingHuman(racers) {
  return racers.reduce((leader, racer) => {
    if (racer.isSimulated || !racer.ws || racer.finished) return leader;
    return !leader || racer.charIndex > leader.charIndex ? racer : leader;
  }, null);
}

/**
 * Estimate recent typing pace from server-validated character counts.
 * Sampling over half a second absorbs network packet bursts.
 */
export function updateHumanTypingPace(racer, dt) {
  const index = racer.charIndex || 0;
  racer.paceSampleSeconds = (racer.paceSampleSeconds || 0) + dt;
  racer.secondsSinceTyping = index > (racer.lastPaceIndex || 0)
    ? 0 : (racer.secondsSinceTyping || 0) + dt;
  racer.lastPaceIndex = index;
  if (racer.paceSampleSeconds >= 0.40) {
    const sample = Math.max(0, Math.min(28, (index - (racer.paceSampleIndex || 0)) / racer.paceSampleSeconds));
    const alpha = 1 - Math.exp(-racer.paceSampleSeconds / 0.50);
    racer.typingPace = (racer.typingPace || 0) + alpha * (sample - (racer.typingPace || 0));
    racer.paceSampleIndex = index;
    racer.paceSampleSeconds = 0;
  }
  // Respond promptly to a player releasing the keyboard between samples.
  const idleLimit = Math.min(2.0, Math.max(0.85, 1.8 / Math.max(1, racer.typingPace || 1)));
  if (racer.secondsSinceTyping > idleLimit) {
    racer.typingPace = (racer.typingPace || 0) * Math.exp(-dt / 0.55);
  }
  if (racer.secondsSinceTyping > 4.0) racer.typingPace = 0;
}

// Bound both throttle acceleration and its rate of change.
export function stepBotPace(state, target, dt) {
  if (!Number.isFinite(dt) || dt <= 0) return state.typingRate || 0;
  const rate = state.typingRate || 0;
  const desiredAcceleration = Math.max(-3.5, Math.min(4, (target - rate) * 3));
  const acceleration = state.typingAcceleration || 0;
  const nextAcceleration = acceleration + Math.max(-10 * dt, Math.min(10 * dt, desiredAcceleration - acceleration));
  const next = rate + nextAcceleration * dt;
  if (next < 0) { state.typingAcceleration = 0; return 0; }
  if ((target - rate) * (target - next) <= 0) {
    state.typingAcceleration = 0;
    return Math.max(0, target);
  }
  state.typingAcceleration = nextAcceleration;
  return Math.max(0, next);
}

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

// Each bot follows the human independently within a five-metre window.
export function stepHumanChase(bot, { humanZ, humanSpeed, wave = 0, boost = false, stumble = false }, dt) {
  if (!Number.isFinite(dt) || dt <= 0) return 0;
  const human = Math.max(0, Number(humanZ) || 0);
  const pace = Math.max(0, Number(humanSpeed) || 0);
  const previous = Math.max(0, bot.motionZ ?? 0);
  const gap = previous - human;
  const preferred = Math.max(-2, Math.min(2, (bot.leadOffset || 0) + wave * 0.3));
  const correction = Math.max(-10, Math.min(10, (preferred - gap) * 2.2));
  let target = Math.max(0, pace + correction);
  if (boost) target += Math.min(1.2, pace * 0.08);
  if (stumble) target *= 0.8;
  if (pace < 0.05) target = Math.min(target, Math.max(0, preferred - gap) * 1.4);
  target = Math.min(target, pace + Math.sqrt(20 * Math.max(0, 4.3 - gap)), 70);
  bot.targetSpeed = target;
  const advance = stepVelocity(bot, target, dt, {
    acceleration: Math.max(10, bot.acceleration || 14), braking: 13, jerk: 60
  });
  // Network discontinuities may exceed physical limits. Bound position in
  // that case while letting velocity ease normally.
  bot.motionZ = Math.max(previous, human - 5, Math.min(human + 5, previous + advance));
  return bot.motionZ - previous;
}
