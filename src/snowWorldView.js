import * as THREE from 'three';
import { FrostbornEndless } from './frostbornEndless.js';
import { FrostbornAlpine } from './frostbornAlpine.js';

// Keep the existing typing/physics coordinates intact. Move the streamed
// landscape into the player's local frame so bends and slopes remain visible.
export class SnowWorldView {
  constructor(scene, straightObjects) {
    this.scene = scene;
    this.straightObjects = straightObjects;
    this.active = false;
    this.generation = 0;
    this.anchor = new THREE.Vector3();
    this.tangent = new THREE.Vector3();
    this.turn = new THREE.Quaternion();
    this.up = new THREE.Vector3(0, 1, 0);
    this.savedVisibility = new Map();
  }

  async start(seed, resumeDistance = 0) {
    this.stop();
    const generation = this.generation;
    // Hide the legacy world immediately, including while Snow World loads.
    for (const object of this.straightObjects) {
      this.savedVisibility.set(object, object.visible);
      object.visible = false;
    }
    try {
      this.loading ??= FrostbornEndless.load(this.scene, {
        baseUrl: '/models/frostborn/endless', seed, atmosphere: false,
        rebaseDistance: Infinity
      }).then(world => {
        world.root.visible = false;
        return world;
      }).catch(error => { this.loading = null; throw error; });
      const world = await this.loading;
      if (generation !== this.generation) return;
      this.world = world;
      world.reset(seed);
      this.offset = world.spawnDistance + Math.max(0, resumeDistance);
      this.previousFog = this.scene.fog;
      FrostbornAlpine.prototype._addAtmosphere.call(world, world.manifest);
      for (const extra of world.extras) world.root.add(extra);
      this.active = true;
      world.root.visible = true;
      this.update(0);
      return true;
    } catch (error) {
      if (generation === this.generation) {
        console.error('Snow World could not load', error);
        // Keep legacy scenery hidden until leaving Snow World.
        return false;
      }
    }
  }

  update(logicalDistance) {
    if (!this.active) return;
    const world = this.world;
    const distance = this.offset + Math.max(0, logicalDistance);
    if (!this.pending) {
      this.pending = world.update(distance).catch(error => {
        console.error('Snow World streaming failed', error);
      }).finally(() => { this.pending = null; });
    }
    world.getPositionAtDistance(distance, this.anchor);
    world.getTangentAtDistance(distance, this.tangent);
    const yaw = Math.atan2(this.tangent.x, this.tangent.z);
    this.turn.setFromAxisAngle(this.up, -yaw);
    world.root.quaternion.copy(this.turn);
    world.root.position.copy(this.anchor).applyQuaternion(this.turn).multiplyScalar(-1);
    world.root.position.z += logicalDistance;
  }

  stop() {
    this.generation++;
    for (const [object, visible] of this.savedVisibility) object.visible = visible;
    this.savedVisibility.clear();
    if (this.active) {
      this.active = false;
      this.world.root.visible = false;
      this.scene.fog = this.previousFog;
      for (const extra of this.world.extras) {
        extra.removeFromParent();
        extra.geometry?.dispose();
        extra.material?.dispose();
      }
      this.world.extras = [];
    }
  }
}
