import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { disposeObjectResources } from './dispose.js';

const TREE_MODEL_PATHS = {
  pine: '/models/low_poly_trees/pine.glb',
  firTall: '/models/low_poly_trees/fir_tall.glb',
  birch: '/models/low_poly_trees/birch.glb',
  round: '/models/low_poly_trees/round_tree.glb',
  autumn: '/models/low_poly_trees/autumn_tree.glb',
  blossom: '/models/low_poly_trees/blossom_tree.glb',
  dead: '/models/low_poly_trees/dead_tree.glb',
  bush: '/models/low_poly_trees/bush.glb',
  palm: '/models/low_poly_trees/palm.glb',
};

const MOUNTAIN_MODEL_PATHS = {
  range: '/models/snowy_mountains/mountain_range.glb',
  twin: '/models/snowy_mountains/mountain_twin.glb',
  single: '/models/snowy_mountains/mountain_single.glb',
};

const REDWOOD_MODEL_PATHS = {
  giantRedwood: '/models/redwood_forest/giant_redwood.glb',
  fern: '/models/redwood_forest/fern.glb',
  fallenLog: '/models/redwood_forest/fallen_log.glb',
  mossyBoulder: '/models/redwood_forest/mossy_boulder.glb',
  forestHill: '/models/redwood_forest/forest_hill.glb',
  forestRidge: '/models/redwood_forest/forest_ridge.glb',
  guardrail: '/models/redwood_forest/guardrail_segment.glb',
  milepost: '/models/redwood_forest/milepost.glb',
  logArchFinish: '/models/redwood_forest/log_arch_finish.glb',
  mistCloudGreen: '/models/redwood_forest/mist_cloud_green.glb',
  mistCloudWarm: '/models/redwood_forest/mist_cloud_warm.glb',
};

const NIGHT_CITY_MODEL_PATHS = {
  barrierYellow: '/models/nightcity/jersey_barrier_yellow.glb',
  barrierWhite: '/models/nightcity/jersey_barrier_white.glb',
  lampPost: '/models/nightcity/lamp_post.glb',
  streetlamp: '/models/nightcity/cantilever_streetlamp.glb',
  gantry: '/models/nightcity/highway_gantry.glb',
  towerApartment: '/models/nightcity/tower_apartment.glb',
  towerOffice: '/models/nightcity/tower_office.glb',
  towerSkyscraper: '/models/nightcity/tower_skyscraper.glb',
  citySkyline: '/models/nightcity/city_skyline.glb',
  cloudA: '/models/nightcity/night_cloud_a.glb',
  cloudB: '/models/nightcity/night_cloud_b.glb',
  moon: '/models/nightcity/moon.glb',
  neonTowerAmber: '/models/neon_city/neon_tower_amber.glb',
  neonTowerCyan: '/models/neon_city/neon_tower_cyan.glb',
  neonTowerMagenta: '/models/neon_city/neon_tower_magenta.glb',
  lightPylonCyan: '/models/neon_city/light_pylon_cyan.glb',
  lightPylonMagenta: '/models/neon_city/light_pylon_magenta.glb',
};

const modelPackCache = {
  trees: null,
  mountains: null,
  redwood: null,
  city: null,
};
const modelPackPromises = {};

function registerModelMaterials(root, sharedMaterials) {
  if (!sharedMaterials) return;
  root.traverse((obj) => {
    if (obj.isMesh && obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => {
        if (m) {
          m.userData.isShared = true;
          sharedMaterials.add(m);
        }
      });
    }
  });
}

function preloadModelPack(packKey, pathsMap, sharedMaterials) {
  if (modelPackCache[packKey]) {
    Object.values(modelPackCache[packKey]).forEach((tpl) => registerModelMaterials(tpl, sharedMaterials));
    return Promise.resolve(modelPackCache[packKey]);
  }
  if (typeof window === 'undefined' || typeof fetch === 'undefined') {
    return Promise.resolve(null);
  }
  if (modelPackPromises[packKey]) {
    return modelPackPromises[packKey].then((models) => {
      if (models) Object.values(models).forEach((tpl) => registerModelMaterials(tpl, sharedMaterials));
      return models;
    });
  }

  const loader = new GLTFLoader();
  modelPackPromises[packKey] = Promise.all(
    Object.entries(pathsMap).map(
      ([key, url]) =>
        new Promise((resolve) => {
          loader.load(
            url,
            (gltf) => {
              const wrapper = new THREE.Group();
              const model = gltf.scene;
              model.updateMatrixWorld(true);
              const box = new THREE.Box3().setFromObject(model);
              const cx = key === 'streetlamp' ? 0 : (box.min.x + box.max.x) / 2;
              const cz = (box.min.z + box.max.z) / 2;
              const baseY = key === 'moon' ? (box.min.y + box.max.y) / 2 : box.min.y;
              model.position.set(-cx, -baseY, -cz);
              model.traverse((obj) => {
                if (obj.isMesh) {
                  obj.castShadow = key !== 'moon' && key !== 'cloudA' && key !== 'cloudB';
                  obj.receiveShadow = key !== 'moon' && key !== 'cloudA' && key !== 'cloudB';
                  obj.userData.usesSharedGeometry = true;
                  if (key === 'moon' && obj.material) {
                    const ms = Array.isArray(obj.material) ? obj.material : [obj.material];
                    ms.forEach((m) => { if (m) m.fog = false; });
                  }
                }
              });
              registerModelMaterials(model, sharedMaterials);
              wrapper.add(model);
              resolve([key, wrapper]);
            },
            undefined,
            () => resolve([key, null])
          );
        })
    )
  ).then((entries) => {
    const loaded = {};
    for (const [k, v] of entries) {
      if (v) loaded[k] = v;
    }
    modelPackCache[packKey] = Object.keys(loaded).length > 0 ? loaded : null;
    return modelPackCache[packKey];
  });

  return modelPackPromises[packKey];
}

// ---------------------------------------------------------------------------
// STRAIGHT ROAD CONSTANTS & 4-LANE HIGHWAY GEOMETRY
// ---------------------------------------------------------------------------
export const LANE_WIDTH = 4.8;
export const LANE_CENTERS = [-4.8, 0.0, 4.8, 9.6]; // 4 equal 4.8m lanes (Player in Lane 1 at x = 0.0)
export const LANE_DIVIDERS = [-2.4, 2.4, 7.2];     // Exact midpoints between adjacent lanes
export const ROAD_INNER_LEFT = -7.2;               // Left edge of Lane 0
export const ROAD_INNER_RIGHT = 12.0;              // Right edge of Lane 3
export const ROAD_SHOULDER_WIDTH = 1.4;
export const ROAD_WIDTH = 22.0;                    // 19.2m drivable + 2 x 1.4m paved shoulders
export const ROAD_HALF_WIDTH = ROAD_WIDTH / 2;     // 11.0m
export const ROAD_CENTER_X = 2.4;                  // Exact midpoint of [-8.6, +13.4]
export const ROAD_LEFT_X = ROAD_CENTER_X - ROAD_HALF_WIDTH;   // -8.6m
export const ROAD_RIGHT_X = ROAD_CENTER_X + ROAD_HALF_WIDTH;  // +13.4m
export const CHUNK_LENGTH = 100.0;
export const NUM_CHUNKS = 18;
export const FINISH_LINE_Z = 1250.0;

// ---------------------------------------------------------------------------
// 3 PLAYABLE MAP THEMES & PRESETS
// ---------------------------------------------------------------------------
export const MAP_PRESETS = {
  alpine: {
    id: 'alpine',
    name: 'Alpine Valley',
    subtitle: 'Sunny Mountain Pass',
    badge: 'Default',
    icon: '🏔️',
    skyTop: '#3b7dd8',
    skyMid1: '#6ca8e8',
    skyMid2: '#b3d6f5',
    skyBottom: '#dceaf7',
    fogColor: 0xd8e8f6,
    fogNear: 130,
    fogFar: 950,
    hemiSky: 0xe4f1ff,
    hemiGround: 0x6b7f58,
    hemiIntensity: 1.25,
    sunColor: 0xfff8eb,
    sunIntensity: 2.35,
    rimColor: 0xdcf0ff,
    rimIntensity: 0.78,
    groundColor: 0x5a8f52,
    asphaltColor: 0x2b313c,
    asphaltRoughness: 0.72,
    asphaltMetalness: 0.12,
    whiteLineColor: 0xf8fafc,
    shoulderColor: 0x6b655b,
    hasGuardrails: false,
    neonGlow: false,
  },
  forest: {
    id: 'forest',
    name: 'Redwood Forest',
    subtitle: 'Dense Rainy Canopy',
    badge: 'Dense Foliage',
    icon: '🌲',
    skyTop: '#0b1916',
    skyMid1: '#142b25',
    skyMid2: '#22443b',
    skyBottom: '#34584e',
    fogColor: 0x1e3a32,
    fogNear: 48,
    fogFar: 440,
    hemiSky: 0xaad6c8,
    hemiGround: 0x224030,
    hemiIntensity: 1.15,
    sunColor: 0xe6f2ee,
    sunIntensity: 1.85,
    rimColor: 0xb6ecd0,
    rimIntensity: 0.72,
    groundColor: 0x173624,
    asphaltColor: 0x161d1a,
    asphaltRoughness: 0.22,
    asphaltMetalness: 0.44,
    whiteLineColor: 0xe2e8f0,
    shoulderColor: 0x2c241b,
    hasGuardrails: true,
    guardrailType: 'timber',
    neonGlow: false,
    lightning: true,
  },
  nightcity: {
    id: 'nightcity',
    name: 'Night City',
    subtitle: 'Illuminated Urban Expressway',
    badge: 'Night City Vibe',
    icon: '🌆',
    skyTop: '#060a20',
    skyMid1: '#3a3163',
    skyMid2: '#4a3766',
    skyBottom: '#4a3766',
    fogColor: 0x2c2950,
    fogNear: 90,
    fogFar: 900,
    hemiSky: 0x8fb4ff,
    hemiGround: 0x4a3550,
    hemiIntensity: 1.15,
    sunColor: 0xc2daff,
    sunIntensity: 0.92,
    rimColor: 0xfcd34d,
    rimIntensity: 0.42,
    groundColor: 0x161a2e,
    asphaltColor: 0x262c3d,
    asphaltRoughness: 0.4,
    asphaltMetalness: 0.25,
    whiteLineColor: 0xf8fafc,
    edgeLineColor: 0xfacc15,
    shoulderColor: 0x202736,
    hasGuardrails: true,
    guardrailType: 'jersey',
    neonGlow: true,
  },
};

// Night City street buildings: where each sits in the shared picture (pixels) and how tall it is (metres).
const STREET_BLOCK_LENGTH = 20;
const STREET_BLOCKS = [
  { top: 0, px: 180, height: 3.9, wall: '#2a2744' },
  { top: 184, px: 334, height: 7.2, wall: '#30283f' },
  { top: 522, px: 498, height: 10.6, wall: '#232a47' },
];

export class StraightWorld {
  constructor(scene, initialMapId = 'alpine', options = {}) {
    this.scene = scene;
    this.finishLineZ = FINISH_LINE_Z;
    this.endlessMode = false;
    this._biomeTransition = null;
    this._skyCanvas = null;
    this._skyTexture = null;
    this.currentMapId = MAP_PRESETS[initialMapId] ? initialMapId : 'alpine';
    const lsFlag = typeof localStorage !== 'undefined' && localStorage.getItem('ttd_procedural_nightcity') === '1';
    const winFlag = typeof window !== 'undefined' && Boolean(window.__USE_PROCEDURAL_NIGHT_CITY);
    this.useProceduralNightCity = Boolean(options.useProceduralNightCity || lsFlag || winFlag);

    // Shared Road Materials (with procedural grained asphalt & subtle tire wear tracks)
    this.asphaltTexture = this._createAsphaltTexture();
    this.matAsphalt = new THREE.MeshStandardMaterial({
      color: 0x2b313c,
      map: this.asphaltTexture || null,
      roughness: 0.76,
      metalness: 0.12,
    });

    this.matWhiteLine = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      polygonOffset: true,
      polygonOffsetFactor: -3.0,
      polygonOffsetUnits: -6.0,
    });

    this.matEdgeLine = new THREE.MeshBasicMaterial({
      color: MAP_PRESETS[this.currentMapId]?.edgeLineColor || MAP_PRESETS[this.currentMapId]?.whiteLineColor || 0xffffff,
      polygonOffset: true,
      polygonOffsetFactor: -3.0,
      polygonOffsetUnits: -6.0,
    });

    this.matShoulder = new THREE.MeshStandardMaterial({
      color: 0x524e46,
      roughness: 0.9,
      flatShading: true,
      polygonOffset: true,
      polygonOffsetFactor: -1.0,
      polygonOffsetUnits: -2.0,
    });

    // 1. Sky & Atmospheric Fog
    this._setupSky();

    // 2. Sunlight & Ambient Lighting
    this._setupLighting();
    this._setupNightCityLights();

    // 3. Continuous Flat Ground Terrain
    this._setupGround();

    // 3.5 Shared Scenery Materials & Unit Geometries (created before background/clouds & chunks)
    this._initSharedAssets();

    // 4. Background (Mountains / Forest Ridges / Cyber Skyline + Sky Clouds)
    this.backgroundGroup = new THREE.Group();
    this.scene.add(this.backgroundGroup);
    this.cloudGroup = new THREE.Group();
    this._lastCloudUpdateTime = null;
    this._buildBackground();

    // 5. Straight Road Chunks & Scenery Pool + Starting Grid Boxes
    this._setupChunks();
    this._setupStartingGrid();
    this.startingGridGroup.visible = false;

    // 6. Finish Line Arch / Gantry
    this.finishLineGroup = new THREE.Group();
    this.scene.add(this.finishLineGroup);
    this._buildFinishLine();

    // 6.5 Rain and leaf drift are active in Redwood Forest
    this._setupRain();
    this._setupLeaves();

    // 6.6 Lightning Storm System (active in Redwood Forest)
    this._setupLightning();

    // Apply the initial map preset
    this.treeModels = modelPackCache.trees;
    this.mountainModels = modelPackCache.mountains;
    this.redwoodModels = modelPackCache.redwood;
    this.cityModels = modelPackCache.city;
    this.setMap(this.currentMapId);

    // Preload GLB packs asynchronously in browser and refresh scenery/background once ready
    this._preloadEnvironmentModels();
  }

  _preloadEnvironmentModels() {
    preloadModelPack('trees', TREE_MODEL_PATHS, this.sharedMaterials).then((models) => {
      if (!models) return;
      this.treeModels = models;
      if (this.chunks) {
        this.chunks.forEach((chunk) => {
          this._populateScenery(chunk.group, chunk.zIndex);
        });
      }
    });

    preloadModelPack('mountains', MOUNTAIN_MODEL_PATHS, this.sharedMaterials).then((models) => {
      if (!models) return;
      this.mountainModels = models;
      if (this.currentMapId === 'alpine') {
        this._buildBackground();
      }
    });

    preloadModelPack('redwood', REDWOOD_MODEL_PATHS, this.sharedMaterials).then((models) => {
      if (!models) return;
      this.redwoodModels = models;
      if (this.currentMapId === 'forest') {
        this._buildBackground();
        this._buildFinishLine();
        if (this.chunks) {
          this.chunks.forEach((chunk) => {
            this._populateScenery(chunk.group, chunk.zIndex);
          });
        }
      }
    });

    preloadModelPack('city', NIGHT_CITY_MODEL_PATHS, this.sharedMaterials).then((models) => {
      if (!models) return;
      this.cityModels = models;
      this._setupMoon();
      if (this.currentMapId === 'nightcity') {
        this._buildBackground();
        this._buildFinishLine();
        if (this.chunks) {
          this.chunks.forEach((chunk) => {
            this._populateScenery(chunk.group, chunk.zIndex);
          });
        }
      }
    });
  }

  setUseProceduralNightCity(enabled) {
    this.useProceduralNightCity = Boolean(enabled);
    if (this.currentMapId === 'nightcity') {
      this._buildBackground();
      this._buildFinishLine();
      if (this.chunks) {
        this.chunks.forEach((chunk) => this._populateScenery(chunk.group, chunk.zIndex));
      }
    }
    if (this.moonMesh) {
      this.moonMesh.visible = this.currentMapId === 'nightcity' && !this.useProceduralNightCity;
    }
  }

  _setupMoon() {
    if (this.moonMesh) {
      this.scene.remove(this.moonMesh);
      this.moonMesh = null;
    }
    if (this.cityModels && this.cityModels.moon) {
      this.moonMesh = this._cloneCityModel('moon', 3.4, { castShadow: false, receiveShadow: false });
      this.moonMesh.traverse((obj) => {
        if (obj.isMesh && obj.material) {
          const ms = Array.isArray(obj.material) ? obj.material : [obj.material];
          ms.forEach((m) => { if (m) m.fog = false; });
        }
      });
    } else {
      const geo = new THREE.IcosahedronGeometry(24, 1);
      const mat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, fog: false });
      this.moonMesh = new THREE.Mesh(geo, mat);
    }
    this._addNightSky(this.moonMesh);
    this.moonMesh.position.set(185, 255, 920);
    this.moonMesh.visible = this.currentMapId === 'nightcity' && !this.useProceduralNightCity;
    this.scene.add(this.moonMesh);
  }

  // Stars and a soft halo that travel with the moon.
  _addNightSky(moon) {
    if (typeof document === 'undefined') return;
    const size = moon.scale.x;
    const positions = [];
    const colors = [];
    const rand = (n) => { const x = Math.sin(n * 91.7 + 3.1) * 43758.5; return x - Math.floor(x); };
    for (let i = 0; i < 420; i++) {
      // Spread over the sky ahead, then shifted so they surround the car and not the moon.
      const turn = (rand(i * 3) - 0.5) * 2.6;
      const rise = 0.13 + rand(i * 3 + 1) * 0.75;
      positions.push(
        (Math.sin(turn) * Math.cos(rise) * 1250 - 185) / size,
        (Math.sin(rise) * 1250 - 255) / size,
        (Math.cos(turn) * Math.cos(rise) * 1250 - 920) / size
      );
      const glow = 0.25 + rand(i * 3 + 2) ** 3 * 0.75;
      colors.push(glow * 0.9, glow * 0.94, glow);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const stars = new THREE.Points(geometry, new THREE.PointsMaterial({
      size: 2, sizeAttenuation: false, vertexColors: true, fog: false,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    stars.frustumCulled = false;
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.softGlowTexture, color: 0x8d93d8, opacity: 0.5, fog: false,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    halo.scale.setScalar(300 / size);
    moon.add(stars, halo);
  }

  // Street-level buildings, side by side in one picture: shops below, lit windows above.
  _createStreetTexture() {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1024;
    const ctx = canvas.getContext('2d');
    let seed = 4211;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const pick = (list) => list[Math.floor(rand() * list.length)];
    const names = ['DINER', 'ARCADE', 'HOTEL', 'GARAGE', 'CAFE', 'RECORDS', 'TYRES', 'NOODLES', 'CINEMA', 'PIZZA', 'BOOKS', 'MARKET'];
    const neon = ['#4fe3f0', '#ff6fae', '#ffc24d', '#8dea7a', '#c08bff'];
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    STREET_BLOCKS.forEach(({ top, px, wall }, block) => {
      ctx.fillStyle = wall;
      ctx.fillRect(0, top, 1024, px);
      const street = top + px;
      // Windows
      for (let y = top + 18; y < street - 170; y += 52) {
        for (let x = 14; x < 1010; x += 40) {
          const r = rand();
          ctx.fillStyle = r < 0.42 ? '#0d1122' : r < 0.78 ? pick(['#ffd58a', '#ffbf66', '#e8a552']) : r < 0.9 ? '#9cc4ee' : '#5b6288';
          ctx.fillRect(x, y, 24, 32);
        }
      }
      // Four shops, each with a sign, an awning and a lit window
      for (let shop = 0; shop < 4; shop++) {
        const x = shop * 256;
        const color = neon[(shop + block * 2) % neon.length];
        ctx.fillStyle = '#0b0e1b';
        ctx.fillRect(x, street - 160, 256, 160);
        const light = ctx.createLinearGradient(0, street - 92, 0, street);
        light.addColorStop(0, pick(['#ffe2ab', '#ffd28a', '#cfe6ff']));
        light.addColorStop(1, '#8a6238');
        ctx.fillStyle = light;
        ctx.fillRect(x + 14, street - 92, 158, 78);
        ctx.fillRect(x + 190, street - 92, 46, 92);
        ctx.fillStyle = '#1a1626';
        for (let i = 0; i < 5; i++) {
          const h = 14 + rand() * 30;
          ctx.fillRect(x + 22 + i * 30, street - 14 - h, 18, h);
        }
        ctx.fillRect(x + 92, street - 92, 4, 78);
        for (let i = 0; i < 14; i++) {
          ctx.fillStyle = i % 2 ? '#d9d3c4' : color;
          ctx.globalAlpha = 0.75;
          ctx.fillRect(x + 8 + i * 17, street - 106, 17, 16);
        }
        ctx.globalAlpha = 1;
        ctx.strokeStyle = color;
        ctx.lineWidth = 4;
        ctx.strokeRect(x + 20, street - 152, 216, 40);
        ctx.fillStyle = color;
        ctx.font = '900 30px "Orbitron", "Arial Black", sans-serif';
        ctx.fillText(names[(block * 4 + shop) % names.length], x + 128, street - 131, 196);
      }
    });
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    texture.userData.isShared = true;
    return texture;
  }

  // A box whose four walls show one strip of the street picture and whose roof is plain wall colour.
  _createStreetGeometry({ top, px, height }) {
    const geometry = new THREE.BoxGeometry(STREET_BLOCK_LENGTH, height, 11);
    geometry.translate(0, height / 2, 0);
    const uv = geometry.attributes.uv;
    const low = 1 - (top + px) / 1024;
    const high = 1 - top / 1024;
    for (let i = 0; i < uv.count; i++) {
      const face = Math.floor(i / 4); // +x, -x, top, bottom, front, back
      if (face === 2 || face === 3) uv.setXY(i, 0.004, high - 0.006);
      else uv.setXY(i, uv.getX(i) * (face < 2 ? 0.5 : 1), low + uv.getY(i) * (high - low));
    }
    return geometry;
  }

  // Many copies of one small shape in a single draw. Each item: x, y, z, width, height, depth, colour.
  _addInstancedBoxes(parent, geometry, material, items, flat = false) {
    if (!items.length) return;
    const mesh = new THREE.InstancedMesh(geometry, material, items.length);
    mesh.userData.usesSharedGeometry = true;
    const dummy = new THREE.Object3D();
    if (flat) dummy.rotation.x = -Math.PI / 2;
    const color = new THREE.Color();
    items.forEach(([x, y, z, sx, sy, sz, tint], i) => {
      dummy.position.set(x, y, z);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      if (tint !== undefined) mesh.setColorAt(i, color.setHex(tint));
    });
    mesh.computeBoundingSphere();
    parent.add(mesh);
  }

  _addInstancedGroup(parent, tpl, transforms, { castShadow = true, receiveShadow = true } = {}) {
    if (!tpl || !transforms || transforms.length === 0) return;
    tpl.updateMatrixWorld(true);
    const dummyMat = new THREE.Matrix4();
    const instanceMat = new THREE.Matrix4();
    const quat = new THREE.Quaternion();
    const yAxis = new THREE.Vector3(0, 1, 0);

    tpl.traverse((obj) => {
      if (!obj.isMesh || !obj.geometry) return;
      const inst = new THREE.InstancedMesh(obj.geometry, obj.material, transforms.length);
      inst.castShadow = castShadow;
      inst.receiveShadow = receiveShadow;
      inst.userData.usesSharedGeometry = true;
      if (tpl.userData && tpl.userData.glbAsset) {
        inst.userData.glbAsset = tpl.userData.glbAsset;
        inst.userData.glbKind = tpl.userData.glbKind;
      } else if (obj.userData && obj.userData.glbAsset) {
        inst.userData.glbAsset = obj.userData.glbAsset;
        inst.userData.glbKind = obj.userData.glbKind;
      }

      for (let i = 0; i < transforms.length; i++) {
        const t = transforms[i];
        quat.setFromAxisAngle(yAxis, t.rotY || 0);
        dummyMat.compose(t.pos, quat, t.scale);
        instanceMat.multiplyMatrices(dummyMat, obj.matrixWorld);
        inst.setMatrixAt(i, instanceMat);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      parent.add(inst);
    });
  }

  _createAsphaltTexture() {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#d4d8df';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle procedural asphalt aggregate grain
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 6500; i++) {
      const x = Math.floor(rand() * 512);
      const y = Math.floor(rand() * 512);
      const v = Math.floor(175 + rand() * 55);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, rand() > 0.7 ? 2 : 1, rand() > 0.7 ? 2 : 1);
    }

    // Subtle longitudinal tire-wear grooves centered inside each of the 4 lanes
    LANE_CENTERS.forEach((laneX) => {
      const u = ((laneX - ROAD_LEFT_X) / ROAD_WIDTH) * 512;
      [-16, 16].forEach((offset) => {
        const grad = ctx.createLinearGradient(u + offset - 10, 0, u + offset + 10, 0);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(0.5, 'rgba(40,48,60,0.16)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(u + offset - 10, 0, 20, 512);
      });
    });

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 6);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.userData.isShared = true;
    return tex;
  }

  _createFinishBannerTexture(label = 'FINISH') {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    // Deep charcoal banner core
    ctx.fillStyle = '#0c0f16';
    ctx.fillRect(0, 0, 1024, 256);

    // Top & Bottom Black-and-White Checkered Strips
    const sq = 32;
    const cols = Math.ceil(1024 / sq);
    for (let c = 0; c < cols; c++) {
      // Top checkered row
      ctx.fillStyle = c % 2 === 0 ? '#f8fafc' : '#0a0d12';
      ctx.fillRect(c * sq, 0, sq, sq);
      ctx.fillStyle = c % 2 === 0 ? '#0a0d12' : '#f8fafc';
      ctx.fillRect(c * sq, sq, sq, sq * 0.55);

      // Bottom checkered row
      ctx.fillStyle = c % 2 === 0 ? '#0a0d12' : '#f8fafc';
      ctx.fillRect(c * sq, 256 - sq, sq, sq);
      ctx.fillStyle = c % 2 === 0 ? '#f8fafc' : '#0a0d12';
      ctx.fillRect(c * sq, 256 - sq * 1.55, sq, sq * 0.55);
    }

    // Left & Right Checkered Flag Blocks
    const flagCols = 4;
    const flagRows = 4;
    const fsq = 26;
    [28, 1024 - 28 - flagCols * fsq].forEach((startX) => {
      for (let r = 0; r < flagRows; r++) {
        for (let c = 0; c < flagCols; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#f8fafc' : '#0a0d12';
          ctx.fillRect(startX + c * fsq, 76 + r * fsq, fsq, fsq);
        }
      }
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 3;
      ctx.strokeRect(startX, 76, flagCols * fsq, flagRows * fsq);
    });

    // Crisp White FINISH Title & Subtle Checkpoint Caption
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 104px "Orbitron", "Arial Black", sans-serif';
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#000000';
    ctx.strokeText(label, 512, 120);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, 512, 120);

    ctx.font = '700 22px "Arial", sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(label === 'START' ? 'STARTING GRID' : 'FINISH LINE', 512, 184);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createBillboardTexture(title = 'TYPEBLITZ', subtitle = 'EXPRESSWAY', accentHex = '#38bdf8') {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 192;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#0b1222';
    ctx.fillRect(0, 0, 512, 192);

    const grad = ctx.createLinearGradient(0, 0, 512, 192);
    grad.addColorStop(0, `${accentHex}33`);
    grad.addColorStop(1, '#090d1a');
    ctx.fillStyle = grad;
    ctx.fillRect(6, 6, 500, 180);

    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 500, 180);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 62px "Orbitron", "Arial Black", sans-serif';
    ctx.fillText(title, 256, 82);

    ctx.fillStyle = accentHex;
    ctx.font = '700 28px "Arial", sans-serif';
    ctx.fillText(subtitle, 256, 138);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createFinishSignTexture(label = 'FINISH  •  1250m') {
    return this._createFinishBannerTexture(label.includes('FINISH') ? 'FINISH' : label);
  }

  _cloneCachedModel(pack, key, scale = 1.0, { castShadow = true, receiveShadow = true } = {}) {
    const tpl = pack && pack[key];
    if (!tpl) return null;
    const clone = tpl.clone(true);
    if (tpl.userData && tpl.userData.glbAsset) {
      clone.userData.glbAsset = tpl.userData.glbAsset;
      clone.userData.glbKind = tpl.userData.glbKind;
    }
    clone.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = castShadow;
        obj.receiveShadow = receiveShadow;
        obj.userData.usesSharedGeometry = true;
      }
    });
    clone.scale.setScalar(scale);
    return clone;
  }

  _cloneTreeModel(key, scale = 1.0) {
    return this._cloneCachedModel(this.treeModels, key, scale);
  }

  _cloneMountainModel(key, scale = 1.0) {
    return this._cloneCachedModel(this.mountainModels, key, scale, { castShadow: false, receiveShadow: true });
  }

  _cloneRedwoodModel(key, scale = 1.0, opts = {}) {
    return this._cloneCachedModel(this.redwoodModels, key, scale, opts);
  }

  _cloneCityModel(key, scale = 1.0, opts = {}) {
    return this._cloneCachedModel(this.cityModels, key, scale, opts);
  }

  _setupRain() {
    const dropCount = 520;
    const positions = new Float32Array(dropCount * 6);
    const spanX = 72;
    const spanY = 36;
    const spanZ = 100;

    for (let i = 0; i < dropCount; i++) {
      const x = (Math.random() - 0.5) * spanX;
      const y = Math.random() * spanY;
      const z = (Math.random() - 0.25) * spanZ;
      const len = 0.9 + Math.random() * 0.5;
      const idx = i * 6;
      positions[idx] = x;
      positions[idx + 1] = y;
      positions[idx + 2] = z;
      positions[idx + 3] = x - 0.36;
      positions[idx + 4] = y + len;
      positions[idx + 5] = z + 0.12;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0xc3d3db,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    this.rainSystem = new THREE.LineSegments(geo, mat);
    this.rainSystem.frustumCulled = false;
    this.rainSystem.visible = this.currentMapId === 'forest';
    this._rainBounds = { spanX, spanY, spanZ };
    this.scene.add(this.rainSystem);
  }

  _updateRain(carZ, dt) {
    if (!this.rainSystem || !this.rainSystem.visible) return;
    this.rainSystem.position.z = carZ;

    const attr = this.rainSystem.geometry.attributes.position;
    const arr = attr.array;
    const { spanX, spanY } = this._rainBounds;
    const dy = -38.0 * dt;
    const dx = 9.0 * dt;

    for (let i = 0; i < arr.length; i += 6) {
      arr[i] += dx;
      arr[i + 1] += dy;
      arr[i + 3] += dx;
      arr[i + 4] += dy;

      if (arr[i + 1] < 0) {
        const len = arr[i + 4] - arr[i + 1];
        const nx = (Math.random() - 0.5) * spanX;
        arr[i] = nx;
        arr[i + 1] = spanY;
        arr[i + 3] = nx - 0.36;
        arr[i + 4] = spanY + len;
      }
    }
    attr.needsUpdate = true;
  }

  _setupLeaves() {
    const count = 24;
    const geometry = new THREE.OctahedronGeometry(0.5, 0);
    const material = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    const leaves = new THREE.InstancedMesh(geometry, material, count);
    leaves.frustumCulled = false;
    leaves.renderOrder = 1;
    leaves.visible = this.currentMapId === 'forest';

    const palette = [0x8c9b57, 0xa18b4d, 0xa2764a];
    const dummy = new THREE.Object3D();
    this.leafParticles = Array.from({ length: count }, () => ({
      x: (Math.random() - 0.5) * 36,
      y: 2.5 + Math.random() * 9,
      z: 8 + Math.random() * 52,
      fall: 0.6 + Math.random() * 1.1,
      wind: (Math.random() - 0.5) * 5,
      drift: (Math.random() - 0.5) * 4,
      phase: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 2,
      rotation: Math.random() * Math.PI * 2,
      scale: 0.9 + Math.random() * 0.4,
    }));

    this.leafParticles.forEach((leaf, i) => {
      dummy.position.set(leaf.x, leaf.y, leaf.z);
      dummy.rotation.set(0, leaf.rotation, 0);
      dummy.scale.set(leaf.scale, leaf.scale * 0.3, leaf.scale * 0.08);
      dummy.updateMatrix();
      leaves.setMatrixAt(i, dummy.matrix);
      leaves.setColorAt(i, new THREE.Color(palette[i % palette.length]));
    });
    leaves.instanceMatrix.needsUpdate = true;
    leaves.instanceColor.needsUpdate = true;

    this.leafSystem = leaves;
    this._leafDummy = dummy;
    this._leafTime = 0;
    this.scene.add(leaves);
  }

  _updateLeaves(carZ, dt) {
    if (!this.leafSystem || !this.leafSystem.visible) return;
    this.leafSystem.position.z = carZ;
    this._leafTime += dt;

    this.leafParticles.forEach((leaf, i) => {
      const sway = this._leafTime * 1.4 + leaf.phase;
      leaf.x += (leaf.wind + Math.sin(sway) * 1.6) * dt;
      leaf.y -= leaf.fall * dt;
      leaf.z += (leaf.drift + Math.cos(sway) * 0.8) * dt;
      leaf.rotation += leaf.spin * dt;

      if (leaf.y < 0 || Math.abs(leaf.x) > 30 || leaf.z < -50 || leaf.z > 65) {
        leaf.x = (Math.random() - 0.5) * 40;
        leaf.y = 8 + Math.random() * 7;
        leaf.z = 10 + Math.random() * 50;
      }

      this._leafDummy.position.set(leaf.x, leaf.y, leaf.z);
      this._leafDummy.rotation.set(Math.sin(sway) * 0.45, leaf.rotation, Math.cos(sway) * 0.7);
      this._leafDummy.scale.set(leaf.scale, leaf.scale * 0.22, leaf.scale * 0.1);
      this._leafDummy.updateMatrix();
      this.leafSystem.setMatrixAt(i, this._leafDummy.matrix);
    });
    this.leafSystem.instanceMatrix.needsUpdate = true;
  }

  // -------------------------------------------------------------------------
  // 6.6 Lightning Storm (Redwood Forest only)
  // -------------------------------------------------------------------------
  _setupLightning() {
    // Wide directional flash that briefly illuminates the whole storm scene
    this.lightningFlash = new THREE.DirectionalLight(0xdbe7ff, 0.0);
    this.lightningFlash.position.set(-60, 150, 40);
    this.lightningFlash.castShadow = false;
    this.lightningFlash.target = this.sunTarget;
    this.scene.add(this.lightningFlash);

    // Localized glow around the strike point so nearby trees catch the light
    this.lightningStrikeLight = new THREE.PointLight(0xcfe4ff, 0.0, 320, 2);
    this.lightningStrikeLight.position.set(0, 90, 0);
    this.scene.add(this.lightningStrikeLight);

    // Reusable additive bolt mesh
    this.lightningBoltMat = new THREE.LineBasicMaterial({
      color: 0xf5f9ff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    this.lightningBolt = new THREE.LineSegments(new THREE.BufferGeometry(), this.lightningBoltMat);
    this.lightningBolt.frustumCulled = false;
    this.lightningBolt.visible = false;

    this.lightningGroup = new THREE.Group();
    this.lightningGroup.add(this.lightningBolt);
    this.lightningGroup.visible = false;
    this.scene.add(this.lightningGroup);

    this._lightning = {
      timer: 0,
      nextStrike: 5.5 + Math.random() * 5.5,
      boltLife: 0,
      boltDuration: 0.45,
      flashElapsed: 0,
      strikePos: new THREE.Vector3(),
      pulses: [],
    };
  }

  _createBoltGeometry() {
    const positions = [];
    const side = Math.random() < 0.5 ? -1 : 1;
    const startX = side * (42 + Math.random() * 38);
    const startZ = 55 + Math.random() * 100;
    const topY = 145 + Math.random() * 55;

    // Jagged main channel from the cloud deck down toward the tree line
    const points = [];
    let x = startX;
    let y = topY;
    let z = startZ;
    points.push({ x, y, z });
    const segments = 11;
    for (let i = 0; i < segments; i++) {
      x = side * Math.max(34, Math.abs(x) + (Math.random() - 0.5) * 18);
      y -= (topY - 8) / segments + (Math.random() - 0.5) * 7;
      z += (Math.random() - 0.5) * 12;
      points.push({ x, y, z });
    }

    for (let i = 0; i < points.length - 1; i++) {
      positions.push(points[i].x, points[i].y, points[i].z);
      positions.push(points[i + 1].x, points[i + 1].y, points[i + 1].z);
    }

    // Forked branches splitting off the main channel
    const branchCount = 1 + Math.floor(Math.random() * 2);
    for (let b = 0; b < branchCount; b++) {
      const idx = 3 + Math.floor(Math.random() * (points.length - 5));
      let bx = points[idx].x;
      let by = points[idx].y;
      let bz = points[idx].z;
      const branchSegments = 2 + Math.floor(Math.random() * 3);
      for (let s = 0; s < branchSegments; s++) {
        const nx = side * Math.max(32, Math.abs(bx) + (Math.random() - 0.35) * 24);
        const ny = by - (6 + Math.random() * 16);
        const nz = bz + (Math.random() - 0.5) * 16;
        positions.push(bx, by, bz, nx, ny, nz);
        bx = nx;
        by = ny;
        bz = nz;
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    return { geo, startX, startZ, topY };
  }

  _triggerLightning(carZ) {
    const { geo, startX, startZ, topY } = this._createBoltGeometry();
    if (this.lightningBolt.geometry) this.lightningBolt.geometry.dispose();
    this.lightningBolt.geometry = geo;
    this.lightningBolt.visible = true;
    this.lightningGroup.visible = true;
    this.lightningGroup.position.set(0, 0, carZ);

    this._lightning.strikePos.set(startX, topY * 0.55, carZ + startZ);
    this.lightningStrikeLight.position.copy(this._lightning.strikePos);
    this._lightning.boltLife = this._lightning.boltDuration;
    this._lightning.flashElapsed = 0;

    // Sharp main strike followed by a couple of flickers
    this._lightning.pulses = [
      { t: 0.0, dur: 0.10, power: 1.0 },
      { t: 0.16, dur: 0.08, power: 0.65 },
      { t: 0.30, dur: 0.20, power: 0.4 },
    ];
  }

  _updateLightning(carZ, dt) {
    const preset = MAP_PRESETS[this.currentMapId] || MAP_PRESETS.alpine;
    const state = this._lightning;
    if (!state) return;

    if (!preset.lightning) {
      this.lightningBolt.visible = false;
      this.lightningGroup.visible = false;
      this.lightningFlash.intensity = 0;
      this.lightningStrikeLight.intensity = 0;
      state.timer = 0;
      state.nextStrike = 5.5 + Math.random() * 5.5;
      state.boltLife = 0;
      state.pulses = [];
      this.lightningBoltMat.opacity = 0;
      this.matCloudForest.emissiveIntensity = 0.24;
      this.matCloudForestShade.emissiveIntensity = 0.16;
      return;
    }

    // Keep the flash anchored above the moving car
    this.lightningFlash.position.set(-60, 150, carZ - 30);
    this.lightningGroup.position.z = carZ;

    state.timer += dt;
    if (state.timer >= state.nextStrike) {
      state.timer = 0;
      state.nextStrike = 5.0 + Math.random() * 6.0;
      this._triggerLightning(carZ);
    }

    if (state.boltLife > 0) {
      state.boltLife -= dt;
      this.lightningBolt.visible = true;
      if (state.boltLife <= 0) {
        this.lightningBolt.visible = false;
        this.lightningGroup.visible = false;
      }
    }

    // Evaluate the multi-pulse flash envelope
    let flashPower = 0;
    if (state.pulses.length > 0) {
      state.flashElapsed += dt;
      for (const p of state.pulses) {
        const local = state.flashElapsed - p.t;
        if (local >= 0 && local <= p.dur) {
          const k = 1 - local / p.dur;
          flashPower = Math.max(flashPower, p.power * k * k);
        }
      }
      if (state.flashElapsed > state.boltDuration + 0.1) {
        state.pulses = [];
      }
    }

    this.lightningFlash.intensity = flashPower * 2.6;
    this.lightningStrikeLight.intensity = flashPower * 1.8;
    this.lightningBoltMat.opacity = Math.max(0, state.boltLife / state.boltDuration) * (0.25 + flashPower * 0.7);
    this.matCloudForest.emissiveIntensity = 0.24 + flashPower * 1.25;
    this.matCloudForestShade.emissiveIntensity = 0.16 + flashPower * 0.9;
  }

  _cloneCachedModel(pack, key, scale = 1.0, { castShadow = true, receiveShadow = true } = {}) {
    const tpl = pack && pack[key];
    if (!tpl) return null;
    const clone = tpl.clone(true);
    if (tpl.userData && tpl.userData.glbAsset) {
      clone.userData.glbAsset = tpl.userData.glbAsset;
      clone.userData.glbKind = tpl.userData.glbKind;
    }
    clone.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = castShadow;
        obj.receiveShadow = receiveShadow;
        obj.userData.usesSharedGeometry = true;
      }
    });
    clone.scale.setScalar(scale);
    return clone;
  }

  _cloneTreeModel(key, scale = 1.0) {
    return this._cloneCachedModel(this.treeModels, key, scale);
  }

  _cloneMountainModel(key, scale = 1.0) {
    return this._cloneCachedModel(this.mountainModels, key, scale, { castShadow: false, receiveShadow: true });
  }

  // -------------------------------------------------------------------------
  // 1. Sky & Atmospheric Depth
  // -------------------------------------------------------------------------
  _setupSky() {
    this._applySky();
  }

  _drawSkyGradient(skyTop, skyMid1, skyMid2, skyBottom) {
    if (typeof document === 'undefined') return;
    if (!this._skyCanvas) {
      this._skyCanvas = document.createElement('canvas');
      this._skyCanvas.width = 32;
      this._skyCanvas.height = 512;
    }
    const ctx = this._skyCanvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, skyTop);
    grad.addColorStop(0.35, skyMid1);
    grad.addColorStop(0.75, skyMid2);
    grad.addColorStop(1.0, skyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 32, 512);

    if (!this._skyTexture) {
      this._skyTexture = new THREE.CanvasTexture(this._skyCanvas);
      this._skyTexture.colorSpace = THREE.SRGBColorSpace;
    } else {
      this._skyTexture.needsUpdate = true;
    }
    this.scene.background = this._skyTexture;
  }

  _applySky() {
    const preset = MAP_PRESETS[this.currentMapId] || MAP_PRESETS.alpine;

    if (typeof document !== 'undefined') {
      this._drawSkyGradient(preset.skyTop, preset.skyMid1, preset.skyMid2, preset.skyBottom);
    } else {
      this.scene.background = new THREE.Color(preset.fogColor);
    }

    const fogColor = new THREE.Color(preset.fogColor);
    this.scene.fog = new THREE.Fog(fogColor, preset.fogNear, preset.fogFar);
  }

  // -------------------------------------------------------------------------
  // 2. Sunlight & Ambient Lighting
  // -------------------------------------------------------------------------
  _setupLighting() {
    const preset = MAP_PRESETS[this.currentMapId] || MAP_PRESETS.alpine;

    this.hemiLight = new THREE.HemisphereLight(preset.hemiSky, preset.hemiGround, preset.hemiIntensity);
    this.scene.add(this.hemiLight);

    this.sun = new THREE.DirectionalLight(preset.sunColor, preset.sunIntensity);
    this.sun.position.set(-45, 90, -35);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.width = 2048;
    this.sun.shadow.mapSize.height = 2048;
    this.sun.shadow.camera.near = 10;
    this.sun.shadow.camera.far = 450;
    const shadowSpan = 85;
    this.sun.shadow.camera.left = -shadowSpan;
    this.sun.shadow.camera.right = shadowSpan;
    this.sun.shadow.camera.top = shadowSpan;
    this.sun.shadow.camera.bottom = -shadowSpan;
    this.sun.shadow.bias = -0.0002;
    this.sun.shadow.normalBias = 0.03;
    this.sun.shadow.radius = 2.5;
    this.scene.add(this.sun);

    this.sunTarget = new THREE.Object3D();
    this.scene.add(this.sunTarget);
    this.sun.target = this.sunTarget;

    // Lightweight rear/side fill light (no shadow map) so car facets & tails read clearly
    this.rimLight = new THREE.DirectionalLight(preset.rimColor || 0xe0f2fe, preset.rimIntensity || 0.35);
    this.rimLight.position.set(50, 35, 65);
    this.rimLight.castShadow = false;
    this.scene.add(this.rimLight);
    this.rimLight.target = this.sunTarget;
  }

  _setupNightCityLights() {
    this.cityLightRig = new THREE.Group();
    // Moving real streetlight pool rig illuminating cars, barriers & wet asphalt
    this.cityLightLeft = new THREE.PointLight(0xffb85c, 0.0, 52, 1.5);
    this.cityLightLeft.position.set(ROAD_LEFT_X + 2.5, 9.5, 18);
    this.cityLightRight = new THREE.PointLight(0x7dd3fc, 0.0, 52, 1.5);
    this.cityLightRight.position.set(ROAD_RIGHT_X - 2.5, 9.5, 42);
    this.cityLightAhead = new THREE.PointLight(0xf472b6, 0.0, 62, 1.6);
    this.cityLightAhead.position.set(ROAD_CENTER_X, 11.0, 72);
    this.cityLightRig.add(this.cityLightLeft, this.cityLightRight, this.cityLightAhead);
    // Keep visible = true with intensity = 0 outside nightcity so switching maps
    // never changes NUM_POINT_LIGHTS or triggers a scene shader recompile.
    this.cityLightRig.visible = true;
    this.scene.add(this.cityLightRig);
    this._applyNightCityLightIntensity();
  }

  _applyNightCityLightIntensity() {
    if (!this.cityLightRig) return;
    const active = this.currentMapId === 'nightcity';
    if (this.cityLightLeft) this.cityLightLeft.intensity = active ? 10.0 : 0.0;
    if (this.cityLightRight) this.cityLightRight.intensity = active ? 9.0 : 0.0;
    if (this.cityLightAhead) this.cityLightAhead.intensity = active ? 7.5 : 0.0;
  }

  _applyLighting() {
    const preset = MAP_PRESETS[this.currentMapId] || MAP_PRESETS.alpine;
    if (this.hemiLight) {
      this.hemiLight.color.setHex(preset.hemiSky);
      this.hemiLight.groundColor.setHex(preset.hemiGround);
      this.hemiLight.intensity = preset.hemiIntensity;
    }
    if (this.sun) {
      this.sun.color.setHex(preset.sunColor);
      this.sun.intensity = preset.sunIntensity;
    }
    if (this.rimLight) {
      this.rimLight.color.setHex(preset.rimColor || 0xe0f2fe);
      this.rimLight.intensity = preset.rimIntensity || 0.35;
    }
    this._applyNightCityLightIntensity();
  }

  // -------------------------------------------------------------------------
  // 3. Continuous Flat Ground Terrain
  // -------------------------------------------------------------------------
  _setupGround() {
    const preset = MAP_PRESETS[this.currentMapId] || MAP_PRESETS.alpine;
    const groundGeo = new THREE.PlaneGeometry(3200, 3200);
    const groundMat = new THREE.MeshStandardMaterial({
      color: preset.groundColor,
      roughness: 0.96,
      metalness: 0.0,
      flatShading: true,
    });
    this.ground = new THREE.Mesh(groundGeo, groundMat);
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.position.set(0, 0, 0);
    this.ground.receiveShadow = true;
    this.scene.add(this.ground);
  }

  // -------------------------------------------------------------------------
  // 4. Background Management (Mountains / Forest Ridges / Cyber Skyline)
  // -------------------------------------------------------------------------
  _buildBackground() {
    // Clear existing background and dispose owned geometries & non-shared materials
    if (this.cloudGroup && this.cloudGroup.parent === this.backgroundGroup) {
      this.backgroundGroup.remove(this.cloudGroup);
    }
    while (this.backgroundGroup.children.length > 0) {
      const child = this.backgroundGroup.children[0];
      this.backgroundGroup.remove(child);
      disposeObjectResources(child, {
        disposeGeometry: true,
        disposeMaterial: true,
        sharedMaterials: this.sharedMaterials,
      });
    }

    if (this.currentMapId === 'forest') {
      this._buildForestRidges();
    } else if (this.currentMapId === 'nightcity') {
      this._buildCyberSkyline();
    } else {
      this._buildAlpineMountains();
    }

    this._buildSkyClouds();
  }

  // D. Sculpted Low-Poly Sky Clouds (Map-Themed + Gentle Wind Drift)
  _buildSkyClouds() {
    while (this.cloudGroup.children.length > 0) {
      const child = this.cloudGroup.children[0];
      this.cloudGroup.remove(child);
      disposeObjectResources(child, {
        disposeGeometry: true,
        disposeMaterial: true,
        sharedMaterials: this.sharedMaterials,
      });
    }

    const isCity = this.currentMapId === 'nightcity';
    const isForest = this.currentMapId === 'forest';

    const matMain = isCity
      ? this.matCloudNight
      : isForest
        ? this.matCloudForest
        : this.matCloudDay;
    const matShadow = isCity
      ? this.matCloudNightRim
      : isForest
        ? this.matCloudForestShade
        : this.matCloudDayShade;

    const pseudoRand = (n) => {
      const x = Math.sin(7919 + n * 137.53) * 10000;
      return x - Math.floor(x);
    };

    // Place low-poly sky clouds (+ canopy mist banks in Redwood Forest + 18 night clouds in Night City)
    const cloudCount = isCity ? 18 : isForest ? 36 : 28;
    for (let c = 0; c < cloudCount; c++) {
      let cloud;
      const isLowMist = isForest && c % 2 === 0;
      const mistKey = c % 3 === 0 ? 'mistCloudWarm' : 'mistCloudGreen';
      const mistScale = (isLowMist ? 4.2 : 6.2) + pseudoRand(c * 7 + 1) * 3.8;
      const cityCloudKey = c % 2 === 0 ? 'cloudA' : 'cloudB';
      const cityCloudScale = 2.8 + pseudoRand(c * 7 + 1) * 2.4;

      if (isForest && this.redwoodModels && this.redwoodModels[mistKey]) {
        cloud = this._cloneRedwoodModel(mistKey, mistScale, { castShadow: false, receiveShadow: false });
      } else if (isCity && !this.useProceduralNightCity && this.cityModels && this.cityModels[cityCloudKey]) {
        cloud = this._cloneCityModel(cityCloudKey, cityCloudScale, { castShadow: false, receiveShadow: false });
      } else {
        cloud = new THREE.Group();
        const scale = (isCity ? 1.15 : 1.0) * (1.2 + pseudoRand(c * 7 + 1) * 1.4);
        const puffCount = 4 + Math.floor(pseudoRand(c * 7 + 2) * 3);

        for (let p = 0; p < puffCount; p++) {
          const useShade = p === 0 || p === puffCount - 1;
          const puff = this._makeSharedMesh(
            p % 2 === 0 ? this.geoUnitIco0 : this.geoUnitDodeca0,
            useShade ? matShadow : matMain,
            { castShadow: false, receiveShadow: false }
          );
          const rx = (p - (puffCount - 1) / 2) * 11.5 * scale + (pseudoRand(c * 13 + p * 3) - 0.5) * 4.0;
          const ry = (useShade ? -1.4 : 2.8 * pseudoRand(c * 13 + p * 3 + 1)) * scale;
          const rz = (pseudoRand(c * 13 + p * 3 + 2) - 0.5) * 9.0 * scale;
          const radius = (9.0 + (1.0 - Math.abs(p - (puffCount - 1) / 2) / puffCount) * 6.5) * scale;

          puff.scale.set(radius * 1.35, radius * 0.58, radius * 0.95);
          puff.position.set(rx, ry, rz);
          puff.rotation.y = pseudoRand(c * 19 + p) * Math.PI;
          cloud.add(puff);
        }
      }

      // Distribute across both sides and above the road corridor so clouds & mist frame the canopy
      const sideBias = isLowMist
        ? (c % 4 === 0 ? -1 : 1) * (42 + pseudoRand(c * 5 + 3) * 130)
        : c % 3 === 0
          ? (pseudoRand(c * 5 + 3) - 0.5) * 180
          : (c % 2 === 0 ? -1 : 1) * (110 + pseudoRand(c * 5 + 3) * 360);
      const y = isLowMist
        ? 22 + pseudoRand(c * 5 + 4) * 24
        : (isCity ? 125 : isForest ? 68 : 80) + pseudoRand(c * 5 + 4) * (isCity ? 65 : 65);
      const z = 80 + (c / cloudCount) * 1950 + pseudoRand(c * 5 + 5) * 90;

      cloud.position.set(sideBias, y, z);
      cloud.userData.driftSpeed = (c % 2 === 0 ? 1 : -0.75) * (1.2 + pseudoRand(c * 5 + 6) * 2.2);
      this.cloudGroup.add(cloud);
    }

    this.backgroundGroup.add(this.cloudGroup);
  }

  // A. Alpine Low-Poly Mountains (Uses mountain_range, mountain_twin, mountain_single GLBs)
  _buildAlpineMountains() {
    if (this.mountainModels) {
      const glbMountainConfigs = [
        // Sweeping outer mountain ranges along both sides of the Alpine corridor
        { type: 'range',  x: -580, z: 120,  s: 48, rotY:  Math.PI / 2 - 0.12 },
        { type: 'range',  x: -640, z: 860,  s: 54, rotY:  Math.PI / 2 + 0.10 },
        { type: 'range',  x: -600, z: 1620, s: 52, rotY:  Math.PI / 2 - 0.08 },
        { type: 'range',  x: -660, z: 2260, s: 56, rotY:  Math.PI / 2 + 0.14 },

        { type: 'range',  x:  590, z: 240,  s: 50, rotY: -Math.PI / 2 + 0.10 },
        { type: 'range',  x:  650, z: 1000, s: 55, rotY: -Math.PI / 2 - 0.12 },
        { type: 'range',  x:  610, z: 1760, s: 52, rotY: -Math.PI / 2 + 0.08 },

        // Midground twin-peaked ridges framing the valley slopes
        { type: 'twin',   x: -360, z: 360,  s: 34, rotY:  Math.PI / 2 + 0.25 },
        { type: 'twin',   x: -390, z: 1180, s: 38, rotY:  Math.PI / 2 - 0.22 },
        { type: 'twin',   x: -370, z: 1920, s: 36, rotY:  Math.PI / 2 + 0.18 },

        { type: 'twin',   x:  365, z: 540,  s: 35, rotY: -Math.PI / 2 - 0.24 },
        { type: 'twin',   x:  395, z: 1360, s: 38, rotY: -Math.PI / 2 + 0.20 },
        { type: 'twin',   x:  375, z: 2080, s: 36, rotY: -Math.PI / 2 - 0.18 },

        // Standalone jagged single peaks & distant pass backdrop
        { type: 'single', x: -330, z: -40,  s: 30, rotY: 0.6 },
        { type: 'single', x:  340, z: 100,  s: 32, rotY: -0.9 },
        { type: 'single', x: -420, z: 680,  s: 38, rotY: 1.4 },
        { type: 'single', x:  430, z: 820,  s: 38, rotY: -1.3 },
        { type: 'single', x: -350, z: 1480, s: 34, rotY: 0.4 },
        { type: 'single', x:  360, z: 1620, s: 34, rotY: -0.5 },
        { type: 'single', x: -240, z: 2380, s: 44, rotY: 0.35 },
        { type: 'single', x:  250, z: 2420, s: 46, rotY: -0.45 },
      ];

      let placed = 0;
      glbMountainConfigs.forEach((mc) => {
        const mesh = this._cloneMountainModel(mc.type, mc.s);
        if (mesh) {
          mesh.position.set(mc.x, 0, mc.z);
          mesh.rotation.y = mc.rotY;
          this.backgroundGroup.add(mesh);
          placed++;
        }
      });
      if (placed > 0) return;
    }

    const createLowPolyMountain = (radius, height, segments = 8) => {
      const geo = new THREE.ConeGeometry(radius, height, segments, 5, false);
      geo.translate(0, height / 2, 0);

      const pos = geo.attributes.position;
      const count = pos.count;
      const colors = new Float32Array(count * 3);

      const cValley = new THREE.Color(0x335c2b);
      const cRock = new THREE.Color(0x475569);
      const cSnow = new THREE.Color(0xffffff);

      for (let i = 0; i < count; i++) {
        const py = pos.getY(i);
        const hRatio = Math.max(0, Math.min(1, py / height));
        const color = new THREE.Color();

        if (hRatio < 0.22) {
          color.lerpColors(cValley, cRock, hRatio / 0.22);
        } else if (hRatio < 0.62) {
          color.copy(cRock);
        } else {
          const snowFactor = Math.min(1.0, (hRatio - 0.62) / 0.38);
          color.lerpColors(cRock, cSnow, snowFactor);
        }

        colors[i * 3]     = color.r;
        colors[i * 3 + 1] = color.g;
        colors[i * 3 + 2] = color.b;
      }

      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geo.computeVertexNormals();

      const mat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        flatShading: true,
        roughness: 0.88,
        metalness: 0.08,
      });

      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      return mesh;
    };

    const mountainConfigs = [
      // Outer towering snow-capped Alpine peaks (Left)
      { x: -560, z: -120, r: 170, h: 250, segs: 8 },
      { x: -620, z: 220,  r: 190, h: 290, segs: 9 },
      { x: -720, z: 560,  r: 230, h: 350, segs: 8 },
      { x: -540, z: 900,  r: 170, h: 260, segs: 7 },
      { x: -680, z: 1260, r: 220, h: 340, segs: 9 },
      { x: -600, z: 1660, r: 190, h: 300, segs: 8 },
      { x: -740, z: 2080, r: 240, h: 360, segs: 9 },

      // Outer towering snow-capped Alpine peaks (Right)
      { x:  560, z: -80,  r: 165, h: 240, segs: 8 },
      { x:  600, z: 290,  r: 185, h: 275, segs: 8 },
      { x:  720, z: 650,  r: 230, h: 350, segs: 9 },
      { x:  550, z: 1050, r: 165, h: 255, segs: 7 },
      { x:  700, z: 1450, r: 220, h: 335, segs: 8 },
      { x:  620, z: 1850, r: 195, h: 305, segs: 9 },
      { x:  740, z: 2250, r: 240, h: 365, segs: 8 },

      // Midground foothill ridges bridging valley meadows to high peaks
      { x: -270, z: 60,   r: 110, h: 95,  segs: 7 },
      { x: -320, z: 420,  r: 130, h: 120, segs: 8 },
      { x: -260, z: 780,  r: 105, h: 90,  segs: 7 },
      { x: -330, z: 1140, r: 135, h: 125, segs: 8 },
      { x: -280, z: 1520, r: 115, h: 105, segs: 7 },
      { x: -320, z: 1920, r: 130, h: 120, segs: 8 },

      { x:  270, z: 140,  r: 110, h: 95,  segs: 7 },
      { x:  325, z: 500,  r: 130, h: 120, segs: 8 },
      { x:  265, z: 860,  r: 105, h: 90,  segs: 7 },
      { x:  330, z: 1240, r: 135, h: 125, segs: 8 },
      { x:  280, z: 1620, r: 115, h: 105, segs: 7 },
      { x:  320, z: 2020, r: 130, h: 120, segs: 8 },
    ];

    mountainConfigs.forEach(m => {
      const mesh = createLowPolyMountain(m.r, m.h, m.segs);
      mesh.position.set(m.x, 0, m.z);
      this.backgroundGroup.add(mesh);
    });
  }

  // B. Redwood Forest Mountain Ridges
  _buildForestRidges() {
    if (this.redwoodModels && this.redwoodModels.forestRidge) {
      const glbRidges = [
        { x: -490, z: 120,  s: 19, rotY:  Math.PI / 2 - 0.10 },
        { x: -560, z: 760,  s: 23, rotY:  Math.PI / 2 + 0.08 },
        { x: -520, z: 1420, s: 21, rotY:  Math.PI / 2 - 0.06 },
        { x: -580, z: 2080, s: 24, rotY:  Math.PI / 2 + 0.10 },

        { x:  490, z: 260,  s: 19, rotY: -Math.PI / 2 + 0.09 },
        { x:  560, z: 920,  s: 23, rotY: -Math.PI / 2 - 0.08 },
        { x:  520, z: 1580, s: 21, rotY: -Math.PI / 2 + 0.07 },
        { x:  580, z: 2220, s: 24, rotY: -Math.PI / 2 - 0.10 },
      ];
      let placed = 0;
      glbRidges.forEach((rc) => {
        const mesh = this._cloneRedwoodModel('forestRidge', rc.s, { castShadow: false, receiveShadow: true });
        if (mesh) {
          mesh.position.set(rc.x, 0, rc.z);
          mesh.rotation.y = rc.rotY;
          this.backgroundGroup.add(mesh);
          placed++;
        }
      });
      if (placed > 0) return;
    }

    const matRidgeDark = new THREE.MeshStandardMaterial({
      color: 0x0f2b1d,
      roughness: 0.95,
      flatShading: true,
    });
    const matRidgeMid = new THREE.MeshStandardMaterial({
      color: 0x16422e,
      roughness: 0.9,
      flatShading: true,
    });

    const createRidgeCone = (r, h, mat) => {
      const geo = new THREE.ConeGeometry(r, h, 7, 3);
      geo.translate(0, h / 2, 0);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      return mesh;
    };

    const ridgeConfigs = [
      { x: -480, z: 180, r: 140, h: 210, mat: matRidgeMid },
      { x: -620, z: 450, r: 190, h: 280, mat: matRidgeDark },
      { x: -440, z: 750, r: 130, h: 190, mat: matRidgeMid },
      { x: -580, z: 1100, r: 180, h: 270, mat: matRidgeDark },
      { x: -520, z: 1500, r: 160, h: 240, mat: matRidgeMid },
      { x: -650, z: 1900, r: 200, h: 300, mat: matRidgeDark },

      { x:  480, z: 250, r: 140, h: 210, mat: matRidgeMid },
      { x:  620, z: 550, r: 190, h: 270, mat: matRidgeDark },
      { x:  460, z: 900, r: 130, h: 185, mat: matRidgeMid },
      { x:  600, z: 1250, r: 180, h: 260, mat: matRidgeDark },
      { x:  540, z: 1650, r: 160, h: 230, mat: matRidgeMid },
      { x:  680, z: 2050, r: 210, h: 310, mat: matRidgeDark },
    ];

    ridgeConfigs.forEach(rc => {
      const ridge = createRidgeCone(rc.r, rc.h, rc.mat);
      ridge.position.set(rc.x, 0, rc.z);
      this.backgroundGroup.add(ridge);
    });
  }

  // C. Realistic Night City Skyline (Uses city_skyline.glb via InstancedMesh + Procedural Fallback)
  _buildCyberSkyline() {
    if (!this.useProceduralNightCity && this.cityModels && this.cityModels.citySkyline) {
      // city_skyline.glb has windows on +Z/+X/-X only; rotate +Z inward toward the road & camera
      const skylineTransforms = [
        { pos: new THREE.Vector3(-390, 0, 160),  rotY:  Math.PI / 2 - 0.05, scale: new THREE.Vector3(5.6, 5.6, 5.6) },
        { pos: new THREE.Vector3(-460, 0, 580),  rotY:  Math.PI / 2 + 0.04, scale: new THREE.Vector3(6.4, 6.4, 6.4) },
        { pos: new THREE.Vector3(-410, 0, 1020), rotY:  Math.PI / 2 - 0.04, scale: new THREE.Vector3(6.0, 6.0, 6.0) },
        { pos: new THREE.Vector3(-470, 0, 1480), rotY:  Math.PI / 2 + 0.05, scale: new THREE.Vector3(6.6, 6.6, 6.6) },
        { pos: new THREE.Vector3(-420, 0, 1940), rotY:  Math.PI / 2 - 0.04, scale: new THREE.Vector3(6.2, 6.2, 6.2) },

        { pos: new THREE.Vector3( 390, 0, 260),  rotY: -Math.PI / 2 + 0.05, scale: new THREE.Vector3(5.7, 5.7, 5.7) },
        { pos: new THREE.Vector3( 465, 0, 700),  rotY: -Math.PI / 2 - 0.04, scale: new THREE.Vector3(6.5, 6.5, 6.5) },
        { pos: new THREE.Vector3( 415, 0, 1160), rotY: -Math.PI / 2 + 0.04, scale: new THREE.Vector3(5.9, 5.9, 5.9) },
        { pos: new THREE.Vector3( 475, 0, 1620), rotY: -Math.PI / 2 - 0.05, scale: new THREE.Vector3(6.6, 6.6, 6.6) },
        { pos: new THREE.Vector3( 420, 0, 2060), rotY: -Math.PI / 2 + 0.04, scale: new THREE.Vector3(6.2, 6.2, 6.2) },

        // Distant horizon skyline facing -Z toward oncoming player camera
        { pos: new THREE.Vector3(-175, 0, 2320), rotY: Math.PI - 0.12, scale: new THREE.Vector3(5.4, 5.4, 5.4) },
        { pos: new THREE.Vector3( 175, 0, 2360), rotY: Math.PI + 0.12, scale: new THREE.Vector3(5.6, 5.6, 5.6) },
      ];
      this._addInstancedGroup(this.backgroundGroup, this.cityModels.citySkyline, skylineTransforms, {
        castShadow: false,
        receiveShadow: true,
      });
      return;
    }

    this._buildCyberSkylineProcedural();
  }

  _buildCyberSkylineProcedural() {
    const matBuildingDark = new THREE.MeshStandardMaterial({
      color: 0x0a0d16,
      roughness: 0.6,
      metalness: 0.5,
      flatShading: true,
    });
    const matBuildingSlate = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.5,
      metalness: 0.6,
      flatShading: true,
    });

    const windowColors = [0x00f0ff, 0xff007f, 0xfacc15, 0x38bdf8, 0xa855f7];

    const createSkyscraper = (w, d, h, hasSpire = false) => {
      const tower = new THREE.Group();

      // Main tower body
      const bodyGeo = new THREE.BoxGeometry(w, h, d);
      const bodyMat = Math.random() > 0.5 ? matBuildingDark : matBuildingSlate;
      const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
      bodyMesh.position.set(0, h / 2, 0);
      bodyMesh.castShadow = true;
      bodyMesh.receiveShadow = true;
      tower.add(bodyMesh);

      // Glowing horizontal/vertical window accent strips
      const numBands = Math.floor(h / 24);
      for (let b = 1; b <= numBands; b++) {
        if (Math.random() < 0.7) {
          const bandColor = windowColors[Math.floor(Math.random() * windowColors.length)];
          const bandMat = new THREE.MeshBasicMaterial({ color: bandColor });
          const bandH = 1.2 + Math.random() * 2.0;
          const bandGeo = new THREE.BoxGeometry(w * 1.01, bandH, d * 1.01);
          const bandMesh = new THREE.Mesh(bandGeo, bandMat);
          bandMesh.position.set(0, b * 22, 0);
          tower.add(bandMesh);
        }
      }

      // Roof Spire with glowing red warning beacon
      if (hasSpire) {
        const spireH = 30 + Math.random() * 35;
        const spireGeo = new THREE.CylinderGeometry(0.5, 1.8, spireH, 6);
        const spireMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8 });
        const spire = new THREE.Mesh(spireGeo, spireMat);
        spire.position.set(0, h + spireH / 2, 0);
        tower.add(spire);

        const beacon = new THREE.Mesh(
          new THREE.SphereGeometry(1.8, 6, 6),
          new THREE.MeshBasicMaterial({ color: 0xef4444 })
        );
        beacon.position.set(0, h + spireH, 0);
        tower.add(beacon);
      }

      return tower;
    };

    // Flanking clusters of skyscrapers along left and right horizons
    const towerConfigs = [
      // Left side skyline
      { x: -380, z: 150,  w: 65, d: 70, h: 220, spire: true },
      { x: -480, z: 350,  w: 80, d: 90, h: 320, spire: false },
      { x: -340, z: 600,  w: 55, d: 60, h: 180, spire: true },
      { x: -440, z: 850,  w: 75, d: 80, h: 280, spire: true },
      { x: -360, z: 1150, w: 60, d: 65, h: 210, spire: false },
      { x: -490, z: 1450, w: 85, d: 95, h: 340, spire: true },
      { x: -370, z: 1750, w: 70, d: 75, h: 240, spire: false },
      { x: -460, z: 2050, w: 80, d: 85, h: 310, spire: true },

      // Right side skyline
      { x:  380, z: 220,  w: 70, d: 75, h: 230, spire: true },
      { x:  490, z: 450,  w: 85, d: 90, h: 330, spire: false },
      { x:  350, z: 720,  w: 60, d: 65, h: 190, spire: true },
      { x:  460, z: 980,  w: 75, d: 85, h: 290, spire: true },
      { x:  370, z: 1280, w: 65, d: 70, h: 220, spire: false },
      { x:  480, z: 1580, w: 90, d: 95, h: 350, spire: true },
      { x:  360, z: 1880, w: 65, d: 70, h: 230, spire: false },
      { x:  470, z: 2180, w: 80, d: 85, h: 300, spire: true },
    ];

    towerConfigs.forEach(tc => {
      const bldg = createSkyscraper(tc.w, tc.d, tc.h, tc.spire);
      bldg.position.set(tc.x, 0, tc.z);
      this.backgroundGroup.add(bldg);
    });
  }

  // -------------------------------------------------------------------------
  // 3.5 Shared Scenery Materials & Unit Geometries
  // -------------------------------------------------------------------------
  _initSharedAssets() {
    // Bark & Ground Detail Materials
    this.matTrunk = new THREE.MeshStandardMaterial({ color: 0x4b2e1b, roughness: 0.95, flatShading: true });
    this.matBirchTrunk = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.9, flatShading: true });
    this.matCedarTrunk = new THREE.MeshStandardMaterial({ color: 0x5c2c18, roughness: 0.94, flatShading: true });

    // Rich Foliage Palette (Alpine, Spruce, Birch, Autumn, Cypress, Deep Forest)
    this.matFoliage1 = new THREE.MeshStandardMaterial({ color: 0x26633c, roughness: 0.85, flatShading: true });
    this.matFoliage2 = new THREE.MeshStandardMaterial({ color: 0x337a49, roughness: 0.85, flatShading: true });
    this.matSpruceDark = new THREE.MeshStandardMaterial({ color: 0x1b4d32, roughness: 0.88, flatShading: true });
    this.matCypressGreen = new THREE.MeshStandardMaterial({ color: 0x22543d, roughness: 0.86, flatShading: true });
    this.matMeadowCanopy1 = new THREE.MeshStandardMaterial({ color: 0x458b43, roughness: 0.85, flatShading: true });
    this.matMeadowCanopy2 = new THREE.MeshStandardMaterial({ color: 0x62a34c, roughness: 0.84, flatShading: true });
    this.matAutumnGold = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.84, flatShading: true });
    this.matAutumnAmber = new THREE.MeshStandardMaterial({ color: 0xc2591b, roughness: 0.86, flatShading: true });

    this.matHillAlpine = new THREE.MeshStandardMaterial({ color: 0x4d7e49, roughness: 0.96, flatShading: true });
    this.matHillForest = new THREE.MeshStandardMaterial({ color: 0x163824, roughness: 0.96, flatShading: true });
    this.matGuardrailSteel = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.42, metalness: 0.6, flatShading: true });
    this.matSignGreen = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.5, flatShading: true });
    this.matSignWhite = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    this.matAmber = new THREE.MeshBasicMaterial({ color: 0xf59e0b });

    this.matFoliageForest1 = new THREE.MeshStandardMaterial({ color: 0x0f3923, roughness: 0.90, flatShading: true });
    this.matFoliageForest2 = new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.88, flatShading: true });
    this.matMossCanopy = new THREE.MeshStandardMaterial({ color: 0x2d6a4f, roughness: 0.86, flatShading: true });
    this.matFern = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.8, flatShading: true });
    this.matLog = new THREE.MeshStandardMaterial({ color: 0x3f2817, roughness: 0.92, flatShading: true });
    this.matRock = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9, flatShading: true });
    this.matMossRock = new THREE.MeshStandardMaterial({ color: 0x334a36, roughness: 0.9, flatShading: true });
    this.matPole = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4, metalness: 0.6 });
    this.matReflector = new THREE.MeshBasicMaterial({ color: 0xef4444 });

    // Cyber Scenery Materials
    this.matNeonCyan = new THREE.MeshBasicMaterial({ color: 0x00f0ff });
    this.matNeonMagenta = new THREE.MeshBasicMaterial({ color: 0xff007f });
    this.matCyberBarrier = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6, metalness: 0.5 });
    this.matCyberPole = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3, metalness: 0.8 });

    // Cloud Materials (Low-Poly Flat-Shaded per Map Atmosphere)
    this.matCloudDay = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xdbeafe,
      emissiveIntensity: 0.32,
      roughness: 0.95,
      flatShading: true,
    });
    this.matCloudDayShade = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      emissive: 0xbfdbfe,
      emissiveIntensity: 0.22,
      roughness: 0.96,
      flatShading: true,
    });
    this.matCloudForest = new THREE.MeshStandardMaterial({
      color: 0xe2f5ea,
      emissive: 0x99e2b4,
      emissiveIntensity: 0.24,
      roughness: 0.95,
      flatShading: true,
    });
    this.matCloudForestShade = new THREE.MeshStandardMaterial({
      color: 0xb7e4c7,
      emissive: 0x52b788,
      emissiveIntensity: 0.16,
      roughness: 0.96,
      flatShading: true,
    });
    this.matCloudNight = new THREE.MeshStandardMaterial({
      color: 0x1e1b4b,
      emissive: 0x312e81,
      emissiveIntensity: 0.26,
      roughness: 0.9,
      flatShading: true,
    });
    this.matCloudNightRim = new THREE.MeshStandardMaterial({
      color: 0x2e1065,
      emissive: 0x581c87,
      emissiveIntensity: 0.22,
      roughness: 0.9,
      flatShading: true,
    });

    // Realistic Night City Road Paint & Additive Sodium Light Pool Material
    this.matYellowEdgeLine = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      polygonOffset: true,
      polygonOffsetFactor: -3.0,
      polygonOffsetUnits: -6.0,
    });

    let lightPoolTex = null;
    if (typeof document !== 'undefined') {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 128;
      const ctx = c.getContext('2d');
      const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      // Bell-shaped falloff, so the light has no visible edge.
      for (let i = 0; i <= 10; i++) {
        const r = i / 10;
        grad.addColorStop(r, `rgba(255, 255, 255, ${((Math.exp(-4 * r * r) - Math.exp(-4)) / (1 - Math.exp(-4))).toFixed(3)})`);
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 128, 128);
      lightPoolTex = new THREE.CanvasTexture(c);
      lightPoolTex.colorSpace = THREE.SRGBColorSpace;
      lightPoolTex.userData.isShared = true;
    }
    this.softGlowTexture = lightPoolTex;
    this.matLightPool = new THREE.MeshBasicMaterial({
      color: 0xffc08a,
      map: lightPoolTex,
      transparent: true,
      opacity: 0.2,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -4,
    });
    // Coloured sign light on the damp road; each copy has its own colour.
    this.matSignReflection = this.matLightPool.clone();
    this.matSignReflection.color.setHex(0xffffff);
    this.matSignReflection.opacity = 0.34;
    this.matPavement = new THREE.MeshStandardMaterial({ color: 0x3a3d57, roughness: 0.85 });
    this.matStreet = new THREE.MeshBasicMaterial({ map: this._createStreetTexture(), color: 0xffffff });
    this.matStreet.color.setScalar(1.25);
    this.geoStreetBlocks = STREET_BLOCKS.map((block) => this._createStreetGeometry(block));

    // Shared Unit Geometries for zero-allocation chunk recycling & sky clouds
    this.geoUnitCylinder6 = new THREE.CylinderGeometry(0.75, 1.0, 1.0, 6);
    this.geoUnitCylinder8 = new THREE.CylinderGeometry(0.65, 1.25, 1.0, 8);
    this.geoUnitCone6 = new THREE.ConeGeometry(1.0, 1.0, 6);
    this.geoUnitCone7 = new THREE.ConeGeometry(1.0, 1.0, 7);
    this.geoUnitCone8 = new THREE.ConeGeometry(1.0, 1.0, 8);
    this.geoUnitIco0 = new THREE.IcosahedronGeometry(1.0, 0);
    this.geoUnitDodeca0 = new THREE.DodecahedronGeometry(1.0, 0);
    this.geoUnitBox = new THREE.BoxGeometry(1.0, 1.0, 1.0);
    this.geoUnitPlane = new THREE.PlaneGeometry(1.0, 1.0);

    this.sharedMaterials = new Set([
      this.matAsphalt,
      this.matWhiteLine,
      this.matEdgeLine,
      this.matShoulder,
      this.matTrunk,
      this.matBirchTrunk,
      this.matCedarTrunk,
      this.matFoliage1,
      this.matFoliage2,
      this.matSpruceDark,
      this.matCypressGreen,
      this.matMeadowCanopy1,
      this.matMeadowCanopy2,
      this.matAutumnGold,
      this.matAutumnAmber,
      this.matHillAlpine,
      this.matHillForest,
      this.matGuardrailSteel,
      this.matSignGreen,
      this.matSignWhite,
      this.matAmber,
      this.matFoliageForest1,
      this.matFoliageForest2,
      this.matMossCanopy,
      this.matFern,
      this.matLog,
      this.matRock,
      this.matMossRock,
      this.matPole,
      this.matReflector,
      this.matNeonCyan,
      this.matNeonMagenta,
      this.matCyberBarrier,
      this.matCyberPole,
      this.matCloudDay,
      this.matCloudDayShade,
      this.matCloudForest,
      this.matCloudForestShade,
      this.matCloudNight,
      this.matCloudNightRim,
      this.matYellowEdgeLine,
      this.matLightPool,
      this.matSignReflection,
      this.matPavement,
      this.matStreet,
    ]);
    this.sharedMaterials.forEach(mat => { mat.userData.isShared = true; });
  }

  _makeSharedMesh(geo, mat, { castShadow = true, receiveShadow = true } = {}) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    mesh.userData.usesSharedGeometry = true;
    return mesh;
  }

  // -------------------------------------------------------------------------
  // 5. Straight Road Chunks Setup
  // -------------------------------------------------------------------------
  _setupChunks() {
    this.chunks = [];

    for (let i = 0; i < NUM_CHUNKS; i++) {
      const chunkZ = (i - 2) * CHUNK_LENGTH;
      const chunkGroup = this._createChunkMesh();
      chunkGroup.position.set(0, 0, chunkZ);
      this._populateScenery(chunkGroup, i);
      this.scene.add(chunkGroup);
      this.chunks.push({ group: chunkGroup, zIndex: i });
    }
  }

  _setupStartingGrid() {
    this.startingGridGroup = new THREE.Group();
    const boxW = LANE_WIDTH - 1.1;
    const boxLen = 4.6;
    const barThick = 0.22;
    const gridMat = this.matWhiteLine;

    LANE_CENTERS.forEach((cx) => {
      // Front starting line bar
      const front = this._makeSharedMesh(this.geoUnitPlane, gridMat, { castShadow: false, receiveShadow: false });
      front.rotation.x = -Math.PI / 2;
      front.scale.set(boxW, barThick, 1);
      front.position.set(cx, 0.034, 2.8);
      this.startingGridGroup.add(front);

      // Left & right grid bracket legs
      [-boxW / 2 + barThick / 2, boxW / 2 - barThick / 2].forEach((ox) => {
        const leg = this._makeSharedMesh(this.geoUnitPlane, gridMat, { castShadow: false, receiveShadow: false });
        leg.rotation.x = -Math.PI / 2;
        leg.scale.set(barThick, boxLen * 0.45, 1);
        leg.position.set(cx + ox, 0.034, 2.8 - boxLen * 0.225);
        this.startingGridGroup.add(leg);
      });
    });

    // Supports stay outside the driving lanes and the sign faces incoming cars.
    const frame = new THREE.MeshStandardMaterial({ color: 0x263548, roughness: 0.65 });
    const addBox = (size, position) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), frame);
      mesh.position.set(...position);
      this.startingGridGroup.add(mesh);
    };
    for (const x of [ROAD_LEFT_X - 0.85, ROAD_RIGHT_X + 0.85]) {
      addBox([0.7, 8.5, 0.9], [x, 4.25, 7]);
    }
    addBox([ROAD_WIDTH + 2.4, 2.1, 0.8], [ROAD_CENTER_X, 7.5, 7]);
    const texture = this._createFinishBannerTexture('START');
    if (texture) {
      const material = new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide });
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(8, 1.85), material);
      sign.position.set(ROAD_CENTER_X, 7.5, 6.58);
      sign.rotation.y = Math.PI;
      this.startingGridGroup.add(sign);
    }
    this.scene.add(this.startingGridGroup);
  }

  _createChunkMesh() {
    const group = new THREE.Group();

    // 1. Asphalt Road Surface (22.0m wide highway centered at ROAD_CENTER_X = +2.4, flush at y = 0.02)
    const roadGeo = new THREE.PlaneGeometry(ROAD_WIDTH, CHUNK_LENGTH);
    const roadMesh = new THREE.Mesh(roadGeo, this.matAsphalt);
    roadMesh.rotation.x = -Math.PI / 2;
    roadMesh.position.set(ROAD_CENTER_X, 0.02, CHUNK_LENGTH / 2);
    roadMesh.receiveShadow = true;
    group.add(roadMesh);

    // 2. Paved Road Shoulders (1.4m outside both road edges)
    const shoulderGeo = new THREE.PlaneGeometry(ROAD_SHOULDER_WIDTH, CHUNK_LENGTH);
    [ROAD_LEFT_X - ROAD_SHOULDER_WIDTH / 2, ROAD_RIGHT_X + ROAD_SHOULDER_WIDTH / 2].forEach((x) => {
      const sMesh = new THREE.Mesh(shoulderGeo, this.matShoulder);
      sMesh.rotation.x = -Math.PI / 2;
      sMesh.position.set(x, 0.023, CHUNK_LENGTH / 2);
      sMesh.receiveShadow = true;
      group.add(sMesh);
    });

    // 3. Solid Outer Lane Boundary Lines (exact edges of Lanes 0 and 3)
    // White on Alpine/Forest, yellow on Night City (controlled via this.matEdgeLine)
    const edgeLineGeo = new THREE.PlaneGeometry(0.24, CHUNK_LENGTH);
    [ROAD_INNER_LEFT, ROAD_INNER_RIGHT].forEach((x) => {
      const edgeLine = new THREE.Mesh(edgeLineGeo, this.matEdgeLine);
      edgeLine.rotation.x = -Math.PI / 2;
      edgeLine.position.set(x, 0.032, CHUNK_LENGTH / 2);
      group.add(edgeLine);
    });

    // 4. Crisp Dashed Dividers Separating All 4 Equal 4.8m Lanes ([-2.4, +2.4, +7.2])
    const dashLength = 4.2;
    const dashSpacing = 9.0;
    const numDashes = Math.floor(CHUNK_LENGTH / dashSpacing);
    const dashGeo = new THREE.PlaneGeometry(0.22, dashLength);

    LANE_DIVIDERS.forEach((divX) => {
      for (let d = 0; d < numDashes; d++) {
        const dashMesh = new THREE.Mesh(dashGeo, this.matWhiteLine);
        dashMesh.rotation.x = -Math.PI / 2;
        dashMesh.position.set(divX, 0.032, d * dashSpacing + dashLength / 2 + 1.5);
        group.add(dashMesh);
      }
    });

    return group;
  }

  // -------------------------------------------------------------------------
  // Scenery Population Dispatcher
  // -------------------------------------------------------------------------
  _populateScenery(chunkGroup, zIndex) {
    const existing = chunkGroup.getObjectByName('scenery');
    if (existing) {
      chunkGroup.remove(existing);
      disposeObjectResources(existing, {
        disposeGeometry: true,
        disposeMaterial: true,
        sharedMaterials: this.sharedMaterials,
      });
    }

    const scenery = new THREE.Group();
    scenery.name = 'scenery';

    if (this.currentMapId === 'forest') {
      this._populateSceneryForest(scenery, chunkGroup, zIndex);
    } else if (this.currentMapId === 'nightcity') {
      this._populateSceneryCity(scenery, chunkGroup, zIndex);
    } else {
      this._populateSceneryAlpine(scenery, chunkGroup, zIndex);
    }

    chunkGroup.add(scenery);
  }

  // -------------------------------------------------------------------------
  // Map 1 Scenery: Alpine Valley (Default)
  // -------------------------------------------------------------------------
  _populateSceneryAlpine(scenery, chunkGroup, zIndex) {
    const seed = Math.abs(zIndex * 49297 + 104729);
    const pseudoRand = (n) => {
      const x = Math.sin(seed + n * 91.3) * 10000;
      return x - Math.floor(x);
    };

    // Helper: pick left or right world X cleanly outside the 22m road [-8.6, +13.4]
    const sideOffsetX = (side, dist) => (side < 0 ? ROAD_LEFT_X - dist : ROAD_RIGHT_X + dist);

    // A. Continuous Highway Steel W-Beam Guardrails & Reflector Posts
    [ROAD_LEFT_X - 0.65, ROAD_RIGHT_X + 0.65].forEach((xPos) => {
      const rail = this._makeSharedMesh(this.geoUnitBox, this.matGuardrailSteel);
      rail.scale.set(0.14, 0.24, CHUNK_LENGTH);
      rail.position.set(xPos, 0.56, CHUNK_LENGTH / 2);
      scenery.add(rail);

      for (let zPos = 5.0; zPos < CHUNK_LENGTH; zPos += 10.0) {
        const post = this._makeSharedMesh(this.geoUnitBox, this.matPole, { castShadow: true, receiveShadow: false });
        post.scale.set(0.12, 0.72, 0.12);
        post.position.set(xPos, 0.36, zPos);
        scenery.add(post);

        if (Math.round(zPos) % 20 === 5) {
          const isRight = xPos > ROAD_CENTER_X;
          const refMat = isRight ? this.matReflector : this.matAmber;
          const refMesh = this._makeSharedMesh(this.geoUnitBox, refMat, { castShadow: false, receiveShadow: false });
          refMesh.scale.set(0.16, 0.12, 0.08);
          refMesh.position.set(xPos + (isRight ? -0.04 : 0.04), 0.72, zPos);
          scenery.add(refMesh);
        }
      }
    });

    // B. 56 Varied Clustered Alpine Trees across 3 Depth Bands (5 Distinct Tree Varieties)
    const groveCenters = [8, 34, 62, 86];
    for (let t = 0; t < 56; t++) {
      const side = t % 2 === 0 ? -1 : 1;
      const band = t < 22 ? 0 : t < 42 ? 1 : 2;
      const groveBase = groveCenters[Math.floor(pseudoRand(t * 5 + 1) * groveCenters.length)];
      const z = (groveBase + (pseudoRand(t * 5 + 2) - 0.5) * 26.0 + CHUNK_LENGTH) % CHUNK_LENGTH;

      let x;
      let scale;
      if (band === 0) {
        // Near roadside grove band
        x = sideOffsetX(side, 3.0 + pseudoRand(t * 5 + 3) * 16.0);
        scale = 0.85 + pseudoRand(t * 5 + 4) * 0.65;
      } else if (band === 1) {
        // Midground woodland band
        x = sideOffsetX(side, 20.0 + pseudoRand(t * 5 + 3) * 38.0);
        scale = 1.15 + pseudoRand(t * 5 + 4) * 0.85;
      } else {
        // Deep valley treeline band
        x = sideOffsetX(side, 60.0 + pseudoRand(t * 5 + 3) * 65.0);
        scale = 1.55 + pseudoRand(t * 5 + 4) * 1.1;
      }

      const absZ = chunkGroup.position.z + z;
      if (Math.abs(absZ - FINISH_LINE_Z) < 32 && Math.abs(x - ROAD_CENTER_X) < 26) continue;

      const roll = pseudoRand(t * 5 + 9);
      let tree;
      if (roll < 0.25) {
        tree = this._cloneTreeModel('pine', scale * 1.85) || this._createLowPolyPineTree(scale);
      } else if (roll < 0.48) {
        tree = this._cloneTreeModel('firTall', scale * 1.9) || this._createTallSpruceTree(scale * 1.05);
      } else if (roll < 0.64) {
        tree = this._cloneTreeModel('round', scale * 1.75) || this._createBroadleafTree(scale * 0.95, 'meadow');
      } else if (roll < 0.78) {
        tree = this._cloneTreeModel('birch', scale * 1.75) || this._createAlpineBirchTree(scale * 0.95, false);
      } else if (roll < 0.89) {
        tree = this._cloneTreeModel('autumn', scale * 1.75) || this._createLarchTree(scale, true);
      } else if (roll < 0.96) {
        tree = this._cloneTreeModel('blossom', scale * 1.7) || this._createBroadleafTree(scale * 0.9, 'amber');
      } else {
        tree = this._cloneTreeModel('dead', scale * 1.6) || this._createLarchTree(scale, false);
      }

      tree.position.set(x, 0, z);
      tree.rotation.y = pseudoRand(t * 7 + 11) * Math.PI * 2;
      scenery.add(tree);
    }

    // C. 16 Meadow Shrubs & Berry Bushes along Roadside Clearings
    for (let s = 0; s < 16; s++) {
      const side = s % 2 === 0 ? -1 : 1;
      const x = sideOffsetX(side, 2.4 + pseudoRand(s * 6 + 120) * 22.0);
      const z = pseudoRand(s * 6 + 121) * CHUNK_LENGTH;
      const bushScale = 0.6 + pseudoRand(s * 6 + 122) * 0.75;

      const absZ = chunkGroup.position.z + z;
      if (Math.abs(absZ - FINISH_LINE_Z) < 32 && Math.abs(x - ROAD_CENTER_X) < 26) continue;

      let bushGroup = this._cloneTreeModel('bush', bushScale * 1.45);
      if (!bushGroup) {
        bushGroup = new THREE.Group();
        const mat = s % 3 === 0 ? this.matMeadowCanopy1 : (s % 3 === 1 ? this.matMeadowCanopy2 : this.matFoliage2);
        const puff1 = this._makeSharedMesh(this.geoUnitIco0, mat);
        puff1.scale.set(bushScale * 1.15, bushScale * 0.75, bushScale);
        puff1.position.set(0, bushScale * 0.45, 0);
        bushGroup.add(puff1);

        const puff2 = this._makeSharedMesh(this.geoUnitIco0, this.matFoliage1);
        puff2.scale.set(bushScale * 0.78, bushScale * 0.6, bushScale * 0.78);
        puff2.position.set(bushScale * 0.55, bushScale * 0.35, bushScale * 0.25);
        bushGroup.add(puff2);
      }

      bushGroup.position.set(x, 0, z);
      bushGroup.rotation.y = pseudoRand(s * 6 + 123) * Math.PI * 2;
      scenery.add(bushGroup);
    }

    // D. 8 Clustered Granite Boulders
    for (let r = 0; r < 8; r++) {
      const side = pseudoRand(r * 4 + 50) > 0.5 ? 1 : -1;
      const x = sideOffsetX(side, 3.2 + pseudoRand(r * 4 + 51) * 28.0);
      const z = pseudoRand(r * 4 + 52) * CHUNK_LENGTH;
      const rockScale = 0.65 + pseudoRand(r * 4 + 53) * 1.15;

      const absZ = chunkGroup.position.z + z;
      if (Math.abs(absZ - FINISH_LINE_Z) < 32 && Math.abs(x - ROAD_CENTER_X) < 26) continue;

      const rock = this._makeSharedMesh(this.geoUnitDodeca0, this.matRock);
      rock.scale.set(rockScale * 1.15, rockScale * 0.85, rockScale);
      rock.position.set(x, rockScale * 0.35, z);
      rock.rotation.set(pseudoRand(r * 2), pseudoRand(r * 3), pseudoRand(r * 4));
      scenery.add(rock);
    }

    // E. 4 Sculpted Rolling Meadow Hills (Midground Framing)
    for (let h = 0; h < 4; h++) {
      const side = h % 2 === 0 ? -1 : 1;
      const x = side * (72.0 + pseudoRand(h * 5 + 210) * 68.0);
      const z = 12.0 + h * 24.0 + pseudoRand(h * 5 + 211) * 10.0;
      const hillW = 26.0 + pseudoRand(h * 5 + 212) * 18.0;
      const hillH = 8.0 + pseudoRand(h * 5 + 213) * 12.0;
      const hillD = 28.0 + pseudoRand(h * 5 + 214) * 16.0;

      const hill = this._makeSharedMesh(this.geoUnitCone7, this.matHillAlpine, { castShadow: false, receiveShadow: true });
      hill.scale.set(hillW, hillH, hillD);
      hill.position.set(x, hillH * 0.35, z);
      hill.rotation.y = pseudoRand(h * 7 + 215) * Math.PI;
      scenery.add(hill);
    }

    // F. Alpine Highway Overhead Sign Gantry Every 4th Chunk
    if (zIndex % 4 === 0) {
      const gantryZ = 50.0;
      const absZ = chunkGroup.position.z + gantryZ;
      if (Math.abs(absZ - FINISH_LINE_Z) > 35) {
        scenery.add(this._createAlpineSignGantry(gantryZ));
      }
    }
  }

  // -------------------------------------------------------------------------
  // Map 2 Scenery: Redwood Forest (Dense Rainy Canopy)
  // -------------------------------------------------------------------------
  _populateSceneryForest(scenery, chunkGroup, zIndex) {
    const seed = Math.abs(zIndex * 54321 + 98765);
    const pseudoRand = (n) => {
      const x = Math.sin(seed + n * 83.7) * 10000;
      return x - Math.floor(x);
    };

    // Helper: pick left or right world X cleanly outside the 22m road [-8.6, +13.4]
    const sideOffsetX = (side, dist) => (side < 0 ? ROAD_LEFT_X - dist : ROAD_RIGHT_X + dist);

    // A. Rustic Timber Guardrails & Milepost Markers Along Both Shoulders
    const hasGlbGuardrail = Boolean(this.redwoodModels && this.redwoodModels.guardrail);

    [ROAD_LEFT_X - 0.58, ROAD_RIGHT_X + 0.58].forEach((sideX) => {
      const isRight = sideX > ROAD_CENTER_X;
      if (hasGlbGuardrail) {
        // 24 segments of 4.20m tiled cleanly across 100m chunk
        for (let i = 0; i < 24; i++) {
          const seg = this._cloneRedwoodModel('guardrail', 1.0, { castShadow: true, receiveShadow: true });
          seg.rotation.y = isRight ? -Math.PI / 2 : Math.PI / 2;
          seg.position.set(sideX, 0, i * (CHUNK_LENGTH / 24) + (CHUNK_LENGTH / 48));
          scenery.add(seg);
        }
      } else {
        const beam = this._makeSharedMesh(this.geoUnitBox, this.matTrunk);
        beam.scale.set(0.22, 0.28, CHUNK_LENGTH);
        beam.position.set(sideX, 0.65, CHUNK_LENGTH / 2);
        scenery.add(beam);

        for (let pz = 5; pz < CHUNK_LENGTH; pz += 10) {
          const post = this._makeSharedMesh(this.geoUnitCylinder6, this.matTrunk, { castShadow: true, receiveShadow: false });
          post.scale.set(0.14, 0.85, 0.14);
          post.position.set(sideX, 0.425, pz);
          scenery.add(post);
        }
      }

      // Mileposts every 50m
      [25, 75].forEach((mz) => {
        const absZ = chunkGroup.position.z + mz;
        if (Math.abs(absZ - FINISH_LINE_Z) < 22) return;

        if (this.redwoodModels && this.redwoodModels.milepost) {
          const mp = this._cloneRedwoodModel('milepost', 1.15);
          mp.position.set(sideX + (isRight ? 0.55 : -0.55), 0, mz);
          mp.rotation.y = isRight ? -Math.PI / 2 : Math.PI / 2;
          scenery.add(mp);
        } else {
          const cap = this._makeSharedMesh(this.geoUnitBox, this.matAmber, { castShadow: false, receiveShadow: false });
          cap.scale.set(0.16, 0.14, 0.16);
          cap.position.set(sideX, 0.92, mz);
          scenery.add(cap);
        }
      });
    });

    // B. 72 Dense Towering Redwoods, Fir Spires, Pines & Understory Trees
    for (let t = 0; t < 72; t++) {
      const side = t % 2 === 0 ? -1 : 1;
      const band = t < 32 ? 0 : t < 54 ? 1 : 2;
      const z = pseudoRand(t * 5 + 2) * CHUNK_LENGTH;
      let x;
      let scale;

      if (band === 0) {
        x = sideOffsetX(side, 2.6 + pseudoRand(t * 5 + 1) * 17.0);
        scale = 0.95 + pseudoRand(t * 7) * 0.7;
      } else if (band === 1) {
        x = sideOffsetX(side, 20.0 + pseudoRand(t * 5 + 1) * 38.0);
        scale = 1.25 + pseudoRand(t * 7) * 0.85;
      } else {
        x = sideOffsetX(side, 60.0 + pseudoRand(t * 5 + 1) * 60.0);
        scale = 1.65 + pseudoRand(t * 7) * 1.0;
      }

      const absZ = chunkGroup.position.z + z;
      if (Math.abs(absZ - FINISH_LINE_Z) < 32 && Math.abs(x - ROAD_CENTER_X) < 26) continue;

      const roll = pseudoRand(t * 5 + 3);
      let tree;
      if (roll > 0.44) {
        // Iconic Towering Giant Redwoods (~56% of canopy)
        tree = this._cloneRedwoodModel('giantRedwood', scale * 1.2)
          || this._createGiantRedwood(Math.max(1.3, scale * 1.25));
      } else if (roll > 0.24) {
        tree = this._cloneTreeModel('firTall', scale * 2.2) || this._createOldGrowthCedar(scale * 1.15);
      } else if (roll > 0.11) {
        tree = this._cloneTreeModel('pine', scale * 2.05) || this._createForestPineTree(scale);
      } else if (roll > 0.04) {
        tree = this._cloneTreeModel('round', scale * 1.8) || this._createBroadleafTree(scale * 0.9, 'moss');
      } else {
        tree = this._cloneTreeModel('dead', scale * 1.85) || this._createTallSpruceTree(scale * 1.1);
      }

      tree.position.set(x, 0, z);
      tree.rotation.y = pseudoRand(t * 7 + 13) * Math.PI * 2;
      scenery.add(tree);
    }

    // C. Lush Rainy Undergrowth: 28 Fern Clusters + 12 Shrubs
    for (let f = 0; f < 28; f++) {
      const side = f % 2 === 0 ? -1 : 1;
      const x = sideOffsetX(side, 1.8 + pseudoRand(f * 3 + 101) * 30.0);
      const z = pseudoRand(f * 3 + 102) * CHUNK_LENGTH;
      const absZ = chunkGroup.position.z + z;
      if (Math.abs(absZ - FINISH_LINE_Z) < 26 && Math.abs(x - ROAD_CENTER_X) < 24) continue;

      const fernScale = 0.75 + pseudoRand(f * 3 + 103) * 0.85;
      const fern = this._cloneRedwoodModel('fern', fernScale) || this._createLowPolyFern(fernScale);
      fern.position.set(x, 0, z);
      fern.rotation.y = pseudoRand(f * 3 + 104) * Math.PI * 2;
      scenery.add(fern);
    }

    for (let b = 0; b < 12; b++) {
      const side = b % 2 === 0 ? -1 : 1;
      const x = sideOffsetX(side, 2.2 + pseudoRand(b * 4 + 160) * 26.0);
      const z = pseudoRand(b * 4 + 161) * CHUNK_LENGTH;
      const absZ = chunkGroup.position.z + z;
      if (Math.abs(absZ - FINISH_LINE_Z) < 26 && Math.abs(x - ROAD_CENTER_X) < 24) continue;

      const bushScale = 0.75 + pseudoRand(b * 4 + 162) * 0.8;
      const bush = this._cloneTreeModel('bush', bushScale * 1.5) || this._createLowPolyFern(bushScale);
      bush.position.set(x, 0, z);
      bush.rotation.y = pseudoRand(b * 4 + 163) * Math.PI * 2;
      scenery.add(bush);
    }

    // D. Fallen Mossy Logs (6 Logs Per Chunk)
    for (let l = 0; l < 6; l++) {
      const side = pseudoRand(l * 4 + 200) > 0.5 ? 1 : -1;
      const x = sideOffsetX(side, 3.2 + pseudoRand(l * 4 + 201) * 24.0);
      const z = pseudoRand(l * 4 + 202) * CHUNK_LENGTH;
      const absZ = chunkGroup.position.z + z;
      if (Math.abs(absZ - FINISH_LINE_Z) < 28 && Math.abs(x - ROAD_CENTER_X) < 24) continue;

      if (this.redwoodModels && this.redwoodModels.fallenLog) {
        const logScale = 1.1 + pseudoRand(l * 4 + 203) * 0.75;
        const logObj = this._cloneRedwoodModel('fallenLog', logScale);
        logObj.position.set(x, 0, z);
        logObj.rotation.y = pseudoRand(l * 4 + 205) * Math.PI;
        scenery.add(logObj);
      } else {
        const logH = 3.5 + pseudoRand(l * 4 + 203) * 4.0;
        const logR = 0.35 + pseudoRand(l * 4 + 204) * 0.25;
        const logMesh = this._makeSharedMesh(this.geoUnitCylinder6, this.matLog);
        logMesh.scale.set(logR, logH, logR);
        logMesh.rotation.z = Math.PI / 2;
        logMesh.rotation.y = pseudoRand(l * 4 + 205) * Math.PI;
        logMesh.position.set(x, logR * 0.8, z);
        scenery.add(logMesh);
      }
    }

    // E. 10 Moss-Covered River Boulders
    for (let r = 0; r < 10; r++) {
      const side = pseudoRand(r * 4 + 300) > 0.5 ? 1 : -1;
      const x = sideOffsetX(side, 2.6 + pseudoRand(r * 4 + 301) * 28.0);
      const z = pseudoRand(r * 4 + 302) * CHUNK_LENGTH;
      const absZ = chunkGroup.position.z + z;
      if (Math.abs(absZ - FINISH_LINE_Z) < 28 && Math.abs(x - ROAD_CENTER_X) < 24) continue;

      const rockScale = 0.8 + pseudoRand(r * 4 + 303) * 1.15;
      if (this.redwoodModels && this.redwoodModels.mossyBoulder) {
        const boulder = this._cloneRedwoodModel('mossyBoulder', rockScale * 1.25);
        boulder.position.set(x, 0, z);
        boulder.rotation.y = pseudoRand(r * 3) * Math.PI * 2;
        scenery.add(boulder);
      } else {
        const rock = this._makeSharedMesh(this.geoUnitDodeca0, this.matMossRock);
        rock.scale.set(rockScale * 1.1, rockScale * 0.85, rockScale);
        rock.position.set(x, rockScale * 0.4, z);
        rock.rotation.set(pseudoRand(r * 2), pseudoRand(r * 3), pseudoRand(r * 4));
        scenery.add(rock);
      }
    }

    // F. 5 Rolling Deep-Forest Midground Hills
    for (let h = 0; h < 5; h++) {
      const side = h % 2 === 0 ? -1 : 1;
      const x = side * (60.0 + pseudoRand(h * 5 + 360) * 65.0);
      const z = 10.0 + h * 20.0 + pseudoRand(h * 5 + 361) * 8.0;

      if (this.redwoodModels && this.redwoodModels.forestHill) {
        const hillScale = 3.2 + pseudoRand(h * 5 + 362) * 2.4;
        const hill = this._cloneRedwoodModel('forestHill', hillScale, { castShadow: false, receiveShadow: true });
        hill.position.set(x, 0, z);
        hill.rotation.y = pseudoRand(h * 5 + 364) * Math.PI * 2;
        scenery.add(hill);
      } else {
        const hillW = 28.0 + pseudoRand(h * 5 + 362) * 18.0;
        const hillH = 10.0 + pseudoRand(h * 5 + 363) * 14.0;
        const hill = this._makeSharedMesh(this.geoUnitCone7, this.matHillForest, { castShadow: false, receiveShadow: true });
        hill.scale.set(hillW, hillH, hillW * 1.1);
        hill.position.set(x, hillH * 0.35, z);
        hill.rotation.y = pseudoRand(h * 5 + 364) * Math.PI;
        scenery.add(hill);
      }
    }
  }

  // -------------------------------------------------------------------------
  // Map 3 Scenery: Realistic Night City (Instanced GLBs + Neon Landmarks + Billboards)
  // -------------------------------------------------------------------------
  _populateSceneryCity(scenery, chunkGroup, zIndex) {
    // Lane cat's-eye reflectors along dividers & edges (yellow outer edge paint is handled by this.matEdgeLine)
    const reflectorMatCyan = this.matNeonCyan;
    const reflectorMatAmber = this.matAmber;
    const cyanBoxes = [];
    const amberBoxes = [];
    for (let zPos = 6.0; zPos < CHUNK_LENGTH; zPos += 12.0) {
      LANE_DIVIDERS.forEach((divX) => cyanBoxes.push([divX, 0.04, zPos, 0.14, 0.04, 0.28]));
      [ROAD_INNER_LEFT, ROAD_INNER_RIGHT].forEach((edgeX) => amberBoxes.push([edgeX, 0.04, zPos, 0.14, 0.04, 0.28]));
    }

    const hasRealisticGlbs = Boolean(
      !this.useProceduralNightCity
      && this.cityModels
      && this.cityModels.barrierYellow
      && this.cityModels.barrierWhite
      && this.cityModels.lampPost
      && this.cityModels.streetlamp
    );

    if (!hasRealisticGlbs) {
      this._addInstancedBoxes(scenery, this.geoUnitBox, reflectorMatCyan, cyanBoxes);
      this._addInstancedBoxes(scenery, this.geoUnitBox, reflectorMatAmber, amberBoxes);
      this._populateSceneryCityProcedural(scenery, chunkGroup, zIndex);
      return;
    }

    const seed = Math.abs(zIndex * 67891 + 43210);
    const pseudoRand = (n) => {
      const x = Math.sin(seed + n * 71.9) * 10000;
      return x - Math.floor(x);
    };
    const sideOffsetX = (side, dist) => (side < 0 ? ROAD_LEFT_X - dist : ROAD_RIGHT_X + dist);

    const unitScale = new THREE.Vector3(1, 1, 1);

    // A. Instanced Jersey Barriers (Yellow on Left, White on Right) + Glowing Accent Delineators
    const leftBarrierX = ROAD_LEFT_X - 0.55;
    const rightBarrierX = ROAD_RIGHT_X + 0.55;
    const yellowTransforms = [];
    const whiteTransforms = [];
    for (let i = 0; i < 25; i++) {
      const bz = i * 4.0 + 2.0;
      yellowTransforms.push({ pos: new THREE.Vector3(leftBarrierX, 0, bz), rotY: Math.PI / 2, scale: unitScale });
      whiteTransforms.push({ pos: new THREE.Vector3(rightBarrierX, 0, bz), rotY: -Math.PI / 2, scale: unitScale });
    }
    this._addInstancedGroup(scenery, this.cityModels.barrierYellow, yellowTransforms, { castShadow: false, receiveShadow: true });
    this._addInstancedGroup(scenery, this.cityModels.barrierWhite, whiteTransforms, { castShadow: false, receiveShadow: true });

    // Glowing barrier top delineators every 10m
    for (let zPos = 5.0; zPos < CHUNK_LENGTH; zPos += 10.0) {
      amberBoxes.push([leftBarrierX, 0.92, zPos, 0.14, 0.14, 0.6]);
      cyanBoxes.push([rightBarrierX, 0.92, zPos, 0.14, 0.14, 0.6]);
    }
    this._addInstancedBoxes(scenery, this.geoUnitBox, reflectorMatCyan, cyanBoxes);
    this._addInstancedBoxes(scenery, this.geoUnitBox, reflectorMatAmber, amberBoxes);

    // Pavement and a row of street buildings on both sides, with their sign colours on the road
    const pavement = [];
    const signLight = [];
    const streetRows = STREET_BLOCKS.map(() => []);
    const signColors = [0x4fe3f0, 0xff6fae, 0xffc24d, 0x8dea7a, 0xc08bff];
    [-1, 1].forEach((side) => {
      pavement.push([sideOffsetX(side, ROAD_SHOULDER_WIDTH + 9), 0.012, CHUNK_LENGTH / 2, 18, CHUNK_LENGTH, 1]);
      for (let b = 0; b < CHUNK_LENGTH / STREET_BLOCK_LENGTH; b++) {
        const n = 200 + b * 3 + (side + 1) * 20;
        const z = (b + 0.5) * STREET_BLOCK_LENGTH;
        const kind = Math.floor(pseudoRand(n) * STREET_BLOCKS.length);
        // The odd empty plot keeps the row from reading as one long wall.
        if (pseudoRand(n + 1) > 0.12) {
          streetRows[kind].push({ x: sideOffsetX(side, 17.5 + pseudoRand(n + 2) * 1.2), z, side });
        }
        signLight.push([sideOffsetX(side, -2.6 - pseudoRand(n + 2) * 2.4), 0.026, z + (pseudoRand(n + 1) - 0.5) * 8,
          3.4, 17, 1, signColors[Math.floor(pseudoRand(n + 2) * signColors.length)]]);
      }
    });
    this._addInstancedBoxes(scenery, this.geoUnitPlane, this.matPavement, pavement, true);
    this._addInstancedBoxes(scenery, this.geoUnitPlane, this.matSignReflection, signLight, true);
    streetRows.forEach((row, kind) => {
      if (!row.length) return;
      const mesh = new THREE.InstancedMesh(this.geoStreetBlocks[kind], this.matStreet, row.length);
      mesh.userData.usesSharedGeometry = true;
      const turn = new THREE.Object3D();
      row.forEach(({ x, z, side }, i) => {
        turn.position.set(x, 0, z);
        turn.rotation.y = -side * Math.PI / 2;
        turn.updateMatrix();
        mesh.setMatrixAt(i, turn.matrix);
      });
      mesh.computeBoundingSphere();
      scenery.add(mesh);
    });

    // B. Instanced Lamp Posts Every 20m + Cantilever Streetlamps Every 33m + Rich Additive Light Pools
    const lampPostTransforms = [];
    const streetlampTransforms = [];
    const lightPoolMatrices = [];
    const poolDummy = new THREE.Object3D();

    for (let zPos = 10.0; zPos < CHUNK_LENGTH; zPos += 20.0) {
      const absZ = chunkGroup.position.z + zPos;
      if (Math.abs(absZ - FINISH_LINE_Z) < 18) continue;

      [ROAD_LEFT_X - 1.15, ROAD_RIGHT_X + 1.15].forEach((lx) => {
        const isRight = lx > ROAD_CENTER_X;
        lampPostTransforms.push({ pos: new THREE.Vector3(lx, 0, zPos), rotY: isRight ? Math.PI : 0, scale: unitScale });

        poolDummy.position.set(isRight ? ROAD_RIGHT_X - 1.8 : ROAD_LEFT_X + 1.8, 0.025, zPos);
        poolDummy.rotation.set(-Math.PI / 2, 0, 0);
        poolDummy.scale.set(19.0, 40.0, 1);
        poolDummy.updateMatrix();
        lightPoolMatrices.push(poolDummy.matrix.clone());
      });
    }

    [15.0, 50.0, 85.0].forEach((zPos) => {
      const absZ = chunkGroup.position.z + zPos;
      if (Math.abs(absZ - FINISH_LINE_Z) < 22) return;

      [ROAD_LEFT_X - 1.35, ROAD_RIGHT_X + 1.35].forEach((lampX) => {
        const isRight = lampX > ROAD_CENTER_X;
        streetlampTransforms.push({ pos: new THREE.Vector3(lampX, 0, zPos), rotY: isRight ? Math.PI : 0, scale: unitScale });

        poolDummy.position.set(isRight ? ROAD_RIGHT_X - 4.2 : ROAD_LEFT_X + 4.2, 0.028, zPos);
        poolDummy.rotation.set(-Math.PI / 2, 0, 0);
        poolDummy.scale.set(9.0, 14.0, 1);
        poolDummy.updateMatrix();
        lightPoolMatrices.push(poolDummy.matrix.clone());
      });
    });

    this._addInstancedGroup(scenery, this.cityModels.lampPost, lampPostTransforms, { castShadow: true, receiveShadow: false });
    this._addInstancedGroup(scenery, this.cityModels.streetlamp, streetlampTransforms, { castShadow: true, receiveShadow: false });

    // Light pylons accenting expressway corridor
    if (this.cityModels.lightPylonCyan || this.cityModels.lightPylonMagenta) {
      const pylonCyanT = [];
      const pylonMagT = [];
      [25.0, 75.0].forEach((pz) => {
        const absZ = chunkGroup.position.z + pz;
        if (Math.abs(absZ - FINISH_LINE_Z) < 20) return;
        pylonCyanT.push({ pos: new THREE.Vector3(ROAD_LEFT_X - 3.2, 0, pz), rotY: 0, scale: new THREE.Vector3(1.1, 1.1, 1.1) });
        pylonMagT.push({ pos: new THREE.Vector3(ROAD_RIGHT_X + 3.2, 0, pz), rotY: Math.PI, scale: new THREE.Vector3(1.1, 1.1, 1.1) });
      });
      if (this.cityModels.lightPylonCyan && pylonCyanT.length > 0) {
        this._addInstancedGroup(scenery, this.cityModels.lightPylonCyan, pylonCyanT, { castShadow: false, receiveShadow: false });
      }
      if (this.cityModels.lightPylonMagenta && pylonMagT.length > 0) {
        this._addInstancedGroup(scenery, this.cityModels.lightPylonMagenta, pylonMagT, { castShadow: false, receiveShadow: false });
      }
    }

    if (lightPoolMatrices.length > 0) {
      const poolInst = new THREE.InstancedMesh(this.geoUnitPlane, this.matLightPool, lightPoolMatrices.length);
      poolInst.userData.usesSharedGeometry = true;
      lightPoolMatrices.forEach((m, i) => poolInst.setMatrixAt(i, m));
      poolInst.instanceMatrix.needsUpdate = true;
      poolInst.computeBoundingSphere();
      scenery.add(poolInst);
    }

    // C. 12 Mixed Realistic + Neon Accent Buildings per Chunk via InstancedMesh
    const towerBuckets = {
      towerApartment: [],
      towerOffice: [],
      towerSkyscraper: [],
      neonTowerAmber: [],
      neonTowerCyan: [],
      neonTowerMagenta: [],
    };
    const towerTypes = Object.keys(towerBuckets).filter((k) => Boolean(this.cityModels[k]));

    for (let m = 0; m < 12; m++) {
      const side = m % 2 ? 1 : -1;
      const distBand = pseudoRand(m * 4 + 11);
      const x = sideOffsetX(side, 31.0 + distBand * 46.0);
      const z = ((m % 6) * 16.5 + pseudoRand(m * 4 + 12) * 13.0) % CHUNK_LENGTH;

      const absZ = chunkGroup.position.z + z;
      if (Math.abs(absZ - FINISH_LINE_Z) < 32 && Math.abs(x - ROAD_CENTER_X) < 28) continue;

      const tKey = towerTypes[Math.floor(pseudoRand(m * 4 + 13) * towerTypes.length)];
      const s = 1.15 + pseudoRand(m * 4 + 14) * 0.75;
      const rotY = Math.floor(pseudoRand(m * 4 + 15) * 4) * Math.PI / 2;
      towerBuckets[tKey].push({
        pos: new THREE.Vector3(x, 0, z),
        rotY,
        scale: new THREE.Vector3(s, s, s),
      });
    }

    towerTypes.forEach((tKey) => {
      if (this.cityModels[tKey] && towerBuckets[tKey].length > 0) {
        this._addInstancedGroup(scenery, this.cityModels[tKey], towerBuckets[tKey], {
          castShadow: true,
          receiveShadow: true,
        });
      }
    });

    // D. Illuminated Roadside Digital Billboards (1 per chunk on alternating sides)
    if (zIndex % 2 === 0) {
      const bDefs = [
        { title: 'TYPEBLITZ', sub: 'NIGHT EXPRESSWAY', color: '#38bdf8' },
        { title: 'NITRO ZONE', sub: 'STAY IN LANE', color: '#f472b6' },
        { title: 'MIDNIGHT GP', sub: 'FINISH • 1250M', color: '#fbbf24' },
        { title: 'VELOCITY', sub: '4-LANE CIRCUIT', color: '#34d399' },
      ];
      const def = bDefs[Math.abs(zIndex) % bDefs.length];
      const side = (zIndex / 2) % 2 === 0 ? -1 : 1;
      const bx = sideOffsetX(side, 7.5);
      const bz = 36.0;
      const absZ = chunkGroup.position.z + bz;
      if (Math.abs(absZ - FINISH_LINE_Z) > 35) {
        const bbGroup = new THREE.Group();
        const pole = this._makeSharedMesh(this.geoUnitCylinder6, this.matCyberPole, { castShadow: true, receiveShadow: false });
        pole.scale.set(0.32, 6.2, 0.32);
        pole.position.set(0, 3.1, 0);
        bbGroup.add(pole);

        const tex = this._createBillboardTexture(def.title, def.sub, def.color);
        const faceMat = tex
          ? new THREE.MeshStandardMaterial({
              map: tex,
              emissive: 0xffffff,
              emissiveMap: tex,
              emissiveIntensity: 0.72,
              roughness: 0.35,
            })
          : this.matCyberBarrier;
        const board = new THREE.Mesh(new THREE.BoxGeometry(8.6, 3.2, 0.35), [
          this.matCyberBarrier, this.matCyberBarrier,
          this.matCyberBarrier, this.matCyberBarrier,
          faceMat, faceMat,
        ]);
        board.position.set(0, 7.6, 0);
        board.rotation.y = side < 0 ? 0.32 : -0.32;
        bbGroup.add(board);

        bbGroup.position.set(bx, 0, bz);
        scenery.add(bbGroup);
      }
    }

    // E. Overhead Highway Gantry Every 4th Chunk (centered at ROAD_CENTER_X, spanning 22m road)
    if (zIndex % 4 === 0 && this.cityModels.gantry) {
      const gantryZ = 50.0;
      const absZ = chunkGroup.position.z + gantryZ;
      if (Math.abs(absZ - FINISH_LINE_Z) > 35) {
        const gantry = this._cloneCityModel('gantry', 1.0, { castShadow: true, receiveShadow: true });
        gantry.scale.set((ROAD_WIDTH + 4.2) / 16.5, 1.15, 1.15);
        gantry.position.set(ROAD_CENTER_X, 0, gantryZ);
        scenery.add(gantry);
      }
    }
  }

  _populateSceneryCityProcedural(scenery, chunkGroup, zIndex) {
    const seed = Math.abs(zIndex * 67891 + 43210);
    const pseudoRand = (n) => {
      const x = Math.sin(seed + n * 71.9) * 10000;
      return x - Math.floor(x);
    };

    const sideOffsetX = (side, dist) => (side < 0 ? ROAD_LEFT_X - dist : ROAD_RIGHT_X + dist);

    [ROAD_LEFT_X - 0.55, ROAD_RIGHT_X + 0.55].forEach((sideX, sIdx) => {
      const isLeft = sIdx === 0;
      const bBase = this._makeSharedMesh(this.geoUnitBox, this.matCyberBarrier, { castShadow: false, receiveShadow: true });
      bBase.scale.set(0.28, 0.75, CHUNK_LENGTH);
      bBase.position.set(sideX, 0.375, CHUNK_LENGTH / 2);
      scenery.add(bBase);

      const stripMat = isLeft ? this.matNeonCyan : this.matNeonMagenta;
      const stripMesh = this._makeSharedMesh(this.geoUnitBox, stripMat, { castShadow: false, receiveShadow: false });
      stripMesh.scale.set(0.12, 0.16, CHUNK_LENGTH);
      stripMesh.position.set(sideX, 0.80, CHUNK_LENGTH / 2);
      scenery.add(stripMesh);

      for (let zPos = 10.0; zPos < CHUNK_LENGTH; zPos += 20.0) {
        const pylon = this._makeSharedMesh(this.geoUnitBox, stripMat, { castShadow: false, receiveShadow: false });
        pylon.scale.set(0.16, 1.35, 0.24);
        pylon.position.set(sideX, 0.68, zPos);
        scenery.add(pylon);
      }
    });

    [15.0, 50.0, 85.0].forEach((zPos, lampIdx) => {
      const absZ = chunkGroup.position.z + zPos;
      if (Math.abs(absZ - FINISH_LINE_Z) < 22) return;

      [ROAD_LEFT_X - 1.4, ROAD_RIGHT_X + 1.4].forEach((lampX, lIdx) => {
        const lamp = new THREE.Group();
        const mast = this._makeSharedMesh(this.geoUnitCylinder6, this.matCyberPole, { castShadow: true, receiveShadow: false });
        mast.scale.set(0.14, 7.2, 0.14);
        mast.position.set(0, 3.6, 0);
        lamp.add(mast);

        const armDir = lampX > ROAD_CENTER_X ? -1 : 1;
        const arm = this._makeSharedMesh(this.geoUnitBox, this.matCyberPole, { castShadow: false, receiveShadow: false });
        arm.scale.set(3.6, 0.12, 0.12);
        arm.position.set(armDir * 1.8, 7.2, 0);
        lamp.add(arm);

        const lumMat = (lampIdx + lIdx) % 2 === 0 ? this.matNeonCyan : this.matNeonMagenta;
        const lumMesh = this._makeSharedMesh(this.geoUnitBox, lumMat, { castShadow: false, receiveShadow: false });
        lumMesh.scale.set(1.6, 0.14, 0.35);
        lumMesh.position.set(armDir * 3.2, 7.15, 0);
        lamp.add(lumMesh);

        lamp.position.set(lampX, 0, zPos);
        scenery.add(lamp);
      });
    });

    for (let m = 0; m < 10; m++) {
      const side = m % 2 === 0 ? -1 : 1;
      const isInnerSkyline = m >= 4;
      const x = isInnerSkyline
        ? sideOffsetX(side, 38.0 + pseudoRand(m * 4 + 1) * 58.0)
        : sideOffsetX(side, 13.0 + pseudoRand(m * 4 + 1) * 20.0);
      const z = ((m % 5) * 20.0 + pseudoRand(m * 4 + 2) * 16.0) % CHUNK_LENGTH;

      const absZ = chunkGroup.position.z + z;
      if (Math.abs(absZ - FINISH_LINE_Z) < 32 && Math.abs(x - ROAD_CENTER_X) < 28) continue;

      const bH = isInnerSkyline ? 42 + pseudoRand(m * 4 + 3) * 52 : 20 + pseudoRand(m * 4 + 3) * 30;
      const bW = isInnerSkyline ? 18 + pseudoRand(m * 4 + 4) * 16 : 12 + pseudoRand(m * 4 + 4) * 10;
      const bD = isInnerSkyline ? 16 + pseudoRand(m * 4 + 5) * 14 : 11 + pseudoRand(m * 4 + 5) * 9;

      const mono = new THREE.Group();
      const monoMesh = this._makeSharedMesh(this.geoUnitBox, this.matCyberBarrier);
      monoMesh.scale.set(bW, bH, bD);
      monoMesh.position.set(0, bH / 2, 0);
      mono.add(monoMesh);

      const bandMat = m % 3 === 0 ? this.matAmber : (pseudoRand(m * 6) > 0.5 ? this.matNeonCyan : this.matNeonMagenta);
      const band1 = this._makeSharedMesh(this.geoUnitBox, bandMat, { castShadow: false, receiveShadow: false });
      band1.scale.set(bW * 1.02, 1.3, bD * 1.02);
      band1.position.set(0, bH * 0.72, 0);
      mono.add(band1);

      mono.position.set(x, 0, z);
      scenery.add(mono);
    }

    if (zIndex % 4 === 0) {
      const gantryZ = 50.0;
      const absZ = chunkGroup.position.z + gantryZ;
      if (Math.abs(absZ - FINISH_LINE_Z) > 35) {
        const overheadGantry = this._createCyberGantry();
        overheadGantry.position.set(ROAD_CENTER_X, 0, gantryZ);
        scenery.add(overheadGantry);
      }
    }
  }

  // -------------------------------------------------------------------------
  // Scenery Asset Creators (Shared Unit Geometries + Varied Tree Species)
  // -------------------------------------------------------------------------
  _createLowPolyPineTree(scale = 1.0) {
    const group = new THREE.Group();

    const trunkH = 2.4 * scale;
    const trunkR = 0.22 * scale;
    // Root buttress flare for grounded silhouette
    const root = this._makeSharedMesh(this.geoUnitCylinder8, this.matTrunk, { castShadow: false, receiveShadow: true });
    root.scale.set(trunkR * 1.45, 0.55 * scale, trunkR * 1.45);
    root.position.set(0, 0.27 * scale, 0);
    group.add(root);

    const trunk = this._makeSharedMesh(this.geoUnitCylinder6, this.matTrunk, { castShadow: true, receiveShadow: false });
    trunk.scale.set(trunkR, trunkH, trunkR);
    trunk.position.set(0, trunkH / 2, 0);
    group.add(trunk);

    // 5 irregular rotated foliage whorls (dark underside -> sunlit crown)
    const tiers = [
      { r: 1.95 * scale, h: 1.7 * scale, y: trunkH * 0.52, rx: 0.04, rz: -0.03, ry: 0.1, mat: this.matSpruceDark },
      { r: 1.65 * scale, h: 1.65 * scale, y: trunkH * 0.52 + 0.95 * scale, rx: -0.04, rz: 0.03, ry: 0.65, mat: this.matFoliage1 },
      { r: 1.32 * scale, h: 1.55 * scale, y: trunkH * 0.52 + 1.85 * scale, rx: 0.03, rz: 0.04, ry: 1.25, mat: this.matFoliage2 },
      { r: 0.96 * scale, h: 1.45 * scale, y: trunkH * 0.52 + 2.72 * scale, rx: -0.03, rz: -0.02, ry: 1.9, mat: this.matFoliage1 },
      { r: 0.58 * scale, h: 1.35 * scale, y: trunkH * 0.52 + 3.55 * scale, rx: 0.02, rz: 0.02, ry: 2.5, mat: this.matMeadowCanopy1 },
    ];

    tiers.forEach((t) => {
      const cone = this._makeSharedMesh(this.geoUnitCone7, t.mat);
      cone.scale.set(t.r, t.h, t.r * 0.94);
      cone.position.set(0, t.y + t.h / 2, 0);
      cone.rotation.set(t.rx, t.ry, t.rz);
      group.add(cone);
    });

    return group;
  }

  // Tall Slender Alpine Spruce / Cypress Spire (7 organic staggered whorls)
  _createTallSpruceTree(scale = 1.0) {
    const group = new THREE.Group();

    const trunkH = 3.2 * scale;
    const trunkR = 0.2 * scale;
    const root = this._makeSharedMesh(this.geoUnitCylinder8, this.matTrunk, { castShadow: false, receiveShadow: true });
    root.scale.set(trunkR * 1.5, 0.6 * scale, trunkR * 1.5);
    root.position.set(0, 0.3 * scale, 0);
    group.add(root);

    const trunk = this._makeSharedMesh(this.geoUnitCylinder6, this.matTrunk, { castShadow: true, receiveShadow: false });
    trunk.scale.set(trunkR, trunkH, trunkR);
    trunk.position.set(0, trunkH / 2, 0);
    group.add(trunk);

    const tiers = [
      { r: 1.55 * scale, h: 1.8 * scale, y: trunkH * 0.45, ry: 0.0, mat: this.matSpruceDark },
      { r: 1.36 * scale, h: 1.75 * scale, y: trunkH * 0.45 + 1.05 * scale, ry: 0.5, mat: this.matCypressGreen },
      { r: 1.18 * scale, h: 1.7 * scale, y: trunkH * 0.45 + 2.05 * scale, ry: 1.1, mat: this.matSpruceDark },
      { r: 0.98 * scale, h: 1.6 * scale, y: trunkH * 0.45 + 3.0 * scale, ry: 1.7, mat: this.matFoliage1 },
      { r: 0.78 * scale, h: 1.5 * scale, y: trunkH * 0.45 + 3.9 * scale, ry: 2.3, mat: this.matCypressGreen },
      { r: 0.56 * scale, h: 1.4 * scale, y: trunkH * 0.45 + 4.75 * scale, ry: 2.9, mat: this.matFoliage2 },
      { r: 0.34 * scale, h: 1.25 * scale, y: trunkH * 0.45 + 5.55 * scale, ry: 3.4, mat: this.matMeadowCanopy1 },
    ];

    tiers.forEach((t, i) => {
      const cone = this._makeSharedMesh(this.geoUnitCone8, t.mat);
      cone.scale.set(t.r, t.h, t.r * 0.92);
      cone.position.set((i % 2 === 0 ? 0.06 : -0.06) * scale, t.y + t.h / 2, 0);
      cone.rotation.set((i % 2 === 0 ? 0.03 : -0.03), t.ry, (i % 3 === 0 ? 0.03 : -0.02));
      group.add(cone);
    });

    return group;
  }

  // Silver Birch / Twin-Trunk Aspen with Airy Golden-Green Canopy
  _createAlpineBirchTree(scale = 1.0, golden = false) {
    const group = new THREE.Group();
    const trunkH = 2.6 * scale;
    const trunkR = 0.16 * scale;

    const mainTrunk = this._makeSharedMesh(this.geoUnitCylinder6, this.matBirchTrunk, { castShadow: true, receiveShadow: false });
    mainTrunk.scale.set(trunkR, trunkH, trunkR);
    mainTrunk.position.set(0, trunkH / 2, 0);
    group.add(mainTrunk);

    // Secondary forked birch stem
    const fork = this._makeSharedMesh(this.geoUnitCylinder6, this.matBirchTrunk, { castShadow: true, receiveShadow: false });
    fork.scale.set(trunkR * 0.72, trunkH * 0.75, trunkR * 0.72);
    fork.position.set(0.32 * scale, trunkH * 0.58, 0.1 * scale);
    fork.rotation.z = -0.32;
    group.add(fork);

    const leafA = golden ? this.matAutumnGold : this.matMeadowCanopy2;
    const leafB = golden ? this.matMeadowCanopy2 : this.matMeadowCanopy1;
    const puffs = [
      { r: 1.35 * scale, x: -0.15 * scale, y: trunkH + 0.75 * scale, z: 0, mat: leafA },
      { r: 1.1 * scale, x: 0.78 * scale, y: trunkH + 0.35 * scale, z: 0.28 * scale, mat: leafB },
      { r: 0.95 * scale, x: -0.58 * scale, y: trunkH + 0.45 * scale, z: -0.32 * scale, mat: leafA },
      { r: 0.85 * scale, x: 0.25 * scale, y: trunkH + 1.55 * scale, z: -0.15 * scale, mat: leafB },
    ];

    puffs.forEach(p => {
      const crown = this._makeSharedMesh(this.geoUnitIco0, p.mat);
      crown.scale.set(p.r, p.r * 0.95, p.r);
      crown.position.set(p.x, p.y, p.z);
      group.add(crown);
    });

    return group;
  }

  // Broadleaf Woodland Oak / Maple / Forest Alder
  _createBroadleafTree(scale = 1.0, tone = 'meadow') {
    const group = new THREE.Group();
    const trunkH = 2.2 * scale;
    const trunkR = 0.26 * scale;

    const trunk = this._makeSharedMesh(this.geoUnitCylinder6, this.matTrunk, { castShadow: true, receiveShadow: false });
    trunk.scale.set(trunkR, trunkH, trunkR);
    trunk.position.set(0, trunkH / 2, 0);
    group.add(trunk);

    const mat1 = tone === 'amber'
      ? this.matAutumnAmber
      : tone === 'moss'
        ? this.matMossCanopy
        : this.matMeadowCanopy1;
    const mat2 = tone === 'amber'
      ? this.matAutumnGold
      : tone === 'moss'
        ? this.matFoliageForest2
        : this.matFoliage2;

    const clusters = [
      { sx: 1.85, sy: 1.35, sz: 1.75, x: 0, y: trunkH + 0.95 * scale, z: 0, mat: mat1 },
      { sx: 1.35, sy: 1.1, sz: 1.3, x: 0.95 * scale, y: trunkH + 0.55 * scale, z: 0.45 * scale, mat: mat2 },
      { sx: 1.25, sy: 1.05, sz: 1.25, x: -0.88 * scale, y: trunkH + 0.65 * scale, z: -0.42 * scale, mat: mat2 },
      { sx: 1.15, sy: 1.0, sz: 1.15, x: 0.15 * scale, y: trunkH + 1.85 * scale, z: -0.22 * scale, mat: mat1 },
    ];

    clusters.forEach((c, idx) => {
      const geo = idx % 2 === 0 ? this.geoUnitDodeca0 : this.geoUnitIco0;
      const crown = this._makeSharedMesh(geo, c.mat);
      crown.scale.set(c.sx * scale, c.sy * scale, c.sz * scale);
      crown.position.set(c.x, c.y, c.z);
      group.add(crown);
    });

    return group;
  }

  // Sculpted Asymmetric Mountain Larch / Golden Larch
  _createLarchTree(scale = 1.0, golden = false) {
    const group = new THREE.Group();
    const trunkH = 2.8 * scale;
    const trunkR = 0.2 * scale;

    const trunk = this._makeSharedMesh(this.geoUnitCylinder6, this.matCedarTrunk, { castShadow: true, receiveShadow: false });
    trunk.scale.set(trunkR, trunkH, trunkR);
    trunk.position.set(0, trunkH / 2, 0);
    group.add(trunk);

    const matA = golden ? this.matAutumnGold : this.matFoliage2;
    const matB = golden ? this.matAutumnAmber : this.matMeadowCanopy1;
    const tiers = [
      { r: 1.65 * scale, h: 1.5 * scale, x: 0.14 * scale, y: trunkH * 0.52, mat: matA },
      { r: 1.35 * scale, h: 1.45 * scale, x: -0.14 * scale, y: trunkH * 0.52 + 1.35 * scale, mat: matB },
      { r: 1.0 * scale, h: 1.35 * scale, x: 0.1 * scale, y: trunkH * 0.52 + 2.6 * scale, mat: matA },
      { r: 0.6 * scale, h: 1.2 * scale, x: 0, y: trunkH * 0.52 + 3.75 * scale, mat: matB },
    ];

    tiers.forEach(t => {
      const cone = this._makeSharedMesh(this.geoUnitCone6, t.mat);
      cone.scale.set(t.r, t.h, t.r);
      cone.position.set(t.x, t.y + t.h / 2, 0);
      group.add(cone);
    });

    return group;
  }

  // Mossy Old-Growth Cedar for Redwood Forest Mid-Canopy
  _createOldGrowthCedar(scale = 1.4) {
    const group = new THREE.Group();
    const trunkH = 6.2 * scale;
    const trunkR = 0.48 * scale;

    const trunk = this._makeSharedMesh(this.geoUnitCylinder8, this.matCedarTrunk, { castShadow: true, receiveShadow: false });
    trunk.scale.set(trunkR, trunkH, trunkR);
    trunk.position.set(0, trunkH / 2, 0);
    group.add(trunk);

    const tiers = [
      { r: 2.9 * scale, h: 2.6 * scale, y: trunkH * 0.52, mat: this.matMossCanopy },
      { r: 2.35 * scale, h: 2.4 * scale, y: trunkH * 0.52 + 2.0 * scale, mat: this.matFoliageForest2 },
      { r: 1.7 * scale, h: 2.1 * scale, y: trunkH * 0.52 + 3.8 * scale, mat: this.matMossCanopy },
      { r: 1.05 * scale, h: 1.8 * scale, y: trunkH * 0.52 + 5.3 * scale, mat: this.matFoliageForest1 },
    ];

    tiers.forEach(t => {
      const cone = this._makeSharedMesh(this.geoUnitCone8, t.mat);
      cone.scale.set(t.r, t.h, t.r);
      cone.position.set(0, t.y + t.h / 2, 0);
      group.add(cone);
    });

    return group;
  }

  _createAlpineSignGantry(zPos = 50.0) {
    const group = new THREE.Group();
    const span = ROAD_WIDTH + 3.6;
    const gantryH = 7.4;

    [-span / 2, span / 2].forEach(px => {
      const post = this._makeSharedMesh(this.geoUnitBox, this.matPole, { castShadow: true, receiveShadow: false });
      post.scale.set(0.36, gantryH, 0.36);
      post.position.set(px, gantryH / 2, 0);
      group.add(post);
    });

    const truss = this._makeSharedMesh(this.geoUnitBox, this.matGuardrailSteel, { castShadow: false, receiveShadow: false });
    truss.scale.set(span + 0.4, 0.42, 0.42);
    truss.position.set(0, gantryH, 0);
    group.add(truss);

    const signW = span * 0.58;
    const board = this._makeSharedMesh(this.geoUnitBox, this.matSignGreen, { castShadow: true, receiveShadow: false });
    board.scale.set(signW, 1.9, 0.16);
    board.position.set(0, gantryH - 0.85, 0);
    group.add(board);

    const headerBar = this._makeSharedMesh(this.geoUnitBox, this.matSignWhite, { castShadow: false, receiveShadow: false });
    headerBar.scale.set(signW * 0.72, 0.24, 0.2);
    headerBar.position.set(-signW * 0.08, gantryH - 0.5, 0);
    group.add(headerBar);

    const routeBadge = this._makeSharedMesh(this.geoUnitBox, this.matAmber, { castShadow: false, receiveShadow: false });
    routeBadge.scale.set(1.5, 0.72, 0.2);
    routeBadge.position.set(signW * 0.34, gantryH - 0.85, 0);
    group.add(routeBadge);

    group.position.set(ROAD_CENTER_X, 0, zPos);
    return group;
  }

  _createForestPineTree(scale = 1.0) {
    const group = new THREE.Group();

    const trunkH = 3.2 * scale;
    const trunkR = 0.28 * scale;
    const root = this._makeSharedMesh(this.geoUnitCylinder8, this.matCedarTrunk, { castShadow: false, receiveShadow: true });
    root.scale.set(trunkR * 1.6, 0.7 * scale, trunkR * 1.6);
    root.position.set(0, 0.35 * scale, 0);
    group.add(root);

    const trunk = this._makeSharedMesh(this.geoUnitCylinder6, this.matCedarTrunk, { castShadow: true, receiveShadow: false });
    trunk.scale.set(trunkR, trunkH, trunkR);
    trunk.position.set(0, trunkH / 2, 0);
    group.add(trunk);

    const tiers = [
      { r: 2.35 * scale, h: 2.2 * scale, y: trunkH * 0.55, ry: 0.2, mat: this.matFoliageForest1 },
      { r: 2.0 * scale, h: 2.1 * scale, y: trunkH * 0.55 + 1.2 * scale, ry: 0.9, mat: this.matFoliageForest2 },
      { r: 1.62 * scale, h: 2.0 * scale, y: trunkH * 0.55 + 2.35 * scale, ry: 1.5, mat: this.matMossCanopy },
      { r: 1.24 * scale, h: 1.85 * scale, y: trunkH * 0.55 + 3.45 * scale, ry: 2.1, mat: this.matFoliageForest1 },
      { r: 0.85 * scale, h: 1.7 * scale, y: trunkH * 0.55 + 4.5 * scale, ry: 2.7, mat: this.matFoliageForest2 },
      { r: 0.48 * scale, h: 1.45 * scale, y: trunkH * 0.55 + 5.45 * scale, ry: 3.3, mat: this.matMossCanopy },
    ];

    tiers.forEach((t, i) => {
      const cone = this._makeSharedMesh(this.geoUnitCone8, t.mat);
      cone.scale.set(t.r, t.h, t.r * 0.93);
      cone.position.set((i % 2 === 0 ? 0.08 : -0.08) * scale, t.y + t.h / 2, 0);
      cone.rotation.set(0.03 * (i % 2 === 0 ? 1 : -1), t.ry, 0.03 * (i % 2 === 0 ? -1 : 1));
      group.add(cone);
    });

    return group;
  }

  _createGiantRedwood(scale = 2.0) {
    const group = new THREE.Group();

    const trunkH = 15.5 * scale;
    const trunkR = 1.0 * scale;
    // Flared old-growth redwood buttress roots
    const buttress = this._makeSharedMesh(this.geoUnitCylinder8, this.matCedarTrunk, { castShadow: true, receiveShadow: true });
    buttress.scale.set(trunkR * 1.65, 2.2 * scale, trunkR * 1.65);
    buttress.position.set(0, 1.1 * scale, 0);
    group.add(buttress);

    const trunk = this._makeSharedMesh(this.geoUnitCylinder8, this.matCedarTrunk, { castShadow: true, receiveShadow: false });
    trunk.scale.set(trunkR, trunkH, trunkR);
    trunk.position.set(0, trunkH / 2, 0);
    group.add(trunk);

    const tiers = [
      { r: 4.9 * scale, h: 3.8 * scale, y: trunkH * 0.56, ry: 0.0, mat: this.matFoliageForest1 },
      { r: 4.25 * scale, h: 3.6 * scale, y: trunkH * 0.56 + 2.2 * scale, ry: 0.7, mat: this.matFoliageForest2 },
      { r: 3.55 * scale, h: 3.4 * scale, y: trunkH * 0.56 + 4.3 * scale, ry: 1.4, mat: this.matMossCanopy },
      { r: 2.85 * scale, h: 3.2 * scale, y: trunkH * 0.56 + 6.3 * scale, ry: 2.1, mat: this.matFoliageForest1 },
      { r: 2.15 * scale, h: 3.0 * scale, y: trunkH * 0.56 + 8.1 * scale, ry: 2.8, mat: this.matFoliageForest2 },
      { r: 1.4 * scale, h: 2.6 * scale, y: trunkH * 0.56 + 9.7 * scale, ry: 3.5, mat: this.matMossCanopy },
    ];

    tiers.forEach((t, i) => {
      const cone = this._makeSharedMesh(this.geoUnitCone8, t.mat);
      cone.scale.set(t.r, t.h, t.r * 0.92);
      cone.position.set((i % 2 === 0 ? 0.14 : -0.14) * scale, t.y + t.h / 2, 0);
      cone.rotation.set(0.025 * (i % 2 === 0 ? 1 : -1), t.ry, 0.02);
      group.add(cone);
    });

    return group;
  }

  _createLowPolyFern(scale = 1.0) {
    const group = new THREE.Group();
    const numLeaves = 6;

    for (let i = 0; i < numLeaves; i++) {
      const leaf = this._makeSharedMesh(this.geoUnitCone6, this.matFern, { castShadow: true, receiveShadow: false });
      leaf.scale.set(0.35 * scale, 1.4 * scale, 0.25 * scale);
      const angle = (i / numLeaves) * Math.PI * 2;
      leaf.rotation.z = 0.65;
      leaf.rotation.y = angle;
      leaf.position.set(Math.cos(angle) * 0.25 * scale, 0.3 * scale, Math.sin(angle) * 0.25 * scale);
      group.add(leaf);
    }
    return group;
  }

  _createCyberGantry() {
    const group = new THREE.Group();
    const span = ROAD_WIDTH + 4.0;
    const gantryH = 7.5;

    // Support Pillars
    [-span / 2, span / 2].forEach(px => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.5, gantryH, 0.5), this.matCyberPole);
      post.position.set(px, gantryH / 2, 0);
      post.castShadow = true;
      group.add(post);
    });

    // Cross Truss
    const truss = new THREE.Mesh(new THREE.BoxGeometry(span, 0.6, 0.6), this.matCyberPole);
    truss.position.set(0, gantryH, 0);
    group.add(truss);

    // Illuminated Neon Signboard ("EXPRESSWAY • SPEED ZONE")
    const sign = new THREE.Mesh(new THREE.BoxGeometry(span * 0.7, 1.4, 0.2), this.matCyberBarrier);
    sign.position.set(0, gantryH - 0.5, 0);
    group.add(sign);

    const signStripe = new THREE.Mesh(new THREE.BoxGeometry(span * 0.68, 0.2, 0.25), this.matNeonCyan);
    signStripe.position.set(0, gantryH - 0.1, 0);
    group.add(signStripe);

    return group;
  }

  // -------------------------------------------------------------------------
  // 6. Finish Line Arch / Gantry Management
  // -------------------------------------------------------------------------
  _buildFinishLine() {
    while (this.finishLineGroup.children.length > 0) {
      const child = this.finishLineGroup.children[0];
      this.finishLineGroup.remove(child);
      disposeObjectResources(child, {
        disposeGeometry: true,
        disposeMaterial: true,
        sharedMaterials: this.sharedMaterials,
      });
    }

    if (this.currentMapId === 'forest') {
      this._buildForestFinishLine();
    } else if (this.currentMapId === 'nightcity') {
      this._buildCityFinishLine();
    } else {
      this._buildAlpineFinishLine();
    }
    this.finishLineGroup.visible = !this.endlessMode;
  }

  setRaceLayout(startVisible, finishVisible) {
    if (this.startingGridGroup) this.startingGridGroup.visible = Boolean(startVisible);
    if (this.finishLineGroup) this.finishLineGroup.visible = Boolean(finishVisible);
  }

  async preloadMap(mapId) {
    const packs = mapId === 'nightcity'
      ? [['city', NIGHT_CITY_MODEL_PATHS]]
      : mapId === 'forest' ? [['redwood', REDWOOD_MODEL_PATHS]]
      : [['trees', TREE_MODEL_PATHS], ['mountains', MOUNTAIN_MODEL_PATHS]];
    await Promise.all(packs.map(async ([key, paths]) => {
      const models = await preloadModelPack(key, paths, this.sharedMaterials);
      if (Object.keys(paths).some(name => !models?.[name])) {
        delete modelPackPromises[key];
        modelPackCache[key] = null;
        throw new Error('Incomplete environment models: ' + key);
      }
    }));
    return true;
  }

  setEndlessMode(enabled) {
    this.endlessMode = Boolean(enabled);
    if (this.finishLineGroup) {
      this.finishLineGroup.visible = !this.endlessMode;
    }
  }

  setFinishLineZ(z = FINISH_LINE_Z) {
    this.finishLineZ = z;
    if (this.finishLineGroup) {
      this.finishLineGroup.position.z = z - FINISH_LINE_Z;
    }
  }

  _addFinishCheckpointElements(gantry, { bannerY = 6.9, showPillars = true } = {}) {
    // 1. Crisp 3-row Black & White Checkered Ground Finish Line (y = 0.038 > road 0.02 & lines 0.032!)
    const checkMatWhite = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      polygonOffset: true,
      polygonOffsetFactor: -4.0,
      polygonOffsetUnits: -8.0,
    });
    const checkMatDark = new THREE.MeshBasicMaterial({
      color: 0x090b10,
      polygonOffset: true,
      polygonOffsetFactor: -4.0,
      polygonOffsetUnits: -8.0,
    });
    const drivableW = ROAD_INNER_RIGHT - ROAD_INNER_LEFT; // 19.2m
    const tileCols = 24;
    const tileW = drivableW / tileCols;
    const tileRows = 3;
    const tileDepth = 0.9;
    const tileGeo = new THREE.PlaneGeometry(tileW, tileDepth);

    for (let r = 0; r < tileRows; r++) {
      const zOffset = (r - 1) * tileDepth;
      for (let c = 0; c < tileCols; c++) {
        const xOffset = ROAD_INNER_LEFT + (c + 0.5) * tileW;
        const isWhite = (r + c) % 2 === 0;
        const tile = new THREE.Mesh(tileGeo, isWhite ? checkMatWhite : checkMatDark);
        tile.rotation.x = -Math.PI / 2;
        tile.position.set(xOffset, 0.038, zOffset);
        gantry.add(tile);
      }
    }

    // 2. Twin Black & White Checkered Checkpoint Pillars Flanking the Highway
    const leftPillarX = ROAD_LEFT_X - 0.85;
    const rightPillarX = ROAD_RIGHT_X + 0.85;
    const pillarH = bannerY + 1.8;
    if (showPillars) {
      [leftPillarX, rightPillarX].forEach((px) => {
        const numBlocks = 8;
        const blockH = pillarH / numBlocks;
        const blockGeo = new THREE.BoxGeometry(0.68, blockH, 0.68);
        for (let b = 0; b < numBlocks; b++) {
          const block = new THREE.Mesh(blockGeo, b % 2 === 0 ? checkMatDark : checkMatWhite);
          block.position.set(px, blockH * (b + 0.5), 0);
          block.castShadow = true;
          gantry.add(block);
        }
        const beacon = new THREE.Mesh(
          new THREE.SphereGeometry(0.32, 10, 10),
          new THREE.MeshBasicMaterial({ color: 0xfef08a })
        );
        beacon.position.set(px, pillarH + 0.35, 0);
        gantry.add(beacon);
      });
    }

    // 3. Double-Sided Black & White Checkered "FINISH" Banner Across All 4 Lanes
    const bannerW = ROAD_WIDTH - 1.2;
    const bannerH = 2.8;
    const bannerTex = this._createFinishBannerTexture('FINISH');
    const bannerFaceMat = bannerTex
      ? new THREE.MeshStandardMaterial({
          map: bannerTex,
          roughness: 0.36,
          metalness: 0.08,
          emissive: 0xffffff,
          emissiveMap: bannerTex,
          emissiveIntensity: 0.55,
        })
      : new THREE.MeshStandardMaterial({ color: 0x0b0f17 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.55 });
    const banner = new THREE.Mesh(
      new THREE.BoxGeometry(bannerW, bannerH, 0.36),
      [frameMat, frameMat, frameMat, frameMat, bannerFaceMat, bannerFaceMat]
    );
    banner.position.set(ROAD_CENTER_X, bannerY, 0);
    banner.castShadow = true;
    gantry.add(banner);
  }

  // A. Alpine Finish Checkpoint (Steel Truss + Black & White Banner)
  _buildAlpineFinishLine() {
    const gantry = new THREE.Group();
    gantry.position.set(0, 0, FINISH_LINE_Z);

    const trussMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.75, roughness: 0.4 });
    const archH = 8.7;
    const span = ROAD_WIDTH + 2.4;

    const bridge = new THREE.Mesh(new THREE.BoxGeometry(span, 0.55, 0.85), trussMat);
    bridge.position.set(ROAD_CENTER_X, archH, 0);
    gantry.add(bridge);

    this._addFinishCheckpointElements(gantry, { bannerY: 6.9, showPillars: true });
    this.finishLineGroup.add(gantry);
  }

  // B. Forest Timber Finish Checkpoint (Log Arch + Black & White Banner)
  _buildForestFinishLine() {
    const gantry = new THREE.Group();
    gantry.position.set(0, 0, FINISH_LINE_Z);

    if (this.redwoodModels && this.redwoodModels.logArchFinish) {
      const arch = this._cloneRedwoodModel('logArchFinish', 1.65, { castShadow: true, receiveShadow: true });
      arch.position.set(ROAD_CENTER_X, 0, 0);
      gantry.add(arch);
    } else {
      const logMat = this.matTrunk;
      const archH = 9.0;
      const leftX = ROAD_LEFT_X - 0.9;
      const rightX = ROAD_RIGHT_X + 0.9;

      [leftX, rightX].forEach((x) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.75, archH, 8), logMat);
        post.position.set(x, archH / 2, 0);
        post.castShadow = true;
        gantry.add(post);
      });

      const crossBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, (rightX - leftX) + 2.4, 8), logMat);
      crossBeam.rotation.z = Math.PI / 2;
      crossBeam.position.set(ROAD_CENTER_X, archH, 0);
      crossBeam.castShadow = true;
      gantry.add(crossBeam);
    }

    this._addFinishCheckpointElements(gantry, { bannerY: 6.8, showPillars: true });
    this.finishLineGroup.add(gantry);
  }

  // C. Night City Finish Checkpoint (Highway Gantry + Black & White Banner)
  _buildCityFinishLine() {
    const gantry = new THREE.Group();
    gantry.position.set(0, 0, FINISH_LINE_Z);

    if (!this.useProceduralNightCity && this.cityModels && this.cityModels.gantry) {
      const finishGantry = this._cloneCityModel('gantry', 1.0, { castShadow: true, receiveShadow: true });
      finishGantry.scale.set((ROAD_WIDTH + 4.4) / 16.5, 1.2, 1.15);
      finishGantry.position.set(ROAD_CENTER_X, 0, 0);
      gantry.add(finishGantry);
    } else {
      const archH = 9.2;
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 2.8, 0.65, 0.8), this.matCyberBarrier);
      bridge.position.set(ROAD_CENTER_X, archH, 0);
      gantry.add(bridge);
    }

    this._addFinishCheckpointElements(gantry, { bannerY: 7.0, showPillars: true });
    this.finishLineGroup.add(gantry);
  }

  // -------------------------------------------------------------------------
  // Dynamic Map Switching API
  // -------------------------------------------------------------------------
  setMap(mapId = 'alpine') {
    if (!MAP_PRESETS[mapId]) mapId = 'alpine';
    this._biomeTransition = null;
    this.currentMapId = mapId;
    const preset = MAP_PRESETS[mapId];

    // 1. Sky & Fog
    this._applySky();

    // 2. Lighting
    this._applyLighting();

    // 3. Ground Terrain Color
    if (this.ground && this.ground.material) {
      this.ground.material.color.setHex(preset.groundColor);
    }

    // 4. Road Shared Materials
    if (this.matAsphalt) {
      this.matAsphalt.color.setHex(preset.asphaltColor);
      this.matAsphalt.roughness = preset.asphaltRoughness ?? 0.72;
      this.matAsphalt.metalness = preset.asphaltMetalness ?? 0.12;
    }
    if (this.matWhiteLine) this.matWhiteLine.color.setHex(preset.whiteLineColor);
    if (this.matEdgeLine) this.matEdgeLine.color.setHex(preset.edgeLineColor ?? preset.whiteLineColor);
    if (this.matShoulder) this.matShoulder.color.setHex(preset.shoulderColor);

    // 5. Background (Alpine Mountains vs Forest Ridges vs Cyber Skyline)
    this._buildBackground();

    // 6. Finish Line Arch
    this._buildFinishLine();

    // 7. Re-populate all Road Chunks with the Active Map's Scenery
    if (this.chunks) {
      this.chunks.forEach(chunk => {
        this._populateScenery(chunk.group, chunk.zIndex);
      });
    }

    // 8. Rain Streaks & Moon Visibility
    if (this.rainSystem) {
      this.rainSystem.visible = mapId === 'forest';
    }
    if (this.leafSystem) this.leafSystem.visible = mapId === 'forest';
    if (this.moonMesh) {
      this.moonMesh.visible = mapId === 'nightcity' && !this.useProceduralNightCity;
    }

    // 9. Reset Lightning Storm when switching biomes
    if (this.lightningGroup) this.lightningGroup.visible = false;
    if (this.lightningBolt) this.lightningBolt.visible = false;
    if (this.lightningFlash) this.lightningFlash.intensity = 0;
    if (this.lightningStrikeLight) this.lightningStrikeLight.intensity = 0;
    if (this._lightning) {
      this._lightning.timer = 0;
      this._lightning.boltLife = 0;
      this._lightning.pulses = [];
    }

    // Ensure models are fetched if not yet cached when switching map dynamically
    if (mapId === 'nightcity' && !this.cityModels) {
      preloadModelPack('city', NIGHT_CITY_MODEL_PATHS, this.sharedMaterials).then((models) => {
        if (!models) return;
        this.cityModels = models;
        this._setupMoon();
        if (this.currentMapId === 'nightcity') {
          this._buildBackground();
          this._buildFinishLine();
          if (this.chunks) this.chunks.forEach(chunk => this._populateScenery(chunk.group, chunk.zIndex));
        }
      });
    }
    if (mapId === 'forest' && !this.redwoodModels) {
      preloadModelPack('redwood', REDWOOD_MODEL_PATHS, this.sharedMaterials).then((models) => {
        if (!models) return;
        this.redwoodModels = models;
        if (this.currentMapId === 'forest') {
          this._buildBackground();
          this._buildFinishLine();
          if (this.chunks) this.chunks.forEach(chunk => this._populateScenery(chunk.group, chunk.zIndex));
        }
      });
    }
  }

  getMapId() {
    return this.currentMapId;
  }

  /**
   * Smoothly blends into a new biome over `durationSec` seconds without
   * popping existing roadside chunks next to the player.
   * New chunks recycled ahead on the horizon naturally adopt the new biome.
   */
  transitionToMap(nextMapId, durationSec = 4.0) {
    if (!MAP_PRESETS[nextMapId] || nextMapId === this.currentMapId) return;

    const fromPreset = MAP_PRESETS[this.currentMapId] || MAP_PRESETS.alpine;
    const toPreset = MAP_PRESETS[nextMapId];

    // Capture live interpolated colors if already mid-transition
    const fromState = {
      skyTop: new THREE.Color(fromPreset.skyTop),
      skyMid1: new THREE.Color(fromPreset.skyMid1),
      skyMid2: new THREE.Color(fromPreset.skyMid2),
      skyBottom: new THREE.Color(fromPreset.skyBottom),
      fogColor: this.scene.fog ? this.scene.fog.color.clone() : new THREE.Color(fromPreset.fogColor),
      fogNear: this.scene.fog ? this.scene.fog.near : fromPreset.fogNear,
      fogFar: this.scene.fog ? this.scene.fog.far : fromPreset.fogFar,
      hemiSky: this.hemiLight ? this.hemiLight.color.clone() : new THREE.Color(fromPreset.hemiSky),
      hemiGround: this.hemiLight ? this.hemiLight.groundColor.clone() : new THREE.Color(fromPreset.hemiGround),
      hemiIntensity: this.hemiLight ? this.hemiLight.intensity : fromPreset.hemiIntensity,
      sunColor: this.sun ? this.sun.color.clone() : new THREE.Color(fromPreset.sunColor),
      sunIntensity: this.sun ? this.sun.intensity : fromPreset.sunIntensity,
      rimColor: this.rimLight ? this.rimLight.color.clone() : new THREE.Color(fromPreset.rimColor || 0xe0f2fe),
      rimIntensity: this.rimLight ? this.rimLight.intensity : (fromPreset.rimIntensity || 0.35),
      groundColor: (this.ground && this.ground.material) ? this.ground.material.color.clone() : new THREE.Color(fromPreset.groundColor),
      asphaltColor: this.matAsphalt ? this.matAsphalt.color.clone() : new THREE.Color(fromPreset.asphaltColor),
      asphaltRoughness: this.matAsphalt ? this.matAsphalt.roughness : (fromPreset.asphaltRoughness ?? 0.72),
      asphaltMetalness: this.matAsphalt ? this.matAsphalt.metalness : (fromPreset.asphaltMetalness ?? 0.12),
      whiteLineColor: this.matWhiteLine ? this.matWhiteLine.color.clone() : new THREE.Color(fromPreset.whiteLineColor),
      edgeLineColor: this.matEdgeLine ? this.matEdgeLine.color.clone() : new THREE.Color(fromPreset.edgeLineColor ?? fromPreset.whiteLineColor),
      shoulderColor: this.matShoulder ? this.matShoulder.color.clone() : new THREE.Color(fromPreset.shoulderColor),
    };

    const toState = {
      skyTop: new THREE.Color(toPreset.skyTop),
      skyMid1: new THREE.Color(toPreset.skyMid1),
      skyMid2: new THREE.Color(toPreset.skyMid2),
      skyBottom: new THREE.Color(toPreset.skyBottom),
      fogColor: new THREE.Color(toPreset.fogColor),
      fogNear: toPreset.fogNear,
      fogFar: toPreset.fogFar,
      hemiSky: new THREE.Color(toPreset.hemiSky),
      hemiGround: new THREE.Color(toPreset.hemiGround),
      hemiIntensity: toPreset.hemiIntensity,
      sunColor: new THREE.Color(toPreset.sunColor),
      sunIntensity: toPreset.sunIntensity,
      rimColor: new THREE.Color(toPreset.rimColor || 0xe0f2fe),
      rimIntensity: toPreset.rimIntensity || 0.35,
      groundColor: new THREE.Color(toPreset.groundColor),
      asphaltColor: new THREE.Color(toPreset.asphaltColor),
      asphaltRoughness: toPreset.asphaltRoughness ?? 0.72,
      asphaltMetalness: toPreset.asphaltMetalness ?? 0.12,
      whiteLineColor: new THREE.Color(toPreset.whiteLineColor),
      edgeLineColor: new THREE.Color(toPreset.edgeLineColor ?? toPreset.whiteLineColor),
      shoulderColor: new THREE.Color(toPreset.shoulderColor),
    };

    // New chunks spawning ahead on the horizon will use the new biome
    this.currentMapId = nextMapId;

    this._biomeTransition = {
      from: fromState,
      to: toState,
      toId: nextMapId,
      elapsed: 0,
      duration: Math.max(0.5, durationSec),
      swappedBackdrop: false,
      tmpColor: new THREE.Color(),
    };
  }

  _updateBiomeTransition(dt) {
    const tr = this._biomeTransition;
    if (!tr) return;

    tr.elapsed += dt;
    const rawT = Math.min(1, tr.elapsed / tr.duration);
    const t = rawT * rawT * (3 - 2 * rawT); // Smoothstep
    const c = tr.tmpColor;

    // 1. Smoothly blend sky gradient stops
    if (typeof document !== 'undefined') {
      c.lerpColors(tr.from.skyTop, tr.to.skyTop, t);
      const topCss = `#${c.getHexString()}`;
      c.lerpColors(tr.from.skyMid1, tr.to.skyMid1, t);
      const mid1Css = `#${c.getHexString()}`;
      c.lerpColors(tr.from.skyMid2, tr.to.skyMid2, t);
      const mid2Css = `#${c.getHexString()}`;
      c.lerpColors(tr.from.skyBottom, tr.to.skyBottom, t);
      const botCss = `#${c.getHexString()}`;
      this._drawSkyGradient(topCss, mid1Css, mid2Css, botCss);
    } else if (this.scene.background && this.scene.background.isColor) {
      this.scene.background.lerpColors(tr.from.fogColor, tr.to.fogColor, t);
    }

    // 2. Smoothly blend fog color & gentle atmospheric mist swell at midpoint
    if (this.scene.fog) {
      this.scene.fog.color.lerpColors(tr.from.fogColor, tr.to.fogColor, t);
      const baseNear = THREE.MathUtils.lerp(tr.from.fogNear, tr.to.fogNear, t);
      const baseFar = THREE.MathUtils.lerp(tr.from.fogFar, tr.to.fogFar, t);
      const mistFactor = 1.0 - Math.sin(rawT * Math.PI) * 0.28;
      this.scene.fog.near = baseNear * mistFactor;
      this.scene.fog.far = baseFar * mistFactor;
    }

    // 3. Swap distant horizon backdrop + rain + moon invisibly inside midpoint mist
    if (rawT >= 0.5 && !tr.swappedBackdrop) {
      tr.swappedBackdrop = true;
      this._buildBackground();
      if (this.rainSystem) {
        this.rainSystem.visible = tr.toId === 'forest';
      }
      if (this.leafSystem) this.leafSystem.visible = tr.toId === 'forest';
      if (this.moonMesh) {
        this.moonMesh.visible = tr.toId === 'nightcity' && !this.useProceduralNightCity;
      }
      this._applyNightCityLightIntensity();
    }

    // 4. Smoothly blend lighting
    if (this.hemiLight) {
      this.hemiLight.color.lerpColors(tr.from.hemiSky, tr.to.hemiSky, t);
      this.hemiLight.groundColor.lerpColors(tr.from.hemiGround, tr.to.hemiGround, t);
      this.hemiLight.intensity = THREE.MathUtils.lerp(tr.from.hemiIntensity, tr.to.hemiIntensity, t);
    }
    if (this.sun) {
      this.sun.color.lerpColors(tr.from.sunColor, tr.to.sunColor, t);
      this.sun.intensity = THREE.MathUtils.lerp(tr.from.sunIntensity, tr.to.sunIntensity, t);
    }
    if (this.rimLight) {
      this.rimLight.color.lerpColors(tr.from.rimColor, tr.to.rimColor, t);
      this.rimLight.intensity = THREE.MathUtils.lerp(tr.from.rimIntensity, tr.to.rimIntensity, t);
    }

    // 5. Smoothly blend ground & road materials
    if (this.ground && this.ground.material) {
      this.ground.material.color.lerpColors(tr.from.groundColor, tr.to.groundColor, t);
    }
    if (this.matAsphalt) {
      this.matAsphalt.color.lerpColors(tr.from.asphaltColor, tr.to.asphaltColor, t);
      this.matAsphalt.roughness = THREE.MathUtils.lerp(tr.from.asphaltRoughness, tr.to.asphaltRoughness, t);
      this.matAsphalt.metalness = THREE.MathUtils.lerp(tr.from.asphaltMetalness, tr.to.asphaltMetalness, t);
    }
    if (this.matWhiteLine) {
      this.matWhiteLine.color.lerpColors(tr.from.whiteLineColor, tr.to.whiteLineColor, t);
    }
    if (this.matEdgeLine) {
      this.matEdgeLine.color.lerpColors(tr.from.edgeLineColor, tr.to.edgeLineColor, t);
    }
    if (this.matShoulder) {
      this.matShoulder.color.lerpColors(tr.from.shoulderColor, tr.to.shoulderColor, t);
    }

    if (rawT >= 1) {
      this._biomeTransition = null;
    }
  }

  // -------------------------------------------------------------------------
  // Update Loop: Parallax, Lighting Follow & Chunk Recycling
  // -------------------------------------------------------------------------
  update(carZ) {
    this.ground.position.z = carZ;

    this.sun.position.z = carZ - 35;
    this.sunTarget.position.z = carZ + 30;
    if (this.rimLight) {
      this.rimLight.position.z = carZ + 65;
    }
    if (this.cityLightRig && this.cityLightRig.visible) {
      this.cityLightRig.position.z = carZ;
    }

    this.backgroundGroup.position.z = carZ * 0.35;
    if (this.moonMesh) {
      this.moonMesh.position.set(185, 255, carZ + 920);
    }

    // Frame dt for cloud drift & rain streaks
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const rawDt = this._lastCloudUpdateTime === null ? 0.016 : (now - this._lastCloudUpdateTime) / 1000;
    const dt = Math.min(Math.max(rawDt, 0), 0.05);
    this._lastCloudUpdateTime = now;

    this._updateBiomeTransition(dt);

    if (this.cloudGroup && this.cloudGroup.children.length > 0) {
      for (const cloud of this.cloudGroup.children) {
        const speed = cloud.userData.driftSpeed || 1.5;
        cloud.position.x += speed * dt;
        if (cloud.position.x > 520) cloud.position.x = -520;
        else if (cloud.position.x < -520) cloud.position.x = 520;
      }
    }

    this._updateRain(carZ, dt);
    this._updateLeaves(carZ, dt);
    this._updateLightning(carZ, dt);

    for (const chunk of this.chunks) {
      const chunkZ = chunk.group.position.z;

      if (chunkZ + CHUNK_LENGTH < carZ - 180.0) {
        let maxZ = -Infinity;
        for (const c of this.chunks) {
          if (c.group.position.z > maxZ) {
            maxZ = c.group.position.z;
          }
        }
        const newZ = maxZ + CHUNK_LENGTH;
        chunk.group.position.z = newZ;
        const newIndex = Math.round(newZ / CHUNK_LENGTH);
        chunk.zIndex = newIndex;
        this._populateScenery(chunk.group, newIndex);
      }
    }
  }

  reset() {
    for (let i = 0; i < NUM_CHUNKS; i++) {
      const chunkZ = (i - 2) * CHUNK_LENGTH;
      this.chunks[i].group.position.set(0, 0, chunkZ);
      this.chunks[i].zIndex = i;
      this._populateScenery(this.chunks[i].group, i);
    }
    this.ground.position.set(0, 0, 0);
    this.backgroundGroup.position.set(0, 0, 0);
    this.setFinishLineZ(FINISH_LINE_Z);

    if (this.lightningGroup) this.lightningGroup.visible = false;
    if (this.lightningBolt) this.lightningBolt.visible = false;
    if (this.lightningFlash) this.lightningFlash.intensity = 0;
    if (this.lightningStrikeLight) this.lightningStrikeLight.intensity = 0;
    if (this._lightning) {
      this._lightning.timer = 0;
      this._lightning.nextStrike = 5.5 + Math.random() * 5.5;
      this._lightning.boltLife = 0;
      this._lightning.pulses = [];
    }
  }
}

export { StraightWorld as TrackEnvironment };
