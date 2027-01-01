// Neon Drift world: routing, seams, limits, clearance, variety, streaming bounds and resume.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { NeonRoute, ELEVATION_RANGE } from '../src/neon/neonRoute.js';
import { NeonWorld, MAX_CACHED, SPAWN, CAR_LATERAL } from '../src/neon/neonWorld.js';
import { NeonWorldView } from '../src/neonWorldView.js';

globalThis.self ??= globalThis;
const DIR = new URL('../public/models/neon/city/', import.meta.url);
const loadJSON = async (name) => JSON.parse(fs.readFileSync(new URL(name, DIR)));
const loadGLB = async (name) => {
  const url = name.startsWith('/') ? new URL('../public' + name, import.meta.url) : new URL(name, DIR);
  const b = fs.readFileSync(url);
  return new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '');
};
const manifest = await loadJSON('manifest.json');
const metas = await Promise.all(manifest.sections.map((s) => loadJSON(`${s.id}.json`)));
const byId = new Map(metas.map((m) => [m.id, m]));
const SEED = 'neon-drift-protocol';
const ok = (label) => console.log(`✅ ${label}`);

// --- section assets --------------------------------------------------------
assert.equal(manifest.districts.length, 8);
for (const d of manifest.districts) assert.ok(d.sections.length >= 2, d.id);
const profile = (s) => [s.right, s.tangent, s.bank];
let tris = 0;
for (const meta of metas) {
  const { samples } = meta;
  assert.deepEqual(meta.entrance.position, [0, 0, 0], meta.id);
  assert.deepEqual(profile(meta.entrance), [[-1, 0, 0], [0, 0, 1], 0], meta.id + ' entrance');
  assert.ok(Math.abs(meta.exit.tangent[1]) < 1e-9 && Math.abs(meta.exit.bank) < 1e-9, meta.id + ' exit level');
  assert.equal(meta.laneWidth, 4.8);
  assert.equal(meta.length % 8, 0, meta.id + ' dash period');
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1], b = samples[i];
    const run = Math.hypot(b.position[0] - a.position[0], b.position[2] - a.position[2]);
    assert.ok(Math.abs(run - 2) < 0.01, `${meta.id} spacing ${run}`);
    assert.ok(Math.abs(b.position[1] - a.position[1]) / run <= 0.12, `${meta.id} grade at ${b.distance}`);
    assert.ok(Math.abs(b.heading - a.heading) <= 2 / 60, `${meta.id} radius below 60 m`);
    assert.ok(Math.abs(b.bank) <= THREE.MathUtils.degToRad(6.01), `${meta.id} bank`);
  }
}
ok(`${metas.length} sections: level matched ends, grade <= 12%, bank <= 6 deg, radius >= 60 m`);

// --- actual meshes: seam profile and driving corridor ----------------------
const sectionPoints = (meta, s, u, v) => {
  const a = meta.samples[Math.round(s / 2)];
  const X = new THREE.Vector3(...a.right).negate();
  const T = new THREE.Vector3(...a.tangent);
  const U = new THREE.Vector3().crossVectors(T, X).normalize();
  return new THREE.Vector3(...a.position).addScaledVector(X, u).addScaledVector(U, v);
};
const STANDARD_SEAM = [-11.4, -9.72, 9.72, 11.4].map((u) => [u, 0]); // shoulder and lane edges
for (const meta of metas) {
  const gltf = await loadGLB(`${meta.id}.glb`);
  const vertices = [];
  const solids = [];
  gltf.scene.traverse((node) => {
    if (!node.isMesh) return;
    const p = node.geometry.attributes.position;
    tris += p.count / 3;
    const flat = ['wet', 'paint', 'streak'].includes(node.material.name);
    for (let i = 0; i < p.count; i += 3) {
      const tri = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(p, i + k));
      vertices.push(...tri);
      if (!flat) solids.push(tri);
    }
  });
  for (const s of [0, meta.length]) {
    for (const [u, v] of STANDARD_SEAM) {
      const want = sectionPoints(meta, s, u, v);
      assert.ok(vertices.some((q) => q.distanceTo(want) < 0.02), `${meta.id}: no road vertex at end ${s}, u=${u}`);
    }
  }
  // corridor: 10.6 m either side, 0.3 m to 5.5 m above the road, sampled over every solid triangle
  const cells = new Map();
  meta.samples.forEach((a, i) => {
    const key = `${Math.floor(a.position[0] / 16)},${Math.floor(a.position[2] / 16)}`;
    (cells.get(key) ?? cells.set(key, []).get(key)).push(i);
  });
  const q = new THREE.Vector3(), rel = new THREE.Vector3(), tri = new THREE.Triangle();
  const hits = [];
  for (const [a, b, c] of solids) {
    tri.set(a, b, c);
    const n = Math.min(60, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / 0.7) || 1);
    for (let i = 0; i <= n && hits.length < 1; i++) for (let j = 0; j <= n - i; j++) {
      q.set(0, 0, 0).addScaledVector(a, i / n).addScaledVector(b, j / n).addScaledVector(c, 1 - (i + j) / n);
      const cx = Math.floor(q.x / 16), cz = Math.floor(q.z / 16);
      for (let x = cx - 1; x <= cx + 1; x++) for (let z = cz - 1; z <= cz + 1; z++) {
        for (const k of cells.get(`${x},${z}`) ?? []) {
          const s = meta.samples[k];
          rel.set(q.x - s.position[0], q.y - s.position[1], q.z - s.position[2]);
          const T = new THREE.Vector3(...s.tangent), X = new THREE.Vector3(...s.right).negate();
          const U = new THREE.Vector3().crossVectors(T, X).normalize();
          const along = rel.dot(T), u = rel.dot(X), v = rel.dot(U);
          if (Math.abs(along) <= 1 && Math.abs(u) < 10.6 && v > 0.3 && v < 5.5) {
            hits.push({ at: s.distance, u: +u.toFixed(1), v: +v.toFixed(1) });
          }
        }
      }
    }
    if (hits.length) break;
  }
  // the gate starts closed and is opened by the runtime before the car arrives
  assert.deepEqual(hits, [], `${meta.id}: scenery inside the driving corridor`);
}
ok(`GLB road edges meet at all ${metas.length * 2} section ends; corridor clear in all meshes (${Math.round(tris / 1000)}k triangles)`);

// --- routing ---------------------------------------------------------------
const route = (seed) => new NeonRoute(manifest, metas, seed);
const names = (seed, metres) => { const r = route(seed); r.planTo(metres); return r.path.map((e) => `${e.id}${e.mirrored ? '~' : ''}`).join(); };
assert.equal(names(SEED, 60000), names(SEED, 60000));
assert.notEqual(names(SEED, 60000), names('another-seed', 60000));
const stepped = route(SEED);
for (let d = 0; d <= 60000; d += 7.3) stepped.frame(d);
assert.equal(stepped.path.map((e) => `${e.id}${e.mirrored ? '~' : ''}`).join(), names(SEED, stepped.head.distance - 1));
ok('same seed gives the same route regardless of how it is queried');

let closest = Infinity, seamGap = 0, lowest = 0, highest = 0, maxYaw = 0;
for (let n = 0; n < 40; n++) {
  const r = route(n ? `seed-${n}` : SEED);
  r.planTo(80000);
  const cells = new Map();
  let previous = null, visit = [];
  r.path.forEach((e, i) => {
    lowest = Math.min(lowest, e.position.y);
    highest = Math.max(highest, e.position.y);
    maxYaw = Math.max(maxYaw, Math.abs(e.yaw));
    if (e.district !== previous) {
      visit.push(e.district);
      previous = e.district;
    }
    assert.ok(!i || e.district === 'link' || e.id.startsWith('link') || r.path[i - 1].id !== e.id, 'section repeated immediately');
    if (i) {
      const a = r.frame(e.start - 1e-4), b = r.frame(e.start + 1e-4);
      seamGap = Math.max(seamGap, a.position.distanceTo(b.position) - 2e-4,
        a.tangent.angleTo(b.tangent), a.right.angleTo(b.right));
    }
    for (let d = e.start; d < e.end; d += 8) {
      const p = r.frame(d).position.clone();
      const cx = Math.floor(p.x / 40), cz = Math.floor(p.z / 40);
      for (let x = cx - 1; x <= cx + 1; x++) for (let z = cz - 1; z <= cz + 1; z++) {
        for (const o of cells.get(`${x},${z}`) ?? []) {
          if (d - o.d > 200 && Math.abs(p.y - o.p.y) < 7) closest = Math.min(closest, Math.hypot(p.x - o.p.x, p.z - o.p.z));
        }
      }
      const key = `${cx},${cz}`;
      (cells.get(key) ?? cells.set(key, []).get(key)).push({ d, p });
    }
  });
  assert.deepEqual(visit.slice(0, 8), manifest.districts.map((d) => d.id), 'opening order');
  for (let i = 1; i < visit.length; i++) assert.notEqual(visit[i], visit[i - 1]);
  assert.equal(new Set(visit.slice(8, 16)).size, 8, 'each later cycle visits every district');
}
assert.ok(seamGap < 0.002, `seam gap ${seamGap}`);
assert.ok(closest > 2 * 11.8 + 6, `route comes within ${closest.toFixed(1)} m of itself`);
assert.ok(lowest >= ELEVATION_RANGE[0] - 1 && highest <= ELEVATION_RANGE[1] + 1, `elevation ${lowest}..${highest}`);
ok(`40 seeds x 80 km: seams continuous, elevation ${lowest.toFixed(0)}..${highest.toFixed(0)} m, max approach angle ` +
  `${THREE.MathUtils.radToDeg(maxYaw).toFixed(0)} deg, road never within ${closest === Infinity ? '40+' : closest.toFixed(0)} m of earlier road at the same level`);
ok('opening order fixed; later cycles shuffled with no immediate district repeat');

// --- jump ------------------------------------------------------------------
const jumpRoute = route(SEED);
jumpRoute.planTo(20000);
const jumper = jumpRoute.path.find((e) => e.def.meta.jump);
let previousLift = 0;
for (let d = jumper.start; d < jumper.end; d += 0.25) {
  const lift = jumpRoute.jumpAt(d)?.lift ?? 0;
  assert.ok(Math.abs(lift - previousLift) < 0.25, `jump snaps at ${d - jumper.start}`);
  previousLift = lift;
}
ok('jump arc and landing are continuous and depend only on distance');

// --- streaming -------------------------------------------------------------
const world = await NeonWorld.load({ seed: SEED, loadJSON, loadGLB });
let mounted = 0, cached = 0, planned = 0, instanced = 0;
for (let d = SPAWN; d < 60000; d += 30) {
  await world.stream(d);
  world.animate(d / 40, d);
  const s = world.stats();
  mounted = Math.max(mounted, s.sections); cached = Math.max(cached, s.cachedAssets); planned = Math.max(planned, s.planned);
  instanced = Math.max(instanced, world.root.children.length);
  assert.ok(world.mounted.has(world.route.entryAt(d).index), `road missing under the car at ${d}`);
}
assert.ok(mounted <= 9 && cached <= MAX_CACHED && planned <= 14 && instanced <= 9, JSON.stringify({ mounted, cached, planned }));
world.dispose();
assert.equal(world.assets.size, 0);
ok(`60 km drive: <= ${mounted} sections mounted, <= ${cached} cached, <= ${planned} planned; dispose empties the cache`);

const failing = await NeonWorld.load({ seed: SEED, loadJSON,
  loadGLB: (n) => (n === 'ghost_depot.glb' ? Promise.reject(new Error('expected test failure')) : loadGLB(n)), onError: () => {} });
await failing.stream(200);
assert.ok([...failing.mounted.values()].some((r) => r.entry.id === 'ghost_depot'), 'fallback road');
failing.dispose();
ok('a section that fails to load is replaced by a plain road');

// --- view: resume, pause, exit --------------------------------------------
const scene = new THREE.Scene();
const legacy = new THREE.Object3D();
scene.add(legacy);
const fog = new THREE.Fog('#000000', 1, 2);
scene.fog = fog;
const makeView = () => new NeonWorldView(scene, [legacy], { loadOptions: { loadJSON, loadGLB } });
const car = () => ({ position: new THREE.Vector3(0, 0, 0), container: new THREE.Object3D(), speed: 0, suspensionPitch: 0 });
const snapshot = async (resume, driven) => {
  const view = makeView();
  await view.start(SEED, resume);
  const c = car();
  c.position.z = driven;
  view.update(driven, 0.016, c);
  const e = view.world.route.entryAt(view.offset + driven);
  const out = { district: e.district, id: e.id, local: +(view.offset + driven - e.start).toFixed(6),
    y: +c.container.position.y.toFixed(6), roll: +c.container.rotation.z.toFixed(6) };
  view.stop();
  return out;
};
assert.deepEqual(await snapshot(9000, 0), await snapshot(9000, 0));
assert.deepEqual(await snapshot(9000, 0), await snapshot(8900, 100));
const direct = route(SEED);
assert.equal((await snapshot(9000, 0)).id, direct.entryAt(SPAWN + 9000).id);
ok('a saved checkpoint rebuilds the same district and road position');

// the road centre is 2.4 m to the car's left, level with its wheels
const view = makeView();
await view.start(SEED, 1234);
scene.updateMatrixWorld(true);
const road = view.world.route.frame(view.offset, CAR_LATERAL);
const under = road.position.clone().applyMatrix4(view.world.root.matrixWorld);
assert.ok(under.distanceTo(new THREE.Vector3(0, 0, 0)) < 1e-6, under.toArray().join());
assert.equal(legacy.visible, false);
const slow = car();
const jump = view.world.route;
jump.planTo(20000);
const gap = jump.path.find((e) => e.def.meta.jump);
slow.position.z = gap.start + gap.def.meta.jump.lip - view.offset;
view.logical = slow.position.z;
view.carry(slow);
assert.ok(slow.speed >= 17, 'jump carry');
view.stop();
assert.equal(legacy.visible, true);
assert.equal(scene.fog, fog);
assert.deepEqual(scene.children, [legacy]);
const quitting = makeView();
const late = quitting.start(SEED, 0);
quitting.stop();
assert.equal(await late, undefined);
assert.deepEqual(scene.children, [legacy]);
assert.equal(legacy.visible, true);
ok('exit restores scenery, fog and scene; a late load after quitting adds nothing');
console.log('ALL NEON WORLD TESTS PASSED');
process.exit(0);
