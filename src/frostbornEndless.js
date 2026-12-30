// Frostborn Alpine Endless for Three.js (r155+). Needs frostbornAlpine.js beside it (unchanged).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FrostbornTrack, FrostbornAlpine } from './frostbornAlpine.js';

const UP = new THREE.Vector3(0, 1, 0);
const ELEVATION_LIMIT = 80;
const GROUND_SIZE = 6000;
const GROUND_CELLS = 48;
const GROUND_STEP = GROUND_SIZE / GROUND_CELLS;
const SNOW = ['#eef4fa', '#cfe3f4', '#a8c1e0'].map((c) => new THREE.Color(c));

/** Repeatable 0..1 value for a grid point. */
function noise(i, j) {
  let n = Math.imul(i, 374761393) ^ Math.imul(j, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/** Small seeded PRNG (mulberry32). */
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Accepts a number or a string (e.g. a room code). */
function hashSeed(seed) {
  if (typeof seed === 'number') return seed >>> 0;
  let h = 2166136261;
  for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

export class FrostbornEndless {
  static async load(scene, options = {}) {
    const base = (options.baseUrl ?? '/models/endless').replace(/\/$/, '');
    const gltfLoader = new GLTFLoader();
    const loadJSON = options.loadJSON ?? (async (name) => {
      const res = await fetch(`${base}/${name}`);
      if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
      return res.json();
    });
    const loadGLB = options.loadGLB ?? ((name) => gltfLoader.loadAsync(`${base}/${name}`));

    const manifest = await loadJSON('manifest.json');
    const [kit, ...metas] = await Promise.all([
      loadGLB(manifest.kit),
      ...manifest.sections.map((s) => loadJSON(s.json)),
    ]);
    const world = new this(scene, manifest, kit, metas, loadGLB, options);
    if (options.initiallyHidden) world.root.visible = false;
    await world.update(world.spawnDistance);
    return world;
  }

  constructor(scene, manifest, kit, metas, loadGLB, {
    seed = 1,
    ahead = 1100,
    behind = 160,
    maxTrail = 3000,
    maxCachedAssets = 12,
    atmosphere = true,
    rebaseDistance = 2000,
    onRebase,
    onError = (err) => console.error('[FrostbornEndless]', err),
  } = {}) {
    Object.assign(this, { scene, manifest, loadGLB, ahead, behind, maxTrail,
      maxCachedAssets, rebaseDistance, onRebase, onError });
    this.spawnDistance = 40; // leaves road behind the grid for the chase camera
    this.defs = manifest.sections.map((entry, i) => ({
      entry, meta: metas[i], track: new FrostbornTrack(metas[i]), progress: new Map(),
    }));
    this.laneCount = metas[0].laneCount;
    this.laneWidth = metas[0].laneWidth;

    this.materials = new Map();
    this.kit = new Map();
    this.backdrop = new THREE.Group();
    kit.scene.updateMatrixWorld(true);
    for (const mesh of this._meshes(kit.scene)) {
      this._shareMaterial(mesh);
      if (mesh.name.startsWith('BACKDROP')) this.backdrop.add(mesh);
      else this.kit.set(mesh.name, mesh);
    }
    this.backdrop.traverse((n) => { n.frustumCulled = false; });
    this.ground = new THREE.Mesh(
      new THREE.PlaneGeometry(GROUND_SIZE, GROUND_SIZE, GROUND_CELLS, GROUND_CELLS)
        .rotateX(-Math.PI / 2).toNonIndexed(),
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true }),
    );
    const g = this.ground.geometry;
    this._groundBase = g.attributes.position.array.slice();
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this._groundBase.length), 3));
    this.ground.frustumCulled = false;
    this._groundCell = null;
    this.root = new THREE.Group();
    this.root.add(this.backdrop, this.ground);
    scene.add(this.root);
    this.extras = [];
    if (atmosphere) FrostbornAlpine.prototype._addAtmosphere.call(this, manifest);

    this._assets = new Map(); // id -> { promise, meshes, used }
    this._v = new THREE.Vector3();
    this._eye = new THREE.Vector3();
    this._look = new THREE.Vector3();
    this._right = new THREE.Vector3();
    this._q = new THREE.Quaternion();
    // adapter so the finite track's chase camera works unchanged
    this.track = {
      data: { laneWidth: this.laneWidth },
      getLaneOffset: (lane) => this.getLaneOffset(lane),
      getPositionAtDistance: (d, t) => this.getPositionAtDistance(d, t),
      getRightAtDistance: (d, t) => this.getRightAtDistance(d, t),
    };
    this.path = [];
    this.reset(seed);
  }

  /** Restart from distance 0, optionally with a new seed. Call update() afterwards. */
  reset(seed = this.seed) {
    for (const e of this.path) this._unmount(e);
    this.seed = seed;
    this._random = seeded(hashSeed(seed));
    this.path = [];
    this.origin = new THREE.Vector3();
    this._head = { index: 0, distance: 0, yawDeg: 0, position: new THREE.Vector3(), lastType: null };
    this._snap = true;
    this._groundY = null;
    this._groundCell = null;
  }

  // ---------------------------------------------------------------- planning
  _progressOk(def, yawDeg) {
    let ok = def.progress.get(yawDeg);
    if (ok === undefined) {
      const a = THREE.MathUtils.degToRad(yawDeg);
      const { progressSlack: slack, minProgress } = this.manifest;
      let lo = Infinity, hi = -Infinity, end = 0;
      for (const { position: p } of def.meta.samples) {
        end = -p[0] * Math.sin(a) + p[2] * Math.cos(a);
        lo = Math.min(lo, end);
        hi = Math.max(hi, end);
      }
      ok = lo >= -slack && hi <= end + slack && end >= minProgress;
      def.progress.set(yawDeg, ok);
    }
    return ok;
  }

  /** The road always advances toward world +Z, so it can never run into itself. */
  _choose() {
    const head = this._head;
    if (head.index === 0) return this.defs.find((d) => d.meta.id === 'straight_flat');
    const legal = this.defs.filter((d) =>
      Math.abs(head.yawDeg + d.meta.exit.yawDeg) <= this.manifest.maxHeadingDeg
      && this._progressOk(d, head.yawDeg));
    const level = legal.filter((d) => Math.abs(head.position.y + d.meta.rise) <= ELEVATION_LIMIT);
    const fresh = level.filter((d) => d.meta.type !== head.lastType);
    const pool = fresh.length ? fresh : legal.filter(d => d.meta.type !== head.lastType);
    if (!pool.length) throw new Error(`No compatible section at heading ${head.yawDeg}`);
    // pick a type first so types with more variants are not favoured
    const types = [...new Set(pool.map((d) => d.meta.type))];
    const type = types[Math.floor(this._random() * types.length)];
    const variants = pool.filter((d) => d.meta.type === type);
    return variants[Math.floor(this._random() * variants.length)];
  }

  _planNext() {
    const head = this._head;
    const def = this._choose();
    const yaw = THREE.MathUtils.degToRad(head.yawDeg);
    const entry = {
      def,
      index: head.index,
      start: head.distance,
      end: head.distance + def.meta.length,
      yaw,
      rotation: new THREE.Quaternion().setFromAxisAngle(UP, yaw),
      position: head.position.clone(),
      group: null,
      mounting: null,
      retryAt: 0,
    };
    this.path.push(entry);
    head.index += 1;
    head.distance = entry.end;
    head.position.add(new THREE.Vector3(...def.meta.exit.position).applyQuaternion(entry.rotation));
    head.yawDeg += def.meta.exit.yawDeg;
    head.lastType = def.meta.type;
    return entry;
  }

  _planTo(distance) {
    while (this._head.distance <= distance) this._planNext();
  }

  _entryAt(distance) {
    this._planTo(distance);
    const path = this.path;
    let lo = 0;
    let hi = path.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (path[mid].end < distance) lo = mid + 1;
      else hi = mid;
    }
    return path[lo]; // distances older than the trail clamp to its first point
  }

  // ----------------------------------------------------------------- queries
  /** False once that part of the road has been forgotten. */
  hasDistance(distance) { return distance >= (this.path[0]?.start ?? 0); }

  /** True when the meshes at this distance are on screen. */
  isReady(distance) { return !!this._entryAt(distance).group; }

  getLaneOffset(lane) { return (lane - (this.laneCount - 1) / 2) * this.laneWidth; }

  getPositionAtDistance(distance, target = new THREE.Vector3()) {
    const e = this._entryAt(distance);
    e.def.track.getPositionAtDistance(distance - e.start, target);
    return target.applyQuaternion(e.rotation).add(e.position).sub(this.origin);
  }

  getTangentAtDistance(distance, target = new THREE.Vector3()) {
    const e = this._entryAt(distance);
    return e.def.track.getTangentAtDistance(distance - e.start, target).applyQuaternion(e.rotation);
  }

  getRightAtDistance(distance, target = new THREE.Vector3()) {
    const e = this._entryAt(distance);
    return e.def.track.getRightAtDistance(distance - e.start, target).applyQuaternion(e.rotation);
  }

  getLanePosition(distance, lane, target = new THREE.Vector3()) {
    this.getPositionAtDistance(distance, target);
    return target.addScaledVector(this.getRightAtDistance(distance, this._v), this.getLaneOffset(lane));
  }

  /** For a car model whose nose points along its local +Z. */
  getCarOrientation(distance, target = new THREE.Quaternion()) {
    const e = this._entryAt(distance);
    e.def.track.getCarOrientation(distance - e.start, target);
    return target.premultiply(e.rotation);
  }

  getSectionAtDistance(distance) {
    const { def, index } = this._entryAt(distance);
    return { index, id: def.meta.id, type: def.meta.type };
  }

  updateChaseCamera(camera, distance, lane, dt) {
    FrostbornAlpine.prototype.updateChaseCamera.call(this, camera, distance, lane, dt);
  }

  // --------------------------------------------------------------- streaming
  /**
   * Call once per frame. `others` are bot distances (keeps their road data alive);
   * pass the camera so the backdrop follows it and it is shifted on rebase.
   * Resolves when every section currently wanted is on screen.
   */
  update(playerDistance, { camera, others = [] } = {}) {
    this._planTo(Math.max(playerDistance, ...others) + this.ahead);

    // forget road behind the last racer, but never keep more than maxTrail
    const cut = Math.max(Math.min(playerDistance, ...others) - this.behind,
      playerDistance - Math.max(this.maxTrail, this.behind));
    while (this.path.length > 1 && this.path[0].end < cut) this._unmount(this.path.shift());

    const pending = [];
    for (const e of this.path) {
      const wanted = e.end >= playerDistance - this.behind && e.start <= playerDistance + this.ahead;
      if (!wanted) { this._unmount(e); continue; }
      if (!e.group && !e.mounting && Date.now() >= e.retryAt) this._mount(e);
      if (e.mounting) pending.push(e.mounting);
    }
    this._rebase(playerDistance, camera);
    this._follow(playerDistance, camera);
    return Promise.all(pending).then(() => this._trimCache());
  }

  _rebase(distance, camera) {
    const p = this.getPositionAtDistance(distance, this._v);
    if (Math.hypot(p.x, p.z) < this.rebaseDistance) return;
    const shift = new THREE.Vector3(Math.round(p.x), 0, Math.round(p.z));
    this.origin.add(shift);
    for (const e of this.path) e.group?.position.sub(shift);
    camera?.position.sub(shift);
    this.onRebase?.(shift);
  }

  _follow(distance, camera) {
    const centre = camera ? camera.position : this.getPositionAtDistance(distance, this._v);
    let floor = Infinity;
    for (const e of this.path) {
      if (e.group) floor = Math.min(floor, e.position.y + e.def.meta.bounds.min[1]);
    }
    if (floor === Infinity) floor = centre.y - 60;
    this._groundY = this._groundY === null ? floor : this._groundY + (floor - this._groundY) * 0.05;
    this._shapeGround(centre);
    this.ground.position.y = this._groundY;
    this.backdrop.position.set(centre.x, centre.y - 5, centre.z);
    this.sky?.position.copy(centre);
  }

  /** Low hills fixed in world space: the patch moves in whole cells so they never swim. */
  _shapeGround(centre) {
    const ci = Math.round((centre.x + this.origin.x) / GROUND_STEP);
    const cj = Math.round((centre.z + this.origin.z) / GROUND_STEP);
    this.ground.position.x = ci * GROUND_STEP - this.origin.x;
    this.ground.position.z = cj * GROUND_STEP - this.origin.z;
    const cell = `${ci},${cj}`;
    if (cell === this._groundCell) return;
    this._groundCell = cell;
    const { position, color } = this.ground.geometry.attributes;
    const base = this._groundBase;
    for (let k = 0; k < position.count; k++) {
      const i = ci + Math.round(base[k * 3] / GROUND_STEP);
      const j = cj + Math.round(base[k * 3 + 2] / GROUND_STEP);
      position.setY(k, noise(i, j) * 12); // stays below every gorge floor
    }
    for (let k = 0; k < position.count; k += 3) {
      const i = ci + Math.floor((base[k * 3] + base[k * 3 + 3] + base[k * 3 + 6]) / 3 / GROUND_STEP);
      const j = cj + Math.floor((base[k * 3 + 2] + base[k * 3 + 5] + base[k * 3 + 8]) / 3 / GROUND_STEP);
      const c = SNOW[Math.floor(noise(i * 2 + (k % 2), j + 7919) * 3)];
      for (let v = 0; v < 3; v++) color.setXYZ(k + v, c.r, c.g, c.b);
    }
    position.needsUpdate = true;
    color.needsUpdate = true;
  }

  *_meshes(root) {
    const found = [];
    root.traverse((n) => { if (n.isMesh) found.push(n); });
    yield* found;
  }

  _shareMaterial(mesh) {
    const shared = this.materials.get(mesh.material.name);
    if (!shared) this.materials.set(mesh.material.name, mesh.material);
    else if (shared !== mesh.material) {
      mesh.material.dispose();
      mesh.material = shared;
    }
  }

  _asset(def) {
    let asset = this._assets.get(def.meta.id);
    if (!asset) {
      asset = { meshes: null, used: 0 };
      asset.promise = this.loadGLB(def.entry.glb).then((gltf) => {
        gltf.scene.updateMatrixWorld(true);
        asset.meshes = [...this._meshes(gltf.scene)];
        asset.meshes.forEach((m) => this._shareMaterial(m));
        return asset;
      }, (err) => {
        this._assets.delete(def.meta.id); // allow a retry
        throw err;
      });
      this._assets.set(def.meta.id, asset);
    }
    asset.used = performance.now();
    return asset;
  }

  _mount(e) {
    const token = {};
    e.token = token;
    e.mounting = this._asset(e.def).promise.then((asset) => {
      if (e.token !== token) return; // evicted while loading
      e.group = this._build(e, asset);
      e.mounting = null;
      this.root.add(e.group);
    }).catch((err) => {
      if (e.token !== token) return;
      e.mounting = null;
      e.retryAt = Date.now() + 2000;
      this.onError(err);
    });
  }

  _build(e, asset) {
    const group = new THREE.Group();
    group.name = `${e.index}:${e.def.meta.id}`;
    group.position.copy(e.position).sub(this.origin);
    group.rotation.y = e.yaw;
    for (const mesh of asset.meshes) group.add(mesh.clone()); // shares geometry

    const byProto = new Map();
    for (const item of e.def.meta.instances) {
      if (!byProto.has(item[0])) byProto.set(item[0], []);
      byProto.get(item[0]).push(item);
    }
    const dummy = new THREE.Object3D();
    for (const [name, items] of byProto) {
      const proto = this.kit.get(name);
      if (!proto) throw new Error(`kit.glb has no prototype "${name}"`);
      const inst = new THREE.InstancedMesh(proto.geometry, proto.material, items.length);
      items.forEach(([, x, y, z, yaw, scale], i) => {
        dummy.position.set(x, y, z);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      });
      inst.computeBoundingSphere();
      group.add(inst);
    }
    return group;
  }

  _unmount(e) {
    e.token = null;
    e.mounting = null;
    if (!e.group) return;
    e.group.traverse((n) => { if (n.isInstancedMesh) n.dispose(); });
    this.root.remove(e.group);
    e.group = null;
  }

  /** Free GPU memory of the least recently used section types not on screen. */
  _trimCache() {
    const inUse = new Set(this.path.filter((e) => e.group || e.mounting).map((e) => e.def.meta.id));
    const idle = [...this._assets].filter(([id, a]) => a.meshes && !inUse.has(id))
      .sort((a, b) => a[1].used - b[1].used);
    while (this._assets.size > this.maxCachedAssets && idle.length) {
      const [id, asset] = idle.shift();
      asset.meshes.forEach((m) => m.geometry.dispose());
      this._assets.delete(id);
    }
  }

  dispose() {
    for (const e of this.path) this._unmount(e);
    this.path = [];
    for (const asset of this._assets.values()) asset.meshes?.forEach((m) => m.geometry.dispose());
    this._assets.clear();
    for (const mesh of [...this.kit.values(), ...this.backdrop.children, this.ground]) {
      mesh.geometry.dispose();
    }
    this.ground.material.dispose();
    this.materials.forEach((m) => m.dispose());
    this.scene.remove(this.root);
    for (const x of this.extras) {
      this.scene.remove(x);
      x.geometry?.dispose();
      x.material?.dispose();
    }
    if (this.extras.length) this.scene.fog = this._oldFog;
  }
}
