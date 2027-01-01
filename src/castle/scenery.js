import * as T from 'three';
import { random } from './kit.js';
import { sample, pathFor, sections, halfWidth } from './route.js';
const vec = (x, y, z) => new T.Vector3(x, y, z);
export function buildSection(id, kit, materials, index, decorate, pathOverride) {
  const group = new T.Group(),
    batches = new Map(),
    path = pathOverride ?? pathFor(id),
    span = path.samples.at(-1).p.z;
  group.name = sections[id].name;
  const rng = random(234 + id.charCodeAt(0) * 891 + (index % 17));
  function put(type, x, y, z, sx = 1, sy = sx, sz = sx, rotation = 0) {
    const q =
      typeof rotation === 'number'
        ? new T.Quaternion().setFromAxisAngle(vec(0, 1, 0), rotation)
        : rotation;
    if (!batches.has(type)) batches.set(type, []);
    batches.get(type).push(new T.Matrix4().compose(vec(x, y, z), q, vec(sx, sy, sz)));
  }
  function at(type, d, x = 0, y = 0, sx = 1, sy = sx, sz = sx, turn = 0) {
    const f = sample(path, d),
      p = vec(x, y, 0).applyQuaternion(f.q).add(f.p);
    put(
      type,
      p.x,
      p.y,
      p.z,
      sx,
      sy,
      sz,
      f.q.multiply(new T.Quaternion().setFromAxisAngle(vec(0, 1, 0), turn))
    );
  }
  function ribbon(mat, left, right, h, depth = 0, skip = () => false) {
    const p = [],
      uv = [],
      ix = [],
      count = Math.ceil(path.length / 1.45);
    for (let i = 0; i <= count; i++) {
      const d = (i * path.length) / count,
        f = sample(path, d);
      for (const [x, y] of [
        [left, h],
        [right, h - depth],
      ]) {
        const v = vec(x, y, 0).applyQuaternion(f.q).add(f.p);
        p.push(v.x, v.y, v.z);
        uv.push(x / 13, d / 13);
      }
      if (i && !skip(((i - 0.5) * path.length) / count)) {
        let k = i * 2;
        ix.push(k - 2, k, k - 1, k - 1, k, k + 1);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    g.computeVertexNormals();
    const mesh = new T.Mesh(g, mat);
    mesh.receiveShadow = true;
    mesh.userData.sectionGeometry = true;
    group.add(mesh);
  }
  const env = { id, put, at, path, rng, span, ribbon, materials, group };
  const config = decorate?.(env) ?? {};
  const omit = config.omit ?? (() => false);
  ribbon(materials.paving, -halfWidth, halfWidth, 0, 0, omit);
  for (const side of [-1, 1]) {
    ribbon(materials.trim, side * halfWidth, side * (halfWidth + 1.12), 0.018, 0, omit);
    ribbon(materials.stone, side * (halfWidth + 1.1), side * (halfWidth + 1.1), 0.02, 2.15, omit);
    const steps = Math.ceil(path.length / 2.45);
    for (let i = 0; i < steps; i++) {
      const d = ((i + 0.5) * path.length) / steps;
      if (!omit(d) && !config.noRail?.(d))
        at('merlon', d, side * (halfWidth + 0.58), 0.025, 1, 0.68, path.length / steps / 2.44);
    }
  }
  function garden(x, y, z, s = 1) {
    put('island', x, y, z, 10 * s, 6 * s, 9 * s, 0.28);
    put('tree', x, y + 0.18 * s, z, 1.1 * s);
    put('rock', x + s * 7, y - 2 * s, z - s * 5, 2.3 * s, 2 * s, 2.1 * s);
  }
  if (id === 'gate') {
    const z = 88;
    put('gate', 0, 0, z, 1, 0.89, 1);
    for (const side of [-1, 1]) {
      put('tower', side * 15.45, -2.5, z, 1.19, 1.03, 1.19);
      put('island', side * 19, -0.9, z + 4, 13, 5.9, 15, side * 0.22);
      put('wall', side * 27, -1.7, z + 8, 20, 1.24, 3);
      for (let i = 0; i < 9; i++)
        put('merlon', side * (19 + i * 2.5), 5.72, z + 8, 1, 1, 1, Math.PI / 2);
      garden(side * 36, 1, z - 15, 1.45);
      garden(side * 46, 5, z + 24, 1.9);
      put('island', side * 25, -0.75, 116, 22, 7, 28);
      if (side === 1) put('house', 27, 0, z + 7, 1.18, 1.17, 1.29, -0.61);
      else {
        put('watch', -29, 0.2, z + 21, 0.78, 0.94, 0.78);
        put('tree', -24, 0.15, z + 5, 0.97);
      }
      put('watch', side * 31, 1, z + 36, 0.79, 1.42, 0.79);
      put('tree', side * (side === 1 ? 26 : 16), 0.1, z + 38, 1.24);
      for (let i = 0; i < 14; i++) {
        const xx = side * (15 + rng() * 14),
          zz = z - 18 - rng() * 24;
        put('rock', xx, -0.73, zz, 1 + rng() * 1.3, 0.5 + rng() * 0.7, 1 + rng());
        put('reed', xx + 0.5, -0.46, zz, 0.9);
      }
      for (let i = 0; i < 12; i++)
        put('lily', side * (12 + rng() * 14), -0.71, 36 + rng() * 47, 0.85 + rng() * 0.7);
    }
    put('watch', -12.8, 0.2, 129, 0.92, 2.12, 0.92);
    put('house', -22, 0, 140, 1.1);
  }
  // Separate near shores and far ridge silhouettes from the playable volume.
  for (const side of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      const z = ((j + 0.26 + rng() * 0.38) * span) / 4,
        x = side * (config.farShore ?? 47 + rng() * 14);
      const h = 2.3 + rng() * 5;
      put('island', x, h, z, 16 + rng() * 10, h + 8, span * 0.16, rng());
      for (let k = 0; k < 4; k++) {
        const s = 0.74 + rng() * 0.82;
        put(
          'tree',
          x + (rng() - 0.5) * 18,
          h + 0.25,
          z + (rng() - 0.5) * 13,
          s,
          s * (0.9 + rng() * 0.2),
          s,
          rng() * 6.28
        );
      }
      for (let k = 0; k < 8; k++)
        put('reed', x + (rng() - 0.5) * 19, h + 0.19, z + (rng() - 0.5) * 16, 0.73 + rng() * 0.55);
      put('rock', x - side * 9, h - 0.1, z + 6, 2.8, 1.4, 2.1);
      put('rock', x - side * 14, h - 3, z + 5, 4, 4.5, 5);
    }
    for (let j = 0; j < 3; j++) {
      const z = ((j + 0.5) * span) / 3,
        x = side * (Math.max(105, (config.farShore ?? 48) + 55) + rng() * 60),
        h = 12 + rng() * 14;
      put('island', x, h, z, 41, h + 12, 47, rng());
      put('tree', x, h + 1, z, 1.6);
      if (j === 1) {
        put('watch', x, h, z, 0.86, 1.18, 0.86);
        put('tower', x + 13, h, z + 7, 0.82);
        put('wall', x + 6, h, z + 2, 12, 1.1, 3);
      }
      put('cloud', side * (82 + rng() * 130), 34 + rng() * 31, z + 15, 2.4 + rng() * 1.8);
    }
  }
  const water = new T.Mesh(new T.BoxGeometry(470, 0.2, span), materials.water);
  water.position.set(0, config.waterY ?? -0.84, span / 2);
  water.userData.sectionGeometry = true;
  if (!config.noWater) group.add(water);
  else water.geometry.dispose();
  if (!config.noWater)
    for (let i = 0; i < 220; i++)
      put(
        'glint',
        (rng() - 0.5) * 140,
        (config.waterY ?? -0.84) + 0.115,
        rng() * span,
        0.45 + rng() * 2,
        1,
        0.55 + rng() * 0.85
      );
  for (const [key, matrices] of batches) {
    const mesh = new T.InstancedMesh(kit[key], materials.kit, matrices.length);
    mesh.name = key;
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.castShadow = !['glint', 'cloud', 'lily', 'island'].includes(key);
    mesh.receiveShadow = key !== 'cloud';
    mesh.computeBoundingSphere();
    group.add(mesh);
  }
  return group;
}
