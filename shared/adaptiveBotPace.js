// Only connected, unfinished human racers may influence online opponents.
export function selectLeadingHuman(racers) {
  return racers.reduce((leader, racer) => {
    if (racer.isSimulated || !racer.ws || racer.finished) return leader;
    return !leader || racer.charIndex > leader.charIndex ? racer : leader;
  }, null);
}
