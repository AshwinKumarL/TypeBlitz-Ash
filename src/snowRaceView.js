import * as THREE from 'three';
import { createRaceRoute, QUICK_MATCH_DISTANCE } from './frostbornRaceRoutes.js';
import { FrostbornAlpine } from './frostbornAlpine.js';
import { SnowWorldView } from './snowWorldView.js';
import { LANE_CENTERS } from '../shared/raceConfig.js';
import { stepRouteMotion } from '../shared/vehicleMotion.js';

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

  ensure(seed) {
    if (this.key === seed) return;
    this.stop();
    this.key = seed;
    const generation = this.generation;
    createRaceRoute(seed, QUICK_MATCH_DISTANCE, {
      scene: this.scene, endlessUrl: '/models/frostborn/endless',
      raceUrl: '/models/frostborn/race', atmosphere: false
    }).then(world => {
      if (generation !== this.generation) { world.dispose(); return; }
      this.world = world;
      this.previousFog = this.scene.fog;
      FrostbornAlpine.prototype._addAtmosphere.call(world, world.manifest);
      for (const extra of world.extras) world.root.add(extra);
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
    const d = stepRouteMotion(this.routeMotion, distance, dt, QUICK_MATCH_DISTANCE);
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
      world.setStartLights(lights);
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
    const d = THREE.MathUtils.clamp(distance, 0, QUICK_MATCH_DISTANCE);
    world.getLanePosition(d, this.laneIndex(laneX), this.local);
    mesh.position.copy(this.local).applyQuaternion(this.turn).add(world.root.position);
    world.getCarOrientation(d, this.orientation);
    mesh.quaternion.copy(this.turn).multiply(this.orientation);
  }

  stop() {
    this.restoreRacers();
    const world = this.world;
    super.stop();
    if (world) world.dispose();
    this.world = null;
    this.key = null;
    this.lights = undefined;
    this.routeMotion = null;
    this.visualYaw = undefined;
  }
}
