import * as THREE from 'three';
import { stepRemoteMotion } from '../shared/remoteMotion.js';
import { LANE_CENTERS } from '../shared/raceConfig.js';
import { CAR_CATALOG, getCarMesh, isCarModelReady, preloadModelKey } from './carCatalog.js';
import { disposeObjectResources } from './dispose.js';

/**
 * RemoteRacerManager
 * Renders and smoothly interpolates all opponent cars in an online race,
 * including dual turbo flames, stumble wobble, brake smoke, and 2D projected nameplates.
 */
export class RemoteRacerManager {
  constructor(scene, carReflectionMap = null) {
    this.carReflectionMap = carReflectionMap;
    this.scene = scene;
    this.racers = new Map(); // id -> racer entity
    this.active = false;
  }

  clear() {
    for (const r of this.racers.values()) {
      if (r.mesh) {
        if (r.mesh.parent) {
          this.scene.remove(r.mesh);
        }
        disposeObjectResources(r.mesh, { disposeGeometry: true, disposeMaterial: true });
      }
    }
    this.racers.clear();
    this.active = false;
  }

  setupMatchRacers(racersList, localId) {
    this.clear();
    this.active = true;

    for (const info of racersList) {
      if (info.id === localId) continue;

      const def = CAR_CATALOG.find(c => c.id === info.carId) || CAR_CATALOG[0];
      const paintHex = typeof info.paintHex === 'number' ? info.paintHex : def.defaultColor;
      const mesh = getCarMesh(def, paintHex, this.carReflectionMap);
      if (!mesh) continue;

      const laneX = LANE_CENTERS[info.laneIndex] ?? 0;
      mesh.position.set(laneX, 0, info.z || 0);
      this.scene.add(mesh);

      const carBounds = this._localCarBounds(mesh);
      const { flameGroup, flamePipes } = this._createDualFlames(def, mesh);

      this.racers.set(info.id, {
        id: info.id,
        name: info.name,
        carName: def.name,
        laneIndex: info.laneIndex,
        laneX,
        mesh,
        carBounds,
        flameGroup,
        flamePipes,
        sparkLevel: def.sparkLevel || 2,
        wheelRadius: mesh.userData.wheelRadius || 0.295,
        wheelSpin: 0,
        z: info.z || 0,
        targetZ: info.motionZ ?? info.z ?? 0,
        targetSpeed: info.speed || 0,
        snapshotAge: 0,
        visualOffset: null,
        speed: info.speed || 0,
        wpm: info.wpm || 0,
        isBoosting: false,
        isStumbling: false,
        wasStumbling: false,
        finished: false,
        finishTime: null,
      });
      if (!isCarModelReady(def.key)) {
        preloadModelKey(def.key).then(() => {
          const racer = this.racers.get(info.id);
          if (!racer || racer.mesh !== mesh || !mesh.parent) return;
          const replacement = getCarMesh(def, paintHex, this.carReflectionMap);
          if (!replacement) return;
          replacement.position.copy(mesh.position);
          replacement.rotation.copy(mesh.rotation);
          this.scene.remove(mesh);
          disposeObjectResources(mesh, { disposeGeometry: true, disposeMaterial: true });
          this.scene.add(replacement);
          racer.carBounds = this._localCarBounds(replacement);
          const flames = this._createDualFlames(def, replacement);
          racer.mesh = replacement;
          racer.flameGroup = flames.flameGroup;
          racer.flamePipes = flames.flamePipes;
          racer.wheelRadius = replacement.userData.wheelRadius || 0.295;
        }).catch(() => {});
      }
    }
  }

  _localCarBounds(mesh) {
    mesh.updateWorldMatrix(true, true);
    return new THREE.Box3().setFromObject(mesh).applyMatrix4(mesh.matrixWorld.clone().invert());
  }

  _createDualFlames(def, carMesh) {
    const flameGroup = new THREE.Group();
    const flamePipes = [];

    const rawOffsets = def.tailpipeOffsets;
    const offsets =
      Array.isArray(rawOffsets) && rawOffsets.length >= 2
        ? rawOffsets
        : [
            { x: -0.36, y: 0.30, z: -2.25 },
            { x: 0.36, y: 0.30, z: -2.25 },
          ];

    const flameColors = def.flameColors || { inner: 0xfffbeb, outer: 0xf59e0b, emissive: 0xd97706 };

    offsets.forEach(pos => {
      const pipeGroup = new THREE.Group();
      pipeGroup.position.set(pos.x, pos.y, pos.z);

      const coreGeo = new THREE.ConeGeometry(0.12, 1.2, 7);
      coreGeo.rotateX(-Math.PI / 2);
      coreGeo.translate(0, 0, -0.6);
      const coreMesh = new THREE.Mesh(
        coreGeo,
        new THREE.MeshBasicMaterial({ color: flameColors.inner, transparent: true, opacity: 0.95 })
      );
      pipeGroup.add(coreMesh);

      const outerGeo = new THREE.ConeGeometry(0.25, 1.75, 7);
      outerGeo.rotateX(-Math.PI / 2);
      outerGeo.translate(0, 0, -0.875);
      const outerMesh = new THREE.Mesh(
        outerGeo,
        new THREE.MeshStandardMaterial({
          color: flameColors.outer,
          emissive: flameColors.emissive,
          emissiveIntensity: 4.8,
          flatShading: true,
          transparent: true,
          opacity: 0.9,
        })
      );
      pipeGroup.add(outerMesh);

      flameGroup.add(pipeGroup);
      flamePipes.push({ group: pipeGroup, core: coreMesh, outer: outerMesh, pos });
    });

    flameGroup.visible = false;
    carMesh.add(flameGroup);
    return { flameGroup, flamePipes };
  }

  applyServerState(racersList) {
    if (!Array.isArray(racersList)) return;
    for (const s of racersList) {
      const r = this.racers.get(s.id);
      if (!r) continue;
      r.targetZ = s.motionZ ?? s.z ?? r.targetZ;
      r.targetSpeed = s.speed ?? r.targetSpeed;
      r.snapshotAge = 0;
      r.wpm = s.wpm ?? r.wpm;
      r.isBoosting = Boolean(s.isBoosting);
      r.isStumbling = Boolean(s.isStumbling);
      r.finished = Boolean(s.finished);
      r.finishTime = s.finishTime;
    }
  }

  update(dt, raceTimeSec, speedEffects = null, coordinateOffset = 0) {
    if (!this.active) return;

    for (const r of this.racers.values()) {
      stepRemoteMotion(r, dt);
      r.visualOffset ??= coordinateOffset;
      r.visualOffset += (coordinateOffset - r.visualOffset) * (1 - Math.exp(-0.75 * dt));
      const nextZ = r.z + r.visualOffset;
      r.mesh.position.z = Math.max(r.mesh.position.z, nextZ);

      // Lateral wobble & brake smoke when stumbling
      if (r.isStumbling) {
        if (!r.wasStumbling && speedEffects && speedEffects.spawnBrakePuff) {
          speedEffects.spawnBrakePuff(r.laneX, r.mesh.position.z);
        }
        r.mesh.position.x = r.laneX;
      } else {
        r.mesh.position.x = r.laneX;
      }
      r.wasStumbling = r.isStumbling;

      // Dual exhaust turbo flame animation
      if (r.flameGroup) {
        r.flameGroup.visible = r.isBoosting;
        if (r.isBoosting) {
          r.flamePipes.forEach(pipe => {
            const flickerZ = 1.0 + Math.random() * 0.65;
            const flickerXY = 0.85 + Math.random() * 0.35;
            pipe.outer.scale.set(flickerXY, flickerXY, flickerZ);
            pipe.core.scale.set(flickerXY * 0.9, flickerXY * 0.9, flickerZ * 1.1);
            if (speedEffects && Math.random() < 0.5) {
              speedEffects.spawnSpark(
                r.mesh.position.x + pipe.pos.x,
                r.mesh.position.y + pipe.pos.y,
                r.mesh.position.z + pipe.pos.z,
                r.sparkLevel
              );
            }
          });
        }
      }

      // Continuous exhaust & tire smoke trail for moving remote racers
      if (speedEffects && typeof speedEffects.spawnExhaustTrail === 'function' && r.speed > 3.8) {
        r.smokeTimer = (r.smokeTimer || 0) + dt;
        const speedKmh = r.speed * 3.6;
        const interval = r.isBoosting ? 0.085 : 0.14;
        if (r.smokeTimer >= interval) {
          r.smokeTimer = 0;
          speedEffects.spawnExhaustTrail(r.mesh.position.x, r.mesh.position.z, speedKmh, r.isBoosting);
        }
      }

      // Spin wheels
      r.wheelSpin += (r.speed * dt) / r.wheelRadius;
      const wheels = r.mesh.userData.wheels;
      if (wheels) {
        if (Array.isArray(wheels)) {
          wheels.forEach(w => { if (w) w.rotation.x = r.wheelSpin; });
        } else if (typeof wheels === 'object') {
          Object.values(wheels).forEach(w => { if (w && w.rotation) w.rotation.x = r.wheelSpin; });
        }
      }
    }
  }

  getLiveRank(playerZ) {
    let rank = 1;
    for (const r of this.racers.values()) {
      if (r.mesh.position.z > playerZ) rank++;
    }
    return rank;
  }

  getAllRacers() {
    return Array.from(this.racers.values());
  }

  getProjectedNameplates(camera, width, height) {
    const plates = [];
    camera.updateMatrixWorld();
    const point = new THREE.Vector3();
    for (const r of this.racers.values()) {
      if (!r.carBounds || r.carBounds.isEmpty()) continue;
      r.mesh.updateWorldMatrix(true, false);
      const box = r.carBounds;
      let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity, valid = true;
      for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
        point.set(x, y, z).applyMatrix4(r.mesh.matrixWorld).project(camera);
        if (point.z < -1 || point.z > 1) { valid = false; continue; }
        const sx = (point.x * 0.5 + 0.5) * width, sy = (-point.y * 0.5 + 0.5) * height;
        left = Math.min(left, sx); right = Math.max(right, sx);
        top = Math.min(top, sy); bottom = Math.max(bottom, sy);
      }
      if (!valid || right < 0 || left > width || bottom < 0 || top > height) continue;
      plates.push({ id: r.id, name: r.name, wpm: r.wpm, isBoosting: r.isBoosting,
        x: (left + right) / 2, bounds: { left, right, top, bottom } });
    }
    return plates;
  }
}
