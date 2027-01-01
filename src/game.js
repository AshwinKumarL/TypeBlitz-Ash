import { makeSoloPassage } from '../shared/passageLibrary.js';
import { stepRouteMotion } from '../shared/vehicleMotion.js';
import { chooseStartupCar } from '../shared/startupCar.js';
import * as THREE from 'three';
import { StoryClient, openStoryMenu, freshCheckpoint, storySegmentFor } from './storyClient.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { StraightWorld, FINISH_LINE_Z } from './straightRoad.js';
import { SnowWorldView } from './snowWorldView.js';
import { MeridianEndless, ShuffledMeridian } from './meridianEndless.js';
import { SnowRaceView } from './snowRaceView.js';
import { NeonWorldView } from './neonWorldView.js';
import { updateHumanTypingPace, racePositionForProgress, quickMatchDistance } from '../shared/adaptiveBotPace.js';

// Longer than the server's typing ceiling allows anyone to cover in a 60 s Quick Match.
const QUICK_MATCH_ROUTE_M = 10500;
import { createFordAngliaCar, VehicleController, PLAYER_LANE_X } from './car.js';
import { createPlayerSupercarMesh } from './carModels.js';
import { StraightChaseCamera } from './camera.js';
import { SpeedEffects } from './speedEffects.js';
import { TypingEngine } from './typingEngine.js';
import { WPMCalculator } from './wpmCalculator.js';
import { AudioManager } from './audio.js';
import { readSettings } from './settings.js';
import { UIController } from './ui.js';
import { pickRaceMap } from './raceMapRotation.js';
import { BotManager } from './bots.js';
import { CAR_CATALOG, getRandomFleet, getCarMesh, preloadAllCarModels, preloadModelKey, isCarModelReady } from './carCatalog.js';
import { createCarReflectionEnvironment } from './carFinish.js';
import { CarPreviewShowcase } from './carPreview.js';
import { NetworkClient } from './network.js';
import { RemoteRacerManager } from './remoteRacers.js';
import { LANE_CENTERS, PAINT_PALETTE, TYPING_TEST_DURATIONS } from '../shared/raceConfig.js';

export class Game {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.state = 'MENU'; // 'MENU' | 'LOBBY' | 'COUNTDOWN' | 'PLAYING' | 'PAUSED' | 'FINISHED'
    this.mode = 'SOLO';  // 'SOLO' | 'ONLINE' | 'ENDLESS' | 'TYPING_TEST'
    this.endlessMapOrder = ['nightcity', 'forest', 'alpine'];
    this.endlessStartMapIndex = 0;
    this.endlessLastZoneIndex = 0;

    // Race Timing & Progress
    this.elapsedTimeSec = 0;
    this.sessionStartTime = 0;
    this.typingTestDurationSec = 60;
    this.typingTestStarted = false;
    this.lastNetSendMs = 0;
    this.localRacerId = null;
    this.latestStandings = null;

    // Randomize once per game load. Garage choices remain available during the session.
    let previousStartupCar = null;
    try {
      previousStartupCar = localStorage.getItem('ttd_last_startup_car') || localStorage.getItem('ttd_selected_car');
    } catch {}
    const startupCar = chooseStartupCar(CAR_CATALOG, PAINT_PALETTE, previousStartupCar);
    this.selectedCarId = startupCar.carId;
    this.selectedPaintHex = startupCar.paintHex;
    try { localStorage.setItem('ttd_last_startup_car', startupCar.carId); } catch {}

    // 1. Scene & Three.js Renderer
    this._initScene();
    this.raceCarEnvironment = createCarReflectionEnvironment(this.renderer);

    // 2. Straight Highway World (4 Lanes, Finish Line Arch at FINISH_LINE_Z, Continuous Terrain, 3 Playable Maps)
    const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const urlMap = urlParams?.get('map');
    this.currentMapId = (urlMap && ['alpine', 'forest', 'nightcity'].includes(urlMap))
      ? urlMap
      : 'forest'; // Always show Redwood Forest on the homepage background!
    const beforeWorld = new Set(this.scene.children);
    this.world = new StraightWorld(this.scene, this.currentMapId);
    const straightObjects = this.scene.children.filter(object => !beforeWorld.has(object));
    this.snowWorld = new SnowWorldView(this.scene, straightObjects);
    this.meridianWorld = new SnowWorldView(this.scene, straightObjects, MeridianEndless, '/models/meridian/endless');
    this.storyWorlds = {
      ember: new SnowWorldView(this.scene, straightObjects, ShuffledMeridian, '/models/ember/endless'),
      // Streamed city. The simpler set in /models/neon/endless is kept; swap this line to restore it.
      neon: new NeonWorldView(this.scene, straightObjects, {
        onDistrict: (name, distanceM) => this.ui.showZoneBanner(name, distanceM),
      })
    };
    this.snowRace = new SnowRaceView(this.scene, straightObjects);

    // 3. Player Car (Overhauled Aerodynamic Low-Poly GT Supercar with Dual Exhausts)
    this.carMesh = createPlayerSupercarMesh(0xe11d48, 0x0f172a);
    this.scene.add(this.carMesh);

    this.car = new VehicleController(this.carMesh);
    this.car.reset();

    // 4. Competitor Bot Cars (Solo mode) & Remote Racer Manager (Online mode)
    this.botManager = new BotManager(this.scene, this.raceCarEnvironment.texture);
    this.remoteRacers = new RemoteRacerManager(this.scene, this.raceCarEnvironment.texture);
    this.network = new NetworkClient();
    this.storyClient = new StoryClient(this.network);
    this.storyCheckpoint = null;
    this.lastStorySave = 0;
    window.addEventListener('pagehide', () => this._saveStory());
    for (const event of ['story-sync-conflict', 'story-sync-offline']) {
      window.addEventListener(event, () => this._storyNotice(event === 'story-sync-conflict'
        ? 'Story sync paused. A newer save exists on another device. Your local checkpoint is retained.'
        : 'Cloud sync is offline. Your checkpoint is saved on this device.'));
    }

    // 5. Chase Camera
    this.chaseCamera = new StraightChaseCamera(this.camera, this.car);
    this.menuAngle = 0;

    // 6. Dynamic Speed Effects (Wind Streaks)
    this.speedEffects = new SpeedEffects(this.scene);
    this.speedEffects.warmup(this.renderer, this.camera);

    // 7. Audio System (Engine Hum, Mechanical Key Clicks, Typo Sounds, Fanfare)
    this.audio = new AudioManager();
    this.storyWorlds.neon.audio = this.audio;

    // 8. Typing Engine & WPM Calculator
    this.typingEngine = new TypingEngine();
    this.wpmCalc = new WPMCalculator(3.5);

    // 9. Modern UI Controller + Hero 3D Car Turntable Showcase + Garage Showroom
    this.ui = new UIController({ carId: this.selectedCarId, paintHex: this.selectedPaintHex });
    const previewCanvas = this.ui.getPreviewCanvas();
    this.carPreview = previewCanvas ? new CarPreviewShowcase(previewCanvas, { staticView: true }) : null;
    if (this.carPreview) {
      const initialPreviewCar = CAR_CATALOG.find(car => car.id === this.selectedCarId) || CAR_CATALOG[0];
      this.carPreview.setCar(initialPreviewCar, this.selectedPaintHex);
    }
    const garageCanvas = this.ui.getGaragePreviewCanvas ? this.ui.getGaragePreviewCanvas() : null;
    this.garagePreview = garageCanvas ? new CarPreviewShowcase(garageCanvas) : null;

    // 10. Timer
    this.timer = new THREE.Timer();
    this.serverElapsedSec = 0;

    // Bindings
    this._setupTypingHooks();
    this._setupUIHooks();
    this._setupNetworkHooks();
    this._bindWindowEvents();

    // Initialize 3D Low-Poly Car Fleet & apply player's chosen car + Garage thumbnails
    preloadAllCarModels().then(async () => {
      this.setupRandomRaceFleet();
      this.applySelectedPlayerCar(this.selectedCarId, this.selectedPaintHex);
    }).catch(err => {
      console.warn('Car models preloading fallback:', err);
    });

    // Connect WebSocket & restore auth/guest profile
    this.network.connect();
    this._initAuthAndMenu();

    if (urlMap) {
      this.ui.setSelectedMap(this.currentMapId);
    }

    if (typeof window !== 'undefined') {
      window.game = this;
      if (urlParams && (urlParams.has('dev') || urlParams.has('view'))) {
        this._initDevMapViewer();
      }
    }

    this.ui.updateSentenceText(this.typingEngine.getCurrentSentence(), 0);

    // Start Animation Loop
    this._loop();
  }

  _initDevMapViewer() {
    if (typeof document === 'undefined') return;
    const bar = document.createElement('div');
    bar.id = 'dev-map-viewer-bar';
    bar.style.cssText = `
      position: fixed;
      top: 14px;
      right: 16px;
      z-index: 999999;
      background: rgba(15, 23, 42, 0.92);
      backdrop-filter: blur(10px);
      border: 1px solid rgba(148, 163, 184, 0.28);
      border-radius: 10px;
      padding: 8px 14px;
      display: flex;
      align-items: center;
      gap: 10px;
      font-family: var(--font-mono);
      font-size: 13px;
      color: #f8fafc;
      box-shadow: 0 10px 25px rgba(0,0,0,0.5);
    `;

    const label = document.createElement('span');
    label.innerHTML = '🗺️ <strong>Map:</strong>';
    bar.appendChild(label);

    const maps = [
      { id: 'alpine', name: 'Alpine' },
      { id: 'forest', name: 'Forest' },
      { id: 'nightcity', name: 'Night City' },
    ];

    maps.forEach((m) => {
      const btn = document.createElement('button');
      btn.textContent = m.name;
      btn.style.cssText = `
        padding: 5px 11px;
        border-radius: 6px;
        border: 1px solid ${this.currentMapId === m.id ? '#38bdf8' : 'rgba(255,255,255,0.18)'};
        background: ${this.currentMapId === m.id ? '#0284c7' : 'rgba(30, 41, 59, 0.85)'};
        color: #fff;
        cursor: pointer;
        font-weight: 500;
        transition: all 0.15s;
      `;
      btn.onclick = () => {
        this.currentMapId = m.id;
        this.world.setMap(m.id);
        this.ui.setSelectedMap(m.id);
        Array.from(bar.querySelectorAll('button')).forEach((b) => {
          b.style.borderColor = 'rgba(255,255,255,0.18)';
          b.style.background = 'rgba(30, 41, 59, 0.85)';
        });
        btn.style.borderColor = '#38bdf8';
        btn.style.background = '#0284c7';
      };
      bar.appendChild(btn);
    });

    const zBox = document.createElement('div');
    zBox.style.cssText = 'display:flex; align-items:center; gap:8px; margin-left:6px; border-left:1px solid rgba(255,255,255,0.18); padding-left:12px;';
    zBox.innerHTML = '<span>Scrub:</span>';
    const slider = document.createElement('input');
    slider.type = 'range';
    slider.min = '0';
    slider.max = '1250';
    slider.value = '0';
    slider.style.width = '110px';
    const valText = document.createElement('span');
    valText.textContent = '0m';
    valText.style.width = '48px';

    slider.oninput = (e) => {
      const z = parseFloat(e.target.value);
      valText.textContent = `${Math.round(z)}m`;
      this.car.position.z = z;
      if (this.carMesh) this.carMesh.position.z = z;
      this.world.update(z);
      this.chaseCamera.update(0.016, 0);
    };
    zBox.appendChild(slider);
    zBox.appendChild(valText);
    bar.appendChild(zBox);

    document.body.appendChild(bar);
  }

  async _initAuthAndMenu() {
    const user = await this.network.restoreSession();
    if (user) void this.storyClient.load().catch(() => {});
    if (user) {
      this.ui.updateProfileBadge(user.name, user);
      this.ui.hideAuth();
      this.ui.showMenu();
    } else if (this.network.guestName) {
      this.ui.updateProfileBadge(this.network.guestName, null);
      this.ui.hideAuth();
      this.ui.showMenu();
    } else {
      this.ui.showMenu();
      this.ui.showAuth('');
    }
    this._refreshHomeProgress();
  }

  _pickRandomMap(includeSnow = false) {
    if (includeSnow && Math.random() < 0.25) {
      this.currentMapId = 'snowworld';
      this.snowRaceSeed = globalThis.crypto?.randomUUID?.() || String(Date.now()) + Math.random();
      this.world.setMap('alpine');
      this.audio?.setMapAmbience?.('alpine');
      this.ui.setSelectedMap('snowworld');
      return 'snowworld';
    }
    let storage;
    try {
      storage = globalThis.localStorage;
    } catch {
      // In-session selection does not require browser storage.
    }
    this._raceMapRotation = pickRaceMap(this._raceMapRotation, storage);
    const picked = this._raceMapRotation.last;
    this.currentMapId = picked;
    this.world.setMap(picked);
    this.audio?.setMapAmbience?.(picked);
    this.ui.setSelectedMap(picked);
    return picked;
  }

  _loadRecentRaces() {
    if (typeof localStorage === 'undefined') return [];
    try {
      const raw = localStorage.getItem('ttd_recent_races');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  _localTypingTestStorageKey(kind) {
    const owner = this.network?.user?.id || (this.network?.token ? 'account' : (this.network?.guestName || 'guest'));
    return `ttd_typing_test_${kind}_${owner}`;
  }

  _loadRecentTypingTests() {
    if (typeof localStorage === 'undefined') return [];
    try {
      const list = JSON.parse(localStorage.getItem(this._localTypingTestStorageKey('records')) || '[]');
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  }

  _loadLocalTypingStats() {
    if (typeof localStorage === 'undefined') return { typingTests: 0, bestWpm: 0, bestAccuracy: 0 };
    try {
      const stats = JSON.parse(localStorage.getItem(this._localTypingTestStorageKey('stats')) || '{}');
      return {
        typingTests: Number(stats.typingTests) || 0,
        bestWpm: Number(stats.bestWpm) || 0,
        bestAccuracy: Number(stats.bestAccuracy) || 0,
      };
    } catch {
      return { typingTests: 0, bestWpm: 0, bestAccuracy: 0 };
    }
  }

  _recordLocalTypingTest(record) {
    if (typeof localStorage === 'undefined') return;
    try {
      const stats = this._loadLocalTypingStats();
      stats.typingTests += 1;
      stats.bestWpm = Math.max(stats.bestWpm, Math.round(record.peakWpm || record.avgWpm || 0));
      stats.bestAccuracy = Math.max(stats.bestAccuracy, Number(record.accuracy) || 0);
      const records = [record, ...this._loadRecentTypingTests()].slice(0, 10);
      localStorage.setItem(this._localTypingTestStorageKey('stats'), JSON.stringify(stats));
      localStorage.setItem(this._localTypingTestStorageKey('records'), JSON.stringify(records));
    } catch {
      // Keep the completed test playable if local storage is unavailable or full.
    }
    this._refreshHomeProgress();
  }

  _recordRecentRace(entry) {
    if (typeof localStorage === 'undefined') return;
    try {
      const list = this._loadRecentRaces();
      list.unshift(entry);
      localStorage.setItem('ttd_recent_races', JSON.stringify(list.slice(0, 20)));
    } catch {
      // ignore storage quota errors
    }
    this._refreshHomeProgress();
  }

  _refreshHomeProgress() {
    const userId = this.network.user?.id;
    if (this.accountRecentUserId !== userId) {
      this.accountRecentUserId = userId || null;
      this.accountRecentRaces = null;
    }
    const recentTypingTests = [
      ...(this.network.user?.recentTypingTests || []),
      ...this._loadRecentTypingTests(),
    ].sort((a, b) => new Date(b.completedAt || 0) - new Date(a.completedAt || 0)).slice(0, 8);
    const localTypingStats = this._loadLocalTypingStats();
    this.ui.updateProgress({
      user: this.network.user || null,
      recentRaces: this.network.user
        ? (this.accountRecentRaces || this._loadRecentRaces())
        : this._loadRecentRaces(),
      recentTypingTests,
      localTypingStats,
    });
    if (!userId || typeof this.network.fetchRecentRaces !== 'function') {
      this.accountRecentRaces = null;
      return;
    }
    this.network.fetchRecentRaces().then((races) => {
      if (this.network.user?.id !== userId) return;
      this.accountRecentRaces = races;
      this.ui.updateProgress({
        user: this.network.user,
        recentRaces: races,
        recentTypingTests: [
          ...(this.network.user?.recentTypingTests || []),
          ...this._loadRecentTypingTests(),
        ].sort((a, b) => new Date(b.completedAt || 0) - new Date(a.completedAt || 0)).slice(0, 8),
        localTypingStats: this._loadLocalTypingStats(),
      });
    });
  }

  applySelectedPlayerCar(carId, paintHex) {
    const selectedDef = CAR_CATALOG.find(c => c.id === carId);
    if (selectedDef?.fixedAppearance) paintHex = selectedDef.defaultColor;
    this.selectedCarId = carId;
    this.selectedPaintHex = paintHex;
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem('ttd_selected_car', carId);
        localStorage.setItem('ttd_selected_paint', String(paintHex));
      } catch {}
    }
    const def = CAR_CATALOG.find(c => c.id === carId) || CAR_CATALOG[0];
    if (!isCarModelReady(def.key)) {
      preloadModelKey(def.key).then(() => {
        if (this.selectedCarId === carId) this.applySelectedPlayerCar(carId, this.selectedPaintHex);
      }).catch(err => console.warn('Car model load failed; keeping fallback:', def.key, err));
    }
    const mesh = getCarMesh(def, paintHex, this.raceCarEnvironment?.texture);
    if (mesh && this.car) {
      this.car.setCarMesh(mesh);
      this.playerCarDef = def;
      if (this.speedEffects && def.tailpipeOffsets) {
        this.speedEffects.setTailpipeOffsets(def.tailpipeOffsets);
      }
    }
    if (this.carPreview) {
      this.carPreview.setCar(def, paintHex);
    }
    if (this.garagePreview) {
      this.garagePreview.setCar(def, paintHex);
    }
  }

  _assignRandomPlayerCar() {
    const randomCar = CAR_CATALOG[Math.floor(Math.random() * CAR_CATALOG.length)] || CAR_CATALOG[0];
    const colors = PAINT_PALETTE.filter(p => p.hex !== this.selectedPaintHex);
    const randomPaint = colors[Math.floor(Math.random() * colors.length)]?.hex ?? randomCar.defaultColor;
    this.applySelectedPlayerCar(randomCar.id, randomPaint);
    if (this.ui) {
      this.ui.selectedCarId = randomCar.id;
      this.ui.selectedPaintHex = randomPaint;
      if (this.ui.homeView && this.ui.homeView.setCarSelection) {
        this.ui.homeView.setCarSelection(randomCar.id, randomPaint);
      }
      if (this.ui.garageView && this.ui.garageView.setSelectedCar) {
        this.ui.garageView.setSelectedCar(randomCar.id, randomPaint);
      }
    }
  }

  // -------------------------------------------------------------------------
  // Randomize Race Fleet (Player uses chosen car; Solo Bots randomized)
  // -------------------------------------------------------------------------
  setupRandomRaceFleet() {
    const fleet = getRandomFleet(4);
    if (!fleet || fleet.length < 4) return;

    this.applySelectedPlayerCar(this.selectedCarId, this.selectedPaintHex);

    // 1, 2, 3: Competitor Bots
    if (this.botManager) {
      this.botManager.randomizeFleet([fleet[1], fleet[2], fleet[3]]);
    }
  }

  // -------------------------------------------------------------------------
  // Three.js Scene Setup
  // -------------------------------------------------------------------------
  _initScene() {
    this.scene = new THREE.Scene();

    const aspect = window.innerWidth / window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(58, aspect, 0.5, 1400);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    // Selective Bloom Post-Processing (light bloom for emissive windows & lamps, disabled on low quality)
    this._initPostProcessing();
  }

  _initPostProcessing() {
    this.bloomEnabled = this._shouldEnableBloom();
    if (!this.bloomEnabled) return;

    try {
      const renderTarget = new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight, {
        type: THREE.HalfFloatType,
        format: THREE.RGBAFormat,
        colorSpace: THREE.SRGBColorSpace,
      });

      this.composer = new EffectComposer(this.renderer, renderTarget);
      const renderPass = new RenderPass(this.scene, this.camera);
      this.composer.addPass(renderPass);

      // Light selective bloom: threshold at 1.35 so only bright emissive windows/lamps/flames glow
      const bloomPass = new UnrealBloomPass(
        new THREE.Vector2(window.innerWidth, window.innerHeight),
        0.22,  // subtle glow strength
        0.22,  // radius
        1.35   // selective threshold so car paint never blows out
      );
      this.composer.addPass(bloomPass);

      const outputPass = new OutputPass();
      this.composer.addPass(outputPass);
    } catch (e) {
      console.warn('Selective bloom init failed, using standard render:', e);
      this.bloomEnabled = false;
      this.composer = null;
    }
  }

  _shouldEnableBloom() {
    if (typeof window === 'undefined') return false;
    const queryLow = new URLSearchParams(window.location.search).get('quality') === 'low';
    const storageLow = localStorage.getItem('ttd_quality') === 'low';
    const lowPerfDevice = (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2)
      || /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent || '');
    return !(queryLow || storageLow || lowPerfDevice);
  }

  setBloomEnabled(enabled) {
    this.bloomEnabled = Boolean(enabled);
  }

  // -------------------------------------------------------------------------
  // Typing Engine Callbacks
  // -------------------------------------------------------------------------
  _setupTypingHooks() {
    this.typingEngine.onCorrectKey = (key, charIndex, nowMs) => {
      if (this.state === 'MENU') {
        this.startGame();
      }
      this._startTypingTestTimer(nowMs);
      this.wpmCalc.recordKeystroke(true, nowMs);
      this.audio.playKeyClick(key === ' ');
      this.ui.updateSentenceText(this.typingEngine.getCurrentSentence(), charIndex);
    };

    this.typingEngine.onIncorrectKey = (expected, typed, charIndex, nowMs) => {
      if (this.state === 'MENU') {
        this.startGame();
      }
      this._startTypingTestTimer(nowMs);
      this.wpmCalc.recordKeystroke(false, nowMs);
      this.audio.playKeyError();
      this.ui.flashTypo();

      // Racing modes penalize errors; the timed test keeps errors visual and non-blocking.
      if (this.mode !== 'TYPING_TEST') {
        this.car.applyMistakePenalty(14);
        if (this.speedEffects) {
          this.speedEffects.spawnBrakePuff(this.car.position.x, this.car.position.z);
        }
      }
    };

    this.typingEngine.onSentenceComplete = (completed, next, count, nowMs) => {
      if (this.mode === 'ENDLESS' && this.storyCheckpoint && next !== completed) {
        this.storyCheckpoint.segment++;
      }
      this.audio.playSentenceComplete();
      this.ui.updateSentenceText(next, 0);
    };

    this.typingEngine.onFinish = () => {
      // Online results arrive from the server after all racers finish or time expires.
      if (this.state === 'PLAYING' && this.mode !== 'ONLINE') {
        this._finishChallenge();
      }
    };

    // Multi-Tier Nitro Boost Triggered by clean streaks!
    this.typingEngine.onBoostTriggered = (info) => {
      if (this.state === 'PLAYING' && this.mode !== 'TYPING_TEST') {
        const duration = info.durationSec || 3.2;
        const level = info.level || 1;
        const speedBonus = info.speedBonus || 30;

        this.speedEffects.triggerBoost(level, duration);
        this.car.applyBoost(duration, speedBonus);
        this.ui.showBoostBanner(level, duration);

        if (this.audio.playBoostSound) {
          this.audio.playBoostSound(level);
        }
      }
    };

    this.typingEngine.onFirstKey = () => {};

    this.typingEngine.startListening();
  }

  // -------------------------------------------------------------------------
  // UI Hooks
  // -------------------------------------------------------------------------
  _setupUIHooks() {
    this.ui.onPlay = () => this.startGame();
    this.ui.onPlayEndless = () => this.openStoryMenu();
    this.ui.onPlayTypingTest = (durationSec) => this.startTypingTest(durationSec);
    this.ui.onLeaveTypingTest = () => {
      // A finished or paused test must reset too: left in FINISHED, the next sign-in
      // hid the whole menu and Enter on the home screen started an unseen test.
      if (this.mode === 'TYPING_TEST' && this.state !== 'MENU') {
        this.typingEngine.setActive(false);
        this.audio.stopEngine();
        this.audio.stopMusic();
        this.audio.stopTireScreech();
        this.typingTestStarted = false;
        this.state = 'MENU';
        this.mode = 'SOLO';
        this.ui.setTypingTestHUD(false);
      }
    };
    this.ui.onQuickMatch = () => this.enterQuickMatch();
    this.ui.onRoomMatch = (action, code) => this.enterRoomMatch(action, code);
    this.ui.onStartPrivate = () => this.network.startPrivateRoom();
    this.ui.onCancelQueue = () => this.cancelQuickMatch();
    this.ui.onRetryQueue = () => this.lastRoomRequest
      ? this.enterRoomMatch(this.lastRoomRequest.action, this.lastRoomRequest.code)
      : this.enterQuickMatch();
    this.ui.onLeaveMatch = () => {
      if (this.mode === 'ENDLESS') {
        this.leaveEndlessGame();
      } else if (this.mode === 'TYPING_TEST') {
        this.returnToHome();
      } else if (this.mode === 'SOLO') {
        this.returnToHome();
      } else {
        this.leaveOnlineMatch();
      }
    };
    this.ui.onReturnHome = () => this.returnToHome();
    this.ui.onResume = () => this.resumeGame();
    this.ui.onRestart = () => {
      if (this.mode === 'ONLINE') {
        this.enterQuickMatch();
      } else if (this.mode === 'ENDLESS') {
        this.returnToHome();
        this.openStoryMenu();
      } else if (this.mode === 'TYPING_TEST') {
        this.startTypingTest(this.typingTestDurationSec);
      } else {
        this.restartGame();
      }
    };
    this.ui.onPauseClick = () => this.togglePause();
    this.ui.onMuteToggle = (muted) => this.audio.setMuted(muted);
    this.ui.onTestNitro = () => {
      if (this.carPreview && this.carPreview.triggerNitroPreview) {
        this.carPreview.triggerNitroPreview(1.6);
      }
      if (this.audio && this.audio.playBoostSound) {
        this.audio.playBoostSound(1);
      }
    };
    this.ui.onSelectCar = (carId, paintHex) => {
      this.applySelectedPlayerCar(carId, paintHex);
      if (this.audio && this.audio.playKeyClick) {
        this.audio.playKeyClick(false);
      }
    };
    this.ui.onSelectMap = (mapId) => {
      this.currentMapId = mapId;
      this.world.setMap(mapId);
      if (this.audio && this.audio.setMapAmbience) this.audio.setMapAmbience(mapId);
      this.ui.setSelectedMap(mapId);
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('ttd_selected_map', mapId);
      }
    };
    const applyPreferences = ({ position, music }) => {
      this.ui.applyTypingPosition?.(position);
      this.audio?.setMusicVolume?.(music);
    };
    this.ui.initSettings?.({
      onChange: applyPreferences,
      onGuestName: name => {
        if (this.network.user) return;
        const clean = this.network.setGuestName(name);
        this.ui.updateProfileBadge(clean, null);
        this._refreshHomeProgress();
      },
      onResetStory: id => this.storyClient.forStory(id).reset(),
      onAccount: () => this.ui.showAuth(this.network.getDisplayName(), true)
    });
    applyPreferences(readSettings());
    this.ui.onOpenSettings = () => this.ui.settingsDialog.open(this.network.getDisplayName(), Boolean(this.network.user));
    this.ui.onOpenAuth = () => {
      this.ui.showAuth(this.network.getDisplayName());
    };
    this.ui.onLogout = async () => {
      const guestName = this.network.guestName || 'Guest';
      for (const client of this.storyClient.registry.values()) client.readyKey = null;
      await this.network.logout();
      this.network.setGuestName(guestName);
      this.ui.updateProfileBadge(guestName, null);
      this._refreshHomeProgress();
    };
    this.ui.onGuestSubmit = (name) => {
      const isFirstGuest = !this.network.guestName;
      const clean = this.network.setGuestName(name);
      if (isFirstGuest) {
        this._assignRandomPlayerCar();
      }
      this.ui.updateProfileBadge(clean, null);
      this._refreshHomeProgress();
      this.ui.hideAuth();
      if (this.state === 'MENU') this.ui.showMenu();
      else this.ui.hideMenu();
    };
    this.ui.onRegister = async (payload) => {
      const res = await this.network.register(payload);
      if (res && !res.error) {
        this._assignRandomPlayerCar();
      }
      if (res.user) {
        void this.storyClient.load().catch(() => {});
        this.ui.updateProfileBadge(res.user.name, res.user);
        this._refreshHomeProgress();
        this.ui.hideAuth();
        if (this.state === 'MENU') this.ui.showMenu();
        else this.ui.hideMenu();
      }
      return res;
    };
    this.ui.onLogin = async (payload) => {
      const res = await this.network.login(payload);
      if (res.user) {
        void this.storyClient.load().catch(() => {});
        this.ui.updateProfileBadge(res.user.name, res.user);
        this._refreshHomeProgress();
        this.ui.hideAuth();
        if (this.state === 'MENU') this.ui.showMenu();
        else this.ui.hideMenu();
      }
      return res;
    };
  }

  _setupNetworkHooks() {
    this.network.onRaceStatsUpdated = (stats) => {
      if (!this.network.user || !stats) return;
      this.network.user.stats = stats;
      this.ui.updateProfileBadge(this.network.user.name, this.network.user);
      this._refreshHomeProgress();
    };

    this.network.onOnlineCount = (counts) => {
      this.ui.updateOnlineCount(counts);
    };

    this.network.onConnectionChange = (connected) => {
      if (!connected) this.ui.updateOnlineCount(null);
      if (!connected && this.mode === 'ONLINE' && ['LOBBY', 'COUNTDOWN', 'PLAYING', 'PAUSED'].includes(this.state)) {
        this.ui.showConnectionNotice('Connection lost — Reconnecting...');
      } else if (connected && !this.network.activeSession) {
        this.ui.hideConnectionNotice();
      }
    };

    this.network.onQueueUpdate = (msg) => {
      this.state = 'LOBBY';
      if (msg.mapId && msg.mapId !== this.currentMapId) {
        this.currentMapId = msg.mapId;
        this.world.setMap(this.currentMapId === 'snowworld' ? 'alpine' : this.currentMapId);
        if (this.audio && this.audio.setMapAmbience) this.audio.setMapAmbience(this.currentMapId);
        this.ui.setSelectedMap(this.currentMapId);
      }
      this.ui.hideConnectionNotice();
      this.ui.hideGarage();
    this.ui.hideMenu();
      this.ui.hideFinish();
      this.ui.showLobby();
      this.ui.updateLobby(msg);
    };

    this.network.onQueueError = (errMsg) => {
      if (this.state === 'LOBBY') {
        this.ui.setLobbyError(errMsg);
      }
    };

    this.network.onMatchFound = (msg) => {
      this.mode = 'ONLINE';
      this.state = 'COUNTDOWN';
      this.localRacerId = msg.yourId;
      this.timedQuickMatch = Boolean(msg.timedQuickMatch);
      this.latestStandings = null;
      this.onlineRank = null;
      this.serverElapsedSec = 0;

      this.audio.init();
      this.audio.startMusic();
      this.ui.hideConnectionNotice();
      this.ui.hideLobby();
      this.ui.hideGarage();
      this.ui.hideMenu();
      this.ui.hideFinish();

      this.currentMapId = msg.mapId || 'alpine';
      this.snowRaceSeed = msg.worldSeed;
      // Online races finish at the finish line when the shared passage is completed.
      this.world.setEndlessMode(Boolean(msg.timedQuickMatch));
      this.ui.setEndlessHUD(false);
      this.world.setMap(this.currentMapId === 'snowworld' ? 'alpine' : this.currentMapId);
      if (this.audio && this.audio.setMapAmbience) this.audio.setMapAmbience(this.currentMapId);
      this.ui.setSelectedMap(this.currentMapId);

      this.botManager.getBots().forEach(b => { if (b.mesh) b.mesh.visible = false; });

      const laneX = LANE_CENTERS[msg.yourLaneIndex] ?? 0;
      this.applySelectedPlayerCar(this.selectedCarId, this.selectedPaintHex);
      this.car.reset(laneX);
      this.dynamicFinishZ = FINISH_LINE_Z;
    this.finishLineLocked = false;
      this.finishLineLocked = false;
      this.world.reset();
      this.chaseCamera.snap();
      this.chaseCamera.startIntro();
      this.ui.showRaceIntro(this.currentMapId);
      this.speedEffects.reset();

      this.remoteRacers.setupMatchRacers(msg.racers, msg.yourId);

      this.typingEngine.reset(msg.passage);
      this.typingEngine.isRaceMode = true;
      this.typingEngine.setActive(false); // Locked until GO!
      this.wpmCalc.reset();

      this.ui.showHUD();
      this.ui.updateSentenceText(this.typingEngine.getCurrentSentence(), 0);
    };

    this.network.onCountdown = (val) => {
      if (val > 0) {
        this.ui.showCountdown(val);
        if (this.audio.playCountdownBeep) {
          this.audio.playCountdownBeep(false);
        }
      } else {
        this.ui.showCountdown(0);
        setTimeout(() => this.ui.hideCountdown(), 700);
        this.state = 'PLAYING';
        this.elapsedTimeSec = 0;
        this.serverElapsedSec = 0;
        this.sessionStartTime = performance.now();
        this.wpmCalc.reset();
        this.wpmCalc.start(this.sessionStartTime);
        this.typingEngine.setActive(true);
        this.audio.startEngine();
        if (this.audio.playCountdownBeep) {
          this.audio.playCountdownBeep(true);
        }
      }
    };

    this.network.onRaceState = (msg) => {
      if (this.mode !== 'ONLINE') return;
      if (typeof msg.elapsedSec === 'number') {
        this.serverElapsedSec = msg.elapsedSec;
        if (this.state === 'PLAYING' || this.state === 'PAUSED') {
          this.elapsedTimeSec = msg.elapsedSec;
        }
      }
      this.onlineRank = msg.racers?.find(r => r.id === this.localRacerId)?.rank ?? this.onlineRank;
      this.remoteRacers.applyServerState(msg.racers);
    };

    this.network.onRoomRestored = (msg) => {
      this.ui.hideConnectionNotice();
      this.mode = 'ONLINE';
      this.localRacerId = msg.yourId;
      this.timedQuickMatch = Boolean(msg.timedQuickMatch);
      this.snowRaceSeed = msg.worldSeed;

      if (msg.mapId && msg.mapId !== this.currentMapId) {
        this.currentMapId = msg.mapId;
        this.world.setMap(this.currentMapId === 'snowworld' ? 'alpine' : this.currentMapId);
        this.ui.setSelectedMap(this.currentMapId);
      }

      if (msg.status === 'WAITING') {
        this.state = 'LOBBY';
        this.ui.showLobby();
        this.ui.updateLobby(msg);
        return;
      }

      this.ui.hideLobby();
      this.ui.hideGarage();
    this.ui.hideMenu();
      this.ui.hideFinish();
      this.botManager.getBots().forEach(b => { if (b.mesh) b.mesh.visible = false; });

      const laneX = LANE_CENTERS[msg.yourLaneIndex] ?? 0;
      this.car.setLaneX(laneX);
      if (typeof msg.yourZ === 'number' && msg.yourZ > this.car.position.z) {
        this.car.position.z = msg.yourZ;
      }
      this.chaseCamera.snap();

      this.remoteRacers.setupMatchRacers(msg.racers, msg.yourId);
      this.remoteRacers.applyServerState(msg.racers);

      if (this.typingEngine.getCurrentSentence() !== msg.passage) {
        this.typingEngine.reset(msg.passage);
      }
      if (typeof msg.yourCharIndex === 'number' && msg.yourCharIndex > this.typingEngine.getCharIndex()) {
        this.typingEngine.charIndex = msg.yourCharIndex;
      }
      this.ui.updateSentenceText(this.typingEngine.getCurrentSentence(), this.typingEngine.getCharIndex());
      this.ui.showHUD();
      this.audio.startMusic();

      if (msg.status === 'COUNTDOWN') {
        this.state = 'COUNTDOWN';
        this.typingEngine.setActive(false);
        this.ui.showCountdown(msg.countdown || 1);
      } else {
        this.state = 'PLAYING';
        this.elapsedTimeSec = msg.elapsedSec || this.elapsedTimeSec;
        this.serverElapsedSec = this.elapsedTimeSec;
        this.typingEngine.setActive(true);
        this.ui.hideCountdown();
        this.audio.startEngine();
      }
    };

    this.network.onRoomLost = (msg) => {
      this.ui.hideConnectionNotice();
      this.typingEngine.setActive(false);
      this.audio.stopEngine();
      this.audio.stopMusic();
      this.audio.stopTireScreech();
      this.remoteRacers.clear();
      this.ui.updateNameplates([]);
      this.ui.hideLobby();
      this.ui.hideCountdown();
      this.ui.hideRaceIntro();
      this.ui.hidePause();
      this.ui.hideHUD();
      if (this.state !== 'FINISHED') {
        this.mode = 'SOLO';
        this.state = 'MENU';
        this.ui.showMenu();
        this.ui.showConnectionNotice(msg?.reason || 'Match connection lost.');
        setTimeout(() => this.ui.hideConnectionNotice(), 4000);
      }
    };

    this.network.onMatchEnd = (msg) => {
      if (this.mode !== 'ONLINE') return;
      this.latestStandings = (msg.standings || []).map(s => ({
        ...s,
        isLocal: s.id === this.localRacerId,
      }));
      this.matchEndReason = msg.reason || 'completed';
      if (typeof msg.elapsedSec === 'number') this.elapsedTimeSec = msg.elapsedSec;
      this.typingEngine.setActive(false);
      this.audio.updateEngine(0, false);
      this.ui.hideLobby();
      this.ui.hideCountdown();
      this.ui.hidePause();

      if (this.state !== 'FINISHED') {
        this.state = 'FINISHED';
        this.finishedAt = performance.now();
        this.audio.stopMusic();
        this.audio.playLapComplete();
      }
      this._recordOnlineFinishOnce();
      this._renderFinishScreen();
      if (this.network.user) {
        this.network.restoreSession().then((user) => {
          if (!user || this.network.user?.id !== user.id) return;
          this._refreshHomeProgress();
          this.ui.updateProfileBadge(user.name, user);
        });
      }
    };
  }

  enterRoomMatch(action, code = '') {
    this.lastRoomRequest = { action, code };
    this.enterQuickMatch(true);
    this.network.joinQueue({
      carId: this.selectedCarId, paintHex: this.selectedPaintHex,
      roomAction: action, roomCode: code,
    });
  }

  enterQuickMatch(privateRequest = false) {
    this.mode = 'ONLINE';
    this.state = 'LOBBY';
    this.raceLogged = false;
    this.ui.hideGarage();
    this.ui.hideMenu();
    this.ui.hideFinish();
    this.ui.hidePause();
    this.ui.showLobby();
    this.ui.setLobbyConnecting();
    if (privateRequest) return;
    this.lastRoomRequest = null;
    const mapToUse = this._pickRandomMap();
    this.network.joinQueue({
      carId: this.selectedCarId,
      paintHex: this.selectedPaintHex,
      mapId: mapToUse,
    });
  }

  cancelQuickMatch() {
    this.network.leaveQueue();
    this.audio.stopEngine();
    this.audio.stopMusic();
    this.ui.hideConnectionNotice();
    this.ui.hideLobby();
    this.state = 'MENU';
    this.mode = 'SOLO';
    this._refreshHomeProgress();
    this.ui.showMenu();
  }

  leaveOnlineMatch() {
    this.network.leaveQueue();
    this.returnToHome();
  }

  returnToHome() {
    this._saveStory();
    this.typingEngine.setActive(false);
    this.audio.stopEngine();
    this.audio.stopMusic();
    this.audio.stopTireScreech();
    this.ui.hideRaceIntro();
    this.remoteRacers.clear();
    this.ui.updateNameplates([]);
    this.ui.hideConnectionNotice();
    this.ui.hidePause();
    this.ui.hideCountdown();
    this.ui.hideFinish();
    this.ui.hideHUD();
    this.ui.hideTypingTestPage();
    this.ui.setTypingTestHUD(false);
    this.ui.setEndlessHUD(false);
    this.world.setEndlessMode(false);
    this.typingTestStarted = false;
    this.mode = 'SOLO';
    this.state = 'MENU';
    this.currentMapId = 'forest';
    this.world.setMap('forest');
    this._menuCruiseZ = 0;
    this.car.reset(PLAYER_LANE_X);
    this.world.reset();
    this._refreshHomeProgress();
    this.ui.showMenu();
  }

  _bindWindowEvents() {
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      if (this.composer) {
        this.composer.setSize(window.innerWidth, window.innerHeight);
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.togglePause();
      } else if (e.key === 'Enter') {
        // A focused control or open dialog owns Enter.
        if (e.repeat || e.target?.closest?.('button, input, select, textarea, a, summary, dialog')
          || document.querySelector('dialog[open]')) return;
        const authOpen = this.ui.authView && this.ui.authView.el.style.display !== 'none';
        if (this.state === 'MENU' && !authOpen && this._isHomeOnScreen()) {
          this.startGame();
        } else if (this.state === 'FINISHED') {
          // Same action as the PLAY AGAIN button (Endless used to start a solo race here).
          e.preventDefault();
          this.ui.onRestart?.();
        }
      }
    });
  }

  // Enter is the Solo Practice shortcut only while the mode tiles are really showing,
  // not behind Progress, Typing Test, Garage or a lobby.
  _isHomeOnScreen() {
    const tile = document.querySelector('#menu-overlay.is-play-page .tb-mode-tile');
    if (!tile) return false;
    const box = tile.getBoundingClientRect();
    if (!box.width) return false;
    const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    return tile.contains(top);
  }

  // -------------------------------------------------------------------------
  // Game Lifecycle State Machine
  // -------------------------------------------------------------------------
  startGame() {
    if (this.state === 'PLAYING') return;

    this.mode = 'SOLO';
    this.raceLogged = false;
    this.remoteRacers.clear();
    this.botManager.getBots().forEach(b => { if (b.mesh) b.mesh.visible = true; });
    this.ui.updateNameplates([]);

    this.audio.init();
    this.audio.startEngine();
    this.audio.startMusic();

    this.state = 'PLAYING';
    this.elapsedTimeSec = 0;
    this.sessionStartTime = performance.now();

    const mapToUse = this._pickRandomMap(true);
    this.snowRaceSeed = globalThis.crypto?.randomUUID?.() || String(Date.now());
    this.world.setEndlessMode(false);
    this.ui.setEndlessHUD(false);
    this.setupRandomRaceFleet();
    this._menuCruiseZ = 0;
    this.world.reset();
    this.car.reset(PLAYER_LANE_X);
    this.world.reset();
    this.chaseCamera.snap();
    this.chaseCamera.startIntro();
    this.ui.showRaceIntro(mapToUse);

    this.typingEngine.reset(makeSoloPassage());
    this.dynamicFinishZ = FINISH_LINE_Z;
    this.finishLineLocked = false;
    this.typingEngine.isRaceMode = true;
    this.typingEngine.setActive(true);
    this.wpmCalc.reset();
    this.wpmCalc.start(this.sessionStartTime);
    this.soloPace = null;
    this.botManager.reset();

    this.ui.hideGarage();
    this.ui.hideMenu();
    this.ui.hidePause();
    this.ui.hideFinish();
    this.ui.showHUD();
    this.ui.updateSentenceText(this.typingEngine.getCurrentSentence(), this.typingEngine.getCharIndex());
  }

  _storyNotice(message) {
    let notice = document.getElementById('tb-story-notice');
    if (!notice) {
      notice = document.createElement('div'); notice.id = 'tb-story-notice';
      notice.setAttribute('role', 'status');
      Object.assign(notice.style, { position:'fixed', top:'16px', left:'50%', transform:'translateX(-50%)',
        zIndex:10000, padding:'12px 18px', background:'#302345', color:'#f2e6ff',
        border:'1px solid #bd8cff', borderRadius:'8px', maxWidth:'80vw' });
      document.body.appendChild(notice);
    }
    notice.textContent = message;
    clearTimeout(this.storyNoticeTimer);
    this.storyNoticeTimer = setTimeout(() => notice.remove(), 7000);
  }
  openStoryMenu() {
    // Start loading the coastal road while the player reads the story cards.
    void this.meridianWorld.preload('the-meridian-run').catch(() => {});
    openStoryMenu(this.storyClient, (checkpoint, client) => {
      this.storyClient = client;
      this.startEndlessGame(checkpoint);
    });
  }
  _saveStory() {
    if (this.mode !== 'ENDLESS' || !this.storyCheckpoint || !this.wpmCalc) return;
    this.storyCheckpoint = { ...this.storyCheckpoint, charIndex: this.typingEngine.getCharIndex(),
      elapsedMs: Math.round(this.elapsedTimeSec * 1000), wordsCompleted: this.typingEngine.cumulativeWordsTyped || 0, correctChars: this.wpmCalc.totalCorrectChars,
      attempts: this.wpmCalc.totalAttemptedChars };
    this.storyClient.save(this.storyCheckpoint);
  }
  startEndlessGame(checkpoint = freshCheckpoint()) {
    this.snowWorld.stop();
    this.meridianWorld.stop();
    Object.values(this.storyWorlds).forEach(world => world.stop());
    this.mode = 'ENDLESS';
    this.raceLogged = false;
    this.remoteRacers.clear();
    // No bots in Endless Mode!
    this.botManager.getBots().forEach(b => { if (b.mesh) b.mesh.visible = false; });
    this.ui.updateNameplates([]);

    this.audio.init();
    this.audio.startEngine();
    this.audio.startMusic();

    this.state = 'PLAYING';
    this.elapsedTimeSec = 0;
    this.sessionStartTime = performance.now();

    const story = this.storyClient.storyId;
    const streamed = story === 'whiteout' ? this.snowWorld : story === 'meridian' ? this.meridianWorld : this.storyWorlds[story];
    this.endlessWorld = streamed;
    const startMap = streamed ? (story === 'whiteout' ? 'snowworld' : story) : this._pickRandomMap();
    this.currentMapId = startMap;
    this.endlessStartMapIndex = Math.max(0, this.endlessMapOrder.indexOf(startMap));
    this.endlessLastZoneIndex = 0;

    this.world.setEndlessMode(true);
    if (!streamed) this.world.setMap(startMap);
    if (this.audio && this.audio.setMapAmbience) this.audio.setMapAmbience(story === 'neon' ? 'nightcity' : startMap);
    this.ui.setSelectedMap(startMap);

    this.applySelectedPlayerCar(this.selectedCarId, this.selectedPaintHex);
    this.car.reset(PLAYER_LANE_X);
    this.world.reset();
    this.chaseCamera.snap();
    if (!checkpoint.segment && !checkpoint.charIndex && !checkpoint.elapsedMs) {
      this.chaseCamera.startIntro();
      this.ui.showRaceIntro(startMap);
    }
    this.speedEffects.reset();

    const legacySeed = story === 'whiteout' ? 'whiteout-express'
      : story === 'meridian' ? 'the-meridian-run' : story;
    const hasProgress = Boolean(checkpoint.segment || checkpoint.charIndex || checkpoint.correctChars);
    this.storyCheckpoint = { ...checkpoint, routeSeed: checkpoint.routeSeed
      || (hasProgress ? legacySeed : (globalThis.crypto?.randomUUID?.() || String(Date.now()))) };
    this.elapsedTimeSec = checkpoint.elapsedMs / 1000;
    this.typingEngine.reset(storySegmentFor(this.storyClient.storyId, checkpoint.segment).text);
    this.typingEngine.charIndex = checkpoint.charIndex;
    this.typingEngine._recalculateWordsTyped();
    this.typingEngine.cumulativeWordsTyped = checkpoint.wordsCompleted || 0;
    this.typingEngine.isRaceMode = false;
    this.typingEngine.nextPassage = () => storySegmentFor(this.storyClient.storyId, this.storyCheckpoint.segment + 1).text;
    this.typingEngine.setActive(true);
    this.wpmCalc.reset();
    this.wpmCalc.start(this.sessionStartTime - checkpoint.elapsedMs);
    this.wpmCalc.totalCorrectChars = checkpoint.correctChars;
    this.wpmCalc.totalAttemptedChars = checkpoint.attempts;
    this.lastStorySave = performance.now();

    this.ui.hideGarage();
    this.ui.hideMenu();
    this.ui.hidePause();
    this.ui.hideFinish();
    this.ui.setEndlessHUD(true);
    this.ui.showHUD();
    this.ui.updateSentenceText(this.typingEngine.getCurrentSentence(), 0);
    if (streamed) {
      const seed = this.storyCheckpoint.routeSeed;
      void streamed.start(seed, (checkpoint.correctChars || 0) * 0.5).then(loaded => {
        if (loaded === false) {
          this.endlessWorld = null;
          this.world.setMap('alpine');
          this.currentMapId = 'alpine';
          this._storyNotice('The story route could not load. Using Alpine Pass for this session.');
        }
      });
    }
  }

  startTypingTest(durationSec = 60) {
    this.mode = 'TYPING_TEST';
    this.state = 'PLAYING';
    this.ui.showTypingTestPage();
    this.ui.typingTestPage?.clearResults?.();
    this.ui.setTypingTestPageRunning(true);
    this.typingTestDurationSec = TYPING_TEST_DURATIONS.includes(Number(durationSec)) ? Number(durationSec) : 60;
    this.typingTestStarted = false;
    this.elapsedTimeSec = 0;
    this.sessionStartTime = 0;
    this.raceLogged = false;
    this.remoteRacers.clear();
    this.botManager.getBots().forEach(b => { if (b.mesh) b.mesh.visible = false; });
    this.ui.updateNameplates([]);

    this.audio.stopEngine();
    this.audio.stopMusic();
    this.audio.stopTireScreech();
    this.audio.init();
    const mapToUse = this._pickRandomMap();
    this.world.setEndlessMode(true);
    this.ui.setEndlessHUD(false);
    this.ui.setTypingTestHUD(true);

    this.applySelectedPlayerCar(this.selectedCarId, this.selectedPaintHex);
    this.car.reset(PLAYER_LANE_X);
    this.world.reset();
    this.chaseCamera.snap();
    this.speedEffects.reset();

    this.typingEngine.reset();
    this.typingEngine.isRaceMode = false;
    this.typingEngine.setActive(true);
    this.wpmCalc.reset();

    this.ui.hideGarage();
    this.ui.hidePause();
    this.ui.hideFinish();
    this.ui.hideHUD();
    this.ui.updateSentenceText(this.typingEngine.getCurrentSentence(), 0);
    this.ui.updateHUD({
      liveWpm: 0,
      accuracy: 100,
      speedKmh: 0,
      elapsedTimeSec: 0,
      timeRemainingSec: this.typingTestDurationSec,
      wordsTyped: 0,
      totalWords: this.typingEngine.getProgress().totalWords,
      isTypingTest: true,
    });
  }

  _startTypingTestTimer(nowMs) {
    if (this.mode !== 'TYPING_TEST' || this.typingTestStarted) return;
    this.typingTestStarted = true;
    this.sessionStartTime = nowMs;
    this.wpmCalc.start(nowMs);
  }

  _finishTypingTest() {
    if (this.mode !== 'TYPING_TEST' || this.state === 'FINISHED') return;
    this.state = 'FINISHED';
    this.typingEngine.setActive(false);
    this.audio.stopEngine();
    this.audio.stopMusic();
    this.ui.hideHUD();
    this.ui.setTypingTestHUD(false);

    const now = performance.now();
    const progress = this.typingEngine.getProgress();
    const record = {
      durationSec: this.typingTestDurationSec,
      avgWpm: this.wpmCalc.getAverageWpm(now),
      peakWpm: this.wpmCalc.getPeakWpm(),
      accuracy: this.wpmCalc.getAccuracy(),
      wordsTyped: progress.wordsTyped,
      completedAt: new Date().toISOString(),
    };
    this.ui.setTypingTestPageRunning(false);
    this.ui.typingTestPage?.showResults?.(record);

    if (this.network.token && this.network.recordTypingTestResult) {
      this.network.recordTypingTestResult(record).then((user) => {
        if (user) {
          // The header shows best WPM, so it has to follow a new record too.
          this.ui.updateProfileBadge(user.name, user);
          this._refreshHomeProgress();
        } else this._recordLocalTypingTest(record);
      });
    } else {
      this._recordLocalTypingTest(record);
    }
  }

  leaveEndlessGame() {
    if (this.mode !== 'ENDLESS') return;
    this._saveStory();
    this.state = 'FINISHED';
    this.typingEngine.setActive(false);
    this.audio.stopEngine();
    this.audio.stopMusic();
    this.ui.hideRaceIntro();

    const now = performance.now();
    const avgWpm = this.wpmCalc.getAverageWpm(now);
    const peakWpm = this.wpmCalc.getPeakWpm();
    const accuracy = this.wpmCalc.getAccuracy();
    const progress = this.typingEngine.getProgress();

    this.ui.hidePause();
    this.ui.hideHUD();
    this.ui.showFinish({
      isEndless: true,
      finishTimeSec: this.elapsedTimeSec,
      avgWpm,
      peakWpm,
      accuracy,
      wordsTyped: progress.wordsTyped,
      totalWords: progress.wordsTyped,
      distance: this.car.position.z,
    });
  }

  togglePause() {
    if (this.state === 'PLAYING') {
      this.pauseGame();
    } else if (this.state === 'PAUSED') {
      this.resumeGame();
    }
  }

  pauseGame() {
    if (this.state !== 'PLAYING') return;
    this.state = 'PAUSED';
    this.typingEngine.setActive(false);
    this.audio.updateEngine(0, false);
    this.pauseStartedAt = performance.now();
    this._saveStory();
    this.ui.showPause(this.mode === 'ONLINE', this.mode === 'ENDLESS', this.mode === 'TYPING_TEST');
    if (this.mode === 'ENDLESS' && this.ui.pauseRestartBtn) this.ui.pauseRestartBtn.style.display = 'none';
  }

  resumeGame() {
    if (this.state !== 'PAUSED') return;
    this.state = 'PLAYING';
    if (this.mode !== 'ONLINE' && this.pauseStartedAt && this.wpmCalc.sessionStartTime !== null) {
      this.wpmCalc.sessionStartTime += performance.now() - this.pauseStartedAt;
    }
    this.pauseStartedAt = null;
    if (this.mode === 'ONLINE' && this.serverElapsedSec > 0) {
      this.elapsedTimeSec = this.serverElapsedSec;
    }
    this.typingEngine.setActive(true);
    this.ui.hidePause();
  }

  restartGame() {
    this.mode = 'SOLO';
    this.state = 'PLAYING';
    this.raceLogged = false;
    this.elapsedTimeSec = 0;
    this.sessionStartTime = performance.now();

    const mapToUse = this._pickRandomMap(true);
    this.snowRaceSeed = globalThis.crypto?.randomUUID?.() || String(Date.now());
    this.world.setEndlessMode(false);
    this.ui.setEndlessHUD(false);
    this.setupRandomRaceFleet();

    this.car.reset(PLAYER_LANE_X);
    this.botManager.getBots().forEach(b => { if (b.mesh) b.mesh.visible = true; });
    this.soloPace = null;
    this.botManager.reset();
    this.world.reset();
    this.chaseCamera.snap();
    this.chaseCamera.startIntro();
    this.ui.showRaceIntro(mapToUse);
    this.speedEffects.reset();

    this.typingEngine.reset(makeSoloPassage());
    this.dynamicFinishZ = FINISH_LINE_Z;
    this.finishLineLocked = false;
    this.typingEngine.isRaceMode = true;
    this.typingEngine.setActive(true);
    this.wpmCalc.reset();
    this.wpmCalc.start(this.sessionStartTime);

    this.ui.hideGarage();
    this.ui.hideMenu();
    this.ui.hidePause();
    this.ui.hideFinish();
    this.ui.showHUD();
    this.ui.updateSentenceText(this.typingEngine.getCurrentSentence(), 0);

    this.audio.startEngine();
    this.audio.startMusic();
  }

  // Render server-relative gaps in the locally driven vehicle coordinate frame.
  _onlineVisualOffset() {
    const chars = this.typingEngine.getCharIndex();
    const mapped = this.timedQuickMatch ? quickMatchDistance(chars)
      : racePositionForProgress(chars, this.typingEngine.getCurrentSentence().length, FINISH_LINE_Z);
    return this.car.position.z - mapped;
  }

  _recordOnlineFinishOnce() {
    if (this.raceLogged || !Array.isArray(this.latestStandings)) return;
    const myStanding = this.latestStandings.find(s => s.id === this.localRacerId);
    if (!myStanding) return;
    this.raceLogged = true;
    const carDef = CAR_CATALOG.find(c => c.id === this.selectedCarId);
    this._recordRecentRace({
      mode: 'ONLINE',
      rank: myStanding.rank,
      wpm: myStanding.wpm || this.wpmCalc.getAverageWpm(performance.now()),
      accuracy: this.wpmCalc.getAccuracy(),
      finishTimeSec: myStanding.finishTime || this.elapsedTimeSec,
      carName: carDef ? carDef.name : 'Race Car',
      mapId: this.currentMapId,
    });
    if (this.network.token) {
      this.network.restoreSession().then((u) => {
        if (u) {
          this.ui.updateProfileBadge(u.name, u);
          this._refreshHomeProgress();
        }
      });
    }
  }

  _finishChallenge() {
    if (this.state === 'FINISHED') return;
    this.state = 'FINISHED';
    this.finishedAt = performance.now();
    this.typingEngine.setActive(false);
    this.audio.stopMusic();
    this.ui.hideRaceIntro();
    this.audio.playLapComplete();
    // The last keystroke lands between frames, while rivals still sit at their
    // on-screen places along the curved route. Rank them by race position instead.
    this.snowRace.restoreRacers();

    if (this.mode === 'ONLINE') {
      const now = performance.now();
      const charIdx = this.typingEngine.getCharIndex();
      this.network.sendPlayerState({
        charIndex: charIdx,
        typedText: this.typingEngine.getCurrentSentence().slice(0, charIdx),
        z: this.car.position.z,
        speed: this.car.speed,
        wpm: this.wpmCalc.getAverageWpm(now),
        accuracy: this.wpmCalc.getAccuracy(),
        isBoosting: false,
        isStumbling: false,
      });
    } else if (!this.raceLogged) {
      this.raceLogged = true;
      const now = performance.now();
      const carDef = CAR_CATALOG.find(c => c.id === this.selectedCarId);
      this._recordRecentRace({
        mode: 'SOLO',
        rank: this.botManager.getLiveRank(this.car.position.z, this.typingEngine.getCharIndex()),
        wpm: this.wpmCalc.getAverageWpm(now),
        accuracy: this.wpmCalc.getAccuracy(),
        finishTimeSec: this.elapsedTimeSec,
        carName: carDef ? carDef.name : 'Race Car',
        mapId: this.currentMapId,
      });
    }

    this._renderFinishScreen();
  }

  _renderFinishScreen() {
    // Online results open only when the whole room is done, so the server's figure for my own
    // run is used there: a clock read now would keep counting after I had finished.
    const ownStanding = this.mode === 'ONLINE' ? this.latestStandings?.find(s => s.id === this.localRacerId) : undefined;
    const avgWpm = ownStanding?.wpm ?? this.wpmCalc.getAverageWpm(this.finishedAt);
    const peakWpm = this.wpmCalc.getPeakWpm();
    const accuracy = this.wpmCalc.getAccuracy();
    // Solo has no server standing. (`false ?? z` stays false, which ranked every solo result last.)
    const serverZ = this.mode === 'ONLINE' ? this.latestStandings?.find(s => s.id === this.localRacerId)?.z : undefined;
    const distance = serverZ ?? this.car.position.z;
    // A finite race on a generated route is scored over that route's length.
    const onRoute = this.mode === 'ONLINE' && !this.timedQuickMatch && this.snowRace.active;
    const progress = this.typingEngine.getProgress();

    let rank =
      this.mode === 'ONLINE'
        ? this.remoteRacers.getLiveRank(distance)
        : this.botManager.getLiveRank(distance, this.typingEngine.getCharIndex());
    let finishTimeSec = this.elapsedTimeSec;

    if (this.mode === 'ONLINE' && Array.isArray(this.latestStandings)) {
      const myStanding = this.latestStandings.find(s => s.id === this.localRacerId);
      if (myStanding) {
        rank = myStanding.rank;
        if (typeof myStanding.finishTime === 'number') {
          finishTimeSec = myStanding.finishTime;
        }
      }
    }

    this.ui.showFinish({
      position: rank,
      placement: rank,
      finishTimeSec,
      avgWpm,
      peakWpm,
      accuracy,
      wordsTyped: progress.wordsTyped,
      totalWords: progress.totalWords,
      distance: this.mode === 'SOLO' ? 1750 : onRoute
        ? Math.min(1, progress.charIndex / (this.typingEngine.getCurrentSentence().length || 1)) * 1750 : distance,
      standings: this.mode === 'ONLINE' ? this.latestStandings : null,
      isTimedQuickMatch: this.mode === 'ONLINE' && this.timedQuickMatch,
    });
  }

  // -------------------------------------------------------------------------
  // Main Animation Loop
  // -------------------------------------------------------------------------
  _loop() {
    requestAnimationFrame(this._loop.bind(this));

    this.timer.update();
    const rawDt = this.timer.getDelta();
    const dt = Math.min(rawDt, 0.05);
    const now = performance.now();
    this.snowRace.restoreRacers();
    const snowRaceWanted = ['SOLO', 'ONLINE'].includes(this.mode)
      && ['COUNTDOWN', 'PLAYING', 'PAUSED', 'FINISHED'].includes(this.state);
    const timedRoute = this.mode === 'ONLINE' && this.timedQuickMatch;
    if (snowRaceWanted) this.snowRace.ensure(this.snowRaceSeed || this.currentMapId, this.currentMapId,
      timedRoute ? QUICK_MATCH_ROUTE_M : undefined);
    else if (this.snowRace.key) this.snowRace.stop();
    if (this.endlessWorld && (this.mode !== 'ENDLESS' || !['PLAYING', 'PAUSED'].includes(this.state))) {
      this.endlessWorld.stop();
      this.endlessWorld = null;
    }

    if (this.state === 'MENU' || this.state === 'LOBBY') {
      this._menuCruiseZ = (this._menuCruiseZ || 0) + dt * 6.5;
      this.world.update(this._menuCruiseZ);
      this.carMesh.position.set(0, 0, this._menuCruiseZ + 4.5);
      this.camera.position.set(2.4, 2.35, this._menuCruiseZ - 4.2);
      this.camera.lookAt(0, 1.35, this._menuCruiseZ + 24);
      if (this.carPreview && this.state === 'MENU') {
        this.carPreview.render(dt);
      }
      if (this.garagePreview && this.state === 'MENU' && this.ui.isGarageOpen && this.ui.isGarageOpen()) {
        this.garagePreview.render(dt);
      }
    } else if (this.state === 'COUNTDOWN') {
      this.chaseCamera.update(dt, 0);
      this.ui.updateNameplates(
        this.remoteRacers.getProjectedNameplates(this.camera, window.innerWidth, window.innerHeight)
      );
    } else if (this.state === 'PAUSED' && this.mode === 'ONLINE') {
      // Local-only pause: remote racers and shared race clock continue advancing
      this.elapsedTimeSec += dt;
      this.car.step(dt, 0);
      this.remoteRacers.update(dt, this.elapsedTimeSec, this.speedEffects, this._onlineVisualOffset());
      this.world.update(this.car.position.z);
      this.chaseCamera.update(dt, this.car.getSpeedKmh());
      this.ui.updateNameplates(
        this.remoteRacers.getProjectedNameplates(this.camera, window.innerWidth, window.innerHeight)
      );
      if (now - this.lastNetSendMs >= 50) {
        this.lastNetSendMs = now;
        const charIdx = this.typingEngine.getCharIndex();
        this.network.sendPlayerState({
          charIndex: charIdx,
          typedText: this.typingEngine.getCurrentSentence().slice(0, charIdx),
          z: this.car.position.z,
          speed: this.car.speed,
          wpm: 0,
          accuracy: this.wpmCalc.getAccuracy(),
          isBoosting: false,
          isStumbling: false,
        });
      }
      const progress = this.typingEngine.getProgress();
      const speedKmh = this.car.getSpeedKmh();
      this.ui.updateHUD({
        liveWpm: 0,
        accuracy: this.wpmCalc.getAccuracy(),
        speedKmh,
        engine: this.audio.getEngineOperatingPoint(speedKmh),
        elapsedTimeSec: this.elapsedTimeSec,
        wordsTyped: progress.wordsTyped,
        totalWords: progress.totalWords,
        position: this.remoteRacers.getLiveRank(this.car.position.z),
        distanceM: this.car.position.z,
      });
    } else if (this.state === 'PLAYING') {
      // The timed test clock starts on its first printable keystroke.
      // It follows the wall clock (pauses excluded): summing capped frame steps made
      // a session run long on slow devices.
      if (this.mode !== 'TYPING_TEST') this.elapsedTimeSec += dt;
      else if (this.typingTestStarted) {
        this.elapsedTimeSec = Math.min(this.typingTestDurationSec, (now - this.wpmCalc.sessionStartTime) / 1000);
      }

      // 2. Compute Live WPM and Accuracy
      const liveWpm = this.wpmCalc.getLiveWpm(now);
      const accuracy = this.wpmCalc.getAccuracy();

      // DB and Builder drive the vehicle from rolling WPM, with physical
      // acceleration and drag. The WPM window already decays during idle.
      this.car.updateTargetSpeed(liveWpm, accuracy);
      this.endlessWorld?.carry?.(this.car);
      this.car.step(dt);

      const playerZ = this.car.position.z;
      const speedKmh = this.car.getSpeedKmh();

      // 4. Update Opponents (Online Remote Racers vs Solo Bots; none in Endless Mode)
      let rank = 1;
      if (this.mode === 'ONLINE') {
        this.remoteRacers.update(dt, this.elapsedTimeSec, this.speedEffects, this._onlineVisualOffset());
        rank = this.onlineRank ?? this.remoteRacers.getLiveRank(playerZ);
        this.ui.updateNameplates(
          this.remoteRacers.getProjectedNameplates(this.camera, window.innerWidth, window.innerHeight)
        );
        if (now - this.lastNetSendMs >= 50) {
          this.lastNetSendMs = now;
          const charIdx = this.typingEngine.getCharIndex();
          this.network.sendPlayerState({
            charIndex: charIdx,
            typedText: this.typingEngine.getCurrentSentence().slice(0, charIdx),
            z: playerZ,
            speed: this.car.speed,
            wpm: liveWpm,
            accuracy,
            isBoosting: this.car.boostTimeRemaining > 0,
            isStumbling: Math.abs(this.car.suspensionPitch || 0) > 0.01,
          });
        }
      } else if (this.mode === 'SOLO') {
        this.soloPace ??= { charIndex: 0 };
        this.soloPace.charIndex = this.typingEngine.getCharIndex();
        updateHumanTypingPace(this.soloPace, dt);
        this.botManager.update(dt, this.elapsedTimeSec, true, playerZ, this.car.speed, liveWpm, this.speedEffects, this.soloPace, this.typingEngine.getCurrentSentence().length);
        rank = this.botManager.getLiveRank(playerZ, this.typingEngine.getCharIndex());
      }

      // Dynamically place the finish checkpoint from the leading car, then lock
      // it in place once the first car reaches 80% so everyone crosses one fixed arch.
      if ((this.mode === 'SOLO' || (this.mode === 'ONLINE' && !this.timedQuickMatch)) && !this.finishLineLocked) {
        let leadZ = playerZ;
        let leadProgress = this.typingEngine.getCompletionRatio();
        const passageLen = this.typingEngine.getCurrentSentence().length || 1;
        if (this.mode === 'SOLO') {
          for (const bot of this.botManager.getBots()) {
            const botZ = bot.mesh?.position?.z || 0;
            const botProg = Math.min(1, (bot.typedProgress || 0) / passageLen);
            if (botZ > leadZ) leadZ = botZ;
            if (botProg > leadProgress) leadProgress = botProg;
          }
        } else {
          for (const r of this.remoteRacers.getAllRacers()) {
            const rZ = r.mesh?.position?.z || 0;
            const rProg = Math.min(1, (r.z || 0) / FINISH_LINE_Z);
            if (rZ > leadZ) leadZ = rZ;
            if (rProg > leadProgress) leadProgress = rProg;
          }
        }
        if (leadProgress > 0.05) {
          const estMetersPerProgress = Math.max(900, Math.min(2600, leadZ / leadProgress));
          const targetFinishZ = leadZ + (1 - leadProgress) * estMetersPerProgress;
          this.dynamicFinishZ ??= Math.max(FINISH_LINE_Z, targetFinishZ);
          if (leadProgress >= 0.80) {
            this.finishLineLocked = true;
            this.dynamicFinishZ = Math.max(leadZ + 120, targetFinishZ);
          } else {
            this.dynamicFinishZ += (targetFinishZ - this.dynamicFinishZ) * (1 - Math.exp(-3.5 * dt));
          }
          this.world.setFinishLineZ(this.dynamicFinishZ);
        }
      }

      // 5. Endless Mode: Smoothly blend into next biome every 400m
      if (this.mode === 'ENDLESS' && !this.endlessWorld) {
        const biomeLengthM = 400;
        const zoneIndex = Math.floor(Math.max(0, playerZ) / biomeLengthM);
        if (zoneIndex !== this.endlessLastZoneIndex) {
          this.endlessLastZoneIndex = zoneIndex;
          const nextMapId = this.endlessMapOrder[(this.endlessStartMapIndex + zoneIndex) % this.endlessMapOrder.length];
          if (nextMapId !== this.currentMapId) {
            this.currentMapId = nextMapId;
            if (typeof this.world.transitionToMap === 'function') {
              this.world.transitionToMap(nextMapId, 4.0);
            } else {
              this.world.setMap(nextMapId);
            }
            if (this.audio && this.audio.setMapAmbience) this.audio.setMapAmbience(nextMapId);
            this.ui.showZoneBanner(nextMapId, zoneIndex * biomeLengthM);
          }
        }
      }

      // 6. Update Straight Road & Continuous Scenery (including Finish Line Arch)
      if (this.mode === 'ENDLESS' && this.endlessWorld) this.endlessWorld.update(playerZ, dt, this.car);
      else this.world.update(playerZ);

      // 7. Update Chase Camera with Dynamic FOV
      this.chaseCamera.update(dt, speedKmh);

      // 8. Update High-Speed Wind Streaks, Smoke & Nitro Flames/Sparks
      this.speedEffects.update(dt, playerZ, speedKmh, this.car.position.x,
        this.mode === 'ENDLESS' && this.endlessWorld ? this.car.container : null);

      // 9. Update Engine Sound Pitch, Gearbox & Aerodynamic Wind (silent in Typing Test)
      if (this.mode !== 'TYPING_TEST') {
        this.audio.updateEngine(speedKmh, false, dt);
      }

      // 10. Update HUD Metrics
      const progress = this.typingEngine.getProgress();
      const timeRemainingSec = this.mode === 'TYPING_TEST'
        ? Math.max(0, this.typingTestDurationSec - this.elapsedTimeSec)
        : undefined;

      this.ui.updateHUD({
        liveWpm,
        accuracy,
        speedKmh,
        engine: this.audio.getEngineOperatingPoint(speedKmh),
        nitroActive: this.car.boostTimeRemaining > 0,
        elapsedTimeSec: this.elapsedTimeSec,
        wordsTyped: progress.wordsTyped,
        totalWords: progress.totalWords,
        position: rank,
        distanceM: this.mode === 'ONLINE' && this.timedQuickMatch ? quickMatchDistance(progress.charIndex)
          : this.snowRace.active
            ? Math.min(1, progress.charIndex / (this.typingEngine.getCurrentSentence().length || 1)) * 1750
            : this.mode === 'SOLO' ? playerZ * 1750 / FINISH_LINE_Z : playerZ,
        isEndless: this.mode === 'ENDLESS',
        isTimedQuickMatch: this.mode === 'ONLINE' && this.timedQuickMatch,
        isTypingTest: this.mode === 'TYPING_TEST',
        timeRemainingSec,
        typingTestLap: this.typingEngine.sentencesCompleted + 1,
      });

      if (this.mode === 'ENDLESS') {
        if (now - this.lastStorySave >= 5000) {
          this.lastStorySave = now; this._saveStory();
        }
      }
      if (this.mode === 'TYPING_TEST' && this.typingTestStarted && timeRemainingSec <= 0) {
        this._finishTypingTest();
      } else if (this.mode !== 'ENDLESS' && this.mode !== 'TYPING_TEST' && this.mode !== 'ONLINE' && this.typingEngine.isFinished) {
        this._finishChallenge();
      }
    } else if (this.state === 'FINISHED') {
      // Coasting car after crossing finish line or completing words
      this.car.updateTargetSpeed(0, 100);
      this.car.step(dt);

      // Bots continue coasting / finishing (only in SOLO mode)
      if (this.mode === 'SOLO') {
        this.botManager.update(dt, this.elapsedTimeSec, false, this.car.position.z, this.car.speed, 0);
      }

      this.world.update(this.car.position.z);
      this.chaseCamera.update(dt, this.car.getSpeedKmh());
      this.speedEffects.update(dt, this.car.position.z, this.car.getSpeedKmh(), this.car.position.x);
      if (this.mode !== 'TYPING_TEST') {
        this.audio.updateEngine(this.car.getSpeedKmh(), false, dt);
      }
    }

    if (this.snowRace.active) {
      const chars = this.typingEngine.getCharIndex();
      const length = this.typingEngine.getCurrentSentence().length || 1;
      const timed = this.mode === 'ONLINE' && this.timedQuickMatch;
      const distance = timed ? quickMatchDistance(chars) : Math.min(1, chars / length) * 1750;
      this.snowRace.place(distance, this.car.position, this.car.laneX,
        this.state === 'COUNTDOWN' ? 'red' : 'green', dt);
      if (this.mode === 'ONLINE') {
        for (const racer of this.remoteRacers.racers.values())
          // Timed rivals report real metres: keep their true gap from the player's car.
          this.snowRace.projectRacer(racer.mesh, timed
            ? this.snowRace.visualDistance + (racer.z - distance)
            : racer.z / FINISH_LINE_Z * 1750, racer.laneX);
        this.ui.updateNameplates(this.remoteRacers.getProjectedNameplates(this.camera, window.innerWidth, window.innerHeight));
      } else if (this.mode === 'SOLO') {
        for (const bot of this.botManager.getBots())
          this.snowRace.projectRacer(bot.mesh, bot.mesh.position.z / FINISH_LINE_Z * 1750, bot.laneX);
      }
    }
    if (this.composer && this.bloomEnabled && (this.endlessWorld?.bloom || this.currentMapId === 'nightcity')) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
    this.ui?.updateTypingContrast?.(this.canvas);
  }
}

// Auto-boot game when DOM is ready
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', () => {
      new Game(); window.bootReady?.();
    });
  } else {
    new Game(); window.bootReady?.();
  }
}
