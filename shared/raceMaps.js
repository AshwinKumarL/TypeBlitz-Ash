// The same map IDs are used by the server and every race client.
export const RACE_MAPS = ['alpine', 'forest', 'nightcity', 'meridian', 'whiteout', 'ember', 'castle'];
// Draw every map once per shuffle, including across the boundary between two shuffles.
export function shuffledRaceMaps(previous, random = Math.random) {
  const maps = [...RACE_MAPS];
  for (let i = maps.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [maps[i], maps[j]] = [maps[j], maps[i]];
  }
  if (maps[0] === previous && maps.length > 1) {
    const j = 1 + Math.floor(random() * (maps.length - 1));
    [maps[0], maps[j]] = [maps[j], maps[0]];
  }
  return maps;
}

export const isStreamedRaceMap = id => ['meridian', 'whiteout', 'ember', 'castle', 'snowworld'].includes(id);
