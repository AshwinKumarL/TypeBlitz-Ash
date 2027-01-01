import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EmberEndless } from '../src/emberWorld.js';
import { SnowRaceView } from '../src/snowRaceView.js';
import { LANE_CENTERS } from '../shared/raceConfig.js';

const folder = new URL('../public/models/ember/endless/', import.meta.url);
const loader = new GLTFLoader();
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera();
const world = await EmberEndless.load(scene, {
  seed: 'suncoil-test',
  atmosphere: false,
  loadJSON: async name => JSON.parse(await readFile(new URL(name, folder), 'utf8')),
  loadGLB: async name => {
    const buffer = await readFile(new URL(name, folder));
    return loader.parseAsync(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength), '');
  },
});
world.previewSuncoil = true;
world.reset('suncoil-test');
await world.update(40);
const section = world.path[0];
assert.equal(section.def.meta.id, 'suncoil');
assert.ok(section.group);
assert.ok(world.backdrop.getObjectByName('BACKDROP_EMBER'));
const view = new SnowRaceView(scene, [], camera);
Object.assign(view, { active: true, world, length: 2000, routeOffset: 40 });
const car = new THREE.Vector3();
const rival = new THREE.Object3D();
const up = new THREE.Vector3(0, 1, 0);
let maxBank = 0;
for (const sample of section.def.meta.samples) {
  const d = sample.distance;
  if (d < view.routeOffset) continue;
  const offset = d - view.routeOffset;
  const lane = LANE_CENTERS[1];
  view.routeMotion = {};
  view.place(offset, car, lane, 'green', 1 / 60);
  const player = world.getLanePosition(d, view.laneIndex(lane));
  assert.ok(player.applyQuaternion(view.turn).add(world.root.position).distanceTo(car) < 1e-5);
  for (const rivalLane of LANE_CENTERS) {
    view.projectRacer(rival, offset, rivalLane);
    assert.ok(Math.abs(rival.position.y) < 1e-4, 'Rival must follow the banked surface');
    assert.ok(up.clone().applyQuaternion(rival.quaternion).distanceTo(up) < 1e-5);
    view.restoreRacers();
  }
  maxBank = Math.max(maxBank, Math.abs(sample.right[1]));
}
assert.ok(maxBank > 0.34);
assert.ok(world.getPositionAtDistance(section.end).distanceTo(new THREE.Vector3(-150, 0, 480)) < 1e-5);
await world.update(section.end + 1);
assert.ok(world.isReady(section.end + 1));
assert.notEqual(world.getSectionAtDistance(section.end + 1).id, 'suncoil');
view.stop();
assert.deepEqual(camera.up.toArray(), [0, 1, 0]);
assert.equal(scene.children.length, 0);
console.log('Suncoil GLB, backdrop, banked four-lane placement, section exit and cleanup passed.');
