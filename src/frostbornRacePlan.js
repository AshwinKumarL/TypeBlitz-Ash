// Pure route planning and typing progress. No imports: safe to run on your game server.
export const PLAN_VERSION = 1;
export const QUICK_MATCH_DISTANCE = 1750;
const MIN_GAP = 60;            // shortest connector run before the finish section
const PIECE = 40;              // authored connector length
const ELEVATION_LIMIT = 80;
const MAX_DISTANCE = 100000;
// Switchbacks overshoot their own entrance and exit slightly, well off to one side.
const HAIRPIN_SLACK = 60;

export function hashSeed(seed) {
  let h = 2166136261;
  for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

export function seeded(seed) {
  let a = hashSeed(seed);
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function progressOk(meta, yawDeg, { progressSlack, minProgress }) {
  const a = yawDeg * Math.PI / 180;
  let lo = Infinity, hi = -Infinity, end = 0;
  for (const { position: p } of meta.samples) {
    end = -p[0] * Math.sin(a) + p[2] * Math.cos(a);
    lo = Math.min(lo, end);
    hi = Math.max(hi, end);
  }
  return lo >= -progressSlack && hi <= end + progressSlack && end >= minProgress;
}

/** catalog = { manifest, sections: [endless metas], start, finish, connector } */
export function planRace(seed, distance, catalog) {
  const { manifest, sections, start, finish, connector } = catalog;
  const lead = start.length - start.startLineDistance;
  const finishStart = distance - finish.finishLineDistance;
  const min = lead + finish.finishLineDistance + MIN_GAP;
  if (!(distance >= min && distance <= MAX_DISTANCE)) {
    throw new RangeError(`distance must be ${min}..${MAX_DISTANCE} m`);
  }
  const random = seeded(seed);
  const pick = (list) => list[Math.floor(random() * list.length)];
  const pieces = [];
  const head = { d: -start.startLineDistance, yaw: 0, x: 0, y: 0, z: -start.startLineDistance };

  const add = (meta, scale = 1, at = head.d) => {
    pieces.push({ id: meta.id, type: meta.type, start: at, length: meta.length * scale,
      scale, yawDeg: head.yaw, position: [head.x, head.y, head.z] });
    const a = head.yaw * Math.PI / 180;
    const [ex, ey, ez] = meta.exit.position;
    head.x += ex * Math.cos(a) + ez * scale * Math.sin(a);
    head.z += -ex * Math.sin(a) + ez * scale * Math.cos(a);
    head.y += ey;
    head.d = at + meta.length * scale;
    head.yaw += meta.exit.yawDeg;
  };

  add(start);
  let lastType = null;
  for (;;) {
    const legal = sections.filter((m) => m.length <= finishStart - head.d - MIN_GAP
      && Math.abs(head.yaw + m.exit.yawDeg) <= manifest.maxHeadingDeg
      && Math.abs(head.y + m.rise) <= ELEVATION_LIMIT
      && progressOk(m, head.yaw, m.type === 'hairpin'
        ? { ...manifest, progressSlack: HAIRPIN_SLACK } : manifest));
    if (!legal.length) break;
    const fresh = legal.filter((m) => m.type !== lastType);
    const pool = fresh.length ? fresh : legal;
    const type = pick([...new Set(pool.map((m) => m.type))]);
    const meta = pick(pool.filter((m) => m.type === type));
    add(meta);
    lastType = type;
  }
  const gap = finishStart - head.d;
  const count = Math.max(1, Math.round(gap / PIECE));
  const scale = gap / (count * PIECE);
  for (let i = 0; i < count; i++) add(connector, scale);
  add(finish, 1, finishStart);   // pinned: the line is at exactly `distance`

  return { version: PLAN_VERSION, seed: String(seed), distance, pieces,
    routeHash: hashSeed(pieces.map((p) => `${p.id}:${p.start.toFixed(2)}`).join()) };
}

/**
 * Server-authoritative progress: metres come only from validated passage text.
 * Times are server milliseconds.
 */
export function createProgressTracker(passage, { distance = QUICK_MATCH_DISTANCE,
  startAt, maxCharsPerSecond = 25, burst = 12 } = {}) {
  if (!passage?.length || !Number.isFinite(startAt)) throw new Error('passage and startAt required');
  let correct = 0;
  let finishTime = null;
  const state = () => ({ correct, finished: finishTime !== null, finishTime,
    distance: (correct / passage.length) * distance });
  return {
    state,
    /** offset = index where the typed chunk starts. */
    submit(offset, chunk, now) {
      const reject = (reason) => ({ ...state(), accepted: false, reason });
      if (finishTime !== null) return reject('finished');
      if (now < startAt) return reject('countdown');
      if (offset !== correct) return reject('out of order');
      if (!chunk || passage.slice(correct, correct + chunk.length) !== chunk) return reject('mistyped');
      if (correct + chunk.length > burst + (now - startAt) / 1000 * maxCharsPerSecond) {
        return reject('too fast');
      }
      correct += chunk.length;
      if (correct === passage.length) finishTime = now - startAt;
      return { ...state(), accepted: true };
    },
  };
}
