// Finite Snow World races for Three.js (r155+). Needs frostbornAlpine.js, frostbornEndless.js
// (both unchanged) and frostbornRacePlan.js beside it.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FrostbornTrack } from './frostbornAlpine.js';
import { FrostbornEndless } from './frostbornEndless.js';
import { planRace, QUICK_MATCH_DISTANCE } from './frostbornRacePlan.js';

export * from './frostbornRacePlan.js';
const ENDS = ['frostborn_start_grid', 'frostborn_finish_park', 'frostborn_connector'];

/**
 * createRaceRoute(seed, distance, { scene }) -> Promise<FrostbornRace>
 * Pass `plan` (from your server) to render exactly that route.
 */
export async function createRaceRoute(seed, distance = QUICK_MATCH_DISTANCE, {
  scene, endlessUrl = '/models/endless', raceUrl = '/models/race', atmosphere = true,
  plan, ahead = 1100, behind = 160, onError,
} = {}) {
  const loader = new GLTFLoader();
  const json = async (url) => {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
    return res.json();
  };
  const manifest = await json(`${endlessUrl}/manifest.json`);
  const [kit, sections, ends] = await Promise.all([
    loader.loadAsync(`${endlessUrl}/${manifest.kit}`),
    Promise.all(manifest.sections.map((s) => json(`${endlessUrl}/${s.json}`))),
    Promise.all(ENDS.map((id) => json(`${raceUrl}/${id}.json`))),
  ]);
  const [start, finish, connector] = ends;
  const route = plan ?? planRace(seed, distance, { manifest, sections, start, finish, connector });
  const files = new Map(manifest.sections.map((s, i) =>
    [sections[i].id, { meta: sections[i], url: `${endlessUrl}/${s.glb}` }]));
  ends.forEach((meta) => files.set(meta.id, { meta, url: `${raceUrl}/${meta.id}.glb` }));

  const race = new FrostbornRace(scene, manifest, kit, sections,
    (url) => loader.loadAsync(url), { seed: route.seed, atmosphere, onError });
  Object.assign(race, { ahead, behind });
  race._setRoute(route, files);
  await race.update(-5);
  return race;
}

export class FrostbornRace extends FrostbornEndless {
  /** Called by the base constructor; the route is filled in by _setRoute. */
  reset(seed = this.seed) {
    for (const e of this.path) this._unmount(e);
    Object.assign(this, { seed, path: [], origin: new THREE.Vector3(),
      _groundY: null, _groundCell: null, _snap: true, lights: null });
  }

  _planTo() {} // finite route: nothing is generated while racing

  _setRoute(route, files) {
    this.plan = route;
    this.path = route.pieces.map((piece, index) => {
      const file = files.get(piece.id);
      if (!file) throw new Error(`Route uses unknown section ${piece.id}`);
      let { meta } = file;
      if (piece.scale !== 1) {                 // stretch the connector along its length only
        const z = ([x, y, v]) => [x, y, v * piece.scale];
        meta = { ...meta,
          samples: meta.samples.map((s) => ({ ...s, position: z(s.position),
            distance: s.distance * piece.scale })),
          instances: meta.instances.map(([n, x, y, v, ...rest]) => [n, x, y, v * piece.scale, ...rest]) };
      }
      const yaw = THREE.MathUtils.degToRad(piece.yawDeg);
      return { index, scale: piece.scale, start: piece.start, end: piece.start + piece.length, yaw,
        def: { meta, entry: { glb: file.url }, track: new FrostbornTrack(meta) },
        rotation: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw),
        position: new THREE.Vector3(...piece.position), group: null, mounting: null, retryAt: 0 };
    });
  }

  _build(e, asset) {
    const group = super._build(e, asset);
    for (const child of group.children) {
      if (!child.isInstancedMesh) child.scale.z = e.scale;
      if (child.name.startsWith('LIGHT_')) child.visible = child.name === this.lights;
    }
    return group;
  }

  /** null, 'red', 'amber' or 'green' */
  setStartLights(color) {
    this.lights = color && `LIGHT_${color}`;
    this.root.traverse((n) => {
      if (n.name.startsWith('LIGHT_')) n.visible = n.name === this.lights;
    });
  }

  getStartDistance() { return 0; }
  getFinishDistance() { return this.plan.distance; }
  /** For display. Results must come from the server's progress tracker. */
  isFinished(distance) { return distance >= this.plan.distance; }

  /** Streams and culls sections around the player. Never removes road from the route. */
  update(distance, { camera } = {}) {
    const pending = [];
    for (const e of this.path) {
      if (e.end < distance - this.behind || e.start > distance + this.ahead) {
        this._unmount(e);
        continue;
      }
      if (!e.group && !e.mounting && Date.now() >= e.retryAt) this._mount(e);
      if (e.mounting) pending.push(e.mounting);
    }
    this._follow(distance, camera);
    return Promise.all(pending).then(() => this._trimCache());
  }

  /** Chase camera that also works behind the start line (negative distance). */
  updateChaseCamera(camera, distance, lane, dt) {
    const side = this.getLaneOffset(lane) * 0.5;
    const eye = this.getLanePosition(distance - 12, 1.5, this._eye)
      .addScaledVector(this.getRightAtDistance(distance - 12, this._right), side);
    eye.y += 4.8;
    if (this._snap || camera.position.distanceTo(eye) > 4) camera.position.copy(eye);
    else camera.position.lerp(eye, 1 - Math.exp(-14 * dt));
    this._snap = false;
    this.getPositionAtDistance(distance + 28, this._look)
      .addScaledVector(this.getRightAtDistance(distance + 28, this._right), side * 0.5);
    this._look.y += 1.6;
    camera.lookAt(this._look);
  }
}
