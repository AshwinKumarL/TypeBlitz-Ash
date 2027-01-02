import { makeQuickMatchTimeTrialPassage } from '../shared/passageLibrary.js';
import { chooseStartupCar } from '../shared/startupCar.js';
import * as THREE from 'three';
import { StoryClient, openStoryMenu, freshCheckpoint, storySegmentFor } from './storyClient.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { StraightWorld } from './straightRoad.js';
import { SnowWorldView } from './snowWorldView.js';
import { MeridianEndless, ShuffledMeridian } from './meridianEndless.js';
import { SnowRaceView } from './snowRaceView.js';
import { CastleView } from './castleView.js';
import { EmberWorldView } from './emberWorld.js';
import { RaceLoading } from './raceLoading.js';
import { isStreamedRaceMap } from '../shared/raceMaps.js';
import { RACE_DISTANCE_M } from '../shared/raceDrive.js';

import { createFordAngliaCar, VehicleController, PLAYER_LANE_X } from './car.js';
import { createPlayerSupercarMesh } from './carModels.js';
import { StraightChaseCamera } from './camera.js';
import { SpeedEffects } from './speedEffects.js';
import { TypingEngine } from './typingEngine.js';
import { WPMCalculator } from './wpmCalculator.js';
import { TypingTestSession, bestKey, licenceBest, licenceFor, paceTarget } from './typingTestSession.js';
import { disposeObjectResources } from './dispose.js';
import { AudioManager } from './audio.js';
import { readSettings } from './settings.js';
import { UIController } from './ui.js';
import { pickRaceMap } from './raceMapRotation.js';
import { BotManager } from './bots.js';
import { CAR_CATALOG, getRandomFleet, getCarMesh, preloadAllCarModels, preloadModelKey, isCarModelReady } from './carCatalog.js';
import { setCarReflection, createCarReflectionEnvironment } from './carFinish.js';
import { CarPreviewShowcase } from './carPreview.js';
import { NetworkClient } from './network.js';
import { RemoteRacerManager } from './remoteRacers.js';
import { LANE_CENTERS, PAINT_PALETTE } from '../shared/raceConfig.js';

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
    this.typingTest = null;      // Current TypingTestSession
    this.typingTestSetup = null; // { durationSec, level }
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

    // 2. Straight Highway World (4 Lanes, Finish Line Arch, Continuous Terrain, 3 Playable Maps)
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
      ember: new EmberWorldView(this.scene, straightObjects, this.camera),
      castle: new CastleView(this.scene, straightObjects)
    };
    this.snowRace = new SnowRaceView(this.scene, straightObjects, this.camera);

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
    this.raceLookTargetY = this.chaseCamera.lookTargetY;
    this.menuAngle = 0;

    // 6. Dynamic Speed Effects (Wind Streaks)
    this.speedEffects = new SpeedEffects(this.scene);
    this.speedEffects.warmup(this.renderer, this.camera);

    // 7. Audio System (Engine Hum, Mechanical Key Clicks, Typo Sounds, Fanfare)
    this.audio = new AudioManager();
    this.castleRace = new CastleView(this.scene, straightObjects);
    this.raceLoading = new RaceLoading();
    this.loadGeneration = 0;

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
    window.bootProgress?.('game');
    // The startup screen opens only once the destination is actually on screen.
    this._initAuthAndMenu().then(() => {
      if (urlParams?.get('start') === 'garage') this.ui.showGarage();
      window.bootReady?.();
    }).catch(err => {
      console.error('Startup failed:', err);
      window.bootFailed?.();
    });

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

  _pickRandomMap() {
    let storage;
    try {
      storage = globalThis.localStorage;
    } catch {
      // In-session selection does not require browser storage.
    }
    this._raceMapRotation = pickRaceMap(this._raceMapRotation, storage);
    const picked = this._raceMapRotation.last;
    this.currentMapId = picked;
    this.world.setMap(isStreamedRaceMap(picked) ? 'alpine' : picked);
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

  // Best WPM for each level and duration. Kept on this device, and topped up from saved results.
  _loadTypingTestBests(recentTypingTests) {
    let bests = {};
    try {
      bests = JSON.parse(localStorage.getItem(this._localTypingTestStorageKey('bests')) || '{}') || {};
    } catch { /* start from the saved results */ }
    for (const test of recentTypingTests) {
      const key = bestKey(test.level || 'standard', test.durationSec);
      bests[key] = Math.max(Number(bests[key]) || 0, Number(test.avgWpm) || 0);
    }
    return bests;
  }

  _recentTypingTests() {
    return [
      ...(this.network.user?.recentTypingTests || []),
      ...this._loadRecentTypingTests(),
    ].sort((a, b) => new Date(b.completedAt || 0) - new Date(a.completedAt || 0)).slice(0, 8);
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
    const recentTypingTests = this._recentTypingTests();
    const typingTestBests = this._loadTypingTestBests(recentTypingTests);
    this.ui.updateProgress({
      user: this.network.user || null,
      recentRaces: this.network.user
        ? (this.accountRecentRaces || this._loadRecentRaces())
        : this._loadRecentRaces(),
      recentTypingTests,
      typingTestBests,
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
        recentTypingTests,
        typingTestBests,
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
      this.wpmCalc.recordKeystroke(true, nowMs);
      this.audio.playKeyClick(key === ' ');
      this.ui.updateSentenceText(this.typingEngine.getCurrentSentence(), charIndex);
      const combo = this.typingEngine.cleanWordStreak;
      if (this.ui.setCombo(combo)) this.audio.playUiSound('combo', Math.min(combo - 1, 6));
    };

    this.typingEngine.onIncorrectKey = (expected, typed, charIndex, nowMs) => {
      if (this.state === 'MENU') {
        this.startGame();
      }
      this.wpmCalc.recordKeystroke(false, nowMs);
      this.audio.playKeyError();
      this.ui.flashTypo();
      this.ui.setCombo(0);

      this.car.applyMistakePenalty(14);
      if (this.speedEffects) {
        this.speedEffects.spawnBrakePuff(this.car.position.x, this.car.position.z);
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
      if (this.state === 'PLAYING') {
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
    this.ui.onPlayTypingTest = (setup) => this.startTypingTest(setup);
    this.ui.onExitTypingTest = () => this.exitTypingTest();
    this.ui.onShowTypingTest = () => {
      // Waits for the page's entrance animation, then gets the 3D side ready behind it.
      clearTimeout(this._typingTestWarmup);
      this._typingTestWarmup = setTimeout(() => this._prepareTypingTest(), 900);
    };
    this.ui.onTypingTestSound = (name, step) => this.audio.playUiSound(name, step);
    this.ui.onLeaveTypingTest = () => {
      // A finished or paused test must reset too: left in FINISHED, the next sign-in
      // hid the whole menu and Enter on the home screen started an unseen test.
      if (this.mode === 'TYPING_TEST' && this.state !== 'MENU') {
        this._endTypingTest();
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
        this.startTypingTest(this.typingTestSetup);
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
        this.world.setMap(isStreamedRaceMap(this.currentMapId) ? 'alpine' : this.currentMapId);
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
      this.world.setEndlessMode(false);
      this.ui.setEndlessHUD(false);
      this.world.setMap(isStreamedRaceMap(this.currentMapId) ? 'alpine' : this.currentMapId);
      if (this.audio && this.audio.setMapAmbience) this.audio.setMapAmbience(this.currentMapId);
      this.ui.setSelectedMap(this.currentMapId);

      this.botManager.getBots().forEach(b => { if (b.mesh) b.mesh.visible = false; });

      const laneX = LANE_CENTERS[msg.yourLaneIndex] ?? 0;
      this.applySelectedPlayerCar(this.selectedCarId, this.selectedPaintHex);
      this.car.reset(laneX);
      this.world.reset();
      this.world.setFinishLineZ(RACE_DISTANCE_M);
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
      void this._loadDrive(null,null,true);
    };

    this.network.onMatchCancelled = (reason) => {
      this.returnToHome();
      this.ui.showConnectionNotice(reason || 'Match cancelled.');
      setTimeout(() => this.ui.hideConnectionNotice(), 5000);
    };

    this.network.onCountdown = (val) => {
      this.raceLoading.hide();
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
      const me = msg.racers?.find(r => r.id === this.localRacerId);
      this.onlineRank = me?.rank ?? this.onlineRank;
      if (me?.finished && this.state !== 'FINISHED' && this.typingEngine.isActive) {
        this.typingEngine.setActive(false);
        this.audio.playLapComplete();
        this.ui.showConnectionNotice('You crossed the line! Waiting for the others…');
      }
      this.remoteRacers.applyServerState(msg.racers);
    };

    this.network.onRoomRestored = (msg) => {
      this.ui.hideConnectionNotice();
      const resumeWorld = this.state !== 'PLAYING' && this.state !== 'PAUSED';
      this.mode = 'ONLINE';
      this.localRacerId = msg.yourId;
      this.snowRaceSeed = msg.worldSeed;

      if (msg.mapId && msg.mapId !== this.currentMapId) {
        this.currentMapId = msg.mapId;
        this.world.setMap(isStreamedRaceMap(this.currentMapId) ? 'alpine' : this.currentMapId);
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
        if (msg.waitingForWorlds) void this._loadDrive(null, null, true);
        else this.ui.showCountdown(msg.countdown || 1);
      } else {
        this.state = 'PLAYING';
        this.elapsedTimeSec = msg.elapsedSec || this.elapsedTimeSec;
        this.serverElapsedSec = this.elapsedTimeSec;
        if (resumeWorld) {
          void this._loadDrive(null, { elapsedMs: this.elapsedTimeSec * 1000 }, true, true);
          return;
        }
        this.typingEngine.setActive(true);
        this.ui.hideCountdown();
        this.audio.startEngine();
      }
    };

    this.network.onRoomLost = (msg) => {
      this.loadGeneration++;
      this.raceLoading.hide();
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
      this.loadGeneration++;
      this.raceLoading.hide();
      this.latestStandings = (msg.standings || []).map(s => ({
        ...s,
        isLocal: s.id === this.localRacerId,
      }));
      this.matchEndReason = msg.reason || 'completed';
      if (typeof msg.elapsedSec === 'number') this.elapsedTimeSec = msg.elapsedSec;
      this.typingEngine.setActive(false);
      this.audio.updateEngine(0, false);
      this.ui.hideConnectionNotice();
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
    this.loadGeneration++;
    this.raceLoading?.hide();
    this._saveStory();
    this.castleRace?.stop();
    this.snowRace?.stop();
    this.endlessWorld?.stop();
    this.endlessWorld = null;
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
    this._removeGhost();
    this.ui.setEndlessHUD(false);
    this.world.setEndlessMode(false);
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

    // Capture phase, so Escape leaves the test instead of opening the race pause menu.
    window.addEventListener('keydown', (e) => this._onTypingTestKey(e), true);
    document.addEventListener?.('visibilitychange', () => {
      if (document.hidden && this.mode === 'TYPING_TEST' && this.state === 'PLAYING' && this.typingTest.started) {
        this.exitTypingTest('Test stopped because you left the page. Nothing was saved.');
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

    const mapToUse = this._pickRandomMap();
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

    this.world.setFinishLineZ(RACE_DISTANCE_M);
    this.typingEngine.reset(makeQuickMatchTimeTrialPassage());
    this.typingEngine.isRaceMode = true;
    this.typingEngine.setActive(true);
    this.wpmCalc.reset();
    this.wpmCalc.start(this.sessionStartTime);
    this.botManager.reset();

    this.ui.hideGarage();
    this.ui.hideMenu();
    this.ui.hidePause();
    this.ui.hideFinish();
    this.ui.showHUD();
    this.ui.updateSentenceText(this.typingEngine.getCurrentSentence(), this.typingEngine.getCharIndex());
    void this._loadDrive();
  }

  async _loadDrive(streamed = null, checkpoint = null, online = false, restoring = false) {
    const generation = ++this.loadGeneration;
    this.state = 'LOADING';
    this.typingEngine.setActive(false);
    this.raceLoading.show(this.currentMapId);
    try {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      if (generation !== this.loadGeneration) return;
      let environment;
      if (streamed) {
        const distance = checkpoint.distanceM ?? (checkpoint.correctChars || 0) * 0.5;
        environment = streamed.start(this.storyCheckpoint.routeSeed, distance);
      } else if (this.currentMapId === 'castle') {
        environment = this.castleRace.ensure(this.snowRaceSeed, 'castle');
      } else if (isStreamedRaceMap(this.currentMapId)) {
        environment = this.snowRace.ensure(this.snowRaceSeed, this.currentMapId, RACE_DISTANCE_M);
      } else {
        environment = this.world.preloadMap(this.currentMapId);
      }
      const ready = await this.raceLoading.track(environment, 'Loading the environment');
      if (generation !== this.loadGeneration) return;
      if (ready === false) throw new Error('Environment unavailable');
      await this.raceLoading.ready(online && !restoring ? 'Waiting for racers' : 'Ready');
      if (generation !== this.loadGeneration) return;
      if (online && !restoring) {
        this.network.worldReady();
        return;
      }
      this.raceLoading.hide();
      if (!online && !await this._startCountdown(generation)) return;
      this.state = 'PLAYING';
      this.typingEngine.setActive(true);
      this.sessionStartTime = performance.now();
      this.wpmCalc.start(this.sessionStartTime - (checkpoint?.elapsedMs || 0));
    } catch (error) {
      if (generation !== this.loadGeneration) return;
      console.error('Unable to load environment', error);
      this.state = 'LOAD_FAILED';
      this.raceLoading.fail(() => online ? this.leaveOnlineMatch() : this.returnToHome());
    }
  }

  async _startCountdown(generation) {
    this.state = 'COUNTDOWN';
    for (let count = 3; count > 0; count--) {
      if (generation !== this.loadGeneration) return false;
      this.ui.showCountdown(count);
      this.audio.playCountdownBeep?.(false);
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    if (generation !== this.loadGeneration) return false;
    this.ui.showCountdown(0);
    this.audio.playCountdownBeep?.(true);
    setTimeout(() => {
      if (generation === this.loadGeneration) this.ui.hideCountdown();
    }, 700);
    return true;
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
    this.storyCheckpoint = { ...this.storyCheckpoint,
      ...(this.endlessWorld?.active && this.endlessWorld === this.storyWorlds?.castle ? { distanceM: this.endlessWorld.current - 40 } : {}),
      charIndex: this.typingEngine.getCharIndex(),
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
    if (this.audio && this.audio.setMapAmbience) this.audio.setMapAmbience(startMap);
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
    void this._loadDrive(streamed,checkpoint);
  }

  startTypingTest(setup) {
    this.typingTestSetup = setup;
    this.typingTest = new TypingTestSession(setup);
    this.mode = 'TYPING_TEST';
    this.state = 'PLAYING';
    this.elapsedTimeSec = 0;
    this.remoteRacers.clear();
    this.botManager.getBots().forEach(b => { if (b.mesh) b.mesh.visible = false; });
    this.ui.updateNameplates([]);

    this.audio.stopEngine();
    this.audio.stopMusic();
    this.audio.stopTireScreech();
    this.audio.init();
    clearTimeout(this._typingTestWarmup);
    this._pickTypingTestMap();
    this.world.setEndlessMode(true);

    this.applySelectedPlayerCar(this.selectedCarId, this.selectedPaintHex);
    this.car.reset(PLAYER_LANE_X);
    this.world.reset();
    this.chaseCamera.lookTargetY = -5.5; // Lifts the cars clear of the three-line text panel.
    this.chaseCamera.snap();
    this.speedEffects.reset();
    this.typingEngine.setActive(false); // The session does its own scoring.
    this.wpmCalc.reset();               // Rolling speed, used only to drive the car.

    this.typingTestBests = this._loadTypingTestBests(this._recentTypingTests());
    this.typingTestPace = paceTarget(this.typingTestBests, setup.level, setup.durationSec);
    this._addGhost();
    this.ui.typingTestPage.startRun(this.typingTest);
  }

  _onTypingTestKey(e) {
    if (this.mode !== 'TYPING_TEST' || !['PLAYING', 'FINISHED'].includes(this.state)) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      this.exitTypingTest();
      return;
    }
    if (this.state !== 'PLAYING') return;
    if (e.key === 'Tab') {
      e.preventDefault();
      if (!e.repeat) this.startTypingTest(this.typingTestSetup);
      return;
    }

    const test = this.typingTest;
    const page = this.ui.typingTestPage;
    const now = e.timeStamp; // When the key went down, not when a busy frame got to it.
    page.setCapsLock(e.getModifierState('CapsLock'));

    if (e.key === 'Backspace') {
      e.preventDefault();
      if (test.backspace(now, e.ctrlKey || e.altKey)) {
        this.audio.playKeyClick(false);
        page.refresh(test);
      }
      return;
    }
    const shortcut = (e.ctrlKey || e.metaKey || e.altKey) && !e.getModifierState('AltGraph');
    if (e.key.length !== 1 || shortcut) return;
    e.preventDefault();
    if (e.repeat) return; // Holding a key down is not typing.

    const typed = test.type(e.key, now);
    if (!typed) return;
    this.wpmCalc.recordKeystroke(typed.correct, now);
    page.refresh(test);
    if (typed.correct) {
      this.audio.playKeyClick(e.key === ' ');
    } else {
      this.audio.playKeyError();
      page.showTypo();
    }
    // Clean streaks light the exhaust. They are for show and never change the score.
    if (typed.clean && test.streak >= 5) {
      const level = test.streak >= 20 ? 3 : test.streak >= 10 ? 2 : 1;
      this.speedEffects.triggerBoost(level, 2.5);
      if ([5, 10, 20].includes(test.streak)) this.audio.playBoostSound(level);
    }
  }

  // The two lightest maps, always loaded: a typing test needs a steady frame rate more than variety.
  _pickTypingTestMap() {
    // A race in between may have left another map behind.
    const usable = this.world.currentMapId === this.currentMapId && ['alpine', 'nightcity'].includes(this.currentMapId);
    if (!this._typingTestMapReady || !usable) {
      this.currentMapId = ['alpine', 'nightcity'][Math.floor(Math.random() * 2)];
      this.world.setMap(this.currentMapId);
    }
    this._typingTestMapReady = false;
  }

  // Compiles the map's and ghost's shaders while the setup page covers the canvas.
  // Without this the first run froze for seconds.
  async _prepareTypingTest() {
    if (this.state !== 'MENU' || !this.ui.isTypingTestOpen()) return;
    this._typingTestMapReady = false;
    this._pickTypingTestMap();
    this._typingTestMapReady = true;
    this.car.reset(PLAYER_LANE_X);
    this.chaseCamera.snap();

    const ghost = this._getGhost();
    ghost.position.set(LANE_CENTERS[2], 0, this.car.position.z);
    this.scene.add(ghost);
    // Shaders differ between drawing to the screen and into the bloom pass.
    this.renderer.setRenderTarget(this._usesBloom() ? this.composer.renderTarget1 : null);
    const compiled = this.renderer.compileAsync(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    this.scene.remove(ghost);
    await compiled;
    if (this.state !== 'MENU' || !this.ui.isTypingTestOpen() || ghost !== this._ghost) return;
    this.scene.add(ghost);
    this._drawWorld(); // One unseen frame uploads the geometry and textures.
    this.scene.remove(ghost);
  }

  _usesBloom() {
    return Boolean(this.composer && this.bloomEnabled && (this.endlessWorld?.bloom || this.currentMapId === 'nightcity'));
  }

  // Runs every frame because car models can finish loading mid-race; a car is only touched when its reflection changes.
  _matchCarReflections() {
    if (!this.raceCarEnvironment) return;
    // The street lights switch on with the city, also halfway through an Endless map change.
    const night = this.world?.cityLightLeft?.intensity > 0 && !this.endlessWorld && this.currentMapId === 'nightcity';
    if (night) this.nightCarEnvironment ??= createCarReflectionEnvironment(this.renderer, true);
    const map = (night ? this.nightCarEnvironment : this.raceCarEnvironment).texture;
    setCarReflection(this.car?.container.children[0], map);
    setCarReflection(this._ghost, map);
    for (const bot of this.botManager?.getBots() ?? []) setCarReflection(bot.mesh, map);
    for (const racer of this.remoteRacers?.racers.values() ?? []) setCarReflection(racer.mesh, map);
  }

  _drawWorld() {
    this._matchCarReflections();
    if (this._usesBloom()) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }

  // A see-through copy of the player's car that drives at the pace to beat.
  // Kept between runs, because its shaders are slow to compile.
  _getGhost() {
    const def = this.playerCarDef || CAR_CATALOG[0];
    if (this._ghost && this._ghostCar === def) return this._ghost;
    if (this._ghost) disposeObjectResources(this._ghost, { disposeGeometry: false, disposeMaterial: true });
    this._ghostCar = def;
    const ghost = getCarMesh(def, 0x65dce6, this.raceCarEnvironment?.texture);
    ghost.traverse((child) => {
      if (!child.isMesh) return;
      child.castShadow = false;
      const fade = (material) => {
        const faded = material.clone();
        faded.transparent = true;
        faded.opacity = 0.34;
        faded.depthWrite = false;
        return faded;
      };
      child.material = Array.isArray(child.material) ? child.material.map(fade) : fade(child.material);
    });
    this._ghost = ghost;
    return ghost;
  }

  _addGhost() {
    this._removeGhost();
    this.ghostMesh = this._getGhost();
    this.ghostGap = 0;
    this.scene.add(this.ghostMesh);
  }

  _placeGhost(now, dt) {
    if (!this.ghostMesh) return;
    const ghostChars = this.typingTestPace.wpm * 5 * this.typingTest.elapsedSec(now) / 60;
    // Half a metre per character, kept within the camera's view.
    const gap = Math.max(-3.5, Math.min(45, (ghostChars - this.typingTest.netChars) * 0.5));
    this.ghostGap += (gap - this.ghostGap) * (1 - Math.exp(-4 * dt));
    this.ghostMesh.position.set(LANE_CENTERS[2], 0, this.car.position.z + this.ghostGap);
  }

  _removeGhost() {
    if (!this.ghostMesh) return;
    this.scene.remove(this.ghostMesh);
    this.ghostMesh = null;
  }

  _endTypingTest() {
    this._removeGhost();
    this.speedEffects.reset();
    this.typingTest = null;
    this.chaseCamera.lookTargetY = this.raceLookTargetY;
    this.mode = 'SOLO';
    this.state = 'MENU';
    this.world.setEndlessMode(false);
    this._typingTestMapReady = true; // Still built, so the next run can start on it at once.
    this._menuCruiseZ = 0;
    this.car.reset(PLAYER_LANE_X);
  }

  exitTypingTest(notice = '') {
    if (this.mode !== 'TYPING_TEST') return;
    this._endTypingTest();
    this.ui.showTypingTestPage();
    if (notice) this.ui.typingTestPage.showNotice(notice);
  }

  _finishTypingTest() {
    this.state = 'FINISHED';
    this._removeGhost();
    this.audio.playLapComplete();

    const result = this.typingTest.result();
    const key = bestKey(result.level, result.durationSec);
    const bests = this.typingTestBests;
    const previousBest = bests[key] || 0;
    const previousLicence = licenceFor(licenceBest(bests)).index;
    // Random key mashing is not a result worth keeping.
    const saved = result.wordsTyped > 0 && result.accuracy >= 50;
    if (saved) {
      bests[key] = Math.max(previousBest, result.avgWpm);
      try {
        localStorage.setItem(this._localTypingTestStorageKey('bests'), JSON.stringify(bests));
      } catch { /* the result still shows */ }
    }
    this.ui.typingTestPage.showResults(result, {
      pace: this.typingTestPace,
      previousBest,
      saved,
      newLicence: saved && licenceFor(licenceBest(bests)).index > previousLicence,
    });
    if (!saved) return;

    const record = {
      level: result.level,
      durationSec: result.durationSec,
      avgWpm: result.avgWpm,
      peakWpm: result.peakWpm,
      accuracy: result.accuracy,
      wordsTyped: result.wordsTyped,
      completedAt: new Date().toISOString(),
    };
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
    this.castleRace?.stop();
    this.snowRace?.stop();
    this.mode = 'SOLO';
    this.state = 'PLAYING';
    this.raceLogged = false;
    this.elapsedTimeSec = 0;
    this.sessionStartTime = performance.now();

    const mapToUse = this._pickRandomMap();
    this.snowRaceSeed = globalThis.crypto?.randomUUID?.() || String(Date.now());
    this.world.setEndlessMode(false);
    this.ui.setEndlessHUD(false);
    this.setupRandomRaceFleet();

    this.car.reset(PLAYER_LANE_X);
    this.botManager.getBots().forEach(b => { if (b.mesh) b.mesh.visible = true; });
    this.botManager.reset();
    this.world.reset();
    this.chaseCamera.snap();
    this.chaseCamera.startIntro();
    this.ui.showRaceIntro(mapToUse);
    this.speedEffects.reset();

    this.world.setFinishLineZ(RACE_DISTANCE_M);
    this.typingEngine.reset(makeQuickMatchTimeTrialPassage());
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
    void this._loadDrive();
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
      finishTimeSec: myStanding.finishTime ?? this.elapsedTimeSec,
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
    const isRace = this.mode === 'SOLO' || this.mode === 'ONLINE';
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
      distance: isRace ? Math.min(distance, RACE_DISTANCE_M) : distance,
      standings: this.mode === 'ONLINE' ? this.latestStandings : null,
      isDistanceRace: isRace,
      raceDistance: RACE_DISTANCE_M,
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
    const isRace = this.mode === 'SOLO' || this.mode === 'ONLINE';
    // Races are timed, so a slow frame rate must not slow the cars down.
    const raceDt = isRace ? Math.min(rawDt, 0.25) : dt;
    const steps = Math.max(1, Math.ceil(raceDt / 0.05));
    const driveCar = (target) => {
      for (let i = 0; i < steps; i++) this.car.step(raceDt / steps, target);
    };
    this.car.raceMode = isRace;
    this.snowRace.restoreRacers();
    this.castleRace.restoreRacers();
    if (this.state !== 'PAUSED') this.storyWorlds.castle.restoreRacers();
    const raceView = this.currentMapId === 'castle' ? this.castleRace : this.snowRace;
    const raceWanted = isRace && ['LOADING','COUNTDOWN','PLAYING','PAUSED','FINISHED'].includes(this.state);
    for (const view of [this.castleRace,this.snowRace]) if (view.key && (!raceWanted || view !== raceView)) view.stop();
    this.world.setRaceLayout(raceWanted && !isStreamedRaceMap(this.currentMapId), raceWanted && !isStreamedRaceMap(this.currentMapId));
    if (this.endlessWorld && (this.mode !== 'ENDLESS' || !['LOADING', 'COUNTDOWN', 'PLAYING', 'PAUSED'].includes(this.state))) {
      this.endlessWorld.stop();
      this.endlessWorld = null;
    }

    // The menus have solid backgrounds, so drawing the world behind them only slows them down.
    const worldHidden = this.state === 'MENU' && this.ui.isMenuOpen();
    if (worldHidden) {
      if (this.garagePreview && this.ui.isGarageOpen()) this.garagePreview.render(dt);
      else this.carPreview?.render(dt);
      return;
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
      this.elapsedTimeSec += raceDt;
      driveCar(0);
      this.remoteRacers.update(dt, this.elapsedTimeSec, this.speedEffects);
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
        position: this.onlineRank ?? this.remoteRacers.getLiveRank(this.car.position.z),
        distanceM: Math.min(this.car.position.z, RACE_DISTANCE_M),
        isDistanceRace: true,
        raceDistance: RACE_DISTANCE_M,
      });
    } else if (this.state === 'PLAYING') {
      this.elapsedTimeSec += raceDt;

      // 2. Compute Live WPM and Accuracy
      const liveWpm = this.wpmCalc.getLiveWpm(now);
      const accuracy = this.wpmCalc.getAccuracy();

      // DB and Builder drive the vehicle from rolling WPM, with physical
      // acceleration and drag. The WPM window already decays during idle.
      this.car.updateTargetSpeed(liveWpm, accuracy);
      this.endlessWorld?.carry?.(this.car);
      // Once my online run is over the car just coasts to a stop.
      driveCar(this.mode === 'ONLINE' && !this.typingEngine.isActive ? 0 : null);

      const playerZ = this.car.position.z;
      const speedKmh = this.car.getSpeedKmh();

      // 4. Update Opponents (Online Remote Racers vs Solo Bots; none in Endless Mode)
      let rank = 1;
      if (this.mode === 'ONLINE') {
        this.remoteRacers.update(dt, this.elapsedTimeSec, this.speedEffects);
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
        const average = this.elapsedTimeSec > 3 ? this.wpmCalc.getAverageWpm(now) : 0;
        for (let i = 0; i < steps; i++)
          this.botManager.update(raceDt / steps, this.elapsedTimeSec, true, average, this.speedEffects, {
            z: playerZ - this.car.speed * raceDt * (steps - i - 1) / steps, speed: this.car.speed,
          });
        rank = this.botManager.getLiveRank(playerZ, this.typingEngine.getCharIndex());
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

      if (this.mode === 'TYPING_TEST') {
        this._placeGhost(now, dt);
        if (this.typingTest.isOver(now)) this._finishTypingTest();
        else this.ui.typingTestPage.tick(this.typingTest, this.typingTestPace, now);
      } else {
        // 9. Update Engine Sound Pitch, Gearbox & Aerodynamic Wind
        this.audio.updateEngine(speedKmh, false, dt);

        // 10. Update HUD Metrics
        const progress = this.typingEngine.getProgress();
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
          distanceM: isRace ? Math.min(playerZ, RACE_DISTANCE_M) : playerZ,
          isEndless: this.mode === 'ENDLESS',
          isDistanceRace: isRace,
          raceDistance: RACE_DISTANCE_M,
        });
      }

      if (this.mode === 'ENDLESS') {
        if (now - this.lastStorySave >= 5000) {
          this.lastStorySave = now; this._saveStory();
        }
      }
      if (this.mode === 'SOLO' && (playerZ >= RACE_DISTANCE_M || this.typingEngine.isFinished)) {
        this._finishChallenge();
      }
    } else if (this.state === 'FINISHED') {
      // Coasting car after crossing finish line or completing words
      this.car.updateTargetSpeed(0, 100);
      this.car.step(dt);

      // Bots continue coasting / finishing (only in SOLO mode)
      if (this.mode === 'SOLO') {
        this.botManager.update(dt, this.elapsedTimeSec, false);
      }

      this.world.update(this.car.position.z);
      this.chaseCamera.update(dt, this.car.getSpeedKmh());
      this.speedEffects.update(dt, this.car.position.z, this.car.getSpeedKmh(), this.car.position.x);
      if (this.mode !== 'TYPING_TEST') {
        this.audio.updateEngine(this.car.getSpeedKmh(), false, dt);
      }
    }

    if (raceView.active) {
      raceView.place(this.car.position.z, this.car.position, this.car.laneX,
        this.state === 'COUNTDOWN' ? 'red' : 'green', dt);
      raceView.pose?.(this.carMesh);
      if (this.mode === 'ONLINE') {
        for (const racer of this.remoteRacers.racers.values())
          raceView.projectRacer(racer.mesh, racer.mesh.position.z, racer.laneX);
        this.ui.updateNameplates(this.remoteRacers.getProjectedNameplates(this.camera, window.innerWidth, window.innerHeight));
      } else if (this.mode === 'SOLO') {
        for (const bot of this.botManager.getBots())
          raceView.projectRacer(bot.mesh, bot.mesh.position.z, bot.laneX);
      }
    }
    this._drawWorld();
    this.ui?.updateTypingContrast?.(this.canvas);
  }
}

// Auto-boot game when DOM is ready
if (typeof document !== 'undefined') {
  window.bootProgress?.('module');
  const start = () => new Game();
  const boot = () => (window.bootAfterPaint ? window.bootAfterPaint(start) : start());
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
}
