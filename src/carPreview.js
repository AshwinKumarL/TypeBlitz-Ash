import * as THREE from 'three';
import { getCarMesh } from './carCatalog.js';
import { disposeObjectResources } from './dispose.js';

/**
 * CarPreviewShowcase
 * Dedicated lightweight Three.js turntable rendered directly inside the Hero
 * showcase card so the player's equipped car is always crisp, well-lit, and centered.
 */
export class CarPreviewShowcase {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.shiftRight = Boolean(options.shiftRight);
    this.scene = new THREE.Scene();
    this.angle = 0.65;
    this.autoSpinSpeed = 0.52;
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

    this.camera = new THREE.PerspectiveCamera(38, width / Math.max(1, height), 0.2, 50);
    this.camera.position.set(4.15, 1.92, 4.75);
    if (this.shiftRight) {
      this.camera.lookAt(-0.42, 0.28, 0.36);
    } else {
      this.camera.lookAt(0, 0.35, 0);
    }

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;

    this._setupLightsAndPedestal();
    this._bindOrbitControls();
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
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x0b1224, 1.35);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.1);
    keyLight.position.set(4.5, 7.5, 5.5);
    this.scene.add(keyLight);

    const coolRim = new THREE.DirectionalLight(0x38bdf8, 1.35);
    coolRim.position.set(-5.0, 3.2, -4.0);
    this.scene.add(coolRim);

    // Paint-reactive accent & warm opposite rim light
    this.accentLight = new THREE.PointLight(0x38bdf8, 16, 14);
    this.accentLight.position.set(-3.6, 2.0, 2.4);
    this.scene.add(this.accentLight);

    const warmRim = new THREE.PointLight(0xfb923c, 18, 16);
    warmRim.position.set(4.2, 2.2, -3.2);
    this.scene.add(warmRim);

    // Soft radial floor ambient glow (replaces hard-edged cone/puck)
    if (typeof document !== 'undefined') {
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

    // Flush cyber-pit-bay floor pad + concentric telemetry rings
    const padGeo = new THREE.CircleGeometry(2.38, 64);
    padGeo.rotateX(-Math.PI / 2);
    const padMat = new THREE.MeshStandardMaterial({
      color: 0x091122,
      roughness: 0.72,
      metalness: 0.35,
    });
    const pad = new THREE.Mesh(padGeo, padMat);
    pad.position.set(0, -0.008, 0);
    this.scene.add(pad);

    const innerRingGeo = new THREE.RingGeometry(2.1, 2.13, 64);
    innerRingGeo.rotateX(-Math.PI / 2);
    const innerRing = new THREE.Mesh(
      innerRingGeo,
      new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.26 })
    );
    innerRing.position.set(0, -0.002, 0);
    this.scene.add(innerRing);

    const ringGeo = new THREE.RingGeometry(2.37, 2.43, 64);
    ringGeo.rotateX(-Math.PI / 2);
    this.ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.85,
    });
    const ring = new THREE.Mesh(ringGeo, this.ringMat);
    ring.position.set(0, 0.001, 0);
    this.scene.add(ring);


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
    if (this.ringMat) this.ringMat.color.setHex(activeColor);
    if (this.accentLight) this.accentLight.color.setHex(activeColor);

    const mesh = getCarMesh(carDef, paintHex);
    if (mesh) {
      const fitScale = carDef.length && carDef.length > 6.5 ? 0.72 : 0.94;
      mesh.scale.multiplyScalar(fitScale);
      mesh.position.set(0, 0, 0);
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
      if (this.ringMat) this.ringMat.color.setHex(this.activePaintColor);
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
export function renderCarThumbnails(carDefs, width = 300, height = 170) {
  const thumbs = new Map();
  if (typeof document === 'undefined' || !Array.isArray(carDefs)) return thumbs;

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
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, width / height, 0.2, 40);
  camera.position.set(4.1, 1.95, 4.7);
  camera.lookAt(0, 0.55, 0);

  const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x1e1b4b, 1.25);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xffffff, 1.7);
  keyLight.position.set(5, 8, 6);
  scene.add(keyLight);

  const rimCyan = new THREE.DirectionalLight(0x38bdf8, 0.75);
  rimCyan.position.set(-5, 3, -4);
  scene.add(rimCyan);

  for (const def of carDefs) {
    const mesh = getCarMesh(def, def.defaultColor);
    if (!mesh) continue;

    const fitScale = def.length && def.length > 6.5 ? 0.72 : 0.94;
    mesh.scale.multiplyScalar(fitScale);
    mesh.rotation.y = 0.25;
    scene.add(mesh);

    renderer.render(scene, camera);
    thumbs.set(def.id, canvas.toDataURL('image/png'));

    scene.remove(mesh);
    disposeObjectResources(mesh, { disposeGeometry: false, disposeMaterial: true });
  }

  renderer.dispose();
  if (typeof renderer.forceContextLoss === 'function') {
    renderer.forceContextLoss();
  }
  return thumbs;
}
