import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeridianEndless } from '../src/meridianEndless.js';

const base = new URL('../public/models/meridian/endless/', import.meta.url);
const loader = new GLTFLoader();
const options = {
  seed: 'the-meridian-run', atmosphere: false, rebaseDistance: Infinity,
  loadJSON: async name => JSON.parse(await readFile(new URL(name, base), 'utf8')),
  loadGLB: async name => {
    const data = await readFile(new URL(name, base));
    return loader.parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength), '');
  },
  onError: error => { throw error; },
};
const world = await MeridianEndless.load(new THREE.Scene(), options);
const seen = new Set();
let last;
let maxSections = 0;
for (let d = 40; d < 100000; d += 100) {
  await world.update(d);
  assert.ok(world.isReady(d));
  maxSections = Math.max(maxSections, world.path.length);
  for (const entry of world.path) {
    if (last && entry.index <= last.index) continue;
    const { meta } = entry.def;
    assert.ok(entry.group);
    seen.add(meta.id);
    assert.deepEqual(meta.entrance.position, [0,0,0]);
    assert.ok(Math.abs(meta.exit.position[1]) < 1e-8);
    assert.ok(meta.samples.every(s => s.position.every(Number.isFinite)));
    if (last) {
      assert.notEqual(last.def.meta.id, meta.id, 'Adjacent sections must differ');
      const end = new THREE.Vector3(...last.def.meta.exit.position).applyQuaternion(last.rotation).add(last.position);
      assert.ok(end.distanceTo(entry.position) < 1e-7);
      const exit = new THREE.Vector3(...last.def.meta.exit.tangent).applyQuaternion(last.rotation);
      const start = new THREE.Vector3(...meta.entrance.tangent).applyQuaternion(entry.rotation);
      assert.ok(exit.distanceTo(start) < 1e-7);
    }
    last = entry;
  }
}
assert.equal(seen.size, world.defs.length);
assert.ok(maxSections <= 7);
const distance = 99940;
const position = world.getPositionAtDistance(distance);
const section = world.getSectionAtDistance(distance);
world.reset(options.seed);
await world.update(distance);
assert.deepEqual(world.getSectionAtDistance(distance),section);
assert.ok(world.getPositionAtDistance(distance).distanceTo(position) < 1e-8);
world.dispose();
console.log('Meridian: 100 km,',seen.size,'section types, max',maxSections,'sections in memory, exact checkpoint replay.');
