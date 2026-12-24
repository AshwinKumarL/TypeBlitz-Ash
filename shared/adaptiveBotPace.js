// Shared feedback controller. All progress and pace values use the same units.
export function adaptiveBotTarget({ pace, leaderProgress, botProgress, leadOffset = 0, wave = 0, skillMultiplier = 1 }) {
  pace = Math.max(0, pace || 0);
  const desiredLead = pace * (leadOffset * 0.7 + wave * 0.35);
  const gap = leaderProgress + desiredLead - botProgress;
  const correction = Math.max(-pace * 0.35, Math.min(pace * 0.5, gap * 0.35));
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
