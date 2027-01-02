import * as THREE from 'three';
import { ShuffledMeridian } from './meridianEndless.js';
import { SnowWorldView } from './snowWorldView.js';

const up = new THREE.Vector3(0, 1, 0);

export class EmberEndless extends ShuffledMeridian {
  static async load(scene, options) {
    const world = await super.load(scene, options);
    try {
      const { scene: mountains } = await world.loadGLB('ember_backdrop.glb');
      // The backdrop uses baked haze. Register its meshes with the normal disposal path.
      for (const mesh of world._meshes(mountains)) {
        mesh.material.fog = false;
        mesh.frustumCulled = false;
        world._shareMaterial(mesh);
        world.backdrop.add(mesh);
      }
      return world;
    } catch (error) {
      world.dispose();
      throw error;
    }
  }

  constructor(...args) {
    super(...args);
    this.ground.material.color.set('#e9a85c');
    this.roadBasis = new THREE.Matrix4();
    this.roadNormal = new THREE.Vector3();
  }

  _choose() {
    if (this._head.index === 0 && this.previewSuncoil) {
      return this.defs.find(def => def.meta.id === 'suncoil');
    }
    return super._choose();
  }

  _build(entry, asset) {
    if (entry.def.meta.id === 'suncoil') {
      // The neighboring Ember roads use darker asphalt. Fade the baked color
      // over the level ends of the deck, keeping paint and terrain intact.
      const geometry = asset.meshes[0].geometry;
      if (!geometry.userData.blendedEnds) {
        const { position, color } = geometry.attributes;
        const end = entry.def.meta.exit.position[2];
        const asphalt = new THREE.Color().setRGB(5 / 255, 10 / 255, 17 / 255);
        const tint = new THREE.Color();
        for (let i = 0; i < position.count; i++) {
          const z = position.getZ(i);
          const edge = Math.min(z, end - z);
          if (edge >= 32 || Math.abs(position.getY(i)) > 0.1 || color.getX(i) > 0.3) continue;
          const center = z < 32 ? 0 : entry.def.meta.exit.position[0];
          if (Math.abs(position.getX(i) - center) > 7.12) continue;
          tint.fromBufferAttribute(color, i).lerp(asphalt, 1 - THREE.MathUtils.smoothstep(edge, 0, 32));
          color.setXYZ(i, tint.r, tint.g, tint.b);
        }
        geometry.userData.blendedEnds = true;
        color.needsUpdate = true;
      }
    }
    return super._build(entry, asset);
  }

  configureAtmosphere() {
    super.configureAtmosphere();
    this.scene.fog = new THREE.FogExp2(this.manifest.sky.fog, 0.0013);
    this.sky.material.fragmentShader = this.sky.material.fragmentShader.replace(
      'gl_FragColor = vec4(c, 1.0);',
      `float sun = distance(normalize(vDir), normalize(vec3(0.63, 0.23, 0.74)));
       c += vec3(0.42, 0.32, 0.16) * exp(-sun * 11.0);
       c = mix(c, vec3(1.0, 0.96, 0.78), 1.0 - smoothstep(0.022, 0.034, sun));
       gl_FragColor = vec4(c, 1.0);`
    );
  }

  getCarOrientation(distance, target = new THREE.Quaternion()) {
    const forward = this.getTangentAtDistance(distance, this._look);
    const right = this.getRightAtDistance(distance, this._right);
    const normal = this.roadNormal.crossVectors(right, forward).normalize();
    // The car's local +X points left. Rebuild the lateral axis after interpolation.
    const left = right.crossVectors(normal, forward).normalize();
    return target.setFromRotationMatrix(this.roadBasis.makeBasis(left, normal, forward));
  }

  alignPlayer(distance, turn, camera) {
    this.getCarOrientation(distance, turn).invert();
    // The road is level in the player's frame. Follow only part of its roll.
    camera.up.copy(up).applyQuaternion(turn).lerp(up, 0.35).normalize();
  }
}

export class EmberWorldView extends SnowWorldView {
  constructor(scene, straightObjects, camera) {
    super(scene, straightObjects, EmberEndless, '/models/ember/endless');
    this.camera = camera;
  }

  orient(distance) {
    this.world.alignPlayer(distance, this.turn, this.camera);
  }

  stop() {
    if (this.active) this.camera.up.copy(up);
    super.stop();
  }
}
