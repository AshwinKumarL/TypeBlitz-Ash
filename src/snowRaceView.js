import * as THREE from 'three';
import { createRaceRoute, QUICK_MATCH_DISTANCE } from './frostbornRaceRoutes.js';
import { FrostbornAlpine } from './frostbornAlpine.js';
import { SnowWorldView } from './snowWorldView.js';
import { LANE_CENTERS } from '../shared/raceConfig.js';
import { EmberEndless } from './emberWorld.js';
import { MeridianEndless } from './meridianEndless.js';
import { addRouteLandmark, addStartApproach, removeRouteLandmark } from './routeLandmark.js';

// The game simulates straight logical coordinates. Render the finite route
// in the player's frame and place each rival on the same sampled road.
export class SnowRaceView extends SnowWorldView {
  constructor(scene, straightObjects, camera) {
    super(scene, straightObjects);
    this.camera = camera;
    this.racers = new Map();
    this.key = null;
    this.local = new THREE.Vector3();
    this.orientation = new THREE.Quaternion();
  }

  // `length` is the race distance: the road ends at its finish gate.
  ensure(seed, mapId = 'snowworld', length = QUICK_MATCH_DISTANCE) {
    const key = `${mapId}:${seed}:${length}`;
    if (this.key === key) return this.loading;
    this.stop();
    this.key = key;
    this.length = length;
    const generation = this.generation;
    const snow = mapId === 'snowworld' || mapId === 'whiteout';
    const loading = snow ? createRaceRoute(seed, length, {
      scene: this.scene, endlessUrl: '/models/frostborn/endless',
      raceUrl: '/models/frostborn/race', atmosphere: false
    }) : (mapId === 'ember' ? EmberEndless : MeridianEndless).load(this.scene, {
      seed, baseUrl: mapId === 'ember' ? '/models/ember/endless' : '/models/meridian/endless',
      atmosphere: false, rebaseDistance: Infinity, initiallyHidden: true
    }).then(async world => {
      world.randomFromStart = true;
      world.reset(seed);
      await world.update(length + world.spawnDistance);
      world.finishGate = addRouteLandmark(world, length + world.spawnDistance, 'finish', world.manifest.theme);
      world.reset(seed);
      await world.update(0);
      world.startGate = addRouteLandmark(world, world.spawnDistance, 'start', world.manifest.theme);
      // The shared race starts at zero; the generated road has a spawn buffer.
      return world;
    });
    return this.loading = loading.then(async world => {
      const start = snow ? 0 : world.spawnDistance;
      await world.update(start);
      if (!world.isReady(start)) { world.dispose(); throw new Error('Starting section unavailable'); }
      if (generation !== this.generation) { world.dispose(); return; }
      this.world = world;
      this.routeOffset = snow ? 0 : world.spawnDistance;
      world.approach = addStartApproach(world, this.routeOffset);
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
      return true;
    }).catch(error => {
      if (generation === this.generation) {
        console.error('Snow race could not load', error);
        this.key = null; throw error;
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
    // The car's distance is already smooth, so the road follows it exactly.
    const covered = THREE.MathUtils.clamp(distance, 0, this.length + 40);
    const d = covered + (this.routeOffset || 0);
    if (!this.pending) {
      this.pending = world.update(d).catch(error => console.error('Snow race streaming failed', error))
        .finally(() => { this.pending = null; });
    }
    world.getLanePosition(d, this.laneIndex(laneX), this.anchor);
    if (world instanceof EmberEndless) {
      world.alignPlayer(d, this.turn, this.camera);
    } else {
      world.getTangentAtDistance(d, this.tangent);
      const desiredYaw = -Math.atan2(this.tangent.x, this.tangent.z);
      const previousYaw = this.visualYaw ?? desiredYaw;
      const deltaYaw = Math.atan2(Math.sin(desiredYaw - previousYaw), Math.cos(desiredYaw - previousYaw));
      this.visualYaw = previousYaw + deltaYaw * (1 - Math.exp(-12 * Math.max(0, dt || 0)));
      this.turn.setFromAxisAngle(this.up, this.visualYaw);
    }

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
    const d = THREE.MathUtils.clamp(distance, 0, this.length + 40) + (this.routeOffset || 0);
    world.getLanePosition(d, this.laneIndex(laneX), this.local);
    mesh.position.copy(this.local).applyQuaternion(this.turn).add(world.root.position);
    world.getCarOrientation(d, this.orientation);
    mesh.quaternion.copy(this.turn).multiply(this.orientation);
  }

  stop() {
    this.restoreRacers();
    const world = this.world;
    if (world instanceof EmberEndless) this.camera.up.copy(this.up);
    super.stop();
    removeRouteLandmark(world?.approach);
    removeRouteLandmark(world?.finishGate);
    removeRouteLandmark(world?.startGate);
    if (world) world.dispose();
    this.world = null;
    this.key = null;
    this.lights = undefined;
    this.visualYaw = undefined;
  }
}
