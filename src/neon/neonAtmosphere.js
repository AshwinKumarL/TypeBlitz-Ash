// Sky, lights, far skyline, ground, rain and district sound. All owned and disposed here.
import * as THREE from 'three';
import { seeded } from './neonRoute.js';

const RAIN_DROPS = 900;

export class NeonAtmosphere {
  constructor(scene, world, groundY) {
    this.scene = scene;
    this.groundY = groundY;
    this.group = new THREE.Group();
    this.owned = [];
    const own = (x) => { this.owned.push(x); return x; };

    this.previous = { fog: scene.fog, background: scene.background };
    this.fog = new THREE.Fog('#241a3c', 110, 760);
    this.background = new THREE.Color('#241a3c');
    scene.fog = this.fog;
    scene.background = this.background;

    this.uniforms = { horizon: { value: new THREE.Color() }, top: { value: new THREE.Color() } };
    const dome = new THREE.Mesh(own(new THREE.SphereGeometry(1250, 24, 12)), own(new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: this.uniforms,
      vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform vec3 horizon, top; varying vec3 d;
        void main(){ float h = smoothstep(0.0, 0.34, normalize(d).y); gl_FragColor = vec4(mix(horizon, top, h), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`,
    })));
    dome.renderOrder = -2;
    dome.frustumCulled = false;
    this.group.add(dome);

    this.hemi = new THREE.HemisphereLight('#8f8ad8', '#2a1a3a', 2.3);
    this.moon = new THREE.DirectionalLight('#b9c8ff', 1.5);
    this.moon.castShadow = true;
    this.moon.shadow.mapSize.set(1024, 1024);
    Object.assign(this.moon.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 90 });
    this.fill = new THREE.DirectionalLight('#ff6fd8', 0.7);
    this.group.add(this.hemi, this.moon, this.moon.target, this.fill, this.fill.target);

    // Far skyline: fixed compass bearings, so it swings as the road turns.
    this.far = new THREE.Group();
    this.farMaterials = new Map();
    const farMaterial = (m) => {
      if (!this.farMaterials.has(m)) {
        const clone = own(m.clone());
        clone.fog = false;
        clone.color.multiplyScalar(0.42);
        if (clone.emissive) clone.emissive.multiplyScalar(0.3);
        this.farMaterials.set(m, clone);
      }
      return this.farMaterials.get(m);
    };
    const place = (name, x, z, scale) => {
      for (const part of world.kit.get(name) ?? []) {
        const mesh = new THREE.Mesh(part.geometry, farMaterial(part.material));
        mesh.position.set(x, 0, z);
        mesh.scale.setScalar(scale);
        this.far.add(mesh);
      }
    };
    const random = seeded(2077);
    for (let i = 0; i < 34; i++) {
      const angle = (i / 34) * Math.PI * 2 + random() * 0.12;
      const radius = 690 + random() * 260;
      place(i % 3 ? 'far_block' : 'far_spire', Math.sin(angle) * radius, Math.cos(angle) * radius, 0.7 + random() * 0.6);
    }
    place('far_ring', -150, 860, 1);
    world.externalScenes.forEach((source) => {
      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2 + 0.3;
        const copy = source.clone(true);
        copy.traverse((n) => {
          if (!n.isMesh) return;
          n.material.fog = false;
        });
        copy.position.set(Math.sin(angle) * 560, 0, Math.cos(angle) * 560);
        copy.rotation.y = angle + Math.PI;
        copy.scale.setScalar(2.2);
        this.far.add(copy);
      }
    });
    this.group.add(this.far);

    // Dark ground with a scatter of street lights far below the road.
    this.ground = new THREE.Mesh(own(new THREE.PlaneGeometry(2600, 2600).rotateX(-Math.PI / 2)),
      own(new THREE.MeshBasicMaterial({ color: '#070713' })));
    const dots = [];
    const tints = [];
    const palette = ['#ffb347', '#28e6ff', '#ff3fbf', '#9b5cff'].map((c) => new THREE.Color(c));
    for (let i = 0; i < 2600; i++) {
      const street = Math.floor(random() * 30) * 40 - 600;
      const along = random() * 1200 - 600;
      const swap = i % 2;
      dots.push(swap ? street : along, 0.5, swap ? along : street);
      tints.push(...palette[Math.floor(random() * palette.length)].toArray());
    }
    const dotGeometry = own(new THREE.BufferGeometry());
    dotGeometry.setAttribute('position', new THREE.Float32BufferAttribute(dots, 3));
    dotGeometry.setAttribute('color', new THREE.Float32BufferAttribute(tints, 3));
    this.cityDots = new THREE.Points(dotGeometry, own(new THREE.PointsMaterial({ size: 1.8, vertexColors: true })));
    this.group.add(this.ground, this.cityDots);

    this.drops = new Float32Array(RAIN_DROPS * 6);
    this.seeds = Float32Array.from({ length: RAIN_DROPS * 3 }, () => random());
    const rainGeometry = own(new THREE.BufferGeometry());
    rainGeometry.setAttribute('position', new THREE.BufferAttribute(this.drops, 3));
    this.rain = new THREE.LineSegments(rainGeometry, own(new THREE.LineBasicMaterial({
      color: '#a9c8ff', transparent: true, opacity: 0.2, depthWrite: false,
    })));
    this.rain.frustumCulled = false;
    this.group.add(this.rain);

    scene.add(this.group);
    this.wetness = 0.3;
    this._c = new THREE.Color();
    this.first = true;
  }

  update(dt, time, { district, visit, covered, playerZ, anchorY, yaw, origin }) {
    const k = this.first ? 1 : 1 - Math.exp(-dt / 2.2); // gradual district transitions
    this.first = false;
    this.fog.color.lerp(this._c.set(district.fog), k);
    this.background.copy(this.fog.color);
    this.uniforms.horizon.value.copy(this.fog.color);
    this.uniforms.top.value.lerp(this._c.set(district.sky), k);
    this.hemi.color.lerp(this._c.set(district.hemi), k);
    const target = covered ? 0 : Math.min(1, district.rain * visit.weather);
    this.wetness += (target - this.wetness) * Math.min(1, dt * 3);
    this.fog.near += ((110 - target * 50) - this.fog.near) * k;

    this.group.position.set(0, 0, playerZ);
    this.moon.position.set(14, 30, -10);
    this.moon.target.position.set(0, 0, 4);
    this.fill.position.set(-10, 6, -12);
    this.far.position.y = this.groundY - anchorY;
    this.far.rotation.y = -yaw;
    this.ground.position.y = this.groundY - anchorY;
    // keep the light scatter fixed in world space, repeating every 1200 m
    this.cityDots.rotation.y = -yaw;
    const wrap = (v) => ((v % 40) + 40) % 40;
    this.cityDots.position.set(-wrap(origin.x), this.groundY - anchorY, -wrap(origin.z)).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -yaw);
    this.cityDots.position.y = this.groundY - anchorY;

    const count = Math.floor(RAIN_DROPS * this.wetness);
    for (let i = 0; i < count; i++) {
      const x = this.seeds[i * 3] * 50 - 25;
      const y = ((this.seeds[i * 3 + 1] * 22 - time * 26) % 22 + 22) % 22;
      const z = ((this.seeds[i * 3 + 2] * 70 - playerZ) % 70 + 70) % 70 - 8;
      this.drops.set([x, y, z, x + 0.06, y + 0.9, z + 0.12], i * 6);
    }
    this.rain.geometry.setDrawRange(0, count * 2);
    this.rain.geometry.attributes.position.needsUpdate = true;
  }

  dispose() {
    this.moon.shadow.dispose();
    this.group.removeFromParent();
    this.owned.forEach((x) => x.dispose());
    this.scene.fog = this.previous.fog;
    this.scene.background = this.previous.background;
  }
}

/** Synthesised per-district bed: a low hum, wind, rain hiss and passing-train rumble. */
export class NeonSound {
  constructor(audio) {
    const ctx = audio?.audioCtx;
    if (!ctx || !audio.ambientBus || !audio._stereoNoiseBuffer) return;
    this.ctx = ctx;
    this.nodes = [];
    const gain = () => { const g = ctx.createGain(); g.gain.value = 0; g.connect(audio.ambientBus); this.nodes.push(g); return g; };
    const noise = (type, frequency, q, output) => {
      const source = ctx.createBufferSource();
      source.buffer = audio._stereoNoiseBuffer;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = frequency;
      filter.Q.value = q;
      source.connect(filter).connect(output);
      source.start();
      this.nodes.push(source, filter);
      return filter;
    };
    this.humGain = gain();
    this.hum = ctx.createOscillator();
    this.hum.type = 'triangle';
    this.hum.frequency.value = 55;
    this.hum.connect(this.humGain);
    this.hum.start();
    this.nodes.push(this.hum);
    this.windGain = gain();
    this.wind = noise('bandpass', 420, 1.2, this.windGain);
    this.rainGain = gain();
    noise('highpass', 2600, 0.6, this.rainGain);
    this.rumbleGain = gain();
    noise('lowpass', 130, 0.8, this.rumbleGain);
  }

  update(district, wetness, covered, rumble) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const set = (param, value, tau = 0.8) => param.setTargetAtTime(value, t, tau);
    set(this.hum.frequency, district.hum, 1.5);
    set(this.wind.frequency, district.wind, 1.5);
    set(this.humGain.gain, 0.22);
    set(this.windGain.gain, covered ? 0.1 : 0.45);
    set(this.rainGain.gain, wetness * 0.55, 0.4);
    set(this.rumbleGain.gain, rumble * 1.4, 0.3);
  }

  dispose() {
    for (const node of this.nodes ?? []) {
      try { node.stop?.(); } catch { /* already stopped */ }
      node.disconnect();
    }
    this.nodes = [];
  }
}
