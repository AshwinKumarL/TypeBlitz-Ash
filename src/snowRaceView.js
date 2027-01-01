import * as THREE from 'three';
import { createRaceRoute, QUICK_MATCH_DISTANCE } from './frostbornRaceRoutes.js';
import { FrostbornAlpine } from './frostbornAlpine.js';
import { SnowWorldView } from './snowWorldView.js';
import { LANE_CENTERS } from '../shared/raceConfig.js';
import { stepRouteMotion } from '../shared/vehicleMotion.js';
import { MeridianEndless } from './meridianEndless.js';
import { addRouteLandmark, removeRouteLandmark } from './routeLandmark.js';

// The game simulates straight logical coordinates. Render the finite route
// in the player's frame and place each rival on the same sampled road.
export class SnowRaceView extends SnowWorldView {
  constructor(scene, straightObjects) {
    super(scene, straightObjects);
    this.racers = new Map();
    this.key = null;
    this.local = new THREE.Vector3();
    this.orientation = new THREE.Quaternion();
  }

  // `length` is the road to build: a finite race ends at its gate, while the timed
  // Quick Match needs more road than anyone can cover in its time limit.
  ensure(seed, mapId = 'snowworld', length = QUICK_MATCH_DISTANCE) {
    const key = `${mapId}:${seed}:${length}`;
    if (this.key === key) return;
    this.stop();
    this.key = key;
    this.length = length;
    const timed = length > QUICK_MATCH_DISTANCE;
    const generation = this.generation;
    const snow = mapId === 'snowworld' || mapId === 'alpine';
    const loading = snow ? createRaceRoute(seed, length, {
      scene: this.scene, endlessUrl: '/models/frostborn/endless',
      raceUrl: '/models/frostborn/race', atmosphere: false
    }) : MeridianEndless.load(this.scene, {
      seed, baseUrl: mapId === 'nightcity' ? '/models/neon/endless'
        : mapId === 'forest' ? '/models/forest/endless' : '/models/meridian/endless',
      atmosphere: false, rebaseDistance: Infinity, initiallyHidden: true
    }).then(async world => {
      world.randomFromStart = true;
      world.reset(seed);
      if (!timed) {
        await world.update(length + world.spawnDistance);
        world.finishGate = addRouteLandmark(world, length + world.spawnDistance, 'finish', world.manifest.theme);
        world.reset(seed);
      }
      await world.update(0);
      world.startGate = addRouteLandmark(world, world.spawnDistance, 'start', world.manifest.theme);
      // The shared race starts at zero; the generated road has a spawn buffer.
      return world;
    });
    loading.then(world => {
      if (generation !== this.generation) { world.dispose(); return; }
      this.world = world;
      this.routeOffset = snow ? 0 : world.spawnDistance;
      this.previousFog = this.scene.fog;
      FrostbornAlpine.prototype._addAtmosphere.call(world, world.manifest);
      world.configureAtmosphere?.();
      for (const extra of world.extras) world.root.add(extra);
      world.root.visible = true;
      for (const object of this.straightObjects) {
        this.savedVisibility.set(object, object.visible);
        object.visible = false;
      }
      this.active = true;
    }).catch(error => {
      if (generation === this.generation) {
        console.error('Snow race could not load', error);
        // Keep the straight fallback and permit a retry on the next race.
      }
    });
  }

  // Road metadata uses its right vector pointing toward negative X.
  laneIndex(laneX) {
    let best = 0;
    for (let i = 1; i < LANE_CENTERS.length; i++)
      if (Math.abs(LANE_CENTERS[i] - laneX) < Math.abs(LANE_CENTERS[best] - laneX)) best = i;
    return 3 - best;
  }

  place(distance, carPosition, laneX, lights, dt) {
    if (!this.active) return;
    const world = this.world;
    this.routeMotion ??= {};
    const d = stepRouteMotion(this.routeMotion, distance, dt, this.length,
      this.length > QUICK_MATCH_DISTANCE ? 170 : 65) + (this.routeOffset || 0);
    this.visualDistance = d - (this.routeOffset || 0);
    if (!this.pending) {
      this.pending = world.update(d).catch(error => console.error('Snow race streaming failed', error))
        .finally(() => { this.pending = null; });
    }
    world.getLanePosition(d, this.laneIndex(laneX), this.anchor);
    world.getTangentAtDistance(d, this.tangent);
    const desiredYaw = -Math.atan2(this.tangent.x, this.tangent.z);
    const previousYaw = this.visualYaw ?? desiredYaw;
    const deltaYaw = Math.atan2(Math.sin(desiredYaw - previousYaw), Math.cos(desiredYaw - previousYaw));
    this.visualYaw = previousYaw + deltaYaw * (1 - Math.exp(-12 * Math.max(0, dt || 0)));
    this.turn.setFromAxisAngle(this.up, this.visualYaw);
    world.root.quaternion.copy(this.turn);
    world.root.position.copy(carPosition).sub(this.anchor.applyQuaternion(this.turn));
    if (this.lights !== lights) {
      this.lights = lights;
      world.setStartLights?.(lights);
    }
  }

  restoreRacers() {
    for (const [mesh, state] of this.racers) {
      mesh.position.copy(state.position);
      mesh.quaternion.copy(state.quaternion);
    }
    this.racers.clear();
  }

  projectRacer(mesh, distance, laneX) {
    if (!this.active || !mesh) return;
    this.racers.set(mesh, { position: mesh.position.clone(), quaternion: mesh.quaternion.clone() });
    const world = this.world;
    const d = THREE.MathUtils.clamp(distance, 0, this.length) + (this.routeOffset || 0);
    world.getLanePosition(d, this.laneIndex(laneX), this.local);
    mesh.position.copy(this.local).applyQuaternion(this.turn).add(world.root.position);
    world.getCarOrientation(d, this.orientation);
    mesh.quaternion.copy(this.turn).multiply(this.orientation);
  }

  stop() {
    this.restoreRacers();
    const world = this.world;
    super.stop();
    removeRouteLandmark(world?.finishGate);
    removeRouteLandmark(world?.startGate);
    if (world) world.dispose();
    this.world = null;
    this.key = null;
    this.lights = undefined;
    this.routeMotion = null;
    this.visualYaw = undefined;
    this.visualDistance = 0;
  }
}
