// Frostborn Alpine loader for Three.js (r155+). Standalone: it does not touch game code.
// The GLB and JSON are already in Three.js space (Y up, start heading +Z): do NOT rotate them.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const UP = new THREE.Vector3(0, 1, 0);

export class FrostbornTrack {
  constructor(data) {
    if (!data?.samples?.length) throw new Error('Track metadata has no samples');
    this.data = data;
    this.samples = data.samples.map((s) => ({
      distance: s.distance,
      position: new THREE.Vector3(...s.position),
      tangent: new THREE.Vector3(...s.tangent),
      right: new THREE.Vector3(...s.right),
      section: s.section,
    }));
    this._p = new THREE.Vector3();
    this._r = new THREE.Vector3();
    this._t = new THREE.Vector3();
    this._x = new THREE.Vector3();
    this._y = new THREE.Vector3();
    this._m = new THREE.Matrix4();
  }

  getTotalLength() { return this.data.totalLength; }
  getRaceLength() { return this.data.finishDistance - this.data.startDistance; }

  _locate(distance) {
    const list = this.samples;
    const d = Math.min(Math.max(distance, 0), list[list.length - 1].distance);
    let lo = 0;
    let hi = list.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (list[mid].distance <= d) lo = mid;
      else hi = mid;
    }
    const a = list[lo];
    const b = list[hi];
    return { a, b, t: (d - a.distance) / (b.distance - a.distance) };
  }

  getPositionAtDistance(distance, target = new THREE.Vector3()) {
    const { a, b, t } = this._locate(distance);
    return target.lerpVectors(a.position, b.position, t);
  }

  getTangentAtDistance(distance, target = new THREE.Vector3()) {
    const { a, b, t } = this._locate(distance);
    return target.lerpVectors(a.tangent, b.tangent, t).normalize();
  }

  getRightAtDistance(distance, target = new THREE.Vector3()) {
    const { a, b, t } = this._locate(distance);
    return target.lerpVectors(a.right, b.right, t).normalize();
  }

  getSectionAtDistance(distance) { return this._locate(distance).a.section; }

  /** Lane 0 is the driver's leftmost lane, lane 3 the rightmost. */
  getLaneOffset(lane) {
    return (lane - (this.data.laneCount - 1) / 2) * this.data.laneWidth;
  }

  getLanePosition(distance, lane, target = new THREE.Vector3()) {
    this.getPositionAtDistance(distance, target);
    return target.addScaledVector(this.getRightAtDistance(distance, this._r), this.getLaneOffset(lane));
  }

  /** For a car model whose nose points along its local +Z. Includes road pitch. */
  getCarOrientation(distance, target = new THREE.Quaternion()) {
    const forward = this.getTangentAtDistance(distance, this._t);
    this._x.crossVectors(UP, forward).normalize(); // local +X is the driver's left
    this._y.crossVectors(forward, this._x);
    this._m.makeBasis(this._x, this._y, forward);
    return target.setFromRotationMatrix(this._m);
  }

  /** 0 at the start line, 1 at the finish line. */
  getProgress(distance) {
    const p = (distance - this.data.startDistance) / this.getRaceLength();
    return Math.min(Math.max(p, 0), 1);
  }

  isFinished(distance) { return distance >= this.data.finishDistance; }
}

export class FrostbornAlpine {
  static async load(scene, {
    glbUrl = '/models/frostborn_alpine.glb',
    trackUrl = '/models/frostborn_alpine_track.json',
    viewDistance = 1100,
    atmosphere = true,
    onProgress,
  } = {}) {
    const [gltf, data] = await Promise.all([
      new GLTFLoader().loadAsync(glbUrl, onProgress),
      fetch(trackUrl).then((res) => {
        if (!res.ok) throw new Error(`Track metadata: HTTP ${res.status}`);
        return res.json();
      }),
    ]);
    return new FrostbornAlpine(scene, gltf, data, viewDistance, atmosphere);
  }

  constructor(scene, gltf, data, viewDistance, atmosphere) {
    this.scene = scene;
    this.root = gltf.scene;
    this.track = new FrostbornTrack(data);
    this.viewDistance = viewDistance;
    this.chunks = [];
    this.extras = [];
    this._eye = new THREE.Vector3();
    this._look = new THREE.Vector3();
    this._right = new THREE.Vector3();
    this._snap = true;
    this._instanceChunks();
    scene.add(this.root);
    if (atmosphere) this._addAtmosphere(data);
  }

  /** Merge repeated meshes in each chunk into InstancedMesh: one draw call per type. */
  _instanceChunks() {
    this.root.updateWorldMatrix(true, true);
    const nodes = [];
    this.root.traverse((node) => { if (node.userData.fb_chunk) nodes.push(node); });

    for (const node of nodes) {
      const info = JSON.parse(node.userData.fb_chunk);
      this.chunks.push({ node, center: new THREE.Vector3(...info.center), radius: info.radius });

      const groups = new Map();
      for (const child of node.children) {
        if (!child.isMesh || child.isInstancedMesh) continue;
        const key = `${child.geometry.uuid}:${child.material.uuid}`;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(child);
      }
      const toLocal = node.matrixWorld.clone().invert();
      const matrix = new THREE.Matrix4();
      for (const meshes of groups.values()) {
        if (meshes.length < 2) continue;
        const inst = new THREE.InstancedMesh(meshes[0].geometry, meshes[0].material, meshes.length);
        meshes.forEach((mesh, i) => {
          inst.setMatrixAt(i, matrix.multiplyMatrices(toLocal, mesh.matrixWorld));
          node.remove(mesh);
        });
        inst.computeBoundingSphere();
        node.add(inst);
      }
    }
  }

  _addAtmosphere({ sky, sunDirection }) {
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(3000, 24, 12),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        depthTest: false,
        uniforms: {
          horizon: { value: new THREE.Color(sky.horizon) },
          mid: { value: new THREE.Color(sky.mid) },
          top: { value: new THREE.Color(sky.top) },
        },
        vertexShader: `
          varying vec3 vDir;
          void main() {
            vDir = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: `
          uniform vec3 horizon, mid, top;
          varying vec3 vDir;
          void main() {
            float h = max(normalize(vDir).y, 0.0);
            vec3 c = h < 0.18 ? mix(horizon, mid, h / 0.18)
                              : mix(mid, top, clamp((h - 0.18) / 0.37, 0.0, 1.0));
            gl_FragColor = vec4(c, 1.0);
            #include <colorspace_fragment>
          }`,
      }),
    );
    dome.renderOrder = -1;
    dome.frustumCulled = false;
    this.sky = dome;

    const sun = new THREE.DirectionalLight('#ffecd2', 2.7);
    sun.position.set(...sunDirection).multiplyScalar(100);
    const fill = new THREE.HemisphereLight('#bcdcff', '#8aa2c8', 1.8);
    this.extras = [dome, sun, fill];
    this.scene.add(...this.extras);

    this._oldFog = this.scene.fog;
    this.scene.fog = new THREE.Fog(sky.fog, 200, 1900);
  }

  getTotalTrackLength() { return this.track.getTotalLength(); }
  getPositionAtDistance(d, target) { return this.track.getPositionAtDistance(d, target); }
  getTangentAtDistance(d, target) { return this.track.getTangentAtDistance(d, target); }
  getLanePosition(d, lane, target) { return this.track.getLanePosition(d, lane, target); }
  getCarOrientation(d, target) { return this.track.getCarOrientation(d, target); }
  getProgress(d) { return this.track.getProgress(d); }
  isFinished(d) { return this.track.isFinished(d); }

  /** Smooth third-person camera that stays inside the validated driving corridor. */
  updateChaseCamera(camera, distance, lane, dt) {
    const track = this.track;
    const scale = track.data.laneWidth / 3.5;
    const lateral = track.getLaneOffset(lane) * 0.5;
    const back = Math.max(distance - 12 * scale, 0);

    track.getPositionAtDistance(back, this._eye);
    this._eye.addScaledVector(track.getRightAtDistance(back, this._right), lateral);
    this._eye.y += 4.8 * scale;

    // Smooth the lateral/forward motion without letting the camera cut across bends.
    const blend = this._snap ? 1 : 1 - Math.exp(-14 * dt);
    camera.position.lerp(this._eye, blend);
    if (camera.position.distanceTo(this._eye) > 2 * scale) camera.position.copy(this._eye);
    this._snap = false;

    track.getPositionAtDistance(distance + 28 * scale, this._look);
    this._look.addScaledVector(track.getRightAtDistance(distance + 28 * scale, this._right), lateral * 0.5);
    this._look.y += 1.6 * scale;
    camera.lookAt(this._look);
  }

  /** Call once per frame after moving the camera. */
  updateVisibleChunks(camera) {
    this.sky?.position.copy(camera.position);
    for (const chunk of this.chunks) {
      const dx = camera.position.x - chunk.center.x;
      const dz = camera.position.z - chunk.center.z;
      chunk.node.visible = Math.hypot(dx, dz) - chunk.radius < this.viewDistance;
    }
  }

  /** Show everything, e.g. for a map view. */
  showAllChunks() {
    for (const chunk of this.chunks) chunk.node.visible = true;
  }

  dispose() {
    const geometries = new Set();
    const materials = new Set();
    for (const object of [this.root, ...this.extras]) {
      object.traverse((node) => {
        if (node.geometry) geometries.add(node.geometry);
        if (node.material) [].concat(node.material).forEach((m) => materials.add(m));
        if (node.isInstancedMesh) node.dispose();
      });
      this.scene.remove(object);
    }
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    if (this.extras.length) this.scene.fog = this._oldFog;
    this.chunks.length = 0;
    this.extras.length = 0;
  }
}
