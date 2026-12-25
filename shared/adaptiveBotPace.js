// Shared feedback controller. All progress and pace values use the same units.
export function adaptiveBotTarget({ pace, leaderProgress, botProgress, leadOffset = 0, wave = 0, skillMultiplier = 1 }) {
  pace = Math.max(0, pace || 0);
  const desiredLead = pace * (leadOffset * 0.7 + wave * 0.35);
  const gap = leaderProgress + desiredLead - botProgress;
  const correction = Math.max(-pace * 0.45, Math.min(pace * 0.65, gap * 0.8));
  return Math.max(0, pace * skillMultiplier + correction);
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
