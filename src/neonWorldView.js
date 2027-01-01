// Game-facing adapter, the Neon counterpart of snowWorldView.js.
import * as THREE from 'three';
import { NeonWorld, SPAWN, CAR_LATERAL, JUMP_SPEED, GROUND_Y, UP } from './neon/neonWorld.js';
import { NeonAtmosphere, NeonSound } from './neon/neonAtmosphere.js';

export class NeonWorldView {
  constructor(scene, straightObjects, { audio = null, onDistrict = null, loadOptions = {} } = {}) {
    Object.assign(this, { scene, straightObjects, audio, onDistrict, loadOptions });
    this.generation = 0;
    this.active = false;
    this.wanted = false;
    this.savedVisibility = new Map();
    this.road = {};
    this.turn = new THREE.Quaternion();
  }

  /** Resolves true when visible, false if loading failed, undefined if superseded. */
  async start(seed, resumeDistance = 0) {
    this.stop();
    const generation = this.generation;
    this.wanted = true;
    for (const object of this.straightObjects) {
      this.savedVisibility.set(object, object.visible);
      object.visible = false;
    }
    let world;
    try {
      world = await NeonWorld.load({ ...this.loadOptions, seed });
      if (generation !== this.generation) { world.dispose(); return; }
      this.offset = SPAWN + Math.max(0, resumeDistance); // saved distance applied exactly once
      this.logical = this.logical ?? 0;
      await world.stream(this.offset + this.logical); // preload before reveal
      if (generation !== this.generation) { world.dispose(); return; }
    } catch (error) {
      world?.dispose();
      if (generation !== this.generation) return;
      console.error('Neon city could not load', error);
      this.stop();
      return false;
    }
    this.world = world;
    this.atmosphere = new NeonAtmosphere(this.scene, world, GROUND_Y);
    this.sound = new NeonSound(this.audio);
    this.scene.add(world.root);
    this.district = null;
    this.time = 0;
    this.active = true;
    this.update(this.logical, 0);
    return true;
  }

  /** Call before car.step: carries the car over a jump at any typing speed. */
  carry(car) {
    if (!this.active) return;
    const jump = this.world.route.jumpAt(this.offset + Math.max(0, car.position.z));
    if (jump?.airborne) car.speed = Math.max(car.speed, JUMP_SPEED);
  }

  /** Call after car.step, before the camera. */
  update(logicalDistance, dt, car = null) {
    this.logical = Math.max(0, logicalDistance);
    if (!this.active) return;
    this.time += dt;
    const world = this.world;
    const distance = this.offset + this.logical;
    world.stream(distance).catch((error) => console.error('Neon streaming failed', error));
    const road = world.route.frame(distance, CAR_LATERAL, this.road);
    const yaw = Math.atan2(road.tangent.x, road.tangent.z);
    this.turn.setFromAxisAngle(UP, -yaw);
    world.root.quaternion.copy(this.turn);
    world.root.position.copy(road.position).applyQuaternion(this.turn).negate();
    world.root.position.z += this.logical;
    world.animate(this.time, distance);
    if (car) this._poseCar(car, distance);

    const e = road.entry;
    const district = this.manifest.districts.find((d) => d.id === e.district);
    const covered = e.def.meta.covered;
    const inside = !!covered && road.local >= covered[0] && road.local <= covered[1];
    this.atmosphere.update(dt, this.time, {
      district, visit: e.visit, covered: inside, playerZ: this.logical,
      anchorY: road.position.y, yaw, origin: road.position,
    });
    let rumble = 0;
    for (const record of world.mounted.values()) {
      if (Math.abs(record.entry.start + record.entry.def.meta.length / 2 - distance) < 180
        && record.movers.some((m) => m.spec.type === 'train')) rumble = 0.5;
    }
    this.sound.update(district, this.atmosphere.wetness, inside, rumble);
    if (e.district !== this.district && e.def.meta.district !== 'link') {
      this.district = e.district;
      this.onDistrict?.(district.name, distance - SPAWN);
    }
  }

  get manifest() { return this.world.manifest; }

  get bloom() { return this.active; }

  _poseCar(car, distance) {
    const mesh = car.container;
    const { tangent, left } = this.road;
    const jump = this.world.route.jumpAt(distance);
    mesh.position.y = jump?.lift ?? 0;
    mesh.rotation.set(
      (car.suspensionPitch || 0) - Math.asin(THREE.MathUtils.clamp(tangent.y, -1, 1)) + (jump?.pitch ?? 0),
      0,
      Math.asin(THREE.MathUtils.clamp(left.y, -1, 1)),
    );
  }

  stop() {
    this.generation++;
    this.wanted = false;
    this.logical = 0;
    for (const [object, visible] of this.savedVisibility) object.visible = visible;
    this.savedVisibility.clear();
    if (!this.active) return;
    this.active = false;
    this.sound.dispose();
    this.atmosphere.dispose();
    this.world.dispose();
    this.world = null;
  }
}
