import * as THREE from 'three';
import { getCarMesh } from './carCatalog.js';
import { disposeObjectResources } from './dispose.js';

/**
 * CarPreviewShowcase
 * Dedicated lightweight Three.js turntable rendered directly inside the Hero
 * showcase card so the player's equipped car is always crisp, well-lit, and centered.
 */
export class CarPreviewShowcase {
  constructor(canvas) {
    this.canvas = canvas;
    this.scene = new THREE.Scene();
    this.angle = 0.65;
    this.carHolder = new THREE.Group();
    this.scene.add(this.carHolder);

    const width = canvas.clientWidth || 420;
    const height = canvas.clientHeight || 220;
    this.width = width;
    this.height = height;

    this.camera = new THREE.PerspectiveCamera(40, width / Math.max(1, height), 0.2, 50);
    this.camera.position.set(4.6, 2.25, 5.2);
    this.camera.lookAt(0, 0.55, 0);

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
    this.renderer.toneMappingExposure = 1.1;

    this._setupLightsAndPedestal();
  }

  _setupLightsAndPedestal() {
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x1e1b4b, 1.15);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.65);
    keyLight.position.set(5, 8, 6);
    this.scene.add(keyLight);

    // Subtle cyan & purple showroom rim accents
    const cyanRim = new THREE.PointLight(0x38bdf8, 18, 18);
    cyanRim.position.set(-4.5, 2.4, -3.0);
    this.scene.add(cyanRim);

    const purpleRim = new THREE.PointLight(0xa855f7, 16, 18);
    purpleRim.position.set(4.5, 2.0, -3.5);
    this.scene.add(purpleRim);

    // Subtle dark-navy showroom turntable disc + glowing cyan ring
    const discGeo = new THREE.CylinderGeometry(2.65, 2.85, 0.14, 36);
    const discMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.45,
      metalness: 0.6,
    });
    const disc = new THREE.Mesh(discGeo, discMat);
    disc.position.set(0, -0.08, 0);
    this.scene.add(disc);

    const ringGeo = new THREE.RingGeometry(2.58, 2.68, 48);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.55,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(0, 0.0, 0);
    this.scene.add(ring);
  }

  setCar(carDef, paintHex) {
    if (!carDef) return;
    while (this.carHolder.children.length > 0) {
      const prev = this.carHolder.children[0];
      this.carHolder.remove(prev);
      disposeObjectResources(prev, { disposeGeometry: false, disposeMaterial: true });
    }
    const mesh = getCarMesh(carDef, paintHex);
    if (mesh) {
      // Scale longer trucks/buses slightly so every vehicle fits cleanly on the turntable
      const fitScale = carDef.length && carDef.length > 6.5 ? 0.72 : 0.92;
      mesh.scale.multiplyScalar(fitScale);
      mesh.position.set(0, 0, 0);
      this.carHolder.add(mesh);
    }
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
    this.angle += dt * 0.55;
    this.carHolder.rotation.y = this.angle;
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
