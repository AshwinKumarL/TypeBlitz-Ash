/**
 * Neon Drift Protocol asset generator. No Blender or extra packages needed:
 *   node scripts/neon/build_neon_world.mjs            (writes public/models/neon/endless)
 *   node scripts/neon/build_neon_world.mjs some/dir
 *
 * Metres, Y up, every section enters at the origin heading +Z.
 * u = lateral offset from road centre (+u = driver's left, matches local +X)
 * v = height above the road surface, s = distance along the centreline.
 * Output is deterministic: the same source always writes the same bytes.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'public/models/neon/city'));

export const LANE_W = 4.8;
const LANES = 4;
const HALF = 11.4;            // road half width, shoulders included
const WALL = 11.8;            // barrier centre line
const DS = 2;
const DASH = 8;
const END = 24;               // every section starts and ends with the standard profile
const MAX_BANK = 6;           // degrees

// --------------------------------------------------------------------------- palette
const C = {
  pool: '#174a63',
  asphalt: '#171a26', shoulder: '#222638', paint: '#e8f4ff', yellow: '#ffd27a',
  concrete: '#4a4a66', concrete2: '#35354e', dark: '#15142a', dark2: '#1f1d38', metal: '#69708f',
  steel: '#8b93b8', brick: '#4b3152', rust: '#6b3d3d', teal: '#1d5563', cyan: '#28e6ff',
  magenta: '#ff3fbf', violet: '#9b5cff', amber: '#ffb347', green: '#3dff8b', red: '#ff3040',
  white: '#e6ecff', glass: '#23507a', glass2: '#38366f', water: '#0c2038', water2: '#102c4a',
  blossom: '#c2479c'
};
const linear = c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const rgba = name => {
  const hex = C[name];
  if (!hex) throw new Error('Unknown colour ' + name);
  return [1, 3, 5].map(i => Math.round(linear(parseInt(hex.slice(i, i + 2), 16) / 255) * 255)).concat(255);
};

// --------------------------------------------------------------------------- vectors
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => mul(a, 1 / (Math.hypot(...a) || 1));
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smooth = t => { t = clamp(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); };
const rad = d => d * Math.PI / 180;
const round = (x, n = 1000) => Math.round(x * n) / n + 0;

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// --------------------------------------------------------------------------- mesh
class Mesh {
  constructor() { this.buckets = new Map(); }
  tri(mat, color, a, b, c) {
    let bucket = this.buckets.get(mat);
    if (!bucket) this.buckets.set(mat, bucket = { pos: [], col: [] });
    const k = rgba(color);
    for (const p of [a, b, c]) { bucket.pos.push(...p); bucket.col.push(...k); }
  }
  quad(mat, color, a, b, c, d) { this.tri(mat, color, a, b, c); this.tri(mat, color, a, c, d); }
  /** Box centred at p with its own axes x, y, z (unit) and full sizes. */
  box(mat, color, p, size, x = [1, 0, 0], y = [0, 1, 0], z = [0, 0, 1]) {
    const v = [];
    for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) {
      v.push(add(add(add(p, mul(x, i * size[0] / 2)), mul(y, j * size[1] / 2)), mul(z, k * size[2] / 2)));
    }
    for (const f of [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]) {
      this.quad(mat, color, ...f.map(i => v[i]));
    }
  }
  rod(mat, color, a, b, r, n = 6) {
    const axis = norm(sub(b, a));
    const u = norm(cross(axis, Math.abs(axis[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
    const w = cross(axis, u);
    const ring = p => Array.from({ length: n }, (_, i) => {
      const t = i / n * Math.PI * 2;
      return add(p, add(mul(u, Math.cos(t) * r), mul(w, Math.sin(t) * r)));
    });
    const lo = ring(a), hi = ring(b);
    for (let i = 0; i < n; i++) this.quad(mat, color, lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]);
  }
  /** Ring in the plane spanned by x and y. */
  ring(mat, color, p, radius, tube, x, y, n = 28) {
    for (let i = 0; i < n; i++) {
      const at = k => {
        const t = k / n * Math.PI * 2;
        return add(p, add(mul(x, Math.cos(t) * radius), mul(y, Math.sin(t) * radius)));
      };
      this.rod(mat, color, at(i), at(i + 1), tube, 5);
    }
  }
  get tris() { let n = 0; for (const b of this.buckets.values()) n += b.pos.length / 9; return n; }
}

/** Minimal binary glTF writer: one node per named mesh, one primitive per material. */
function writeGLB(file, meshes) {
  const chunks = [], views = [], accessors = [], materials = [], gMeshes = [], nodes = [];
  let offset = 0;
  const view = buffer => {
    views.push({ buffer: 0, byteOffset: offset, byteLength: buffer.length, target: 34962 });
    chunks.push(buffer);
    offset += buffer.length;
    return views.length - 1;
  };
  const material = name => {
    let i = materials.findIndex(m => m.name === name);
    if (i < 0) i = materials.push({ name, doubleSided: true,
      pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: name === 'wet' || name === 'glass' ? 0.3 : 0.85 } }) - 1;
    return i;
  };
  for (const [name, mesh] of meshes) {
    const primitives = [];
    for (const [mat, b] of [...mesh.buckets].sort((a, c) => (a[0] < c[0] ? -1 : 1))) {
      const count = b.pos.length / 3;
      const f = Buffer.from(new Float32Array(b.pos).buffer);
      const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
      const floats = new Float32Array(b.pos);
      for (let i = 0; i < floats.length; i++) {
        min[i % 3] = Math.min(min[i % 3], floats[i]);
        max[i % 3] = Math.max(max[i % 3], floats[i]);
      }
      const position = accessors.push({ bufferView: view(f), componentType: 5126, count, type: 'VEC3', min, max }) - 1;
      const color = accessors.push({ bufferView: view(Buffer.from(b.col)), componentType: 5121,
        normalized: true, count, type: 'VEC4' }) - 1;
      primitives.push({ attributes: { POSITION: position, COLOR_0: color }, material: material(mat) });
    }
    nodes.push({ name, mesh: gMeshes.push({ name, primitives }) - 1 });
  }
  const bin = Buffer.concat(chunks);
  const json = { asset: { version: '2.0', generator: 'typeblitz build_neon_world' }, scene: 0,
    scenes: [{ nodes: nodes.map((_, i) => i) }], nodes, meshes: gMeshes, materials,
    accessors, bufferViews: views, buffers: [{ byteLength: bin.length }] };
  let text = Buffer.from(JSON.stringify(json));
  text = Buffer.concat([text, Buffer.alloc((4 - text.length % 4) % 4, 0x20)]);
  const head = (a, b) => { const h = Buffer.alloc(8); h.writeUInt32LE(a, 0); h.writeUInt32LE(b, 4); return h; };
  const top = Buffer.alloc(12);
  top.writeUInt32LE(0x46546c67, 0); top.writeUInt32LE(2, 4);
  top.writeUInt32LE(12 + 8 + text.length + 8 + bin.length, 8);
  fs.writeFileSync(file, Buffer.concat([top, head(text.length, 0x4e4f534a), text, head(bin.length, 0x004e4942), bin]));
}

// --------------------------------------------------------------------------- kit
const kit = new Map();
function proto(name, fn) { const m = new Mesh(); fn(m); kit.set(name, m); }

/** Tower of stacked floors with lit window bands; origin at its base. */
function tower(m, w, d, h, body, lit, random, top) {
  m.box('glass', body, [0, h / 2, 0], [w, h, d]);
  for (let y = 3; y < h - 2; y += 4.5) {
    for (const [x, z, sx, sz] of [[0, d / 2, w, 0.1], [0, -d / 2, w, 0.1], [w / 2, 0, 0.1, d], [-w / 2, 0, 0.1, d]]) {
      const span = sx > sz ? sx : sz;
      for (let t = -span / 2 + 1.5; t < span / 2 - 1; t += 2.6) {
        if (random() > 0.42) continue;
        m.box('window', lit[Math.floor(random() * lit.length)],
          [sx > sz ? t : x * 1.01, y, sx > sz ? z * 1.01 : t], [sx > sz ? 1.6 : 0.12, 1.1, sx > sz ? 0.12 : 1.6]);
      }
    }
  }
  if (top) top(m, h);
}

function buildKit() {
  const r = rng(77);
  proto('tower_a', m => tower(m, 12, 12, 54, 'glass2', ['cyan', 'violet', 'white'], r,
    (x, h) => { x.box('glow', 'magenta', [0, h + 0.4, 0], [12.4, 0.5, 12.4]); x.rod('matte', 'metal', [0, h, 0], [0, h + 9, 0], 0.3); }));
  proto('tower_b', m => tower(m, 16, 9, 38, 'dark2', ['magenta', 'amber', 'violet'], r,
    (x, h) => x.box('glass', 'glass', [0, h + 3, 0], [10, 6, 7])));
  proto('tower_c', m => tower(m, 9, 9, 82, 'glass', ['cyan', 'white'], r,
    (x, h) => { x.ring('glow', 'cyan', [0, h - 8, 0], 8, 0.3, [1, 0, 0], [0, 0, 1], 18); x.box('matte', 'dark', [0, h + 4, 0], [3, 8, 3]); }));
  proto('warehouse', m => {
    m.box('matte', 'brick', [0, 4, 0], [14, 8, 18]);
    m.box('matte', 'dark', [0, 8.4, 0], [15, 0.8, 19]);
    for (const z of [-5, 0, 5]) {                                  // shutters face +x and -x
      for (const x of [-7.05, 7.05]) {
        for (let y = 0.6; y < 4.6; y += 0.55) m.box('matte', 'metal', [x, y, z], [0.12, 0.35, 3.8]);
        m.box('window', 'amber', [x, 6.2, z], [0.14, 0.7, 2]);
      }
    }
  });
  proto('workshop', m => {
    m.box('matte', 'teal', [-3, 3, 0], [6, 6, 16]);
    m.box('matte', 'dark', [2, 6.2, 0], [11, 0.5, 17]);
    for (const z of [-7.5, 0, 7.5]) m.rod('matte', 'steel', [6.5, 0, z], [6.5, 6, z], 0.2);
    for (const z of [-4, 4]) {
      m.box('matte', 'rust', [2, 1.2, z], [3, 0.5, 2]);             // bench and car lift
      m.box('matte', 'metal', [2, 0.6, z], [0.4, 1.2, 0.4]);
      m.box('glow', 'amber', [2, 5.8, z], [2.4, 0.15, 0.3]);
    }
  });
  proto('lamp_cyan', m => lamp(m, 'cyan'));
  proto('lamp_magenta', m => lamp(m, 'magenta'));
  proto('lamp_amber', m => lamp(m, 'amber'));
  proto('container', m => {
    m.box('matte', 'rust', [0, 1.4, 0], [2.6, 2.8, 7]);
    for (let z = -3; z <= 3; z += 1) m.box('matte', 'dark2', [0, 1.4, z], [2.7, 2.5, 0.15]);
  });
  proto('tank', m => {
    m.rod('matte', 'concrete', [0, 0, 0], [0, 12, 0], 6, 12);
    m.ring('glow', 'amber', [0, 10, 0], 6.1, 0.18, [1, 0, 0], [0, 0, 1], 16);
    m.rod('matte', 'metal', [0, 12, 0], [0, 14, 0], 2.5, 8);
  });
  proto('chimney', m => {
    for (let k = 0; k < 7; k++) m.rod('matte', k % 2 ? 'rust' : 'concrete2', [0, k * 6, 0], [0, k * 6 + 6, 0], 2.6 - k * 0.2, 10);
    m.box('glow', 'red', [0, 42.6, 0], [1, 1, 1]);
  });
  proto('crane', m => {
    for (const x of [-4, 4]) m.rod('matte', 'amber', [x, 0, 0], [x * 0.4, 26, 0], 0.5);
    m.rod('matte', 'amber', [-6, 26, 0], [22, 26, 0], 0.55);
    m.rod('matte', 'steel', [18, 26, 0], [18, 13, 0], 0.08);
    m.box('matte', 'dark', [18, 12, 0], [2.4, 1.6, 2.4]);
    m.box('glow', 'red', [22, 26.8, 0], [0.7, 0.7, 0.7]);
  });
  proto('canopy', m => {
    for (const z of [-7, 7]) m.rod('matte', 'steel', [0, 0, z], [0, 6, z], 0.22);
    m.box('matte', 'dark2', [1.2, 6.3, 0], [6, 0.35, 18]);
    m.box('glow', 'violet', [4.1, 6.05, 0], [0.18, 0.18, 17]);
    m.box('matte', 'metal', [0, 0.5, 0], [1.2, 0.3, 6]);
  });
  proto('tram', m => {
    m.box('matte', 'white', [0, 1.9, 0], [2.8, 3, 13]);
    m.box('matte', 'teal', [0, 0.7, 0], [2.9, 0.7, 13.2]);
    for (let z = -5; z <= 5; z += 2.5) for (const x of [-1.45, 1.45]) m.box('window', 'amber', [x, 2.3, z], [0.1, 1.2, 1.8]);
    m.rod('matte', 'metal', [0, 3.4, 0], [0, 5.2, 1.5], 0.1);
  });
  proto('train_car', m => {
    m.box('matte', 'steel', [0, 1.8, 0], [3, 3, 15]);
    m.box('glow', 'cyan', [0, 0.6, 0], [3.1, 0.18, 15]);
    for (let z = -6; z <= 6; z += 2) for (const x of [-1.55, 1.55]) m.box('window', 'white', [x, 2.3, z], [0.08, 0.9, 1.3]);
  });
  proto('drone', m => {
    m.box('matte', 'metal', [0, 0, 0], [1.2, 0.4, 1.2]);
    for (const x of [-1.1, 1.1]) for (const z of [-1.1, 1.1]) {
      m.rod('matte', 'dark', [0, 0, 0], [x, 0.1, z], 0.08, 4);
      m.ring('matte', 'steel', [x, 0.2, z], 0.55, 0.05, [1, 0, 0], [0, 0, 1], 8);
    }
    m.box('glow', 'red', [0, -0.3, 0.5], [0.25, 0.2, 0.25]);
    m.box('glow', 'cyan', [0, -0.3, -0.5], [0.25, 0.2, 0.25]);
  });
  proto('traffic', m => {
    m.box('matte', 'dark2', [0, 0.7, 0], [2, 0.8, 4.2]);
    m.box('glass', 'glass', [0, 1.35, -0.2], [1.7, 0.6, 2.2]);
    m.box('glow', 'white', [0, 0.75, 2.15], [1.6, 0.18, 0.08]);
    m.box('glow', 'red', [0, 0.75, -2.15], [1.6, 0.18, 0.08]);
  });
  proto('fan', m => {                                              // spins about local x
    m.ring('matte', 'metal', [0, 0, 0], 2.6, 0.3, [0, 1, 0], [0, 0, 1], 14);
    for (let k = 0; k < 5; k++) {
      const t = k / 5 * Math.PI * 2, y = [0, Math.cos(t), Math.sin(t)], z = [0, -Math.sin(t), Math.cos(t)];
      m.box('matte', 'steel', mul(y, 1.3), [0.15, 2.3, 0.75], [1, 0, 0], y, z);
    }
    m.box('glow', 'cyan', [0, 0, 0], [0.4, 0.6, 0.6]);
  });
  proto('gate_leaf', m => {                                        // one sliding half
    for (let x = 0.4; x < 11.4; x += 1.1) m.box('matte', 'steel', [x, 3.6, 0], [0.22, 7, 0.22]);
    for (const y of [0.4, 3.6, 7]) m.box('matte', 'metal', [5.7, y, 0], [11.4, 0.3, 0.35]);
    m.box('glow', 'amber', [0.2, 3.6, 0], [0.18, 7, 0.4]);
  });
  proto('signal_lamp', m => m.box('glow', 'green', [0, 0, 0], [0.7, 0.7, 0.35]));
  proto('broken_lamp', m => { m.box('glow', 'amber', [0, 0, 0], [0.9, 0.9, 0.4]); m.box('glow', 'amber', [0, -1.2, 0], [0.4, 0.4, 0.4]); });
  proto('lift_light', m => m.box('glow', 'white', [0, 0, 0], [1.1, 1.6, 0.4]));
  proto('blossom', m => {
    m.rod('matte', 'brick', [0, 0, 0], [0.4, 3.2, 0], 0.35);
    for (const [x, y, z, s] of [[0, 4.6, 0, 3], [1.6, 3.9, 0.6, 2], [-1.4, 3.8, -0.8, 2.2]]) {
      m.box('window', 'blossom', [x, y, z], [s, s * 0.55, s]);
    }
  });
  // distant silhouettes and the ring tower that leads the eye forward
  proto('far_block', m => tower(m, 34, 22, 130, 'dark2', ['violet', 'magenta'], rng(5)));
  proto('far_spire', m => tower(m, 18, 18, 210, 'dark', ['cyan', 'violet'], rng(9),
    (x, h) => x.rod('glow', 'violet', [0, h, 0], [0, h + 45, 0], 0.8)));
  proto('far_ring', m => {
    tower(m, 22, 22, 230, 'dark2', ['violet', 'cyan'], rng(11));
    m.ring('glow', 'violet', [0, 244, 0], 92, 2.2, [1, 0, 0], [0, 0, 1], 44);
    m.ring('glow', 'magenta', [0, 236, 0], 62, 1.2, [1, 0, 0], [0, 0, 1], 36);
  });
}
function lamp(m, color) {
  m.rod('matte', 'metal', [0, 0, 0], [0, 7.4, 0], 0.16);
  m.rod('matte', 'metal', [0, 7.4, 0], [-1.6, 7.8, 0], 0.1);          // arm reaches towards -x
  m.box('glow', color, [-1.8, 7.75, 0], [0.9, 0.22, 0.45]);
}

// --------------------------------------------------------------------------- road path
/** pieces: [length, turnDeg (+right), riseMetres]. Curvature and grade ease to zero at piece ends. */
function makePath(pieces, jump) {
  const flat = [{ x: 0, z: 0, h: 0, k: 0, y: 0, s: 0 }];
  let x = 0, z = 0, h = 0, y0 = 0;
  for (const [length, turn, rise] of pieces) {
    const n = Math.round(length / DS), ease = 0.25;
    const w = Array.from({ length: n }, (_, i) => smooth(Math.min(1, (i + 0.5) / n / ease, (1 - (i + 0.5) / n) / ease)));
    const total = w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < n; i++) {
      const dh = -rad(turn) * w[i] / total;
      x += Math.sin(h + dh / 2) * DS;
      z += Math.cos(h + dh / 2) * DS;
      h += dh;
      flat.push({ x, z, h, k: -dh / DS, y: y0 + rise * smooth((i + 1) / n), s: flat.length * DS });
    }
    y0 += rise;
  }
  if (jump) {
    const { lip, land, up, down } = jump;
    for (const q of flat) {
      if (q.s <= lip) q.y += up * smooth((q.s - (lip - 24)) / 24);
      else if (q.s >= land) q.y += down * (1 - smooth((q.s - land) / 24));
      else q.y += up + (down - up) * (q.s - lip) / (land - lip);
    }
  }
  const maxK = Math.max(...flat.map(q => Math.abs(q.k))) || 1;
  const bankPeak = Math.min(rad(MAX_BANK), maxK * 9);
  return flat.map((q, i) => {
    const a = flat[Math.max(0, i - 1)], b = flat[Math.min(flat.length - 1, i + 1)];
    const slope = i === 0 || i === flat.length - 1 ? 0 : (b.y - a.y) / (b.s - a.s);
    const T = norm([Math.sin(q.h), slope, Math.cos(q.h)]);
    const flatX = [Math.cos(q.h), 0, -Math.sin(q.h)];
    const end = i === 0 || i === flat.length - 1;                  // seams are always flat
    const bank = end ? 0 : bankPeak * q.k / maxK;                   // right turn lifts the left edge
    const U0 = norm(cross(T, flatX));
    const X = add(mul(flatX, Math.cos(bank)), mul(U0, Math.sin(bank)));
    return { s: q.s, p: [q.x, q.y, q.z], h: q.h, T, X, U: norm(cross(T, X)), bank };
  });
}

class Section {
  constructor(id, district, pieces, options = {}) {
    Object.assign(this, { id, district, options });
    this.path = makePath(pieces, options.jump);
    this.length = this.path[this.path.length - 1].s;
    if (this.length % DASH) throw new Error(`${id}: length ${this.length} must be a multiple of ${DASH}`);
    this.mesh = new Mesh();
    this.instances = [];
    this.movers = [];
    this.random = rng([...id].reduce((a, c) => Math.imul(a ^ c.charCodeAt(0), 16777619), 2166136261));
  }
  frame(s) {
    const i = clamp(Math.floor(s / DS), 0, this.path.length - 2), t = clamp(s / DS - i, 0, 1);
    const a = this.path[i], b = this.path[i + 1];
    const mix = k => add(mul(a[k], 1 - t), mul(b[k], t));
    return { p: mix('p'), T: norm(mix('T')), X: norm(mix('X')), U: norm(mix('U')), h: a.h * (1 - t) + b.h * t };
  }
  at(s, u, v = 0) { const f = this.frame(s); return add(f.p, add(mul(f.X, u), mul(f.U, v))); }
  /** Point on the level plane beside the road (no banking), for scenery. */
  beside(s, u, v = 0) {
    const f = this.frame(s);
    return [f.p[0] + Math.cos(f.h) * u, f.p[1] + v, f.p[2] - Math.sin(f.h) * u];
  }
  box(mat, color, s, u, v, size) {
    const f = this.frame(s);
    this.mesh.box(mat, color, this.at(s, u, v), size, f.X, f.U, f.T);
  }
  /** Level (unbanked) box for buildings and decks far from the road. */
  block(mat, color, s, u, v, size, yaw = 0) {
    const h = this.frame(s).h + yaw;
    this.mesh.box(mat, color, this.beside(s, u, v), size, [Math.cos(h), 0, -Math.sin(h)], [0, 1, 0], [Math.sin(h), 0, Math.cos(h)]);
  }
  /** Ribbon between two cross-section points, following the road. */
  strip(mat, color, s0, s1, a, b) {
    for (let s = s0; s < s1 - 1e-6; s += DS) {
      const e = Math.min(s + DS, s1);
      this.mesh.quad(mat, color, this.at(s, a[0], a[1]), this.at(s, b[0], b[1]), this.at(e, b[0], b[1]), this.at(e, a[0], a[1]));
    }
  }
  /** Soft pool of light on the road: nested ovals, so the edge fades instead of reading as a decal. */
  pool(color, centre, halfLength, halfWidth, rings = 5) {
    for (let r = 0; r < rings; r++) {
      const k = 1 - r / (rings + 1), n = 14;
      const point = i => {
        const t = i / n * Math.PI * 2;
        return this.at(centre + Math.cos(t) * halfLength * k, Math.sin(t) * halfWidth * k, 0.03 + r * 0.002);
      };
      const mid = this.at(centre, 0, 0.03 + r * 0.002);
      for (let i = 0; i < n; i++) this.mesh.tri('streak', color, mid, point(i), point(i + 1));
    }
  }
  put(name, s, u, v = 0, yaw = 0, scale = 1) {
    this.instances.push([name, ...this.beside(s, u, v).map(x => round(x, 100)),
      round(this.frame(s).h + yaw, 10000), scale]);
  }
  mover(type, data) { this.movers.push({ type, ...data }); }
}

// --------------------------------------------------------------------------- common road
function inJump(sec, s) { const j = sec.options.jump; return j && s >= j.lip && s < j.land; }

function buildRoad(sec) {
  const half = LANES * LANE_W / 2;
  const dividers = Array.from({ length: LANES - 1 }, (_, i) => -half + LANE_W * (i + 1));
  for (let s = 0; s < sec.length; s += DS) {
    if (inJump(sec, s)) continue;
    const e = s + DS;
    const strip = (mat, color, u0, u1, v = 0) => sec.strip(mat, color, s, e, [u0, v], [u1, v]);
    strip('wet', 'shoulder', -HALF, -half - 0.12);
    strip('wet', 'shoulder', half + 0.12, HALF);
    for (const side of [-1, 1]) strip('paint', 'paint', side * half - 0.12, side * half + 0.12);
    const marks = [-half + 0.12, ...dividers.flatMap(d => [d - 0.11, d + 0.11]), half - 0.12];
    for (let i = 0; i < marks.length - 1; i++) {
      const isDivider = i % 2 === 1;
      if (isDivider && (s % DASH) < 4) strip('paint', 'paint', marks[i], marks[i + 1]);
      else strip('wet', 'asphalt', marks[i], marks[i + 1]);
    }
    for (const side of [-1, 1]) sec.strip('matte', 'concrete2', s, e, [side * HALF, 0], [side * (WALL + 0.5), -0.2]);
    sec.strip('matte', 'dark', s, e, [-(WALL + 0.5), -0.2], [-(WALL - 1.5), -1.8]);
    sec.strip('matte', 'dark', s, e, [(WALL + 0.5), -0.2], [(WALL - 1.5), -1.8]);
    sec.strip('matte', 'dark', s, e, [-(WALL - 1.5), -1.8], [(WALL - 1.5), -1.8]);
  }
}

/** Barriers: the standard wall at both ends, a district style in between. */
function buildBarriers(sec, style) {
  for (let s = 0; s < sec.length; s += DS) {
    if (inJump(sec, s)) continue;
    const kind = s < END || s >= sec.length - END ? 'standard' : style;
    for (const side of [-1, 1]) {
      const u = side * WALL;
      const rail = (mat, color, v, h, w = 0.3) => {
        sec.strip(mat, color, s, s + DS, [u - side * w / 2, v], [u - side * w / 2, v + h]);
        sec.strip(mat, color, s, s + DS, [u - side * w / 2, v + h], [u + side * w / 2, v + h]);
      };
      if (kind === 'standard') { rail('matte', 'concrete', 0, 0.9); sec.strip('glow', 'cyan', s, s + DS, [u - side * 0.17, 0.72], [u - side * 0.17, 0.84]); }
      else if (kind === 'kerb') { rail('matte', 'concrete', 0, 0.35, 0.6); if (s % 8 === 0) sec.box('matte', 'yellow', s + 1, u, 0.5, [0.25, 0.3, 0.9]); }
      else if (kind === 'steel') { rail('matte', 'steel', 0.55, 0.3, 0.12); if (s % 4 === 0) sec.box('matte', 'metal', s + 0.2, u + side * 0.15, 0.4, [0.16, 0.8, 0.16]); }
      else if (kind === 'glass') { rail('mirror', 'glass', 0.15, 1.1, 0.08); rail('glow', 'white', 1.25, 0.08, 0.14); }
      else if (kind === 'cable') { for (const v of [0.45, 0.95]) rail('matte', 'steel', v, 0.09, 0.09); if (s % 4 === 0) sec.box('matte', 'steel', s + 0.2, u, 0.55, [0.14, 1.1, 0.14]); }
      else if (kind === 'fins') { rail('matte', 'dark2', 0, 0.7); if (s % 4 === 0) sec.box('glow', s % 8 ? 'magenta' : 'violet', s + 1, u + side * 0.2, 1.1, [0.14, 1.1, 0.5]); }
      else if (kind === 'hazard') { rail('matte', s % 4 ? 'dark' : 'amber', 0, 1.0, 0.45); }
      else if (kind === 'tunnel') { rail('matte', 'concrete2', 0, 0.8, 0.5); }
      else { rail('matte', 'brick', 0, 0.75, 0.6); if (s % 16 === 0) sec.box('glow', 'amber', s + 1, u, 0.9, [0.35, 0.2, 0.35]); }
    }
  }
}

/** Street lamps plus the long wet-road reflections they cast. */
function lamps(sec, color, spacing = 48, from = 12, to = sec.length - 8) {
  let side = 1;
  for (let s = from; s < to; s += spacing) {
    if (inJump(sec, s)) continue;
    sec.put('lamp_' + color, s, side * 12.9, 0, side > 0 ? 0 : Math.PI);
    for (const [u, w] of [[side * 9.2, 0.55], [side * 8.1, 0.22]]) {
      sec.strip('streak', color, Math.max(0, s - 7), Math.min(sec.length, s + 9), [u - w, 0.025], [u + w, 0.025]);
    }
    side = -side;
  }
}

/** Deck supports down into the city. */
function supports(sec, spacing = 48, skip = () => false) {
  for (let s = 24; s < sec.length - 8; s += spacing) {
    if (skip(s)) continue;
    const top = sec.at(s, 0, -1.8);
    sec.mesh.box('matte', 'concrete2', [top[0], (top[1] - 36) / 2 - 0.0, top[2]], [4.5, top[1] + 36, 3]);
    sec.box('matte', 'concrete2', s, 0, -2.2, [20, 0.9, 3.4]);
  }
}

/** Widens into a street, rooftop or yard away from the standard section ends. */
function apron(sec, color, width, s0 = END, s1 = sec.length - END, side = 0) {
  for (let s = s0; s < s1; s += DS) {
    const w = e => (WALL + 0.5) + (width - WALL - 0.5) * Math.min(1, (e - s0) / 32, (s1 - e) / 32);
    for (const k of side ? [side] : [-1, 1]) {
      sec.mesh.quad('matte', color, sec.at(s, k * (WALL + 0.5), -0.2), sec.beside(s, k * w(s), -0.35),
        sec.beside(Math.min(s + DS, s1), k * w(Math.min(s + DS, s1)), -0.35), sec.at(Math.min(s + DS, s1), k * (WALL + 0.5), -0.2));
    }
  }
}

function city(sec, names, spacing, near, far, v = -30, from = 12) {
  for (let s = from; s < sec.length; s += spacing) {
    for (const side of [-1, 1]) {
      if (sec.random() < 0.2) continue;
      const u = side * (near + sec.random() * (far - near));
      sec.put(names[Math.floor(sec.random() * names.length)], s, u, v, sec.random() < 0.5 ? 0 : Math.PI / 2,
        [0.85, 1, 1.2][Math.floor(sec.random() * 3)]);
    }
  }
}

function traffic(sec, u, v, speed, count = 2) {
  for (let i = 0; i < count; i++) {
    sec.mover('traffic', { proto: 'traffic', from: sec.beside(0, u, v).map(x => round(x, 10)),
      to: sec.beside(sec.length, u, v).map(x => round(x, 10)), speed, phase: round((i + sec.random() * 0.4) / count) });
  }
}
function drones(sec, count) {
  for (let i = 0; i < count; i++) {
    const s = 40 + sec.random() * (sec.length - 80), side = i % 2 ? 1 : -1;
    const pt = (u, v, ds) => sec.beside(s + ds, side * u, v).map(x => round(x, 10));
    sec.mover('drone', { proto: 'drone', from: pt(17, 8 + sec.random() * 5, -20), to: pt(24, 12, 20), speed: 4 + sec.random() * 3, phase: round(sec.random()) });
  }
}
/** A viaduct crossing over (v > 0) or under the road, with something moving on it. */
function crossing(sec, s, v, width, kind, color = 'concrete') {
  sec.block('matte', color, s, 0, v, [110, 1.2, width]);
  for (const side of [-1, 1]) {
    sec.block('glow', 'violet', s, 0, v + 0.75, [110, 0.16, 0.16], 0);
    sec.block('matte', 'concrete2', s, side * 19, (v - 0.6 - 32) / 2, [2.6, v - 0.6 + 32, 2.6]);
  }
  const at = u => sec.beside(s, u, v + 0.6).map(x => round(x, 10));
  if (kind === 'train') sec.mover('train', { proto: 'train_car', from: at(-95), to: at(95), speed: 24, cars: 4, gap: 16, phase: 0 });
  else sec.mover('traffic', { proto: 'traffic', from: at(55), to: at(-55), speed: 15, phase: round(sec.random()) });
}
function signalArch(sec, s, green = true) {
  for (const side of [-1, 1]) sec.box('matte', 'metal', s, side * 12.6, 3.9, [0.35, 7.8, 0.35]);
  sec.box('matte', 'dark', s, 0, 7.9, [25.6, 0.45, 0.45]);
  for (const u of [-7.2, -2.4, 2.4, 7.2]) {
    sec.box('matte', 'dark', s, u, 7.2, [1, 1, 0.5]);
    sec.box('glow', green ? 'dark2' : 'red', s, u, 7.2, [0.7, 0.7, 0.56]);
    if (green) sec.mover('signal', { proto: 'signal_lamp', at: s, position: sec.at(s - 0.35, u, 7.2).map(x => round(x, 100)) });
  }
}

// --------------------------------------------------------------------------- districts
const sections = [];
function section(id, district, pieces, style, lampColor, build, options = {}) {
  const sec = new Section(id, district, pieces, options);
  buildRoad(sec);
  buildBarriers(sec, style);
  if (lampColor) lamps(sec, lampColor);
  build(sec);
  sections.push(sec);
  return sec;
}

// connectors: short recovery stretches that also change heading or height
const plain = sec => { supports(sec, 40); city(sec, ['tower_a', 'tower_b'], 36, 40, 90); traffic(sec, 34, -9, 16, 1); };
section('link_straight', 'link', [[112, 0, 0]], 'standard', 'cyan', plain);
section('link_left', 'link', [[120, -30, 0]], 'standard', 'cyan', plain);
section('link_right', 'link', [[120, 30, 0]], 'standard', 'magenta', plain);
section('link_up', 'link', [[120, 0, 6]], 'standard', 'cyan', plain);
section('link_down', 'link', [[120, 0, -6]], 'standard', 'magenta', plain);

// 1 Ghost Frequency: deserted delivery street, shuttered depot, elevated rail
section('ghost_depot', 'ghost', [[56, 0, 0], [208, 42, 0], [72, 0, 0]], 'kerb', 'amber', sec => {
  apron(sec, 'dark2', 40);
  for (let s = 48; s < sec.length - 40; s += 24) {
    sec.put('warehouse', s, -27, -0.3);                         // depot wraps the inside of the bend
    if (s % 48 === 0) sec.put('warehouse', s + 8, 31, -0.3);
    else sec.put('container', s, 17.5, -0.3, sec.random() * 0.4);
  }
  crossing(sec, 232, 10.5, 8, 'train', 'rust');
  for (let s = 16; s < sec.length; s += 32) sec.box('matte', 'rust', s, 17, 0, [0.6, 1, 0.6]);
  sec.box('matte', 'metal', 96, 14, 2.5, [0.3, 5, 0.3]);
  sec.mover('blink', { proto: 'broken_lamp', position: sec.at(96, 13.6, 5.2).map(x => round(x, 100)) });
  city(sec, ['tower_b'], 48, 65, 110);
});
section('ghost_climb', 'ghost', [[48, 0, 0], [208, -42, 9], [96, 0, 0]], 'kerb', 'amber', sec => {
  apron(sec, 'dark2', 34, END, 168);
  supports(sec, 40, s => s < 168);
  for (let s = 40; s < 150; s += 26) { sec.put('warehouse', s, 29, -0.3); sec.put('warehouse', s + 12, -29, -0.3); }
  for (let s = 24; s < sec.length - 16; s += 20) {             // the rail line runs alongside
    sec.block('matte', 'rust', s, -19, 9, [6, 1, 20.5]);
    if (s % 40 === 24) sec.block('matte', 'concrete2', s, -19, -10, [1.4, 37, 1.4]);
  }
  sec.mover('train', { proto: 'train_car', from: sec.beside(48, -19, 9.6).map(x => round(x, 10)),
    to: sec.beside(256, -19, 9.6).map(x => round(x, 10)), speed: 19, cars: 3, gap: 16, phase: 0.5 });
  city(sec, ['tower_a', 'tower_c'], 40, 48, 100, -30, 160);
  drones(sec, 2);
});

// 2 The Silent Lane: tight S-bend service yard, mechanic, tram viaduct, opening gate
section('silent_yard', 'silent', [[32, 0, 0], [112, 43, 0], [128, -86, 0], [112, 43, 0], [32, 0, 0]], 'steel', 'cyan', sec => {
  apron(sec, 'concrete2', 30);
  for (let s = 56; s < sec.length - 56; s += 34) {
    const side = Math.floor(s / 34) % 2 ? 1 : -1;
    sec.put('workshop', s, side * 24, -0.3, side > 0 ? Math.PI : 0);
    sec.put('container', s + 16, -side * 19, -0.3, sec.random());
    sec.put('container', s + 16, -side * 19, 2.5, sec.random() * 0.3);
  }
  for (const s of [88, 168, 248, 328]) signalArch(sec, s);
  city(sec, ['tower_b'], 52, 50, 95);
  drones(sec, 3);
});
section('silent_gate', 'silent', [[64, 0, 0], [96, -24, 0], [96, 24, 0], [64, 0, 0]], 'steel', 'cyan', sec => {
  apron(sec, 'concrete2', 30);
  for (let s = 40; s < 150; s += 22) sec.put('workshop', s, s % 44 < 22 ? -23 : 23, -0.3, s % 44 < 22 ? 0 : Math.PI);
  crossing(sec, 128, 10, 10, 'train', 'teal');
  for (const u of [-14, 14]) sec.box('matte', 'concrete', 240, u, 4.2, [3.4, 9.4, 3]);
  sec.box('matte', 'concrete', 240, 0, 9.6, [31, 1.6, 3]);
  sec.box('glow', 'amber', 238.4, 0, 9, [24, 0.25, 0.1]);
  for (const side of [-1, 1]) {
    sec.mover('gate', { proto: 'gate_leaf', at: 240, position: sec.at(240, 0, 0).map(x => round(x, 100)),
      yaw: round(sec.frame(240).h + (side > 0 ? 0 : Math.PI), 10000), slide: 11.6 });
  }
  signalArch(sec, 272);
  city(sec, ['tower_a'], 48, 45, 90);
});

// 3 Mirror District: tight glass canyon, sunken plaza, one red signal seen only in the glass
function mirrorWall(sec, s0, s1, side) {
  for (let s = s0; s < s1; s += 4) {
    sec.strip('mirror', s % 16 ? 'glass' : 'glass2', s, Math.min(s + 4, s1), [side * 17, 0.2], [side * 17, 13]);
    if (s % 8 === 0) sec.box('matte', 'steel', s, side * 17, 6.6, [0.12, 13, 0.18]);
  }
}
section('mirror_plaza', 'mirror', [[48, 0, 0], [144, -48, 0], [144, 48, 0], [48, 0, 0]], 'glass', 'cyan', sec => {
  supports(sec, 64);
  for (let k = 0; k < 4; k++) sec.block('matte', k % 2 ? 'concrete' : 'concrete2', 136, 30 + k * 5, -3 - k * 2.2, [6, 1, 96 - k * 12]);
  sec.block('mirror', 'water', 136, 52, -11, [26, 0.2, 52]);
  sec.block('glow', 'cyan', 136, 52, -10.8, [14, 0.1, 0.6]);
  mirrorWall(sec, 48, 240, -1);
  // staged reflection: real geometry behind the glass, mirrored; its red signal has no twin on the road
  for (let s = 64; s < 232; s += 32) {
    sec.box('matte', 'metal', s, -22, 4, [0.3, 8, 0.3]);
    sec.box('glow', 'dark2', s, -22, 8, [0.8, 0.8, 0.5]);
  }
  sec.box('glow', 'red', 159.6, -22, 8, [1.5, 1.5, 0.6]);
  sec.strip('streak', 'red', 146, 164, [-10.6, 0.03], [-9.4, 0.03]);
  for (let s = 24; s < sec.length; s += 28) {
    sec.put(s % 56 === 24 ? 'tower_c' : 'tower_a', s, -36, -30);
    if (s < 80 || s > 210) sec.put('tower_a', s, 27, -30);
    else sec.put('tower_c', s, 74, -30);
  }
  traffic(sec, 24, -16, 12, 2);
});
section('mirror_canyon', 'mirror', [[48, 0, 0], [144, 40, 0], [144, -40, 0], [48, 0, 0]], 'glass', 'magenta', sec => {
  supports(sec, 64);
  mirrorWall(sec, 56, 168, 1);
  mirrorWall(sec, 224, 336, -1);
  for (let s = 20; s < sec.length; s += 26) {
    for (const side of [-1, 1]) sec.put(sec.random() < 0.5 ? 'tower_a' : 'tower_c', s, side * (27 + sec.random() * 5), -30, 0, 1);
  }
  for (const s of [112, 272]) {                                  // sky bridges high above
    sec.block('glass', 'glass', s, 0, 17, [56, 4, 6]);
    sec.block('glow', 'cyan', s, 0, 14.9, [56, 0.2, 0.3]);
  }
  for (let i = 0; i < 10; i++) {
    const s = 40 + i * 32, side = i % 2 ? 1 : -1;
    sec.mover('lift', { proto: 'lift_light', from: sec.beside(s, side * 20, 1).map(x => round(x, 10)),
      to: sec.beside(s, side * 20, 26).map(x => round(x, 10)), speed: 3 + i % 4, phase: round(sec.random()) });
  }
  drones(sec, 3);
});

// 4 Server Bridge: cable-stayed span over a wide canal: climb, crest, long descent
function canal(sec, from, to) {
  for (let s = from; s < to; s += 16) {
    for (let k = -3; k < 3; k++) {
      sec.block('wet', (s / 16 + k) % 2 ? 'water' : 'water2', s + 8, k * 44 + 22, -22 - sec.frame(s + 8).p[1], [44, 0.2, 16.4]);
    }
    if (s % 48 === 0) for (const u of [-60, 48]) sec.block('streak', 'cyan', s, u + sec.random() * 20, -21.8 - sec.frame(s).p[1], [1.2, 0.05, 14]);
  }
}
function pylon(sec, s, color) {
  for (const side of [-1, 1]) {
    const base = sec.beside(s, side * 15, -26), top = sec.beside(s, side * 13, 44);
    sec.mesh.rod('matte', 'steel', base, top, 1.1, 8);
    sec.mesh.box('glow', color, [top[0], top[1] + 1, top[2]], [1.6, 2, 1.6]);
    for (const dir of [-1, 1]) for (let k = 1; k <= 6; k++) {
      const anchor = sec.at(clamp(s + dir * k * 17, 0, sec.length), side * 12.4, 0.2);
      sec.mesh.rod('matte', 'white', sec.beside(s, side * 13.3, 24 + k * 3), anchor, 0.09, 4);
      sec.box('glow', color, s + dir * k * 17, side * 12.6, 0.45, [0.7, 0.5, 1]);
    }
  }
  sec.block('matte', 'steel', s, 0, 36, [27, 1.4, 1.4]);
}
section('bridge_climb', 'bridge', [[64, 0, 0], [240, 12, 12], [80, -12, 0]], 'cable', 'cyan', sec => {
  canal(sec, 48, sec.length);
  supports(sec, 40, s => s > 56);
  pylon(sec, 208, 'cyan');
  city(sec, ['tower_b', 'tower_a'], 34, 120, 190, -30, 100);
  traffic(sec, 46, -16, 13, 2);
});
section('bridge_descent', 'bridge', [[64, 0, 0], [112, -28, -2], [176, 28, -10], [56, 0, 0]], 'cable', 'cyan', sec => {
  canal(sec, 0, sec.length - 48);
  supports(sec, 40, s => s < sec.length - 90);
  pylon(sec, 120, 'magenta');
  city(sec, ['tower_b', 'tower_c'], 34, 120, 190);
  traffic(sec, -48, -16, 17, 2);
  drones(sec, 2);
});

// 5 Violet Interchange: banked ramps around the ring tower, stacked highways, one jump
function ringTower(sec, s, u) {
  sec.block('glass', 'glass2', s, u, 20, [16, 104, 16]);
  for (let v = -20; v < 72; v += 7) sec.block('window', v % 14 ? 'violet' : 'cyan', s, u, v, [16.3, 0.8, 16.3]);
  const c = sec.beside(s, u, 30), top = sec.beside(s, u, 60);
  sec.mesh.ring('glow', 'violet', c, 30, 0.8, [1, 0, 0], [0, 0, 1], 40);
  sec.mesh.ring('glow', 'magenta', top, 22, 0.55, [1, 0, 0], [0, 0, 1], 32);
}
section('violet_ramp', 'violet', [[48, 0, 0], [304, 88, 12], [48, 0, 0]], 'fins', 'magenta', sec => {
  supports(sec, 40, s => s > 150 && s < 250);
  ringTower(sec, 200, -74);
  crossing(sec, 200, 10, 11, 'traffic');
  crossing(sec, 136, -12, 14, 'traffic');
  crossing(sec, 280, -10, 12, 'traffic');
  crossing(sec, 312, 15, 9, 'train', 'dark2');
  city(sec, ['tower_a', 'tower_b'], 40, 70, 130);
});
section('violet_jump', 'violet', [[48, 0, 0], [152, -88, 0], [200, 0, 0]], 'fins', 'magenta', sec => {
  const { lip, land } = sec.options.jump;
  supports(sec, 40, s => s > lip - 14 && s < land + 14);
  ringTower(sec, 120, 72);
  crossing(sec, 80, -11, 12, 'traffic');
  sec.block('matte', 'dark', (lip + land) / 2, 0, -8, [70, 1, 9]);            // service deck in the gap
  sec.block('glow', 'amber', (lip + land) / 2, 0, -7.4, [70, 0.12, 0.4]);
  for (const [s, dir] of [[lip - 2, -1], [land + 2, 1]]) {
    sec.box('glow', 'amber', s + dir * -1.8, 0, 0.05, [22, 0.1, 0.5]);
    for (let k = 0; k < 4; k++) for (const u of [-7.2, -2.4, 2.4, 7.2]) {
      sec.strip('paint', 'yellow', s + dir * (k * 5 + 1) - 0.6, s + dir * (k * 5 + 1) + 0.6, [u - 1.1, 0.03], [u + 1.1, 0.03]);
    }
    for (const side of [-1, 1]) sec.box('glow', 'magenta', s + dir * -1.8, side * 12.3, 2.2, [0.45, 4.4, 0.45]);
  }
  crossing(sec, 344, 11, 10, 'train', 'dark2');
  city(sec, ['tower_c', 'tower_b'], 40, 55, 120);
  drones(sec, 3);
}, { jump: { lip: 264, land: 282, up: 1.5, down: 0.7 } });

// 6 Packet Storm: flooded industrial waterfront with one covered stretch
function waterfront(sec) {
  for (let s = 16; s < sec.length - 8; s += 16) {
    sec.block('wet', s % 32 ? 'water' : 'water2', s + 8, 40, -7 - sec.frame(s + 8).p[1] * 0.4, [52, 0.2, 16.6]);
  }
  supports(sec, 32);
  for (let s = 40; s < sec.length - 32; s += 46) {
    sec.put(['tank', 'chimney', 'tank', 'crane'][Math.floor(s / 46) % 4], s, -(32 + sec.random() * 14), -12);
    sec.put('container', s + 20, -20, -6, sec.random());
    if (s % 92 < 46) sec.put('crane', s + 10, 52, -12, Math.PI);
  }
  city(sec, ['tower_b'], 56, 90, 140);
}
section('packet_docks', 'packet', [[48, 0, 0], [192, 36, -12], [144, -36, 0]], 'hazard', 'amber', sec => {
  waterfront(sec);
  for (const s of [96, 208, 320]) sec.mover('blink', { proto: 'broken_lamp', position: sec.beside(s, 30, 6).map(x => round(x, 100)) });
  traffic(sec, 34, -4, 10, 1);
  drones(sec, 2);
});
section('packet_cover', 'packet', [[64, 0, 0], [128, -40, 0], [128, 40, 0], [64, 0, 0]], 'hazard', 'amber', sec => {
  waterfront(sec);
  for (let s = 112; s < 272; s += 16) {
    for (const side of [-1, 1]) sec.box('matte', 'rust', s, side * 13, 3.7, [0.7, 7.4, 0.7]);
    sec.box('matte', 'dark2', s + 8, 0, 7.9, [28, 0.5, 16.2]);
    sec.box('matte', 'metal', s, 0, 7.4, [26, 0.6, 0.6]);
    sec.box('glow', 'amber', s + 8, 0, 7.55, [9, 0.15, 0.5]);
  }
}, { covered: [112, 272] });

// 7 Root Tunnel: conduits, cooling fans, a train behind glass, light pools, curved exit
function tunnel(sec, s0, s1, windowSide) {
  const arch = [[13.4, -0.2], [13.4, 5], [10.6, 8.4], [5, 10.4], [0, 10.9]];
  const profile = [...arch.map(([u, v]) => [-u, v]), ...arch.slice(0, -1).reverse()];
  for (let s = s0; s < s1; s += 4) {
    for (let i = 0; i < profile.length - 1; i++) {
      const wall = i === (windowSide > 0 ? profile.length - 2 : 0);
      if (wall && s > s0 + 40 && s < s1 - 40) continue;
      sec.strip('matte', (s / 4) % 2 ? 'dark' : 'dark2', s, s + 4, profile[i], profile[i + 1]);
    }
    if (s % 24 < 8) sec.box('glow', s % 48 < 24 ? 'cyan' : 'violet', s + 2, 0, 10.65, [6, 0.14, 1.4]);
    if (s % 24 === 0 && s + 12 <= sec.length) sec.pool('pool', s + 6, 7, 5.5);
    for (const [side, v, color] of [[-1, 2, 'teal'], [-1, 3, 'rust'], [1, 6, 'metal']]) {
      sec.strip('matte', color, s, s + 4, [side * 13, v], [side * 13, v + 0.45]);
    }
  }
  for (const s of [s0, s1]) {                                    // portals
    for (const side of [-1, 1]) sec.box('matte', 'concrete', s, side * 15, 5.4, [3, 11.4, 1.6]);
    sec.box('matte', 'concrete', s, 0, 12.2, [33, 2.4, 1.6]);
    sec.box('glow', 'violet', s + (s === s0 ? -1 : 1), 0, 11.6, [22, 0.3, 0.2]);
  }
  for (let s = s0 + 40; s < s1 - 40; s += 4) {                    // glass, then the train gallery
    sec.strip('mirror', 'glass', s, s + 4, [windowSide * 13.4, 0.3], [windowSide * 13.4, 4.6]);
    if (s % 8 === 0) sec.box('matte', 'steel', s, windowSide * 13.4, 2.4, [0.14, 4.6, 0.3]);
    sec.strip('matte', 'dark', s, s + 4, [windowSide * 13.4, -0.2], [windowSide * 22, -0.2]);
    sec.strip('matte', 'dark2', s, s + 4, [windowSide * 22, -0.2], [windowSide * 22, 6]);
    sec.strip('glow', 'cyan', s, s + 4, [windowSide * 21.9, 5.2], [windowSide * 21.9, 5.4]);
  }
  sec.mover('train', { proto: 'train_car', from: sec.beside(s0 + 40, windowSide * 18, 0).map(x => round(x, 10)),
    to: sec.beside(s1 - 40, windowSide * 18, 0).map(x => round(x, 10)), speed: 17, cars: 3, gap: 16, phase: 0 });
  for (let s = s0 + 24; s < s1 - 16; s += 40) {
    sec.mover('fan', { proto: 'fan', speed: 2.4, position: sec.at(s, -windowSide * 12.8, 5.2).map(x => round(x, 100)),
      yaw: round(sec.frame(s).h, 10000) });
  }
}
section('root_descent', 'root', [[48, 0, 0], [112, 0, -7], [176, 34, 0], [48, -34, 0]], 'tunnel', null, sec => {
  lamps(sec, 'cyan', 40, 12, 56);
  tunnel(sec, 72, sec.length - 32, 1);
  supports(sec, 40);
  city(sec, ['tower_a'], 40, 55, 100, -30, 8);
}, { covered: [72, 352] });
section('root_exit', 'root', [[64, 0, 0], [144, -54, 0], [112, 54, 7], [64, 0, 0]], 'tunnel', null, sec => {
  lamps(sec, 'cyan', 40, sec.length - 100);
  tunnel(sec, 32, 248, -1);
  supports(sec, 40);
  city(sec, ['tower_c', 'tower_a'], 30, 38, 90, -30, 264);
  drones(sec, 2);
}, { covered: [32, 248] });

// 8 Memory Loop: rooftop tram terminal, then the opening street, transformed
section('memory_roof', 'memory', [[56, 0, 0], [128, 32, 0], [128, -32, 0], [72, 0, 0]], 'parapet', 'magenta', sec => {
  apron(sec, 'concrete', 34);
  for (let s = 48; s < sec.length - 56; s += 22) {
    sec.put('canopy', s, -22, -0.3);
    sec.put('canopy', s, 22, -0.3, Math.PI);
    if (s % 44 < 22) sec.put('blossom', s + 8, 29, -0.3);
  }
  for (const side of [-1, 1]) for (let s = 40; s < sec.length - 40; s += 4) {
    for (const du of [-0.7, 0.7]) sec.block('matte', 'steel', s + 2, side * 17 + du, -0.2, [0.12, 0.1, 4.1]);
  }
  for (const s of [80, 190, 280]) sec.put('tram', s, s === 190 ? 17 : -17, -0.2);
  for (let s = 64; s < sec.length - 48; s += 48) sec.block('glass', 'glass2', s, 0, -16 - sec.frame(s).p[1], [58, 26, 42]);
  city(sec, ['tower_a', 'tower_b'], 40, 60, 120);
});
section('memory_street', 'memory', [[56, 0, 0], [208, -44, -8], [72, 44, 0]], 'parapet', 'magenta', sec => {
  apron(sec, 'dark2', 36);
  supports(sec, 48);
  for (let s = 48; s < sec.length - 40; s += 30) {
    sec.put('warehouse', s, 28, -0.3);
    sec.put('warehouse', s + 8, -30, 9 + (s % 60) / 6, 0.2);     // the depot, lifted off the ground
    sec.put('blossom', s + 15, -17, -0.3);
    sec.strip('glow', 'violet', s, s + 14, [-19, 0.1], [-19, 0.22]);
  }
  crossing(sec, 120, 12, 8, 'train', 'dark2');
  sec.box('matte', 'metal', 232, -14, 2.5, [0.3, 5, 0.3]);       // the familiar broken signal, other side
  sec.mover('blink', { proto: 'broken_lamp', position: sec.at(232, -13.6, 5.2).map(x => round(x, 100)) });
  city(sec, ['tower_c'], 48, 58, 100);
  drones(sec, 2);
});

// --------------------------------------------------------------------------- export
buildKit();
const DISTRICTS = [
  { id: 'ghost', name: 'Ghost Frequency', fog: '#241a3c', sky: '#0b0a1f', hemi: '#8f8ad8', rain: 0.25, hum: 55, wind: 420 },
  { id: 'silent', name: 'The Silent Lane', fog: '#102e36', sky: '#07121c', hemi: '#7fd0d8', rain: 0.15, hum: 73, wind: 300 },
  { id: 'mirror', name: 'Mirror District', fog: '#17284e', sky: '#080d24', hemi: '#94b8ff', rain: 0.2, hum: 98, wind: 700 },
  { id: 'bridge', name: 'Server Bridge', fog: '#1b2350', sky: '#090b26', hemi: '#8fc4ff', rain: 0.35, hum: 49, wind: 950 },
  { id: 'violet', name: 'Violet Interchange', fog: '#3a1a55', sky: '#130a2a', hemi: '#c99aff', rain: 0.2, hum: 82, wind: 520 },
  { id: 'packet', name: 'Packet Storm', fog: '#1d2a38', sky: '#0a1018', hemi: '#9aaed0', rain: 1, hum: 44, wind: 1300 },
  { id: 'root', name: 'Root Tunnel', fog: '#0c1a2a', sky: '#060a16', hemi: '#6fb6e8', rain: 0.1, hum: 61, wind: 180 },
  { id: 'memory', name: 'Memory Loop', fog: '#421c48', sky: '#160a26', hemi: '#e59ad8', rain: 0.15, hum: 65, wind: 460 }
];

fs.mkdirSync(OUT, { recursive: true });
for (const f of fs.readdirSync(OUT)) if (/\.(glb|json)$/.test(f)) fs.unlinkSync(path.join(OUT, f));
writeGLB(path.join(OUT, 'kit.glb'), [...kit]);

const manifestSections = [];
for (const sec of sections) {
  const samples = sec.path.map(q => ({
    distance: q.s, position: q.p.map(x => round(x)), tangent: q.T.map(x => round(x, 100000)),
    right: mul(q.X, -1).map(x => round(x, 100000)), heading: round(q.h, 100000), bank: round(q.bank, 100000),
    section: sec.district
  }));
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const b of sec.mesh.buckets.values()) {
    for (let i = 0; i < b.pos.length; i++) {
      min[i % 3] = Math.min(min[i % 3], b.pos[i]);
      max[i % 3] = Math.max(max[i % 3], b.pos[i]);
    }
  }
  const end = q => ({ position: q.position, tangent: q.tangent, right: q.right, heading: q.heading, bank: q.bank, elevation: q.position[1] });
  const last = samples[samples.length - 1];
  const jump = sec.options.jump;
  const meta = {
    id: sec.id, district: sec.district, version: 1, length: sec.length, totalLength: sec.length,
    laneCount: LANES, laneWidth: LANE_W, roadHalfWidth: HALF,
    entrance: end(samples[0]), exit: end(last),
    bounds: { min: min.map(x => round(x, 10)), max: max.map(x => round(x, 10)) },
    ...(jump ? { jump: { start: jump.lip - 6, end: jump.land + 6, lip: jump.lip, land: jump.land, height: 2.6 } } : {}),
    ...(sec.options.covered ? { covered: sec.options.covered } : {}),
    instances: sec.instances, movers: sec.movers, samples
  };
  writeGLB(path.join(OUT, sec.id + '.glb'), [[sec.id, sec.mesh]]);
  fs.writeFileSync(path.join(OUT, sec.id + '.json'), JSON.stringify(meta));
  manifestSections.push({ id: sec.id, district: sec.district, length: sec.length,
    turn: round(last.heading, 100000), rise: round(last.position[1]) });
}
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify({
  name: 'Neon Drift Protocol', version: 1, units: 'metres', kit: 'kit.glb',
  laneCount: LANES, laneWidth: LANE_W, roadHalfWidth: HALF,
  districts: DISTRICTS.map(d => ({ ...d, sections: sections.filter(s => s.district === d.id).map(s => s.id) })),
  links: sections.filter(s => s.district === 'link').map(s => s.id),
  external: ['/models/neon_city/cyber_skyline.glb'],
  sections: manifestSections
}));

let bytes = 0;
for (const f of fs.readdirSync(OUT)) bytes += fs.statSync(path.join(OUT, f)).size;
for (const s of sections) {
  console.log(`${s.id.padEnd(15)} ${String(s.length).padStart(4)} m ${String(s.mesh.tris).padStart(6)} tris ${String(s.instances.length).padStart(4)} instances ${String(s.movers.length).padStart(3)} movers`);
}
console.log(`kit ${kit.size} prototypes | ${sections.length} sections | ${(bytes / 1e6).toFixed(1)} MB -> ${path.relative(ROOT, OUT)}`);
