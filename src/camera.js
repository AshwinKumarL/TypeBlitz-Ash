import * as THREE from 'three';
import { PLAYER_LANE_X } from './car.js';

export class StraightChaseCamera {
  constructor(camera, carController) {
    this.camera = camera;
    this.car = carController;

    // Camera parameters: Elevated and angled down so cars sit comfortably above the typing ribbon
    this.baseDistance = 10.8;
    this.height = 4.75;
    this.lookAhead = 26.0; // looks down the straight road
    this.lookTargetY = -1.2; // keeps car well clear of the bottom typing box

    this.baseFov = 58;
    this.maxFov = 74;
    this._introDuration = 1.8;
    this._introElapsed = this._introDuration;

    this.snap();
  }

  snap() {
    if (!this.car) return;
    this._introElapsed = this._introDuration;
    const carX = this.car.position.x ?? PLAYER_LANE_X;
    const carZ = this.car.position.z;

    this.camera.position.set(carX, this.height, carZ - this.baseDistance);
    this.camera.lookAt(carX, this.lookTargetY, carZ + this.lookAhead);
    this.camera.fov = this.baseFov;
    this.camera.updateProjectionMatrix();
  }

  startIntro() {
    if (!this.car) return;
    const reduceMotion = typeof window !== 'undefined'
      && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) {
      this.snap();
      return;
    }

    this._introElapsed = 0;
    const carX = this.car.position.x ?? PLAYER_LANE_X;
    const carZ = this.car.position.z;
    this.camera.position.set(carX, this.height + 2.2, carZ - this.baseDistance - 7);
    this.camera.lookAt(carX, this.lookTargetY - 0.5, carZ + this.lookAhead + 8);
    this.camera.fov = this.baseFov + 5;
    this.camera.updateProjectionMatrix();
  }

  update(dt, speedKmh = 0) {
    if (!this.car) return;

    const carX = this.car.position.x ?? PLAYER_LANE_X;
    const carZ = this.car.position.z;
    const speedRatio = THREE.MathUtils.clamp(speedKmh / 150.0, 0, 1);
    this._introElapsed = Math.min(this._introDuration, this._introElapsed + dt);
    const introT = this._introElapsed / this._introDuration;
    const introOffset = 1 - introT * introT * (3 - 2 * introT);

    const dynDistance = this.baseDistance + speedRatio * 1.5 + introOffset * 7;
    const dynHeight = this.height + speedRatio * 0.35 + introOffset * 2.2;

    // Follow smoothly along Z, aligned with player's assigned lane X
    const targetZ = carZ - dynDistance;
    const lerpFactor = 1.0 - Math.exp(-15.0 * dt);

    // Subtle high-speed rumble effect at > 110 km/h
    let shakeY = 0;
    if (speedKmh > 110) {
      const shakeAmt = ((speedKmh - 110) / 50) * 0.035;
      shakeY = (Math.random() - 0.5) * shakeAmt;
    }

    this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, carX, lerpFactor);
    this.camera.position.y = dynHeight + shakeY;
    this.camera.position.z = THREE.MathUtils.lerp(this.camera.position.z, targetZ, lerpFactor);

    // Look ahead down the straight highway toward the horizon, keeping cars in upper screen
    this.camera.lookAt(this.camera.position.x, this.lookTargetY - introOffset * 0.5, carZ + this.lookAhead + introOffset * 8);

    // Dynamic FOV for speed sensation
    const targetFov = this.baseFov + speedRatio * (this.maxFov - this.baseFov) + introOffset * 5;
    this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 6.0 * dt);
    this.camera.updateProjectionMatrix();
  }
}

export { StraightChaseCamera as CameraController };
