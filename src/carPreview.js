import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { CAR_REFLECTION_INTENSITY, createCarReflectionEnvironment } from './carFinish.js';
import { getCarMesh, preloadModelKey } from './carCatalog.js';
import { disposeObjectResources } from './dispose.js';

/**
 * CarPreviewShowcase
 * Dedicated lightweight Three.js turntable rendered directly inside the Hero
 * showcase card so the player's equipped car is always crisp, well-lit, and centered.
 */
export class CarPreviewShowcase {
  constructor(canvas, { staticView = false } = {}) {
    this.canvas = canvas;
    this.staticView = staticView;
    this.scene = new THREE.Scene();
    this.angle = -0.12;
    this.autoSpinSpeed = staticView ? 0 : 0.52;
    this.isDragging = false;
    this.lastPointerX = 0;
    this.dragVelocity = 0;
    this.nitroTimer = 0;
    this.activePaintColor = 0x38bdf8;
    this.flameMeshes = [];
    this.sparksPool = [];

    this.carHolder = new THREE.Group();
    this.scene.add(this.carHolder);

    this.sparksGroup = new THREE.Group();
    this.carHolder.add(this.sparksGroup);

    const width = canvas.clientWidth || 420;
    const height = canvas.clientHeight || 220;
    this.width = width;
    this.height = height;

    this.camera = new THREE.PerspectiveCamera(32, width / Math.max(1, height), 0.2, 50);
    this.camera.position.set(4.1, 1.30, 4.7);
    this.camera.lookAt(0, this.staticView ? 0.58 : 0.36, 0);
    this.camera.zoom = Math.min(1, this.camera.aspect / 1.76) * (this.staticView ? 0.83 : 1);
    this.camera.updateProjectionMatrix();

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.environmentTarget = createCarReflectionEnvironment(this.renderer);
    this.scene.environment = this.environmentTarget.texture;
    this.scene.environmentIntensity = CAR_REFLECTION_INTENSITY;

    this._setupLightsAndPedestal();
    if (!staticView) this._bindOrbitControls();
  }

  _bindOrbitControls() {
    if (!this.canvas || typeof this.canvas.addEventListener !== 'function') return;
    this.canvas.style.cursor = 'grab';
    this.canvas.style.touchAction = 'pan-y';

    this.canvas.addEventListener('pointerdown', (e) => {
      this.isDragging = true;
      this.lastPointerX = e.clientX;
      this.dragVelocity = 0;
      this.canvas.style.cursor = 'grabbing';
      try { this.canvas.setPointerCapture?.(e.pointerId); } catch { }
    });

    const onMove = (e) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.lastPointerX;
      this.lastPointerX = e.clientX;
      const deltaAngle = dx * 0.012;
      this.angle += deltaAngle;
      this.dragVelocity = deltaAngle;
    };

    const onUp = (e) => {
      if (!this.isDragging) return;
      this.isDragging = false;
      this.canvas.style.cursor = 'grab';
      try { this.canvas.releasePointerCapture?.(e.pointerId); } catch { }
    };

    this.canvas.addEventListener('pointermove', onMove);
    this.canvas.addEventListener('pointerup', onUp);
    this.canvas.addEventListener('pointercancel', onUp);
    this.canvas.addEventListener('pointerleave', onUp);
  }

  _setupLightsAndPedestal() {
    // Clean 3-point studio + dual rim lighting for crisp low-poly facet definition
    const hemi = new THREE.HemisphereLight(0xf0f7ff, 0x243447, 1.15);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfffaf2, 2.35);
    keyLight.position.set(4.5, 7.5, 5.5);
    this.scene.add(keyLight);

    const coolRim = new THREE.DirectionalLight(0x93d5fa, 1.15);
    coolRim.position.set(-5.0, 3.2, -4.0);
    this.scene.add(coolRim);

    // Paint-reactive accent & subtle warm opposite rim light
    this.accentLight = new THREE.PointLight(0x38bdf8, 18, 14);
    this.accentLight.position.set(-3.6, 2.0, 2.4);
    this.scene.add(this.accentLight);

    const warmRim = new THREE.PointLight(0xffcf99, 14, 16);
    warmRim.position.set(4.2, 2.2, -3.2);
    this.scene.add(warmRim);

    const target = new THREE.Object3D();
    target.position.set(0, 0.28, 0);
    this.scene.add(target);
    const overheadSpots = [
      { color: 0xfffaf2, intensity: 42, position: [-2.2, 7, 2.8], angle: 0.5 },
      { color: 0xccebff, intensity: 30, position: [2.8, 6.4, -1.8], angle: 0.44 },
    ];
    for (const { color, intensity, position, angle } of overheadSpots) {
      const spot = new THREE.SpotLight(color, intensity, 18, angle, 0.72, 1.4);
      spot.position.set(...position);
      spot.target = target;
      this.scene.add(spot);
    }

    // Soft radial floor ambient glow (replaces hard-edged cone/puck)
    if (!this.staticView && typeof document !== 'undefined') {
      const glowCanvas = document.createElement('canvas');
      glowCanvas.width = 256;
      glowCanvas.height = 256;
      const gctx = glowCanvas.getContext('2d');
      if (gctx) {
        const grad = gctx.createRadialGradient(128, 128, 12, 128, 128, 128);
        grad.addColorStop(0, 'rgba(56, 189, 248, 0.24)');
        grad.addColorStop(0.55, 'rgba(56, 189, 248, 0.08)');
        grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
        gctx.fillStyle = grad;
        gctx.fillRect(0, 0, 256, 256);
        const glowTex = new THREE.CanvasTexture(glowCanvas);
        const floorGlow = new THREE.Mesh(
          new THREE.PlaneGeometry(6.8, 6.8),
          new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false })
        );
        floorGlow.rotation.x = -Math.PI / 2;
        floorGlow.position.set(0, -0.012, 0);
        this.scene.add(floorGlow);
      }
    }

    if (this.staticView) {
      this._addStudioContactShadow();
    } else {
    const innerRingGeo = new THREE.RingGeometry(2.25, 2.267, 96);
    innerRingGeo.rotateX(-Math.PI / 2);
    const innerRing = new THREE.Mesh(
      innerRingGeo,
      new THREE.MeshBasicMaterial({ color: 0x46a8c5 })
    );
    innerRing.position.set(0, -0.002, 0);
    this.scene.add(innerRing);

    const ringGeo = new THREE.RingGeometry(2.69, 2.75, 96);
    ringGeo.rotateX(-Math.PI / 2);
    this.ringMat = new THREE.MeshBasicMaterial({
      color: 0x45e0ff,
      toneMapped: false,
    });
    const ring = new THREE.Mesh(ringGeo, this.ringMat);
    ring.position.set(0, 0.001, 0);
    this.scene.add(ring);

    this._addShowroomPlatform();
    }

    // Dynamic Nitro Exhaust Light & Sparks Pool
    this.nitroLight = new THREE.PointLight(0xff4500, 0, 14);
    this.nitroLight.position.set(0, 0.55, -2.5);
    this.carHolder.add(this.nitroLight);

    const sparkGeo = new THREE.DodecahedronGeometry(0.05, 0);
    for (let i = 0; i < 24; i++) {
      const sparkMat = new THREE.MeshBasicMaterial({
        color: 0xffea00,
        transparent: true,
        opacity: 0.95,
      });
      const mesh = new THREE.Mesh(sparkGeo, sparkMat);
      mesh.visible = false;
      this.sparksGroup.add(mesh);
      this.sparksPool.push({
        mesh,
        alive: false,
        life: 0,
        maxLife: 0.35,
        vx: 0,
        vy: 0,
        vz: 0,
      });
    }
  }

  _addStudioContactShadow() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const gradient = ctx.createRadialGradient(64, 64, 10, 64, 64, 64);
    gradient.addColorStop(0, 'rgba(0, 3, 7, 0.85)');
    gradient.addColorStop(0.6, 'rgba(0, 3, 7, 0.58)');
    gradient.addColorStop(1, 'rgba(0, 3, 7, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    this.showroomShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(3.0, 4.7).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false })
    );
    this.showroomShadow.position.y = -0.005;
    this.scene.add(this.showroomShadow);
  }

  _addShowroomPlatform() {
    const reflectorShader = Reflector.ReflectorShader;
    const deck = new Reflector(new THREE.CircleGeometry(2.68, 96), {
      color: 0x152a3b,
      textureWidth: 384,
      textureHeight: 384,
      multisample: 0,
      shader: {
        ...reflectorShader,
        vertexShader: reflectorShader.vertexShader
          .replace('varying vec4 vUv;', 'varying vec4 vUv; varying vec2 deckUv;')
          .replace('vUv = textureMatrix', 'deckUv = uv; vUv = textureMatrix'),
        fragmentShader: reflectorShader.fragmentShader
          .replace('varying vec4 vUv;', 'varying vec4 vUv; varying vec2 deckUv;')
          .replace(
            'vec4 base = texture2DProj( tDiffuse, vUv );\n\t\t\tgl_FragColor = vec4( blendOverlay( base.rgb, color ), 1.0 );',
            `vec2 projected = vUv.xy / vUv.w;
            vec2 blur = vec2(0.004);
            vec3 reflection = texture2D(tDiffuse, projected).rgb * 0.4;
            reflection += (texture2D(tDiffuse, projected + vec2(blur.x, 0.0)).rgb +
              texture2D(tDiffuse, projected - vec2(blur.x, 0.0)).rgb +
              texture2D(tDiffuse, projected + vec2(0.0, blur.y)).rgb +
              texture2D(tDiffuse, projected - vec2(0.0, blur.y)).rgb) * 0.15;
            float fade = 1.0 - smoothstep(0.23, 0.5, distance(deckUv, vec2(0.5)));
            gl_FragColor = vec4(color + reflection * fade * 0.38, 1.0);`,
          ),
      },
    });
    deck.rotation.x = -Math.PI / 2;
    deck.position.y = -0.008;
    this.scene.add(deck);

    const base = new THREE.Mesh(
      new THREE.LatheGeometry([
        new THREE.Vector2(0, -0.108), new THREE.Vector2(2.94, -0.108),
        new THREE.Vector2(3.005, -0.087), new THREE.Vector2(3.005, -0.044),
        new THREE.Vector2(2.96, -0.012), new THREE.Vector2(0, -0.012),
      ], 96),
      new THREE.MeshStandardMaterial({ color: 0x0b1521, metalness: 0.72, roughness: 0.35 }),
    );
    this.scene.add(base);

    const panelMaterial = new THREE.MeshStandardMaterial({ color: 0x172932, roughness: 0.44, metalness: 0.73 });
    const panelCount = 16;
    const panelSweep = Math.PI * 2 / panelCount;
    const panelGeometry = new THREE.RingGeometry(2.67, 2.96, 12, 1, 0, panelSweep - 0.007)
      .rotateX(-Math.PI / 2);
    for (let i = 0; i < panelCount; i++) {
      const panel = new THREE.Mesh(panelGeometry, panelMaterial);
      panel.rotation.y = panelSweep * i;
      panel.position.y = -0.004;
      this.scene.add(panel);
    }

    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = shadowCanvas.height = 64;
    const shadowContext = shadowCanvas.getContext('2d');
    if (shadowContext) {
      const gradient = shadowContext.createRadialGradient(32, 32, 6, 32, 32, 32);
      gradient.addColorStop(0, 'rgba(1, 5, 10, 0.86)');
      gradient.addColorStop(0.55, 'rgba(1, 5, 10, 0.55)');
      gradient.addColorStop(1, 'rgba(1, 5, 10, 0)');
      shadowContext.fillStyle = gradient;
      shadowContext.fillRect(0, 0, 64, 64);
      const geometry = new THREE.PlaneGeometry(2.8, 4.4).rotateX(-Math.PI / 2);
      const texture = new THREE.CanvasTexture(shadowCanvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      this.showroomShadow = new THREE.Mesh(
        geometry,
        new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }),
      );
      this.showroomShadow.position.y = -0.005;
      this.scene.add(this.showroomShadow);
    }

    const rimGlow = new THREE.Mesh(
      new THREE.RingGeometry(2.64, 2.81, 96),
      new THREE.MeshBasicMaterial({ color: 0x22a9de, transparent: true, opacity: 0.21, depthWrite: false }),
    );
    rimGlow.rotation.x = -Math.PI / 2;
    rimGlow.position.y = -0.001;
    this.scene.add(rimGlow);

    const housingGeometry = new THREE.BoxGeometry(0.42, 0.040, 0.13);
    const housingMaterial = new THREE.MeshStandardMaterial({ color: 0x62422d, metalness: 0.65, roughness: 0.38 });
    const lensGeometry = new THREE.BoxGeometry(0.31, 0.027, 0.04);
    const lensMaterial = new THREE.MeshBasicMaterial({ color: 0xffaa45, toneMapped: false });
    const cameraAzimuth = Math.atan2(this.camera.position.x, this.camera.position.z);
    for (let i = 0; i < 6; i++) {
      const angle = cameraAzimuth + i * Math.PI / 3;
      const fixture = new THREE.Group();
      fixture.position.set(2.90 * Math.sin(angle), -0.022, 2.90 * Math.cos(angle));
      fixture.rotation.y = angle;
      fixture.rotation.x = -0.22;
      const housing = new THREE.Mesh(housingGeometry, housingMaterial);
      const lens = new THREE.Mesh(lensGeometry, lensMaterial);
      lens.position.set(0, 0.012, 0.062);
      fixture.add(housing, lens);
      this.scene.add(fixture);
    }
  }

  _spawnPreviewSpark(x, y, z) {
    const s = this.sparksPool.find((item) => !item.alive);
    if (!s) return;
    s.alive = true;
    s.life = 0;
    s.maxLife = 0.22 + Math.random() * 0.2;
    s.vx = (Math.random() - 0.5) * 1.6;
    s.vy = (Math.random() - 0.2) * 1.4;
    s.vz = -(9.0 + Math.random() * 9.0);
    s.mesh.position.set(x, y, z);
    s.mesh.scale.setScalar(0.8 + Math.random() * 1.1);
    s.mesh.material.color.setHex(
      Math.random() < 0.45 ? 0xff4500 : (Math.random() < 0.7 ? 0xffea00 : 0x38bdf8)
    );
    s.mesh.material.opacity = 1.0;
    s.mesh.visible = true;
  }

  _detailHatchback(mesh) {
    const addFrontTrim = (width, height, depth, y, z, material) => {
      const trim = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
      trim.position.set(0, y, z);
      trim.userData.ownsGeometry = true;
      mesh.add(trim);
    };
    const grille = new THREE.MeshStandardMaterial({ color: 0x080e14, roughness: 0.48 });
    const slats = new THREE.MeshStandardMaterial({ color: 0x29313a, roughness: 0.39, metalness: 0.4 });
    const plate = new THREE.MeshStandardMaterial({ color: 0xbcc8d0, roughness: 0.29, metalness: 0.31 });
    addFrontTrim(0.63, 0.23, 0.045, 0.54, 2.054, grille);
    for (let i = 0; i < 4; i++) {
      addFrontTrim(0.58, 0.012, 0.014, 0.468 + 0.045 * i, 2.08, i === 0 ? slats : slats.clone());
    }
    addFrontTrim(0.39, 0.145, 0.025, 0.322, 2.083, plate);
  }

  setCar(carDef, paintHex) {
    if (!carDef) return;
    this.flameMeshes = [];
    for (let i = this.carHolder.children.length - 1; i >= 0; i--) {
      const child = this.carHolder.children[i];
      if (child === this.sparksGroup || child === this.nitroLight) continue;
      this.carHolder.remove(child);
      disposeObjectResources(child, { disposeGeometry: false, disposeMaterial: true });
    }

    const activeColor = typeof paintHex === 'number' ? paintHex : (carDef.defaultColor || 0x38bdf8);
    this.activePaintColor = activeColor;
    if (this.ringMat) this.ringMat.color.setHex(0x45e0ff);
    if (this.accentLight) this.accentLight.color.setHex(activeColor);

    const mesh = getCarMesh(carDef, paintHex);
    if (mesh) {
      const fitScale = carDef.length && carDef.length > 6.5 ? 0.72 : 0.94;
      mesh.scale.multiplyScalar(fitScale);
      mesh.position.set(0, 0, 0);
      if (carDef.id === 'hatchback' && mesh.getObjectByName('Body')) this._detailHatchback(mesh);
      this.carHolder.add(mesh);

      // Build roaring in-game style dual exhaust flames pointing backward (-Z)
      const offsets = Array.isArray(carDef.tailpipeOffsets) && carDef.tailpipeOffsets.length > 0
        ? carDef.tailpipeOffsets
        : [{ x: -0.35, y: 0.28, z: carDef.rearZ || -2.2, radius: 0.1, length: 1.5 }];
      const outerColor = carDef.flameColors?.outer || 0xff3b00;
      const emissiveColor = carDef.flameColors?.emissive || 0xff4500;
      const innerColor = carDef.flameColors?.inner || 0x38bdf8;

      this.tailpipeWorldOffsets = [];

      offsets.forEach((off) => {
        const px = off.x * fitScale;
        const py = (off.y || 0.28) * fitScale;
        const pz = (off.z || -2.2) * fitScale;
        this.tailpipeWorldOffsets.push({ x: px, y: py, z: pz });

        const pipeGroup = new THREE.Group();
        pipeGroup.position.set(px, py, pz);

        // Inner intense jet core
        const coreLen = (off.length || 1.4) * 0.78 * fitScale;
        const coreGeo = new THREE.ConeGeometry((off.radius || 0.11) * 1.15 * fitScale, coreLen, 7);
        coreGeo.rotateX(-Math.PI / 2);
        coreGeo.translate(0, 0, -coreLen * 0.5);
        const coreMat = new THREE.MeshBasicMaterial({
          color: innerColor,
          transparent: true,
          opacity: 0.96,
        });
        const coreMesh = new THREE.Mesh(coreGeo, coreMat);
        pipeGroup.add(coreMesh);

        // Outer fiery roaring cone
        const outerLen = (off.length || 1.4) * 1.35 * fitScale;
        const outerGeo = new THREE.ConeGeometry((off.radius || 0.11) * 2.35 * fitScale, outerLen, 7);
        outerGeo.rotateX(-Math.PI / 2);
        outerGeo.translate(0, 0, -outerLen * 0.5);
        const outerMat = new THREE.MeshStandardMaterial({
          color: outerColor,
          emissive: emissiveColor,
          emissiveIntensity: 4.5,
          roughness: 0.2,
          transparent: true,
          opacity: 0.9,
          flatShading: true,
        });
        const outerMesh = new THREE.Mesh(outerGeo, outerMat);
        pipeGroup.add(outerMesh);

        pipeGroup.visible = false;
        this.carHolder.add(pipeGroup);
        this.flameMeshes.push({ group: pipeGroup, core: coreMesh, outer: outerMesh });
      });
    }
  }

  triggerNitroPreview(durationSec = 1.6) {
    this.nitroTimer = Math.max(this.nitroTimer, durationSec);
  }

  resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const width = Math.max(100, parent.clientWidth);
    const height = Math.max(100, parent.clientHeight);
    if (width !== this.width || height !== this.height) {
      this.width = width;
      this.height = height;
      this.camera.aspect = width / height;
      this.camera.zoom = Math.min(1, this.camera.aspect / 1.76) * (this.staticView ? 0.83 : 1);
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(width, height, false);
    }
  }

  render(dt) {
    this.resize();
    if (!this.isDragging) {
      if (Math.abs(this.dragVelocity) > 0.0005) {
        this.angle += this.dragVelocity;
        this.dragVelocity *= 0.92;
      } else {
        this.angle += dt * this.autoSpinSpeed;
      }
    }
    this.carHolder.rotation.y = this.angle;
    if (this.showroomShadow) this.showroomShadow.rotation.y = this.angle;

    if (this.nitroTimer > 0) {
      this.nitroTimer = Math.max(0, this.nitroTimer - dt);
      const pulse = 0.85 + Math.random() * 0.65;
      this.flameMeshes.forEach((f) => {
        f.group.visible = this.nitroTimer > 0;
        f.outer.scale.set(0.95 + Math.random() * 0.28, 0.95 + Math.random() * 0.28, pulse * 1.25);
        f.core.scale.set(0.9 + Math.random() * 0.2, 0.9 + Math.random() * 0.2, pulse);
      });
      if (this.tailpipeWorldOffsets) {
        this.tailpipeWorldOffsets.forEach((off) => {
          if (Math.random() < 0.75) {
            this._spawnPreviewSpark(off.x, off.y, off.z - 0.2);
          }
        });
      }
      if (this.nitroLight) {
        this.nitroLight.intensity = 28 + Math.random() * 18;
      }
      if (this.ringMat) {
        this.ringMat.color.setHex(0xff6b00);
      }
      this.carHolder.position.y = (Math.random() - 0.5) * 0.025;
    } else {
      this.flameMeshes.forEach((f) => {
        if (f.group.visible) f.group.visible = false;
      });
      if (this.nitroLight) this.nitroLight.intensity = 0;
      if (this.ringMat) this.ringMat.color.setHex(0x45e0ff);
      this.carHolder.position.y = 0;
    }

    // Step active sparks
    for (const s of this.sparksPool) {
      if (!s.alive) continue;
      s.life += dt;
      if (s.life >= s.maxLife) {
        s.alive = false;
        s.mesh.visible = false;
        continue;
      }
      const p = s.life / s.maxLife;
      s.mesh.position.x += s.vx * dt;
      s.mesh.position.y += s.vy * dt;
      s.mesh.position.z += s.vz * dt;
      s.mesh.material.opacity = 1.0 - p;
    }

    this.renderer.render(this.scene, this.camera);
  }
}

/**
 * Renders crisp 3D thumbnails for every car in `carDefs` using a single
 * temporary offscreen WebGLRenderer, then immediately disposes the WebGL context.
 * Returns Map<carId, dataUrl>.
 */
export async function renderCarThumbnails(carDefs, width = 300, height = 170) {
  const thumbs = new Map();
  if (typeof document === 'undefined' || !Array.isArray(carDefs)) return thumbs;

  await Promise.all(carDefs.map(def => preloadModelKey(def.key)));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
    });
  } catch {
    return thumbs;
  }

  renderer.setSize(width, height, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, width / height, 0.2, 40);
  camera.position.set(4.1, 1.95, 4.7);
  camera.lookAt(0, 0.55, 0);

  const hemi = new THREE.HemisphereLight(0xf0f7ff, 0x2d3b55, 1.35);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfffaf2, 2.35);
  keyLight.position.set(5, 8, 6);
  scene.add(keyLight);

  const rimCyan = new THREE.DirectionalLight(0x38bdf8, 1.05);
  rimCyan.position.set(-5, 3, -4);
  scene.add(rimCyan);

  for (const def of carDefs) {
    const mesh = getCarMesh(def, def.defaultColor);
    if (!mesh) continue;

    const fitScale = def.length && def.length > 6.5 ? 0.72 : 0.94;
    mesh.scale.multiplyScalar(fitScale);
    mesh.rotation.y = 0.25;
    scene.add(mesh);

    if (def.nativePaint) {
      // Frame the actual model for its static garage image.
      const box = new THREE.Box3().setFromObject(mesh);
      const center = box.getCenter(new THREE.Vector3());
      const direction = new THREE.Vector3(0.8, 0.38, 1).normalize();
      const corners = [];
      for (const x of [box.min.x, box.max.x])
        for (const y of [box.min.y, box.max.y])
          for (const z of [box.min.z, box.max.z]) corners.push(new THREE.Vector3(x,y,z));
      let distance = 8;
      camera.position.copy(center).addScaledVector(direction, distance);
      camera.lookAt(center);
      for (let i = 0; i < 4; i++) {
        camera.updateMatrixWorld(true);
        const extent = Math.max(...corners.map(c => {
          const p = c.clone().project(camera);
          return Math.max(Math.abs(p.x) / 0.82, Math.abs(p.y) / 0.78);
        }));
        distance *= Math.max(0.6, Math.min(1.5, extent));
        camera.position.copy(center).addScaledVector(direction, distance);
        camera.lookAt(center);
      }
      hemi.intensity = 1.95;
      keyLight.intensity = 2.65;
    } else {
      camera.position.set(4.1, 1.95, 4.7);
      camera.lookAt(0, 0.55, 0);
      hemi.intensity = 1.35;
      keyLight.intensity = 2.35;
    }
    renderer.render(scene, camera);
    if (def.nativePaint) {
      // Crop transparent margins so the static image fills its garage card.
      const scan = document.createElement('canvas');
      scan.width = width;
      scan.height = height;
      const ctx = scan.getContext('2d', {willReadFrequently:true});
      ctx.drawImage(canvas, 0, 0);
      const pixels = ctx.getImageData(0, 0, width, height).data;
      let left=width, top=height, right=-1, bottom=-1;
      for (let y=0; y<height; y++) for (let x=0; x<width; x++) {
        if (pixels[(y*width+x)*4+3] > 8) {
          left=Math.min(left,x); right=Math.max(right,x);
          top=Math.min(top,y); bottom=Math.max(bottom,y);
        }
      }
      if (right >= left && bottom >= top) {
        const output = document.createElement('canvas');
        output.width=width; output.height=height;
        const out=output.getContext('2d');
        const w=right-left+1, h=bottom-top+1;
        const scale=Math.min(width*0.88/w, height*0.82/h);
        out.drawImage(scan,left,top,w,h,(width-w*scale)/2,(height-h*scale)/2,w*scale,h*scale);
        thumbs.set(def.id,output.toDataURL('image/png'));
      } else thumbs.set(def.id,canvas.toDataURL('image/png'));
    } else thumbs.set(def.id, canvas.toDataURL('image/png'));

    scene.remove(mesh);
    disposeObjectResources(mesh, { disposeGeometry: false, disposeMaterial: true });
  }

  renderer.dispose();
  if (typeof renderer.forceContextLoss === 'function') {
    renderer.forceContextLoss();
  }
  return thumbs;
}
