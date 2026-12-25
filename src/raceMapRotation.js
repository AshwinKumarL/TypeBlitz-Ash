const RACE_MAPS = ['alpine', 'forest', 'nightcity', 'snowworld'];
const STORAGE_KEY = 'ttd_race_map_rotation';

export function pickRaceMap(previous, storage, random = Math.random) {
  let stored;
  try {
    stored = JSON.parse(storage?.getItem(STORAGE_KEY) ?? 'null');
  } catch {
    // A blocked or invalid browser store still permits in-session rotation.
  }
  const valid = (state) => RACE_MAPS.includes(state?.last) && Array.isArray(state.remaining)
    && new Set(state.remaining).size === state.remaining.length
    && state.remaining.every((map) => RACE_MAPS.includes(map) && map !== state.last);
  const state = valid(stored) ? stored : previous;
  const remaining = state?.remaining.slice() ?? [];
  if (!remaining.length) {
    const eligible = RACE_MAPS.filter((map) => map !== state?.last);
    const first = eligible[Math.floor(random() * eligible.length)];
    const tail = RACE_MAPS.filter((map) => map !== first);
    if (random() < 0.5) tail.reverse();
    remaining.push(first, ...tail);
  }
  const next = { last: remaining.shift(), remaining };
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // The caller holds the same state in memory for its current page.
  }
  return next;
}
