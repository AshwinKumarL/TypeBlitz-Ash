export const DEFAULT_BOT_BASE_CPS = 2.6; // ~31 WPM independent cruise pace (slow enough to beat if typing decently, beats idle/very slow players)

// Shared feedback controller. All progress and pace values use the same units.
export function adaptiveBotTarget({
  pace,
  leaderProgress,
  botProgress,
  leadOffset = 0,
  wave = 0,
  skillMultiplier = 0.92,
  passageLength = 0,
  basePace = DEFAULT_BOT_BASE_CPS,
}) {
  const humanPace = Math.max(0, pace || 0);
  const clampedSkill = Math.max(0.75, Math.min(0.98, skillMultiplier));
  const floorCruise = Math.max(0, basePace || DEFAULT_BOT_BASE_CPS) * (0.9 + clampedSkill * 0.1);
  // Active players (>= ~30 WPM): bots closely shadow the driver and ease slightly
  // on the final stretch so the driver wins exciting close races.
  // Idle or very slow players: bots stay on their steady ~31 WPM cruise and win.
  const isPlayerStruggling = humanPace < 2.5;
  const effectivePace = isPlayerStruggling
    ? floorCruise
    : Math.max(floorCruise, humanPace * clampedSkill);

  const progressRatio = passageLength > 0
    ? Math.max(0, Math.min(1, leaderProgress / passageLength))
    : 0.5;

  // Calm launch so bots never blast off the starting line ahead of the driver.
  const launchScale = progressRatio < 0.08
    ? 0.55 + (progressRatio / 0.08) * 0.45
    : 1.0;

  // Final-stretch courtesy ease ONLY when the player is actively racing well.
  const finishScale = (!isPlayerStruggling && progressRatio > 0.72)
    ? 1.0 - ((progressRatio - 0.72) / 0.28) * 0.14
    : 1.0;

  const phaseScale = launchScale * finishScale;

  let correction = 0;
  if (!isPlayerStruggling) {
    // Keep bots close behind / door-to-door with the player using smooth tanh saturation
    const desiredLead = effectivePace * (Math.min(0.2, leadOffset * 0.5) - 0.45 + wave * 0.55);
    const gap = leaderProgress + desiredLead - botProgress;
    const gapScale = Math.max(6, effectivePace * 1.8);
    const normGap = gap / gapScale;
    correction = effectivePace * (normGap >= 0
      ? 0.44 * Math.tanh(normGap * 1.15)
      : 0.42 * Math.tanh(normGap * 1.15));
  } else {
    // Gentle independent throttle wave when player is stopped or very slow
    correction = floorCruise * (wave * 0.10);
  }

  // Never stop when idle; gently ease off when far ahead of an active driver
  const minFloor = isPlayerStruggling ? floorCruise * 0.85 : floorCruise * 0.45;
  return Math.max(minFloor, effectivePace * phaseScale + correction);
}

/**
 * Smoothly approach target typing rate with realistic throttle/braking feel.
 * Asymmetric response gives crisp braking when the player pauses and organic
 * acceleration during surges.
 */
export function stepBotTypingRate(currentRate, targetRate, dt) {
  const rate = Math.max(0, currentRate || 0);
  const target = Math.max(0, targetRate || 0);
  if (!Number.isFinite(dt) || dt <= 0) return rate;

  const tau = target > rate ? 0.42 : 0.28;
  const alpha = 1 - Math.exp(-dt / tau);
  const next = rate + (target - rate) * alpha;
  // Cleanly settle to zero instead of lingering at microscopic epsilon speeds
  return (target === 0 && next < 0.02) ? 0 : next;
}

// Online cars share one authoritative road coordinate derived from validated
// passage progress. The visual position reaches the finish with the passage.
export function racePositionForProgress(chars, length, finishZ) {
  if (!Number.isFinite(length) || length <= 0) return 0;
  return Math.max(0, Math.min(1, (Number(chars) || 0) / length)) * finishZ;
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
  if (racer.paceSampleSeconds >= 0.20) {
    const sample = Math.max(0, Math.min(28, (index - (racer.paceSampleIndex || 0)) / racer.paceSampleSeconds));
    const alpha = 1 - Math.exp(-racer.paceSampleSeconds / 0.35);
    racer.typingPace = (racer.typingPace || 0) + alpha * (sample - (racer.typingPace || 0));
    racer.paceSampleIndex = index;
    racer.paceSampleSeconds = 0;
  }
  // Respond promptly to a player releasing the keyboard between samples.
  const idleLimit = Math.min(1.5, Math.max(0.35, 1.5 / Math.max(1, racer.typingPace || 1)));
  if (racer.secondsSinceTyping > idleLimit * 0.6) {
    racer.typingPace = (racer.typingPace || 0) * Math.exp(-dt / 0.20);
  }
  if (racer.secondsSinceTyping > 1.5) racer.typingPace = 0;
}

// Public Quick Match scores validated characters as distance over 60 seconds.
export const QUICK_MATCH_SECONDS = 60;
export const QUICK_METERS_PER_CHAR = 1250 / 360;
export function quickMatchDistance(chars) {
  return Math.max(0, Number(chars) || 0) * QUICK_METERS_PER_CHAR;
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

