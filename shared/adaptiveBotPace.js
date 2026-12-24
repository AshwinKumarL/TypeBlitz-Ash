// Shared feedback controller. All progress and pace values use the same units.
export function adaptiveBotTarget({ pace, leaderProgress, botProgress, leadOffset = 0, wave = 0, skillMultiplier = 1 }) {
  pace = Math.max(0, pace || 0);
  const desiredLead = pace * (leadOffset * 0.7 + wave * 0.35);
  const gap = leaderProgress + desiredLead - botProgress;
  const correction = Math.max(-pace * 0.35, Math.min(pace * 0.5, gap * 0.35));
  return Math.max(0, pace * skillMultiplier + correction);
}
