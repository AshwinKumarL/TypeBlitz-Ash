import * as T from 'three';

export const halfWidth = 10;
export const smooth = (t) => {
  t = Math.min(1, Math.max(0, t));
  return t * t * (3 - 2 * t);
};
// Dimensions are metres. All external connectors are straight and level.
const inventory = [
  ['gate', 'Moat Gate', 158],
  ['court', 'Banner Court', 138],
  ['hall', 'Great Hall', 127],
  ['oak', 'Oakwood Lane', 158],
  ['rampart', 'Rampart Bend', 178],
  ['keeps', 'Twin Keeps', 168],
  ['descent', 'Lantern Descent', 136],
  ['vault', 'Sunken Vault', 110],
  ['spring', 'Spring Rise', 147],
  ['spiral', 'Crown Spiral', 191, 490],
  ['drawbridge', 'Drawbridge Leap', 130],
  ['bells', 'Bell Tower Switchback', 181, 340],
  ['falls', 'Waterfall Gallery', 146],
  ['round', 'King’s Roundabout', 153, 310],
  ['loop', 'Royal Loop', 186, 390],
  ['bypass', 'Royal Arch Bypass', 186],
  ['return', 'Golden Return', 187],
  ['link', 'Stone Causeway', 100],
];
export const sections = Object.fromEntries(
  inventory.map(([id, name, span, resolution]) => [id, { name, span, resolution }])
);
const hump = (t) => Math.sin(Math.PI * t) ** 2;
function ring(id, t) {
  const spiral = id === 'spiral',
    R = spiral ? 39 : 28,
    lead = spiral ? 66 : 69,
    exit = sections[id].span - lead,
    arc = 2 * Math.PI * R;
  let s = t * (lead + arc + exit);
  if (s < lead) return { x: 0, y: 0, z: s, bank: 0, right: [1, 0, 0] };
  s -= lead;
  if (s <= arc) {
    const u = s / arc,
      a = u * 2 * Math.PI;
    if (spiral)
      return {
        x: R * (1 - Math.cos(a)),
        y: 28 * smooth(u),
        z: lead + R * Math.sin(a),
        bank: 0.12 * hump(u),
      };
    return {
      x: 27 * smooth(u),
      y: R * (1 - Math.cos(a)) * (1 - 0.065 * hump(u)),
      z: lead + R * Math.sin(a),
      bank: 0,
      right: [1, 0, 0],
    };
  }
  s -= arc;
  return {
    x: spiral ? 0 : 27,
    y: spiral ? 28 * (1 - smooth(s / exit)) : 0,
    z: lead + s,
    bank: 0,
    right: [1, 0, 0],
  };
}
export function curve(id, t) {
  const z = sections[id].span * t;
  if (id === 'spiral' || id === 'loop') return ring(id, t);
  let x = 0,
    y = 0,
    bank = 0;
  switch (id) {
    case 'gate':
      x = 9 * hump(smooth((z - 87) / 71));
      break;
    case 'court':
      x = 12 * hump(t);
      break;
    case 'hall':
      y = 1.35 * hump(t);
      break;
    case 'oak':
      x = 16 * hump(t) * Math.sin(t * 2 * Math.PI);
      break;
    case 'rampart':
      x = -39 * hump(t);
      y = 13 * hump(t);
      bank = -0.19 * hump(t) * Math.cos(2 * Math.PI * t);
      break;
    case 'keeps':
      y = 9 * hump(t);
      break;
    case 'descent':
      x = 12 * smooth(t);
      y = -16 * smooth((t - 0.13) / 0.82);
      break;
    case 'vault':
      x = -7 * hump(t);
      break;
    case 'spring':
      x = -12 * smooth(t);
      y = 16 * smooth((t - 0.04) / 0.84);
      break;
    case 'drawbridge':
      y = 4.3 * hump(smooth((t - 0.23) / 0.55));
      break;
    case 'bells': {
      const s = t * (60 + Math.PI * 2 * 26 + 121);
      if (s < 60) return { x: 0, y: 0, z: s, bank: 0 };
      if (s < 60 + Math.PI * 2 * 26) {
        const u = (s - 60) / (Math.PI * 2 * 26),
          a = u * Math.PI * 2;
        return {
          x: -31 * (1 - Math.cos(a)),
          y: 20 * smooth(u),
          z: 60 + 26 * Math.sin(a),
          bank: 0.09 * Math.sin(a),
        };
      }
      const u = (s - 60 - Math.PI * 2 * 26) / 121;
      return {
        x: 19 * hump(u) * Math.sin(Math.PI * 2 * u),
        y: 20 * (1 - smooth(u)),
        z: 60 + 121 * u,
        bank: 0,
      };
    }
    case 'falls':
      x = 12 * hump(t);
      y = 4 * hump(t);
      break;
    case 'round':
      x = -36 * hump(t);
      bank = 0.15 * hump(t);
      break;
    case 'bypass':
      x = -24 * hump(t);
      bank = 0.13 * hump(t);
      break;
    case 'return':
      y = 6 * hump(t);
      break;
  }
  // Raise the centre as the deck banks so the low parapet stays above moat level.
  y += (halfWidth + 1.2) * Math.abs(Math.sin(bank));
  return { x, y, z, bank };
}
const paths = new Map();
export function pathFor(id) {
  if (paths.has(id)) return paths.get(id);
  const count = Math.ceil((sections[id].resolution ?? sections[id].span) / 0.95),
    samples = [];
  let length = 0;
  for (let i = 0; i <= count; i++) {
    const t = i / count,
      p = curve(id, t),
      position = new T.Vector3(p.x, p.y, p.z);
    if (i) length += position.distanceTo(samples[i - 1].p);
    const a = curve(id, Math.max(0, t - 0.0001)),
      b = curve(id, Math.min(1, t + 0.0001));
    const tangent = new T.Vector3(b.x - a.x, b.y - a.y, b.z - a.z).normalize();
    const right = p.right
      ? new T.Vector3(...p.right)
      : new T.Vector3(tangent.z, 0, -tangent.x).normalize();
    right
      .addScaledVector(tangent, -right.dot(tangent))
      .normalize()
      .applyAxisAngle(tangent, p.bank || 0);
    const up = new T.Vector3().crossVectors(tangent, right);
    const q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(right, up, tangent));
    samples.push({ p: position, q, d: length, t });
  }
  const path = { length, samples };
  paths.set(id, path);
  return path;
}
export function sample(path, d) {
  let lo = 0,
    hi = path.samples.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (path.samples[m].d > d) hi = m;
    else lo = m;
  }
  const a = path.samples[lo],
    b = path.samples[hi],
    t = T.MathUtils.clamp((d - a.d) / (b.d - a.d), 0, 1);
  return { p: a.p.clone().lerp(b.p, t), q: a.q.clone().slerp(b.q, t), t: a.t + (b.t - a.t) * t };
}
export function orderFor(seed, mode) {
  const groups = [
    ['court'],
    ['hall'],
    ['oak'],
    ['rampart'],
    ['keeps'],
    ['descent', 'vault', 'spring'],
    ['spiral'],
    ['drawbridge'],
    ['bells'],
    ['falls'],
    ['round'],
    [mode === 'endless' ? 'loop' : 'bypass'],
  ];
  let hash = 2166136261;
  for (const ch of String(seed)) hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619);
  for (let i = groups.length - 1; i > 0; i--) {
    hash = (Math.imul(hash, 1664525) + 1013904223) >>> 0;
    const j = hash % (i + 1);
    [groups[i], groups[j]] = [groups[j], groups[i]];
  }
  if (mode !== 'race') return ['gate', ...groups.flat(), 'return'];
  const ids = ['gate'];
  let used = pathFor('gate').length;
  for (const group of groups) {
    const n = group.reduce((sum, id) => sum + pathFor(id).length, 0);
    if (used + n <= 1550) {
      ids.push(...group);
      used += n;
    }
  }
  return [...ids, 'link', 'return'];
}
