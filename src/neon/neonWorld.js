// Streamed 3D city for the Neon Drift Protocol story.
// The typing game keeps its straight +Z coordinates; this world moves around the car.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { NeonRoute, seeded } from './neonRoute.js';

const BASE = '/models/neon/city';
const AHEAD = 820;
const BEHIND = 60;
const DETAIL_RANGE = 430;
const MAX_CACHED = 9;
const SPAWN = 40;          // road kept behind the car for the chase camera
const CAR_LATERAL = -2.4;  // the player lane sits this far right of the road centre
const JUMP_SPEED = 17;     // m/s: a jump is always completed, however slowly you type
const GROUND_Y = -36;
const DETAIL = /^(lamp_|container|canopy|blossom|drone|signal|broken|lift)/;
const UP = new THREE.Vector3(0, 1, 0);

function createMaterials() {
  const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide, ...o });
  const basic = (boost, o = {}) => {
    const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, ...o });
    m.color.setScalar(boost);
    return m;
  };
  return {
    matte: std({ roughness: 0.8, metalness: 0.1 }),
    wet: std({ roughness: 0.32, metalness: 0.25 }),
    glass: std({ roughness: 0.18, metalness: 0.45, emissive: '#0b1430' }),
    mirror: std({ roughness: 0.08, metalness: 0.5, transparent: true, opacity: 0.34, depthWrite: false }),
    paint: basic(0.82),
    window: basic(1.0),
    glow: basic(2.1),
    streak: basic(1.0, { transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false }),
  };
}

export class NeonWorld {
  static async load({ seed, loadJSON, loadGLB, onError = (e) => console.error('[Neon]', e) } = {}) {
    const loader = new GLTFLoader();
    const json = loadJSON ?? (async (name) => {
      const res = await fetch(`${BASE}/${name}`);
      if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
      return res.json();
    });
    const glb = loadGLB ?? ((name) => loader.loadAsync(name.startsWith('/') ? name : `${BASE}/${name}`));
    const manifest = await json('manifest.json');
    const [kit, ...metas] = await Promise.all([glb(manifest.kit), ...manifest.sections.map((s) => json(`${s.id}.json`))]);
    const external = await Promise.all(manifest.external.map((url) => glb(url).catch(() => null)));
    return new NeonWorld(manifest, metas, kit, external, glb, seed, onError);
  }

  constructor(manifest, metas, kit, external, loadGLB, seed, onError) {
    Object.assign(this, { manifest, loadGLB, seed, onError });
    this.route = new NeonRoute(manifest, metas, seed);
    this.materials = createMaterials();
    this.root = new THREE.Group();
    this.kit = new Map();
    for (const node of [...kit.scene.children]) this.kit.set(node.name, this._parts(node));
    this.assets = new Map();
    this.mounted = new Map(); // entry index -> record
    this.ownedGeometries = new Set();
    this.externalScenes = external.filter(Boolean).map((g) => g.scene);
  }

  _parts(node) {
    const parts = [];
    node.traverse((child) => {
      if (!child.isMesh) return;
      const name = child.material.name;
      if (child.material !== this.materials[name]) child.material.dispose?.();
      parts.push({ geometry: child.geometry, material: this.materials[name] ?? this.materials.matte });
    });
    return parts;
  }

  _asset(id) {
    let asset = this.assets.get(id);
    if (!asset) {
      asset = { parts: null, used: 0 };
      asset.promise = this.loadGLB(`${id}.glb`).then((gltf) => {
        asset.parts = this._parts(gltf.scene);
        return asset.parts;
      }).catch((error) => {
        this.onError(error);
        asset.parts = [this._fallbackRoad(id)]; // a plain ribbon keeps the drive going
        return asset.parts;
      });
      this.assets.set(id, asset);
    }
    asset.used = ++this.clock;
    return asset;
  }

  _fallbackRoad(id) {
    const positions = [];
    const colors = [];
    const { samples, roadHalfWidth: half } = this.route.defs.get(id).meta;
    const edge = (s, side) => s.position.map((v, k) => v + s.right[k] * side * half);
    for (let i = 0; i + 1 < samples.length; i++) {
      const a = edge(samples[i], -1), b = edge(samples[i], 1), c = edge(samples[i + 1], 1), d = edge(samples[i + 1], -1);
      for (const p of [a, b, c, a, c, d]) { positions.push(...p); colors.push(0.03, 0.035, 0.06); }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return { geometry, material: this.materials.wet };
  }

  _instanced(group, name, matrices) {
    const meshes = [];
    for (const part of this.kit.get(name) ?? []) {
      const mesh = new THREE.InstancedMesh(part.geometry, part.material, matrices.length);
      matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.computeBoundingSphere();
      group.add(mesh);
      meshes.push(mesh);
    }
    return meshes;
  }

  _prop(name) {
    const group = new THREE.Group();
    for (const part of this.kit.get(name) ?? []) group.add(new THREE.Mesh(part.geometry, part.material));
    return group;
  }

  _mover(spec, group, entry) {
    const record = { spec, entry, items: [] };
    const count = spec.type === 'train' ? spec.cars : 1;
    for (let i = 0; i < count; i++) {
      const item = this._prop(spec.proto);
      group.add(item);
      record.items.push(item);
    }
    if (spec.from) {
      record.from = new THREE.Vector3(...spec.from);
      record.to = new THREE.Vector3(...spec.to);
      record.length = record.from.distanceTo(record.to);
      const d = record.to.clone().sub(record.from);
      for (const item of record.items) item.rotation.y = Math.atan2(d.x, d.z);
    }
    if (spec.position) {
      record.items[0].position.set(...spec.position);
      record.items[0].rotation.y = spec.yaw ?? 0;
    }
    return record;
  }

  _build(entry, parts) {
    const meta = entry.def.meta;
    const group = new THREE.Group();
    group.position.copy(entry.position);
    group.quaternion.copy(entry.rotation);
    if (entry.mirrored) group.scale.x = -1;
    for (const part of parts) {
      const mesh = new THREE.Mesh(part.geometry, part.material);
      mesh.receiveShadow = part.material === this.materials.wet;
      group.add(mesh);
    }
    const byName = new Map();
    const dummy = new THREE.Object3D();
    for (const [name, x, y, z, yaw, scale] of meta.instances) {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      if (!byName.has(name)) byName.set(name, []);
      byName.get(name).push(dummy.matrix.clone());
    }
    const detail = new THREE.Group();
    group.add(detail);
    const instanced = [];
    for (const [name, matrices] of byName) instanced.push(...this._instanced(DETAIL.test(name) ? detail : group, name, matrices));
    // later visits: fewer or more vehicles, never a different route
    const movers = meta.movers
      .filter((m, i) => !(m.type === 'traffic' && entry.visit.traffic < 0.25 && i % 2))
      .map((m) => this._mover(m, group, entry));
    this.root.add(group);
    return { entry, group, detail, instanced, movers };
  }

  _unmount(index) {
    const record = this.mounted.get(index);
    if (!record) return;
    record.instanced.forEach((mesh) => mesh.dispose());
    this.root.remove(record.group);
    this.mounted.delete(index);
  }

  clock = 0;

  /** Mounts what is near `distance`. Resolves when every wanted section is on screen. */
  stream(distance) {
    this.route.planTo(distance + AHEAD);
    this.route.prune(distance - BEHIND);
    const wanted = new Set();
    const pending = [];
    for (const entry of this.route.path) {
      if (entry.end < distance - BEHIND || entry.start > distance + AHEAD) continue;
      wanted.add(entry.index);
      if (this.mounted.has(entry.index)) continue;
      const asset = this._asset(entry.id);
      if (asset.parts) this.mounted.set(entry.index, this._build(entry, asset.parts));
      else pending.push(asset.promise);
    }
    for (const index of [...this.mounted.keys()]) if (!wanted.has(index)) this._unmount(index);
    this._trim();
    this.lastWanted = distance;
    return Promise.all(pending).then(() => {
      if (pending.length && !this.disposed) return this.stream(this.lastWanted);
    });
  }

  _trim() {
    if (this.assets.size <= MAX_CACHED) return;
    const inUse = new Set([...this.mounted.values()].map((r) => r.entry.id));
    const idle = [...this.assets].filter(([id, a]) => a.parts && !inUse.has(id)).sort((a, b) => a[1].used - b[1].used);
    while (this.assets.size > MAX_CACHED && idle.length) {
      const [id, asset] = idle.shift();
      asset.parts.forEach((p) => p.geometry.dispose());
      this.assets.delete(id);
    }
  }

  animate(time, distance) {
    for (const record of this.mounted.values()) {
      record.detail.visible = record.entry.start - distance < DETAIL_RANGE;
      for (const m of record.movers) {
        const { spec, items } = m;
        const at = record.entry.start + (spec.at ?? 0);
        if (spec.type === 'train') {
          const run = m.length + spec.cars * spec.gap;
          const head = (time * spec.speed + spec.phase * run) % run;
          items.forEach((item, i) => {
            const s = head - i * spec.gap;
            item.visible = s >= 0 && s <= m.length;
            item.position.lerpVectors(m.from, m.to, s / m.length);
          });
        } else if (spec.type === 'traffic' || spec.type === 'lift') {
          items[0].position.lerpVectors(m.from, m.to, ((time * spec.speed) / m.length + spec.phase) % 1);
        } else if (spec.type === 'drone') {
          const t = ((time * spec.speed) / m.length + spec.phase * 2) % 2;
          items[0].position.lerpVectors(m.from, m.to, t > 1 ? 2 - t : t);
          items[0].position.y += Math.sin(time * 2 + spec.phase * 9) * 0.4;
        } else if (spec.type === 'fan') {
          items[0].rotation.set(time * spec.speed, spec.yaw, 0, 'YXZ');
        } else if (spec.type === 'gate') {
          const open = THREE.MathUtils.smoothstep(distance, at - 120, at - 45) * spec.slide;
          items[0].position.set(...spec.position);
          items[0].position.x += Math.cos(spec.yaw) * open;
          items[0].position.z -= Math.sin(spec.yaw) * open;
        } else if (spec.type === 'signal') {
          items[0].visible = distance > at - 75;
        } else if (spec.type === 'blink') {
          const n = Math.floor(time * 8);
          items[0].visible = ((n * 7919) % 13) > 4;
        }
      }
    }
  }

  stats() {
    return { sections: this.mounted.size, cachedAssets: this.assets.size, planned: this.route.path.length };
  }

  dispose() {
    this.disposed = true;
    for (const index of [...this.mounted.keys()]) this._unmount(index);
    for (const asset of this.assets.values()) asset.parts?.forEach((p) => p.geometry.dispose());
    this.assets.clear();
    for (const parts of this.kit.values()) parts.forEach((p) => p.geometry.dispose());
    for (const scene of this.externalScenes) {
      scene.traverse((n) => { if (n.isMesh) { n.geometry.dispose(); [].concat(n.material).forEach((m) => m.dispose()); } });
    }
    Object.values(this.materials).forEach((m) => m.dispose());
    this.root.removeFromParent();
  }
}

export { AHEAD, BEHIND, SPAWN, CAR_LATERAL, JUMP_SPEED, GROUND_Y, MAX_CACHED, UP, seeded };
