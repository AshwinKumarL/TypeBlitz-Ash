import { IMPORTED_CARS } from '../shared/importedCars.js';
import { importedCarLoaders } from './importedCarModels.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { CAR_MODELS_BASE64 } from './carBase64.js';
import { createProceduralCarMesh } from './car.js';
import { CAR_REFLECTION_INTENSITY, applyCarFinish, cloneCarMaterial, polishCarSurface } from './carFinish.js';

export const CAR_CATALOG = [
  {
    id: 'race-car',
    key: 'race-car-01',
    name: 'Formula GTR',
    category: 'GT Race Car',
    length: 4.61,
    rearZ: -2.30,
    scale: 1.0,
    defaultColor: 0xdc2626, // Crimson Red
    flameColors: { inner: 0xfff1f2, outer: 0xe11d48, emissive: 0xf43f5e },
    sparkLevel: 2,
    tailpipeOffsets: [
      { x: -0.36, y: 0.28, z: -2.30, radius: 0.10, length: 1.5 },
      { x: 0.36, y: 0.28, z: -2.30, radius: 0.10, length: 1.5 },
    ],
  },
  {
    id: 'rally-car',
    key: 'rally-car-01',
    name: 'Turbo Rally RS',
    category: 'Rally Hatchback',
    length: 4.18,
    rearZ: -2.10,
    scale: 1.0,
    defaultColor: 0xf59e0b, // Amber Gold
    flameColors: { inner: 0xfffbeb, outer: 0xf59e0b, emissive: 0xd97706 },
    sparkLevel: 2,
    tailpipeOffsets: [
      { x: -0.35, y: 0.30, z: -2.10, radius: 0.09, length: 1.4 },
      { x: 0.35, y: 0.30, z: -2.10, radius: 0.09, length: 1.4 },
    ],
  },
  ...IMPORTED_CARS,
];

// Color palette choices for fresh randomization
export const PAINT_PALETTE = [
  0xdc2626, // Crimson Red
  0x2563eb, // Cobalt Blue
  0xf59e0b, // Amber Gold
  0x10b981, // Emerald Green
  0x8b5cf6, // Electric Purple
  0xec4899, // Hot Pink
  0x06b6d4, // Cyan Glow
  0xeab308, // Neon Yellow
  0x94a3b8, // Silver Steel
  0x1e293b, // Obsidian Black
  0xe11d48, // Ruby Rose
  0x0284c7, // Sky Blue
];

const _templateCache = new Map();
const _pendingModels = new Map();
export const isCarModelReady = key => _templateCache.has(key);
const _loader = new GLTFLoader();

function decodeBase64ToArrayBuffer(base64Str) {
  let binaryStr;
  if (typeof atob === 'function') {
    binaryStr = atob(base64Str);
  } else if (typeof Buffer !== 'undefined') {
    binaryStr = Buffer.from(base64Str, 'base64').toString('binary');
  } else {
    throw new Error('No base64 decoding method available');
  }

  const bytes = new Uint8Array(binaryStr.length);
  for (let i = 0; i < binaryStr.length; i++) {
    bytes[i] = binaryStr.charCodeAt(i);
  }
  return bytes.buffer;
}

/**
 * Pre-parse a single model key into template cache.
 */
export function preloadModelKey(key) {
  if (_templateCache.has(key)) return Promise.resolve(_templateCache.get(key));
  if (_pendingModels.has(key)) return _pendingModels.get(key);
  const task = (async () => {
    const originalModels = {
      'porsche-911-turbo-s': {file:'porsche-911-turbo-s.glb', scale:4.53/3.187},
      'quadra-turbo-r': {file:'quadra-turbo-r.glb', scale:4.8/2.857}
    };
    const original = originalModels[key];
    if (original) {
      const gltf = await _loader.loadAsync(import.meta.env.BASE_URL + 'models/' + original.file);
      const scene = gltf.scene;
      scene.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(scene);
      const center = bounds.getCenter(new THREE.Vector3());
      const wheels = [];
      scene.traverse(o => {
        const name = o.userData.name || o.name;
        if (key === 'porsche-911-turbo-s' && /^wheel\.\d+_\d+$/i.test(name)) wheels.push({object:o});
        if (key === 'quadra-turbo-r' && ['FL','FR','RW'].includes(name)) {
          wheels.push({object:o, name: name === 'RW' ? 'Wheel_RL' : 'Wheel_' + name});
        }
      });
      for (const wheel of wheels) {
        const box = new THREE.Box3().setFromObject(wheel.object);
        const point = box.getCenter(new THREE.Vector3());
        const pivot = new THREE.Group();
        pivot.name = wheel.name || ('Wheel_' + (point.z > center.z ? 'F' : 'R') + (point.x > center.x ? 'L' : 'R'));
        scene.add(pivot);
        pivot.position.copy(scene.worldToLocal(point));
        pivot.updateMatrixWorld(true);
        pivot.attach(wheel.object);
      }
      const centered = new THREE.Group();
      centered.scale.setScalar(original.scale);
      centered.position.set(-center.x*original.scale, -bounds.min.y*original.scale, -center.z*original.scale);
      centered.add(scene);
      const template = new THREE.Group();
      template.add(centered);
      _templateCache.set(key, template);
      return template;
    }
    const encoded = importedCarLoaders[key]
      ? (await importedCarLoaders[key]()).default
      : CAR_MODELS_BASE64[key];
    if (!encoded) throw new Error('Model key not found: ' + key);
    const buffer = decodeBase64ToArrayBuffer(encoded);
    const gltf = await new Promise((resolve, reject) => _loader.parse(buffer, '', resolve, reject));
    _templateCache.set(key, gltf.scene);
    return gltf.scene;
  })();
  _pendingModels.set(key, task);
  task.finally(() => _pendingModels.delete(key)).catch(() => {});
  return task;
}

/**
 * Preload and parse all 12 car models in the catalog.
 * Takes only ~15-20 ms total.
 */
export function preloadAllCarModels() {
  const promises = CAR_CATALOG.filter(car => !car.imported).map(car => preloadModelKey(car.key));
  return Promise.all(promises);
}

/**
 * Synchronous mesh builder from template cache.
 * Falls back to procedural car mesh if template is not yet cached.
 */
export function getCarMesh(carDef, customPaintHex = null, reflectionMap = null) {
  const template = _templateCache.get(carDef.key);
  if (!template) {
    // If not yet loaded, return procedural fallback styled with this car's colors
    const fallback = createProceduralCarMesh();
    fallback.userData.carDef = carDef;
    fallback.userData.tailpipeOffsets = carDef.tailpipeOffsets;
    fallback.userData.flameColors = carDef.flameColors;
    fallback.userData.sparkLevel = carDef.sparkLevel;
    fallback.userData.wheelRadius = 0.295;
    return fallback;
  }

  const carClone = template.clone(true);
  carClone.scale.setScalar(carDef.scale || 1.0);

  const chosenPaint = customPaintHex !== null ? customPaintHex : carDef.defaultColor;
  const wheels = {};

  carClone.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
      child.userData.usesSharedGeometry = true;

      // Imported models may use several material slots per mesh.
      const prepareMaterial = source => {
        if (!source) return source;
        if (carDef.nativePaint) {
          const material = source.clone();
          const name = source.name.toLowerCase();
          const primary = name === 'paint1';
          const shade = carDef.key === 'porsche-911-turbo-s' && /^paint[23]$/.test(name);
          if ((primary || shade) && customPaintHex !== null && chosenPaint !== carDef.defaultColor && material.color) {
            const factor = shade ? source.color.g / 0.0508765 : 1;
            material.color.setHex(chosenPaint).multiplyScalar(factor);
          }
          if (carDef.key === 'quadra-turbo-r' && material.isMeshStandardMaterial && (primary || name === 'paint2')) {
            // quadra-turbo-r ships with very rough/metallic paint factors (0.73-0.90 / 0.40-0.76).
            material.roughness = primary ? 0.24 : 0.3;
            material.metalness = primary ? 0.16 : 0.35;
            material.envMapIntensity = primary ? 0.95 : 0.85;
            if (material.isMeshPhysicalMaterial && primary) {
              material.clearcoat = 0.85;
              material.clearcoatRoughness = 0.09;
            }
            if (reflectionMap && !material.envMap) {
              material.envMap = reflectionMap;
              material.envMapIntensity *= CAR_REFLECTION_INTENSITY;
            }
          }
          return material;
        }
        if (carDef.fixedAppearance) return source.clone();
        const isImportedPaint = carDef.imported && /^Paint(?:[._]?\d+)?$/i.test(source.name);
        const material = cloneCarMaterial(source, isImportedPaint ? 'Paint' : source.name);
        if (carDef.imported && /glass/i.test(material.name) && material.color) {
          material.color.setHex(0x26394b);
          material.map = null;
          material.transparent = false;
          material.opacity = 1;
          material.depthWrite = true;
        }
        if (material.name === 'Paint' && chosenPaint !== undefined && material.color) {
          material.color.setHex(chosenPaint);
          if (carDef.imported) material.map = null;
        }
        applyCarFinish(material, reflectionMap);
        return material;
      };
      child.material = Array.isArray(child.material)
        ? child.material.map(prepareMaterial) : prepareMaterial(child.material);
      if (!carDef.fixedAppearance && !carDef.nativePaint && !Array.isArray(child.material)) polishCarSurface(child);
    }

    // Capture wheels for physics rotation
    if (child.name && child.name.startsWith('Wheel_')) {
      wheels[child.name] = child;
    }
  });

  carClone.userData.wheels = wheels;
  carClone.userData.wheelRadius = carDef.wheelRadius || 0.295 * (carDef.scale || 1.0);
  carClone.userData.carDef = carDef;
  carClone.userData.tailpipeOffsets = carDef.tailpipeOffsets;
  carClone.userData.flameColors = carDef.flameColors;
  carClone.userData.sparkLevel = carDef.sparkLevel;

  return carClone;
}

/**
 * Async car mesh loader ensuring the GLB template is parsed.
 */
export async function loadCarMesh(carDef, customPaintHex = null, reflectionMap = null) {
  await preloadModelKey(carDef.key);
  return getCarMesh(carDef, customPaintHex, reflectionMap);
}

/**
 * Returns a randomized fleet of `count` distinct cars selected at random from the available models.
 * Each car is assigned a distinct model and vibrant paint color.
 */
export function getRandomFleet(count = 4) {
  const shuffled = [...CAR_CATALOG].sort(() => Math.random() - 0.5);
  const shuffledColors = [...PAINT_PALETTE].sort(() => Math.random() - 0.5);

  const selected = [];
  for (let i = 0; i < Math.min(count, shuffled.length); i++) {
    const def = shuffled[i];
    const color = shuffledColors[i % shuffledColors.length];
    selected.push({
      def,
      paintHex: color,
    });
  }

  return selected;
}
