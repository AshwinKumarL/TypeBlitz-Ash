import * as T from 'three';
import { RACE_DISTANCE_M } from '../shared/raceDrive.js';

const spawn = 40,
  finish = RACE_DISTANCE_M;
export class CastleView {
  constructor(scene, straightObjects) {
    Object.assign(this, { scene, straightObjects });
    this.generation = 0;
    this.saved = new Map();
    this.racers = new Map();
  }
  ensure(seed, id, timed = false) {
    const key = id + ':' + seed + ':' + timed;
    if (key === this.key) return this.loading;
    this.stop();
    this.key = key;
    this.timed = timed;
    return (this.loading = this.open(seed, timed ? 'timed' : 'race', 0));
  }
  start(seed, resume = 0) {
    this.stop();
    return this.open(seed, 'endless', resume);
  }
  async open(seed, mode, resume) {
    const generation = this.generation,
      { CastleWorld } = await import('./castle/world.js');
    if (generation !== this.generation) return false;
    this.offset = spawn + resume;
    this.world = new CastleWorld(seed, mode);
    try {
      this.world.stream(this.offset);
      for (const obj of this.straightObjects) {
        this.saved.set(obj, obj.visible);
        obj.visible = false;
      }
      this.oldFog = this.scene.fog;
      this.oldSky = this.scene.background;
      this.scene.fog = new T.Fog(0xf3daca, 75, 365);
      this.scene.background = new T.Color('#9ec8ef');
      this.sky = new T.Mesh(
        new T.SphereGeometry(730, 32, 16),
        new T.ShaderMaterial({
          side: T.BackSide,
          depthWrite: false,
          vertexShader:
            'varying vec3 direction;void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
          fragmentShader: `varying vec3 direction;void main(){float h=normalize(direction).y;vec3 color=mix(vec3(.93,.76,.69),vec3(.32,.55,.90),smoothstep(-.06,.46,h));gl_FragColor=vec4(color,1.);
 #include <colorspace_fragment>
 }`,
        })
      );
      this.sky.renderOrder = -10;
      this.scene.add(this.sky);
      this.hemi = new T.HemisphereLight('#fff4f3', '#beacf2', 1.94);
      this.sun = new T.DirectionalLight('#fff5e9', 2.45);
      this.sun.castShadow = true;
      Object.assign(this.sun.shadow.camera, {
        left: -41,
        right: 41,
        top: 40,
        bottom: -40,
        near: 1,
        far: 172,
      });
      this.sun.shadow.camera.updateProjectionMatrix();
      const low =
        new URLSearchParams(location.search).get('quality') === 'low' ||
        localStorage.getItem('ttd_quality') === 'low';
      this.sun.shadow.mapSize.setScalar(low ? 1024 : 2048);
      this.sun.shadow.bias = -0.00028;
      this.sun.shadow.normalBias = 0.036;
      this.scene.add(this.world.root, this.hemi, this.sun, this.sun.target);
      this.lamps = [-1, 1].map(() => new T.PointLight(0xffb467, 0, 19, 2));
      this.world.root.add(...this.lamps);
      this.active = true;
      this.routeMotion = {};
      this.position(this.offset, new T.Vector3(), 0, mode === 'endless');
      return true;
    } catch (error) {
      this.stop();
      throw error;
    }
  }
  position(d, car, laneX, endless) {
    const lateral = endless ? 0 : laneX - 2.4,
      w = this.world,
      f = w.frame(d, lateral);
    this.current = d;
    w.stream(d);
    w.valley.position.set(f.p.x, 0, f.p.z);
    const forward = new T.Vector3(0, 0, 1).applyQuaternion(f.q),
      yaw = Math.atan2(forward.x, forward.z);
    const turn =
      f.e.id === 'loop'
        ? f.q.clone().invert()
        : new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), -yaw);
    this.turn = turn;
    w.root.quaternion.copy(turn);
    w.root.position.copy(car).sub(f.p.applyQuaternion(turn));
    const depth =
      f.e.id === 'vault'
        ? 1
        : f.e.id === 'descent'
          ? T.MathUtils.smoothstep(f.t, 0.3, 0.52)
          : f.e.id === 'spring'
            ? 1 - T.MathUtils.smoothstep(f.t, 0.17, 0.39)
            : 0;
    const interior = depth || (f.e.id === 'hall' && f.t > 0.1 && f.t < 0.9 ? 1 : 0);
    if (interior) {
      const spacing = f.e.id === 'hall' ? 12 : 10;
      const bay = Math.floor((d - f.e.start) / spacing) * spacing + spacing * 0.5;
      this.lamps.forEach((light, i) => {
        const lamp = w.frame(f.e.start + bay + spacing * (i + 1), i ? 11.7 : -11.7);
        light.position.copy(lamp.p).add(new T.Vector3(0, 2.8, 0).applyQuaternion(lamp.q));
        light.intensity = (depth ? 90 : 68) * interior;
      });
    } else
      this.lamps.forEach((light) => {
        light.intensity = 0;
      });
    this.hemi.intensity = 1.94 - depth * 0.81;
    this.sun.intensity = 2.45 - depth * 1.65;
    this.scene.fog.color.set(0xf3daca).lerp(new T.Color(0x767488), depth);
    this.scene.fog.near = 75 - depth * 48;
    this.scene.fog.far = 365 - depth * 212;
    this.sky.position.copy(car);
    this.sky.quaternion.copy(turn);
    this.roadPose = turn.clone().multiply(f.q);
    this.sun.target.position.copy(car).add(new T.Vector3(0, 0, 17));
    this.sun.position
      .copy(this.sun.target.position)
      .add(new T.Vector3(48, 49, -36).applyQuaternion(turn));
  }
  place(distance, car, laneX, lights, dt) {
    if (!this.active) return;
    this.world.animate?.(dt, lights);
    this.position(
      this.offset + Math.min(distance, this.timed ? Infinity : finish),
      car,
      laneX,
      false
    );
  }
  update(distance, dt, car) {
    if (!this.active) return;
    this.world.animate?.(dt);
    this.position(this.offset + distance, car?.position ?? new T.Vector3(0, 0, distance), 0, true);
    if (car) this.pose(car.container);
  }
  pose(mesh) {
    this.remember(mesh);
    mesh.quaternion.premultiply(this.roadPose);
  }
  remember(mesh) {
    if (!this.racers.has(mesh))
      this.racers.set(mesh, { p: mesh.position.clone(), q: mesh.quaternion.clone() });
  }
  projectRacer(mesh, d, laneX) {
    if (!this.active || !mesh) return;
    this.remember(mesh);
    const f = this.world.frame(
      this.offset + Math.max(0, Math.min(this.timed ? Infinity : finish, d)),
      laneX - 2.4
    );
    mesh.position.copy(f.p).applyQuaternion(this.turn).add(this.world.root.position);
    mesh.quaternion.copy(this.turn).multiply(f.q);
  }
  restoreRacers() {
    for (const [mesh, f] of this.racers) {
      mesh.position.copy(f.p);
      mesh.quaternion.copy(f.q);
    }
    this.racers.clear();
  }
  stop() {
    this.generation++;
    this.restoreRacers();
    for (const [obj, visible] of this.saved) obj.visible = visible;
    this.saved.clear();
    if (this.active) {
      this.scene.fog = this.oldFog;
      this.scene.background = this.oldSky;
      this.sun.shadow.dispose();
      this.sky.removeFromParent();
      this.sky.geometry.dispose();
      this.sky.material.dispose();
      this.scene.remove(this.hemi, this.sun, this.sun.target);
    }
    this.world?.dispose();
    this.world = null;
    this.key = null;
    this.active = false;
  }
}
