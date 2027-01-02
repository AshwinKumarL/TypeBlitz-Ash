import assert from 'node:assert/strict';
import * as T from 'three';
import { orderFor, pathFor, sections, sample, halfWidth } from '../src/castle/route.js';
import { buildKit } from '../src/castle/kit.js';
import { buildings, decorate } from '../src/castle/landmarks.js';
import { buildSection } from '../src/castle/scenery.js';

const kit = buildKit(buildings),
  mat = new T.MeshBasicMaterial({ side: T.DoubleSide });
const materials = { kit: mat, paving: mat, trim: mat, stone: mat, channel: mat, water: mat };
for (const geometry of Object.values(kit))
  for (const attr of Object.values(geometry.attributes))
    assert.ok(attr.array.every(Number.isFinite), 'Kit geometry contains a non-finite coordinate');
for (const id of Object.keys(sections)) {
  const path = pathFor(id),
    { samples, length } = path;
  assert.ok(samples[0].p.length() < 0.0001 && length > 90, id);
  assert.ok(Math.abs(samples.at(-1).q.w) > 0.999, id + ' exit rotation');
  assert.ok(Math.abs(samples[0].q.w) > 0.999, id + ' entry rotation');
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1],
      b = samples[i];
    assert.ok(b.d > a.d && a.q.angleTo(b.q) < 0.2, id + ' frame at ' + i);
    assert.ok(Math.abs(b.q.length() - 1) < 1e-5);
  }
  for (const variant of [0, 4, 10, 16]) {
    const g = buildSection(id, kit, materials, variant, decorate);
    g.updateMatrixWorld(true);
    const road = g.children.find(
      (n) =>
        n.userData.sectionGeometry &&
        n.geometry.attributes.uv &&
        n.geometry.index &&
        Math.abs(n.geometry.attributes.position.getX(0) + halfWidth) < 0.01
    );
    assert.ok(road, id + ' stone road');
    const moat = g.children.find(n => n.material === materials.water && n.geometry?.type === 'BoxGeometry' && n.geometry.parameters.width === 470);
    if (moat) {
      const surface = moat.position.y + moat.geometry.parameters.height / 2;
      const vertices = road.geometry.getAttribute('position');
      for (let i = 0; i < vertices.count; i++) {
        assert.ok(vertices.getY(i) > surface, id + ' paving submerged at vertex ' + i);
      }
    }
    road.geometry.computeBoundingSphere();
    assert.ok(Number.isFinite(road.geometry.boundingSphere.radius));
    const obstacles = g.children.filter(
      (n) => n.isInstancedMesh && !['merlon', 'glint', 'sunpatch', 'plank'].includes(n.name)
    );
    const cast = new T.Raycaster(),
      hitsByType = new Set();
    for (let d = 1; d < length - 1; d += 2.7) {
      const f = sample(path, d);
      if (id === 'drawbridge' && d / length > 0.31 && d / length < 0.57) continue;
      const up = new T.Vector3(0, 1, 0).applyQuaternion(f.q);
      for (const lane of [-8.65, -7.2, -2.4, 2.4, 7.2, 8.65]) {
        const pos = new T.Vector3(lane, 1, 0).applyQuaternion(f.q).add(f.p);
        cast.set(pos, up.clone().negate());
        const hits = cast.intersectObject(road, false);
        assert.ok(hits.length && Math.abs(hits[0].distance - 1) < 0.12, id + ' lane at ' + d);
        cast.set(pos.clone().addScaledVector(up, -0.8), up);
        cast.far = 3.9;
        for (const hit of cast.intersectObjects(obstacles, false)) {
          hitsByType.add(hit.object.name + '@' + Math.round(d));
        }
        cast.far = Infinity;
        if (Math.abs(lane) <= 7.2) {
          const forward = new T.Vector3(0, 0, 1).applyQuaternion(f.q);
          const cameraFrame =
            id === 'loop'
              ? f.q
              : new T.Quaternion().setFromAxisAngle(
                  new T.Vector3(0, 1, 0),
                  Math.atan2(forward.x, forward.z)
                );
          const ray = new T.Vector3(0, 3.55, -10.8).applyQuaternion(cameraFrame);
          cast.set(pos.clone().addScaledVector(up, 0.2), ray.clone().normalize());
          cast.far = ray.length();
          for (const hit of cast.intersectObjects(obstacles, false))
            hitsByType.add('camera ' + hit.object.name + '@' + Math.round(d));
          cast.far = Infinity;
        }
      }
    }
    assert.equal(hitsByType.size, 0, id + ' clearance: ' + [...hitsByType].join(', '));
    if (id === 'loop') {
      const crown = samples.reduce((a, b) => (a.p.y > b.p.y ? a : b));
      assert.ok(new T.Vector3(0, 1, 0).applyQuaternion(crown.q).y < -0.96);
      assert.ok(crown.p.y > 48);
    }
    g.traverse((n) => {
      if (n.isInstancedMesh) n.dispose();
      if (n.userData.sectionGeometry) n.geometry.dispose();
    });
  }
}
for (const mode of ['race', 'timed', 'endless'])
  for (let i = 0; i < 96; i++) {
    const order = orderFor('castle-' + i, mode);
    assert.deepEqual(order, orderFor('castle-' + i, mode));
    assert.equal(order[0], 'gate');
    const vault = order.indexOf('vault');
    if (vault >= 0) assert.deepEqual(order.slice(vault - 1, vault + 2), ['descent', 'vault', 'spring']);
    if (mode !== 'endless') assert.ok(!order.includes('loop'));
    else assert.ok(order.includes('loop') && order.length === 16);
    assert.ok(Math.abs(order.reduce((y, id) => y + pathFor(id).samples.at(-1).p.y, 0)) < 1e-5);
  }
console.log(
  'Castle Run verified. Road mesh and all four lanes, complete inversion, section frames and 288 seeded plans.'
);
