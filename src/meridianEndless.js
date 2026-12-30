import * as THREE from 'three';
import { FrostbornEndless } from './frostbornEndless.js';

// Each coastal section returns to level ground and a +Z heading. The first
// journey follows the story. Later visits use a seeded random selection.
export class MeridianEndless extends FrostbornEndless {
  _choose() {
    if (!this.randomFromStart && this._head.index < this.defs.length) return this.defs[this._head.index];
    // A section can return after another section, but never immediately.
    const pool = this.defs.filter(d => d.meta.type !== this._head.lastType);
    return pool[Math.floor(this._random() * pool.length)];
  }

  constructor(...args) {
    super(...args);
    // Keep a continuous sea under the section edges, including the bridge.
    this.ground.geometry.dispose();
    this.ground.material.dispose();
    this.ground.geometry = new THREE.PlaneGeometry(2800, 2800).rotateX(-Math.PI / 2);
    this.ground.material = new THREE.MeshBasicMaterial({ color: '#237785' });
    if (this.manifest.theme === 'ember') this.ground.material.color.set('#bd8749');
    if (this.manifest.theme === 'neon') this.ground.material.color.set('#30305c');
    this._createRain();
  }

  _createRain() {
    const positions = [], endpoints = [];
    let seed = 3401;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 1600; i++) {
      const p = [(random() - .5) * 72, random() * 28, (random() - .5) * 90];
      positions.push(...p, ...p);
      endpoints.push(0, 1);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('endpoint', new THREE.Float32BufferAttribute(endpoints, 1));
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { time: { value: 0 }, strength: { value: 0 } },
      vertexShader: `
        uniform float time;
        attribute float endpoint;
        varying float alpha;
        void main() {
          vec3 p = position;
          p.y = mod(p.y - time * 13.0, 28.0) - 4.0;
          p.x = mod(p.x + time * 3.8 + 36.0, 72.0) - 36.0;
          float dist = length(p.xz);
          alpha = smoothstep(1.5, 5.0, dist) * (1.0 - smoothstep(24.0, 42.0, dist))
            * smoothstep(-4.0, -1.0, p.y) * (1.0 - smoothstep(20.0, 24.0, p.y));
          p += endpoint * vec3(-0.07, 0.25, 0.0);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `
        uniform float strength;
        varying float alpha;
        void main() {
          gl_FragColor = vec4(0.72, 0.86, 0.94, alpha * strength);
          #include <colorspace_fragment>
        }`,
    });
    this.rain = new THREE.LineSegments(geometry, material);
    this.rain.frustumCulled = false;
    this.rain.onBeforeRender = () => { material.uniforms.time.value = performance.now() / 1000; };
    this.root.add(this.rain);
  }

  configureAtmosphere() {
    // The game's camera clips at 1400 m. The standalone Frostborn sky is 3000 m.
    this.sky.scale.setScalar(0.3);
    this.scene.fog = new THREE.FogExp2(this.manifest.sky.fog, 0.0026);
    this.sky.material.fragmentShader = this.sky.material.fragmentShader.replace(
      'gl_FragColor = vec4(c, 1.0);',
      `vec3 dir = normalize(vDir);
       float sun = distance(dir, normalize(vec3(-0.38,0.14,1.0)));
       c += vec3(0.45,0.26,0.1) * exp(-sun*5.0);
       c = mix(c,vec3(1.0,0.94,0.71),1.0-smoothstep(0.038,0.041,sun));
       gl_FragColor = vec4(c, 1.0);`
    );
    this.sky.material.needsUpdate = true;
  }

  _follow(distance) {
    const center = this.getPositionAtDistance(distance, this._v);
    this.ground.position.set(center.x, -6.05, center.z);
    this.sky?.position.copy(center);
    this.backdrop.position.copy(center);
    if (this.rain) {
      this.rain.position.copy(center);
      const type = this.getSectionAtDistance(distance)?.id;
      const target = this.manifest.theme !== 'meridian' ? 0
        : ['flooded_mile', 'salt_marsh', 'other_coast'].includes(type) ? .42
        : type === 'mountain_tunnel' ? 0 : .12;
      const uniform = this.rain.material.uniforms.strength;
      uniform.value += (target - uniform.value) * .04;
      this.rain.visible = uniform.value > .005;
    }
    for (const entry of this.path) {
      if (entry.group?.userData.beam) {
        entry.group.userData.beam.rotation.y = performance.now() * 0.0005;
      }
    }
  }

  _build(entry, asset) {
    const group = super._build(entry, asset);
    // Reuse the kit, but vary vegetation density and size on each visit.
    const names = [...new Set(entry.def.meta.instances.map(item => item[0]))];
    const batches = group.children.filter(child => child.isInstancedMesh);
    const matrix = new THREE.Matrix4(), scale = new THREE.Vector3();
    const vegetation = new Set(['WindPine', 'DuneGrass', 'CoastalScrub']);
    batches.forEach((batch, b) => {
      if (!vegetation.has(names[b])) return;
      for (let i = 0; i < batch.count; i++) {
        let n = Math.imul(entry.index + 1, 374761393) ^ Math.imul(i + 1, 668265263);
        n = Math.imul(n ^ (n >>> 13), 1274126177);
        const random = ((n ^ (n >>> 16)) >>> 0) / 4294967296;
        const size = random < .13 ? .001 : .8 + random * .4;
        batch.getMatrixAt(i, matrix);
        matrix.scale(scale.setScalar(size));
        batch.setMatrixAt(i, matrix);
      }
      batch.instanceMatrix.needsUpdate = true;
    });
    const beacon = entry.def.meta.instances.find(item => item[0] === 'Beacon');
    if (beacon) {
      const [, x, y, z, , scale] = beacon;
      const beam = new THREE.Mesh(
        new THREE.ConeGeometry(12, 115, 12, 1, true).rotateZ(Math.PI / 2).translate(57.5, 0, 0),
        new THREE.MeshBasicMaterial({
          color: '#ffe4a0', transparent: true, opacity: 0.14, depthWrite: false,
          blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        })
      );
      beam.position.set(x, y + 27 * scale, z);
      group.userData.beam = beam;
      group.add(beam);
    }
    return group;
  }

  _unmount(entry) {
    const beam = entry.group?.userData.beam;
    if (beam) {
      beam.geometry.dispose();
      beam.material.dispose();
    }
    super._unmount(entry);
  }

  dispose() {
    this.rain.geometry.dispose();
    this.rain.material.dispose();
    super.dispose();
  }
}

export class ShuffledMeridian extends MeridianEndless {
  constructor(...args) {
    super(...args);
    this.randomFromStart = true;
  }
}
