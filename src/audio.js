/**
 * audio.js — High-Fidelity Procedural Audio System for Type To Drive
 *
 * Designed for authentic motorsport immersion, tactile typing satisfaction,
 * and pristine arcade sound design via Web Audio API.
 *
 * System Features:
 *  1. Mechanical Keyboard Switch Engine ("Creamy Thock" Suite):
 *     - Multi-layer switch impulse (transient contact snap, keycap chamber clack, bottom-out thock)
 *     - Micro-spatial stereo panning across keyboard rows
 *     - Natural ±4% micro-pitch jitter to eliminate repetitive click fatigue
 *     - Deep acoustic spacebar with stabilizer wire transient
 *     - Dry, rubber-dampened bottom-out typo feedback (no abrasive buzzers)
 *  2. V8/V10 Supercar Engine with Simulated 6-Speed Transmission:
 *     - 6-speed gearbox with distinct RPM climbing curves per gear
 *     - Gear-shift throttle cuts and procedural exhaust overrun crackles & pops
 *     - Real cylinder firing pulse synthesis via custom PeriodicWave Fourier table
 *     - Dynamic throttle bite responding in real-time to active typing cadence
 *     - Off-throttle engine burble on deceleration
 *  3. Dynamic Aerodynamic Wind Rush & Tire Road Texture:
 *     - Stereo wind rushing that scales naturally with vehicle velocity (0 - 180 km/h)
 *     - Sub-bass asphalt tire rolling friction
 *  4. Multi-Tier Nitro Boost & Turbo Blow-Off Valve (BOV):
 *     - Sub-bass ignition explosion, twin-spool turbine whine & swept plasma roar
 *     - Authentic wastegate blow-off valve flutter on boost release
 *  5. Sparkling Crystalline Sentence Complete Chime:
 *     - Dual-operator FM bell synthesizer playing uplifting Major 9th shimmer arpeggios
 *  6. Triumphant Victory Fanfare & Pit-Lane Countdown:
 *     - Crisp electronic pit telemetry beeps for countdown
 *     - Heroic brassy orchestral synth fanfare on race finish
 *  7. Atmospheric Map Soundscapes:
 *     - Map-specific ambient beds (Night City urban night air, Redwood forest breeze, Alpine mountain draft)
 *  8. Studio Master Bus:
 *     - Dedicated sub-mix buses (engine, sfx, ui, ambient) with soft-knee tanh saturation
 *     - Dynamic sidechain ducking to preserve clarity during climactic events
 */

export class AudioManager {
  constructor() {
    this.audioCtx = null;

    // Master Bus & Saturation
    this.masterGain = null;
    this.limiter = null;

    // Sub-Mix Buses
    this.engineBus = null;
    this.sfxBus = null;
    this.uiBus = null;
    this.ambientBus = null;

    // Engine Synthesis State
    this._engineRunning = false;
    this._enginePulseOsc = null;
    this._engineSubOsc = null;
    this._engineIntakeOsc = null;
    this._engineFilter = null;
    this._engineGain = null;
    this._enginePeriodicWave = null;

    // Transmission & RPM Simulation
    this._currentGear = 1;
    this._targetRpm = 1200;
    this._currentRpm = 1200;
    this._throttleBoost = 0; // Spike from typing
    this._shiftThrottleCut = 0;
    this._lastSpeed = 0;

    // Wind & Road Surface Simulation
    this._windSource = null;
    this._windFilter = null;
    this._windGain = null;
    this._roadFilter = null;
    this._roadGain = null;

    // Tire Screech
    this._screechSource = null;
    this._screechGain = null;
    this._screechFilter = null;
    this._screechRunning = false;
    this._screechFadeTimeout = null;

    // Map Ambient Bed
    this._ambientSource = null;
    this._ambientFilter = null;
    this._ambientGain = null;
    this._currentMapId = null;

    // Race music
    this.musicBus = null;
    this._musicTracks = ['/music/track1.mp3', '/music/track2.mp3', '/music/track3.mp3'];
    this._musicTrackIndex = -1;
    this._musicVolume = 0.34;
    this._musicAudio = null;
    this._musicFadeTimer = null;
    this._raceMusicRunning = false;

    // Shared Noise Buffers (Stereo and Pink)
    this._noiseBuffer = null;
    this._stereoNoiseBuffer = null;

    // Mute & Master Volume
    this._muted = false;
    this._volume = 0.78;

    // Keystroke stereo panning alternator (-1 to 1)
    this._keyPanAlternator = 0;

    // Gear ratios: minSpeed, maxSpeed, minRpm, maxRpm
    this._gearbox = [
      { gear: 1, minSpeed: 0,   maxSpeed: 34,  minRpm: 1200, maxRpm: 6700 },
      { gear: 2, minSpeed: 30,  maxSpeed: 64,  minRpm: 3400, maxRpm: 6900 },
      { gear: 3, minSpeed: 60,  maxSpeed: 98,  minRpm: 3800, maxRpm: 7100 },
      { gear: 4, minSpeed: 94,  maxSpeed: 132, minRpm: 4200, maxRpm: 7300 },
      { gear: 5, minSpeed: 128, maxSpeed: 162, minRpm: 4600, maxRpm: 7500 },
      { gear: 6, minSpeed: 158, maxSpeed: 230, minRpm: 4900, maxRpm: 7900 },
    ];
  }

  // ─────────────────────────────────────────────────────────────────────────
  // INIT & MASTER AUDIO BUS
  // ─────────────────────────────────────────────────────────────────────────

  init() {
    if (this.audioCtx) {
      if (this.audioCtx.state === 'suspended') {
        this.audioCtx.resume().catch(() => {});
      }
      return;
    }

    const AudioContextClass = typeof window !== 'undefined'
      ? (window.AudioContext || window.webkitAudioContext)
      : null;
    if (!AudioContextClass) return;

    try {
      this.audioCtx = new AudioContextClass();
    } catch (_) {
      return;
    }

    const ctx = this.audioCtx;

    // 1. Studio-Grade Soft-Knee Tanh WaveShaper Limiter
    this.limiter = ctx.createWaveShaper();
    this.limiter.curve = this._buildSaturationCurve(1.35);
    this.limiter.oversample = '2x';

    // 2. Master Gain
    this.masterGain = ctx.createGain();
    this.masterGain.gain.setValueAtTime(this._muted ? 0 : this._volume, ctx.currentTime);

    // Master Bus Chain: MasterGain -> Limiter -> AudioDestination
    this.masterGain.connect(this.limiter);
    this.limiter.connect(ctx.destination);

    // 3. Sub-Mix Buses
    this.engineBus = ctx.createGain();
    this.engineBus.gain.setValueAtTime(1.0, ctx.currentTime);
    this.engineBus.connect(this.masterGain);

    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.setValueAtTime(1.0, ctx.currentTime);
    this.sfxBus.connect(this.masterGain);

    this.uiBus = ctx.createGain();
    this.uiBus.gain.setValueAtTime(1.0, ctx.currentTime);
    this.uiBus.connect(this.masterGain);

    this.ambientBus = ctx.createGain();
    this.ambientBus.gain.setValueAtTime(0.08, ctx.currentTime);
    this.ambientBus.connect(this.masterGain);

    this.musicBus = ctx.createGain();
    this.musicBus.gain.setValueAtTime(0.8, ctx.currentTime);
    this.musicBus.connect(this.masterGain);

    // 4. Precompute Procedural Noise & Wave Tables
    this._noiseBuffer = this._buildPinkNoiseBuffer(2.5);
    this._stereoNoiseBuffer = this._buildStereoPinkNoiseBuffer(3.0);
    this._enginePeriodicWave = this._buildEnginePeriodicWave();

    // 5. Start continuous wind & road texture node
    this._startWindAndRoadBed();
  }

  _ensureInit() {
    if (!this.audioCtx) this.init();
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
  }

  _buildSaturationCurve(drive = 1.3) {
    const nSamples = 44100;
    const curve = new Float32Array(nSamples);
    for (let i = 0; i < nSamples; i++) {
      const x = (i * 2) / nSamples - 1;
      // Hyperbolic tangent soft saturation prevents digital clipping
      curve[i] = Math.tanh(drive * x);
    }
    return curve;
  }

  _buildPinkNoiseBuffer(duration = 2.0) {
    const ctx = this.audioCtx;
    if (!ctx) return null;
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * duration);
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.0990460;
      b1 = 0.96300 * b1 + white * 0.2965164;
      b2 = 0.57000 * b2 + white * 1.0526913;
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.16;
    }
    return buffer;
  }

  _buildStereoPinkNoiseBuffer(duration = 2.5) {
    const ctx = this.audioCtx;
    if (!ctx) return null;
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * duration);
    const buffer = ctx.createBuffer(2, length, sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99765 * b0 + white * 0.0990460;
        b1 = 0.96300 * b1 + white * 0.2965164;
        b2 = 0.57000 * b2 + white * 1.0526913;
        data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.16;
      }
    }
    return buffer;
  }

  /**
   * PeriodicWave table representing cylinder exhaust pressure pulses of a cross-plane V8
   */
  _buildEnginePeriodicWave() {
    const ctx = this.audioCtx;
    if (!ctx) return null;
    const n = 32;
    const real = new Float32Array(n);
    const imag = new Float32Array(n);

    // Odd and even harmonics weighted to simulate exhaust manifold pressure pulses
    const harmonicWeights = [
      0.0,  // DC
      1.0,  // Fundamental cylinder firing
      0.82, // 2nd harmonic (twin bank firing)
      0.55, // 3rd harmonic
      0.68, // 4th harmonic (crankshaft rotation)
      0.28, // 5th harmonic
      0.38, // 6th harmonic (manifold resonance)
      0.18, // 7th harmonic
      0.24, // 8th harmonic
      0.12, // 9th harmonic
      0.16, // 10th harmonic
      0.08, // 11th harmonic
      0.10, // 12th harmonic
    ];

    for (let i = 1; i < n; i++) {
      if (i < harmonicWeights.length) {
        imag[i] = harmonicWeights[i];
      } else {
        imag[i] = 0.05 / Math.pow(i, 1.2);
      }
    }

    return ctx.createPeriodicWave(real, imag, { disableNormalization: false });
  }

  // ─────────────────────────────────────────────────────────────────────────
  // MECHANICAL KEYBOARD SWITCH ENGINE ("CREAMY THOCK")
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * playKeyClick — tactile mechanical switch sound (Gateron Ink / Holy Panda style)
   * Multi-layered physical switch acoustics:
   *  Layer 1: Switch Stem Crisp Contact (high-frequency micro-snap, 3400-4200 Hz)
   *  Layer 2: Keycap / Plate "Thock" Resonance (tuned warm body, 240-340 Hz)
   *  Layer 3: Switch Housing Clack (pink noise chamber clack, 1200-1600 Hz)
   * @param {boolean} isSpace — deeper cavity resonance for spacebar
   */
  playKeyClick(isSpace = false) {
    this._ensureInit();
    if (!this.audioCtx) return;
    const ctx = this.audioCtx;
    const now = ctx.currentTime;

    // Organic micro-pitch jitter (±4%)
    const pitchJitter = THREE_MathUtils_rand(-18, 18);
    const baseFreq = isSpace ? 185 : 290;
    const thockFreq = Math.max(140, baseFreq + pitchJitter);

    // Micro stereo panning alternating left/right across keyboard
    this._keyPanAlternator = isSpace ? 0 : (this._keyPanAlternator > 0 ? -1 : 1);
    const panOffset = isSpace ? 0 : this._keyPanAlternator * THREE_MathUtils_rand(0.04, 0.12);

    let panner = null;
    if (ctx.createStereoPanner) {
      panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(panOffset, now);
      panner.connect(this.uiBus);
    }

    const targetOutput = panner || this.uiBus;

    // --- 1. Crisp Contact Transient Snap (Leaf Snap) ---
    if (this._noiseBuffer) {
      const snapSrc = ctx.createBufferSource();
      snapSrc.buffer = this._noiseBuffer;

      const snapFilter = ctx.createBiquadFilter();
      snapFilter.type = 'bandpass';
      snapFilter.frequency.setValueAtTime(isSpace ? 2800 : 3800 + pitchJitter * 8, now);
      snapFilter.Q.setValueAtTime(2.2, now);

      const snapGain = ctx.createGain();
      const snapVol = isSpace ? 0.16 : 0.13;
      snapGain.gain.setValueAtTime(snapVol, now);
      snapGain.gain.exponentialRampToValueAtTime(0.001, now + (isSpace ? 0.012 : 0.008));

      snapSrc.connect(snapFilter);
      snapFilter.connect(snapGain);
      snapGain.connect(targetOutput);

      snapSrc.start(now);
      snapSrc.stop(now + 0.015);
    }

    // --- 2. Keycap Plate Bottom-Out ("The Thock") ---
    const thockOsc = ctx.createOscillator();
    thockOsc.type = 'triangle';
    thockOsc.frequency.setValueAtTime(thockFreq, now);
    thockOsc.frequency.exponentialRampToValueAtTime(thockFreq * 0.72, now + (isSpace ? 0.042 : 0.026));

    const thockFilter = ctx.createBiquadFilter();
    thockFilter.type = 'lowpass';
    thockFilter.frequency.setValueAtTime(isSpace ? 520 : 750, now);

    const thockGain = ctx.createGain();
    const thockVol = isSpace ? 0.24 : 0.18;
    thockGain.gain.setValueAtTime(thockVol, now);
    thockGain.gain.exponentialRampToValueAtTime(0.001, now + (isSpace ? 0.048 : 0.030));

    thockOsc.connect(thockFilter);
    thockFilter.connect(thockGain);
    thockGain.connect(targetOutput);

    thockOsc.start(now);
    thockOsc.stop(now + 0.055);

    // --- 3. Keycap Housing Chamber Air Clack ---
    if (this._noiseBuffer) {
      const chamberSrc = ctx.createBufferSource();
      chamberSrc.buffer = this._noiseBuffer;

      const chamberFilter = ctx.createBiquadFilter();
      chamberFilter.type = 'bandpass';
      chamberFilter.frequency.setValueAtTime(isSpace ? 1100 : 1550, now);
      chamberFilter.Q.setValueAtTime(1.4, now);

      const chamberGain = ctx.createGain();
      chamberGain.gain.setValueAtTime(isSpace ? 0.10 : 0.07, now);
      chamberGain.gain.exponentialRampToValueAtTime(0.001, now + (isSpace ? 0.025 : 0.016));

      chamberSrc.connect(chamberFilter);
      chamberFilter.connect(chamberGain);
      chamberGain.connect(targetOutput);

      chamberSrc.start(now);
      chamberSrc.stop(now + 0.03);
    }

    // Trigger dynamic throttle blip on the engine!
    this.throttleBlip(0.16);
  }

  /**
   * playKeyError — muted tactile rubber bumper "clunk"
   * Organic and dry, giving instant tactile feedback without annoying high-pitched buzzers.
   */
  // Quiet menu tones. `step` picks a note on a scale, so neighbouring choices sound related.
  playUiSound(name, step = 0) {
    // Hovering may come before the browser allows sound; only a click may start it.
    if (name === 'badge' && this.audioCtx?.state !== 'running') return;
    this.init();
    if (!this.audioCtx) return;
    const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66];
    const note = scale[step % scale.length];
    // Each tone: pitch, delay, length.
    const [volume, tones] = {
      open: [0.03, [[392, 0, 0.2], [587.33, 0.08, 0.3]]],
      pick: [0.05, [[note, 0, 0.09], [note * 2, 0.015, 0.06]]],
      badge: [0.022, [[note, 0, 0.16]]],
      combo: [0.02, [[note, 0.02, 0.14]]],
      start: [0.05, [[440, 0, 0.12], [659.25, 0.08, 0.12], [880, 0.16, 0.3]]],
      licence: [0.06, [[783.99, 0, 0.2], [987.77, 0.09, 0.2], [1174.66, 0.18, 0.25], [1567.98, 0.27, 0.7]]],
    }[name];
    const ctx = this.audioCtx;
    for (const [frequency, delay, length] of tones) {
      const at = ctx.currentTime + delay;
      const tone = ctx.createOscillator();
      const gain = ctx.createGain();
      tone.type = 'triangle';
      tone.frequency.setValueAtTime(frequency, at);
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(volume, at + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
      tone.connect(gain);
      gain.connect(this.uiBus);
      tone.start(at);
      tone.stop(at + length + 0.02);
    }
  }

  playKeyError() {
    this._ensureInit();
    if (!this.audioCtx) return;
    const ctx = this.audioCtx;
    const now = ctx.currentTime;

    // Damped low mechanical clack
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.05);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

    osc.connect(gain);
    gain.connect(this.uiBus);

    osc.start(now);
    osc.stop(now + 0.07);

    // Muted bumper friction pop
    if (this._noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this._noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(520, now);
      filter.Q.setValueAtTime(1.2, now);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.14, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.uiBus);

      noise.start(now);
      noise.stop(now + 0.04);
    }

    this.throttleCut();
  }

  // ─────────────────────────────────────────────────────────────────────────
  // SUPERCAR V8 ENGINE WITH 6-SPEED TRANSMISSION SIMULATION
  // ─────────────────────────────────────────────────────────────────────────

  startEngine() {
    this._ensureInit();
    if (this._engineRunning || !this.audioCtx) return;
    this._engineRunning = true;

    const ctx = this.audioCtx;
    const now = ctx.currentTime;

    // Main Engine Sub-mix Gain
    this._engineGain = ctx.createGain();
    this._engineGain.gain.setValueAtTime(0.0, now);
    this._engineGain.gain.linearRampToValueAtTime(0.17, now + 0.4);

    // Exhaust Throatiness Resonant Filter (Lowpass)
    this._engineFilter = ctx.createBiquadFilter();
    this._engineFilter.type = 'lowpass';
    this._engineFilter.frequency.setValueAtTime(450, now);
    this._engineFilter.Q.setValueAtTime(1.8, now);

    // 1. Primary Cylinder Exhaust Pulse Generator (PeriodicWave)
    this._enginePulseOsc = ctx.createOscillator();
    if (this._enginePeriodicWave) {
      this._enginePulseOsc.setPeriodicWave(this._enginePeriodicWave);
    } else {
      this._enginePulseOsc.type = 'sawtooth';
    }
    this._enginePulseOsc.frequency.setValueAtTime(75, now); // ~1100 RPM idle

    const pulseGain = ctx.createGain();
    pulseGain.gain.setValueAtTime(0.48, now);
    this._enginePulseOsc.connect(pulseGain);
    pulseGain.connect(this._engineFilter);

    // 2. Sub-Bass Fundamental Rumble (Deep mechanical weight: 35 - 75 Hz)
    this._engineSubOsc = ctx.createOscillator();
    this._engineSubOsc.type = 'triangle';
    this._engineSubOsc.frequency.setValueAtTime(38, now);

    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.50, now);
    this._engineSubOsc.connect(subGain);
    subGain.connect(this._engineFilter);

    // 3. Camshaft / Mechanical Induction Whir
    this._engineIntakeOsc = ctx.createOscillator();
    this._engineIntakeOsc.type = 'sine';
    this._engineIntakeOsc.frequency.setValueAtTime(150, now);

    const intakeGain = ctx.createGain();
    intakeGain.gain.setValueAtTime(0.12, now);
    this._engineIntakeOsc.connect(intakeGain);
    intakeGain.connect(this._engineFilter);

    // Connect Engine Filter to Engine Sub-mix
    this._engineFilter.connect(this._engineGain);
    this._engineGain.connect(this.engineBus);

    this._enginePulseOsc.start(now);
    this._engineSubOsc.start(now);
    this._engineIntakeOsc.start(now);
  }

  stopEngine() {
    if (!this._engineRunning || !this.audioCtx) return;
    this._engineRunning = false;

    const ctx = this.audioCtx;
    const now = ctx.currentTime;
    const engineGain = this._engineGain;
    const oscillators = [this._enginePulseOsc, this._engineSubOsc, this._engineIntakeOsc];

    if (engineGain) {
      engineGain.gain.setValueAtTime(engineGain.gain.value, now);
      engineGain.gain.linearRampToValueAtTime(0, now + 0.35);
    }
    this._throttleBoost = 0;
    this._shiftThrottleCut = 0;
    this._updateWindAndRoad(0, 0);

    setTimeout(() => {
      oscillators.forEach((osc) => { try { osc?.stop(); } catch (_) {} });
      oscillators.forEach((osc) => { try { osc?.disconnect(); } catch (_) {} });
      if (this._engineGain !== engineGain) return;
      this._enginePulseOsc = null;
      this._engineSubOsc = null;
      this._engineIntakeOsc = null;
      this._engineFilter = null;
      this._engineGain = null;
    }, 380);
  }

  getEngineOperatingPoint(speedKmh) {
    let targetGear = 1;
    for (let i = 0; i < this._gearbox.length; i++) {
      const g = this._gearbox[i];
      if (speedKmh >= g.minSpeed) {
        targetGear = g.gear;
      }
    }
    const gear = this._gearbox[targetGear - 1];
    const ratio = Math.max(0, Math.min(1, (speedKmh - gear.minSpeed) / Math.max(1, gear.maxSpeed - gear.minSpeed)));
    return { gear: targetGear, rpm: gear.minRpm + ratio * (gear.maxRpm - gear.minRpm) };
  }

  /**
   * updateEngine — update RPM, gear shifting, exhaust pitch and intake roar
   * @param {number} speedKmh 0 - 180 km/h
   * @param {boolean} isDrifting
   * @param {number} dt delta time
   */
  updateEngine(speedKmh = 0, isDrifting = false, dt = 0.016) {
    if (!this._engineRunning || !this.audioCtx) return;
    const ctx = this.audioCtx;
    const now = ctx.currentTime;
    const smoothTime = 0.06;

    // Decay throttle boost smoothly
    if (this._throttleBoost > 0) {
      this._throttleBoost = Math.max(0, this._throttleBoost - (dt || 0.016) * 3.5);
    }

    // Decay shift cut
    if (this._shiftThrottleCut > 0) {
      this._shiftThrottleCut = Math.max(0, this._shiftThrottleCut - (dt || 0.016));
    }

    // --- 1. Transmission Gear Calculation & Shift Logic ---
    const { gear: targetGear, rpm: baseRpm } = this.getEngineOperatingPoint(speedKmh);

    // Detect Upshift / Downshift
    if (targetGear !== this._currentGear) {
      if (targetGear > this._currentGear && speedKmh > 20) {
        // Gear upshift: throttle cut & exhaust pop!
        this._shiftThrottleCut = 0.08;
        this.playExhaustPop();
      }
      this._currentGear = targetGear;
    }

    // --- 2. Calculate Virtual RPM ---
    let rpm = baseRpm;

    // Add active typing throttle boost (+800 RPM while actively typing)
    if (this._shiftThrottleCut > 0) {
      rpm *= 0.65; // Momentary shift drop
    } else {
      rpm += this._throttleBoost * 750;
    }

    rpm = Math.max(900, Math.min(8500, rpm));
    this._currentRpm = rpm;

    // --- 3. Translate RPM to Acoustic Frequencies ---
    // Cylinder firing frequency: for V8 engine = (RPM / 60) * 4
    const pulseFreq = (rpm / 60) * 3.8;
    const subFreq = Math.max(34, (rpm / 60) * 0.9);
    const intakeFreq = pulseFreq * 2.0;

    if (this._enginePulseOsc) {
      this._enginePulseOsc.frequency.setTargetAtTime(pulseFreq, now, smoothTime);
    }
    if (this._engineSubOsc) {
      this._engineSubOsc.frequency.setTargetAtTime(subFreq, now, smoothTime);
    }
    if (this._engineIntakeOsc) {
      this._engineIntakeOsc.frequency.setTargetAtTime(intakeFreq, now, smoothTime);
    }

    // --- 4. Dynamic Exhaust Filter Cutoff ---
    // Opens up from 420 Hz at idle to 2800 Hz at redline
    const rpmNorm = (rpm - 1000) / 7000;
    const filterCutoff = 420 + rpmNorm * 2200 + this._throttleBoost * 400;
    if (this._engineFilter) {
      this._engineFilter.frequency.setTargetAtTime(filterCutoff, now, smoothTime);
    }

    // --- 5. Engine Volume Dynamics ---
    const baseVol = 0.11 + (speedKmh / 160) * 0.08 + this._throttleBoost * 0.04;
    if (this._engineGain) {
      this._engineGain.gain.setTargetAtTime(baseVol, now, smoothTime);
    }

    // --- 6. Update Wind & Road Surface Audio ---
    this._updateWindAndRoad(speedKmh, dt);

    this._lastSpeed = speedKmh;
  }

  /**
   * throttleBlip — called on keystroke to open throttle and rev engine
   */
  throttleBlip(amount = 0.2) {
    this._throttleBoost = Math.min(1.0, this._throttleBoost + amount);
  }

  /**
   * throttleCut — called on mistake to dip engine revs
   */
  throttleCut() {
    this._throttleBoost = 0;
    this._shiftThrottleCut = 0.12;
  }

  /**
   * playExhaustPop — authentic motorsport overrun crackle / shift pop
   */
  playExhaustPop() {
    this._ensureInit();
    if (!this.audioCtx || !this._noiseBuffer) return;
    const ctx = this.audioCtx;
    const now = ctx.currentTime;

    // 1. Low combustion pop
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(35, now + 0.04);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

    osc.connect(gain);
    gain.connect(this.engineBus);
    osc.start(now);
    osc.stop(now + 0.05);

    // 2. High exhaust crackle noise
    const noise = ctx.createBufferSource();
    noise.buffer = this._noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1800, now);
    filter.Q.setValueAtTime(2.5, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.18, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.engineBus);

    noise.start(now);
    noise.stop(now + 0.03);
  }

  // ─────────────────────────────────────────────────────────────────────────
  // WIND RUSH & ROAD SURFACE TEXTURE
  // ─────────────────────────────────────────────────────────────────────────

  _startWindAndRoadBed() {
    const ctx = this.audioCtx;
    if (!ctx || !this._stereoNoiseBuffer) return;
    const now = ctx.currentTime;

    // Continuous Loop Source for Wind & Road
    this._windSource = ctx.createBufferSource();
    this._windSource.buffer = this._stereoNoiseBuffer;
    this._windSource.loop = true;

    // Wind Rush Chain
    this._windFilter = ctx.createBiquadFilter();
    this._windFilter.type = 'bandpass';
    this._windFilter.frequency.setValueAtTime(450, now);
    this._windFilter.Q.setValueAtTime(0.8, now);

    this._windGain = ctx.createGain();
    this._windGain.gain.setValueAtTime(0.0, now);

    this._windSource.connect(this._windFilter);
    this._windFilter.connect(this._windGain);
    this._windGain.connect(this.engineBus);

    // Road Surface Rolling Friction Chain
    this._roadFilter = ctx.createBiquadFilter();
    this._roadFilter.type = 'lowpass';
    this._roadFilter.frequency.setValueAtTime(115, now);

    this._roadGain = ctx.createGain();
    this._roadGain.gain.setValueAtTime(0.0, now);

    this._windSource.connect(this._roadFilter);
    this._roadFilter.connect(this._roadGain);
    this._roadGain.connect(this.engineBus);

    this._windSource.start(now);
  }

  _updateWindAndRoad(speedKmh, dt) {
    if (!this._windGain || !this.audioCtx) return;
    const now = this.audioCtx.currentTime;
    const ratio = Math.max(0, Math.min(1.0, speedKmh / 160));

    // Wind rush ramps up after 35 km/h
    const windVol = ratio > 0.2 ? Math.pow(ratio, 1.8) * 0.16 : 0.0;
    const windFreq = 380 + ratio * 1900;

    this._windGain.gain.setTargetAtTime(windVol, now, 0.08);
    this._windFilter.frequency.setTargetAtTime(windFreq, now, 0.08);

    // Road rolling rumble
    const roadVol = ratio * 0.09;
    this._roadGain.gain.setTargetAtTime(roadVol, now, 0.08);
  }

  // ─────────────────────────────────────────────────────────────────────────
  // MULTI-TIER NITRO BOOST & TURBO BLOW-OFF VALVE
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * playBoostSound — cinematic rocket thruster ignition
   * @param {number} level 1 (Turbo), 2 (Twin Nitro), 3 (Hyper Overdrive)
   */
  playBoostSound(level = 1) {
    this._ensureInit();
    if (!this.audioCtx) return;
    const ctx = this.audioCtx;
    const now = ctx.currentTime;

    const pitchMul = level === 3 ? 1.35 : (level === 2 ? 1.18 : 1.0);
    const volMul = level === 3 ? 1.3 : (level === 2 ? 1.15 : 1.0);

    // Sidechain Ducking: slightly duck engine to let boost punch through!
    if (this.engineBus) {
      this.engineBus.gain.setValueAtTime(0.5, now);
      this.engineBus.gain.linearRampToValueAtTime(1.0, now + 0.6);
    }

    // 1. Sub-Bass Compression Shockwave (42 Hz chest thump)
    const subBoom = ctx.createOscillator();
    subBoom.type = 'sine';
    subBoom.frequency.setValueAtTime(95 * pitchMul, now);
    subBoom.frequency.exponentialRampToValueAtTime(34, now + 0.38);

    const boomGain = ctx.createGain();
    boomGain.gain.setValueAtTime(0.60 * volMul, now);
    boomGain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);

    subBoom.connect(boomGain);
    boomGain.connect(this.sfxBus);
    subBoom.start(now);
    subBoom.stop(now + 0.52);

    // 2. Swept Resonant Afterburner Roar
    if (this._noiseBuffer) {
      const roarSrc = ctx.createBufferSource();
      roarSrc.buffer = this._noiseBuffer;

      const bandpass = ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.Q.setValueAtTime(level === 3 ? 4.2 : 3.0, now);
      bandpass.frequency.setValueAtTime(320, now);
      bandpass.frequency.exponentialRampToValueAtTime(2800 * pitchMul, now + 0.28);
      bandpass.frequency.exponentialRampToValueAtTime(750, now + 1.3);

      const roarGain = ctx.createGain();
      roarGain.gain.setValueAtTime(0.01, now);
      roarGain.gain.linearRampToValueAtTime(0.40 * volMul, now + 0.12);
      roarGain.gain.exponentialRampToValueAtTime(0.001, now + 1.4);

      roarSrc.connect(bandpass);
      bandpass.connect(roarGain);
      roarGain.connect(this.sfxBus);

      roarSrc.start(now);
      roarSrc.stop(now + 1.45);
    }

    // 3. Jet Turbine Spool Whine (Sci-Fi FM harmonic)
    const whine = ctx.createOscillator();
    whine.type = 'triangle';
    whine.frequency.setValueAtTime(260, now);
    whine.frequency.exponentialRampToValueAtTime(860 * pitchMul, now + 0.35);
    whine.frequency.exponentialRampToValueAtTime(360, now + 1.1);

    const whineGain = ctx.createGain();
    whineGain.gain.setValueAtTime(0.0, now);
    whineGain.gain.linearRampToValueAtTime(0.20 * volMul, now + 0.10);
    whineGain.gain.exponentialRampToValueAtTime(0.001, now + 1.15);

    whine.connect(whineGain);
    whineGain.connect(this.sfxBus);
    whine.start(now);
    whine.stop(now + 1.2);
  }

  /**
   * playBlowOffValve — signature turbo compressor surge flutter ("pshh-t-t-t-t!")
   */
  playBlowOffValve() {
    this._ensureInit();
    if (!this.audioCtx || !this._noiseBuffer) return;
    const ctx = this.audioCtx;
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this._noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2600, now);
    filter.frequency.exponentialRampToValueAtTime(1100, now + 0.35);
    filter.Q.setValueAtTime(3.5, now);

    // 14Hz LFO for wastegate flutter
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(15, now);

    const lfoGain = ctx.createGain();
    lfoGain.gain.setValueAtTime(0.12, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxBus);

    lfo.start(now);
    noise.start(now);
    lfo.stop(now + 0.4);
    noise.stop(now + 0.4);
  }

  // ─────────────────────────────────────────────────────────────────────────
  // CRYSTALLINE CHIMES & VICTORY FANFARE
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * playSentenceComplete — uplifting dual-operator FM bell chime (Major 9th shimmer)
   * Plays: D5 (587Hz), F#5 (740Hz), A5 (880Hz), C#6 (1108Hz), E6 (1318Hz)
   */
  playSentenceComplete() {
    this._ensureInit();
    if (!this.audioCtx) return;
    const ctx = this.audioCtx;
    const now = ctx.currentTime;

    // Major 9th Lydian chord: sparkling and triumphant
    const freqs = [587.33, 739.99, 880.00, 1108.73, 1318.51];

    freqs.forEach((freq, idx) => {
      const startTime = now + idx * 0.038;
      const duration = 0.55;

      // FM Carrier Sine
      const carrier = ctx.createOscillator();
      carrier.type = 'sine';
      carrier.frequency.setValueAtTime(freq, startTime);

      // FM Modulator Sine (harmonic ratio 2.76x for authentic glass chime timbre)
      const modulator = ctx.createOscillator();
      modulator.type = 'sine';
      modulator.frequency.setValueAtTime(freq * 2.76, startTime);

      const modGain = ctx.createGain();
      modGain.gain.setValueAtTime(freq * 0.45, startTime);
      modGain.gain.exponentialRampToValueAtTime(0.1, startTime + duration);

      modulator.connect(modGain);
      modGain.connect(carrier.frequency);

      // Note Gain Envelope
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0, startTime);
      gain.gain.linearRampToValueAtTime(0.20, startTime + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

      carrier.connect(gain);
      gain.connect(this.sfxBus);

      modulator.start(startTime);
      carrier.start(startTime);
      modulator.stop(startTime + duration + 0.02);
      carrier.stop(startTime + duration + 0.02);
    });
  }

  /**
   * playLapComplete — heroic brassy orchestral fanfare on finish
   */
  playLapComplete() {
    this._ensureInit();
    if (!this.audioCtx) return;
    const ctx = this.audioCtx;
    const now = ctx.currentTime;

    // Sidechain Ducking: dip engine volume for 1.5 seconds
    if (this.engineBus) {
      this.engineBus.gain.setValueAtTime(0.25, now);
      this.engineBus.gain.linearRampToValueAtTime(1.0, now + 1.8);
    }

    // 1. Sub-Bass Timpani Impact Kick
    const timpani = ctx.createOscillator();
    timpani.type = 'sine';
    timpani.frequency.setValueAtTime(120, now);
    timpani.frequency.exponentialRampToValueAtTime(42, now + 0.45);

    const timpGain = ctx.createGain();
    timpGain.gain.setValueAtTime(0.55, now);
    timpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

    timpani.connect(timpGain);
    timpGain.connect(this.sfxBus);
    timpani.start(now);
    timpani.stop(now + 0.6);

    // 2. Ascending Triumphant Fanfare: G4 -> C5 -> E5 -> G5 -> C6
    const notes = [
      { f: 392.00, dur: 0.16 },
      { f: 523.25, dur: 0.16 },
      { f: 659.25, dur: 0.16 },
      { f: 783.99, dur: 0.22 },
      { f: 1046.50, dur: 0.95 },
    ];

    let currentStart = now + 0.06;
    notes.forEach((note, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(note.f, currentStart);

      // Warm brass filter
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(note.f * 2.8, currentStart);
      filter.frequency.exponentialRampToValueAtTime(note.f * 1.5, currentStart + note.dur);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, currentStart);
      gain.gain.linearRampToValueAtTime(0.32, currentStart + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, currentStart + note.dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxBus);

      osc.start(currentStart);
      osc.stop(currentStart + note.dur + 0.02);

      currentStart += (i === notes.length - 2 ? 0.20 : 0.14);
    });
  }

  // ─────────────────────────────────────────────────────────────────────────
  // PIT-LANE COUNTDOWN BEEPS
  // ─────────────────────────────────────────────────────────────────────────

  playCountdownBeep(isGo = false) {
    this._ensureInit();
    if (!this.audioCtx) return;
    const ctx = this.audioCtx;
    const now = ctx.currentTime;

    if (!isGo) {
      // Ready (3, 2, 1): Crisp electronic pit-lane telemetry beep
      const osc1 = ctx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(880, now); // A5

      const osc2 = ctx.createOscillator();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(1760, now); // A6 overtone

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.10);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(this.uiBus);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.12);
      osc2.stop(now + 0.12);
    } else {
      // GO! Green Flag Launch Chime (Dual Octave C6 + Sub-Drop)
      const osc1 = ctx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(1046.5, now); // C6

      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(523.25, now); // C5

      const sub = ctx.createOscillator();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(130, now);
      sub.frequency.exponentialRampToValueAtTime(45, now + 0.35);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.42, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

      osc1.connect(gain);
      osc2.connect(gain);
      sub.connect(gain);
      gain.connect(this.uiBus);

      osc1.start(now);
      osc2.start(now);
      sub.start(now);
      osc1.stop(now + 0.45);
      osc2.stop(now + 0.45);
      sub.stop(now + 0.45);
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // TIRE SCREECH & DRIFT
  // ─────────────────────────────────────────────────────────────────────────

  playTireScreech() {
    this._ensureInit();
    if (this._screechRunning || !this.audioCtx || !this._noiseBuffer) return;
    this._screechRunning = true;

    if (this._screechFadeTimeout) {
      clearTimeout(this._screechFadeTimeout);
      this._screechFadeTimeout = null;
    }

    const ctx = this.audioCtx;
    const now = ctx.currentTime;

    this._screechFilter = ctx.createBiquadFilter();
    this._screechFilter.type = 'bandpass';
    this._screechFilter.frequency.setValueAtTime(2200, now);
    this._screechFilter.Q.setValueAtTime(3.0, now);

    this._screechGain = ctx.createGain();
    this._screechGain.gain.setValueAtTime(0, now);
    this._screechGain.gain.linearRampToValueAtTime(0.24, now + 0.10);

    this._screechSource = ctx.createBufferSource();
    this._screechSource.buffer = this._noiseBuffer;
    this._screechSource.loop = true;

    this._screechSource.connect(this._screechFilter);
    this._screechFilter.connect(this._screechGain);
    this._screechGain.connect(this.sfxBus);

    this._screechSource.start(now);
  }

  stopTireScreech() {
    if (!this._screechRunning || !this.audioCtx) return;
    this._screechRunning = false;

    const ctx = this.audioCtx;
    const now = ctx.currentTime;

    if (this._screechGain) {
      this._screechGain.gain.setValueAtTime(this._screechGain.gain.value, now);
      this._screechGain.gain.linearRampToValueAtTime(0, now + 0.12);
    }

    this._screechFadeTimeout = setTimeout(() => {
      try { this._screechSource?.stop(); } catch (_) {}
      this._screechSource = null;
      this._screechGain = null;
      this._screechFilter = null;
      this._screechFadeTimeout = null;
    }, 150);
  }

  // ─────────────────────────────────────────────────────────────────────────
  // MAP ATMOSPHERIC SOUNDSCAPES
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * setMapAmbience — switch background atmospheric acoustic layer
   * @param {string} mapId 'nightcity' | 'redwood' | 'alpine'
   */
  setMapAmbience(mapId) {
    if (mapId === this._currentMapId) return;
    this._currentMapId = mapId;

    this._ensureInit();
    if (!this.audioCtx || !this._stereoNoiseBuffer) return;
    const ctx = this.audioCtx;
    const now = ctx.currentTime;

    if (this._ambientGain) {
      this._ambientGain.gain.setTargetAtTime(0, now, 0.4);
      setTimeout(() => {
        try { this._ambientSource?.stop(); } catch (_) {}
        this._startMapAmbienceNode(mapId);
      }, 450);
    } else {
      this._startMapAmbienceNode(mapId);
    }
  }

  _startMapAmbienceNode(mapId) {
    const ctx = this.audioCtx;
    if (!ctx || !this._stereoNoiseBuffer) return;
    const now = ctx.currentTime;

    this._ambientSource = ctx.createBufferSource();
    this._ambientSource.buffer = this._stereoNoiseBuffer;
    this._ambientSource.loop = true;

    this._ambientFilter = ctx.createBiquadFilter();

    let targetFreq = 400;
    let targetVol = 0.06;

    if (mapId === 'meridian') {
      this._ambientFilter.type = 'lowpass';
      targetFreq = 530;
      targetVol = 0.065;
    } else if (mapId === 'nightcity') {
      // Night city: low urban rumble and distant breeze
      this._ambientFilter.type = 'lowpass';
      targetFreq = 280;
      targetVol = 0.07;
    } else if (mapId === 'redwood') {
      // Redwood forest: gentle high foliage rustle and mist
      this._ambientFilter.type = 'bandpass';
      this._ambientFilter.Q.setValueAtTime(1.0, now);
      targetFreq = 620;
      targetVol = 0.05;
    } else {
      // Alpine: mountain altitude wind gusts
      this._ambientFilter.type = 'bandpass';
      this._ambientFilter.Q.setValueAtTime(1.5, now);
      targetFreq = 850;
      targetVol = 0.06;
    }

    this._ambientFilter.frequency.setValueAtTime(targetFreq, now);

    this._ambientGain = ctx.createGain();
    this._ambientGain.gain.setValueAtTime(0, now);
    this._ambientGain.gain.linearRampToValueAtTime(targetVol, now + 0.8);

    this._ambientSource.connect(this._ambientFilter);
    this._ambientFilter.connect(this._ambientGain);
    this._ambientGain.connect(this.ambientBus);

    this._ambientSource.start(now);
  }

  // ─────────────────────────────────────────────────────────────────────────
  // MUTE & MASTER VOLUME CONTROLS
  // ─────────────────────────────────────────────────────────────────────────

  setMusicVolume(volume) {
    this._musicVolume = Math.max(0, Math.min(1, Number(volume) || 0));
    if (this._musicAudio) this._musicAudio.volume = this._muted ? 0 : this._musicVolume;
  }

  setMuted(muted) {
    this._muted = muted;
    if (this._musicAudio) {
      this._musicAudio.muted = Boolean(muted);
      this._musicAudio.volume = muted ? 0 : this._musicVolume;
    }
    if (!this.masterGain || !this.audioCtx) return;
    const now = this.audioCtx.currentTime;
    this.masterGain.gain.setTargetAtTime(muted ? 0 : this._volume, now, 0.04);
  }

  toggleMute() {
    this.setMuted(!this._muted);
    return this._muted;
  }

  get isMuted() {
    return this._muted;
  }

  startMusic() {
    this._ensureInit();
    if (typeof Audio === 'undefined') return;
    if (this._raceMusicRunning && this._musicAudio) {
      if (this._musicAudio.paused) {
        this._musicAudio.play().catch(() => {});
      }
      return;
    }

    this._raceMusicRunning = true;
    this._musicTrackIndex = (this._musicTrackIndex + 1) % this._musicTracks.length;
    this._playMusicTrack(this._musicTracks[this._musicTrackIndex]);
  }

  _playMusicTrack(src) {
    if (!this._raceMusicRunning || typeof Audio === 'undefined') return;

    if (this._musicFadeTimer) {
      clearInterval(this._musicFadeTimer);
      this._musicFadeTimer = null;
    }

    if (this._musicAudio) {
      try {
        this._musicAudio.pause();
        this._musicAudio.src = '';
      } catch (_) {}
      this._musicAudio = null;
    }

    const audio = new Audio(src);
    audio.preload = 'auto';
    audio.muted = Boolean(this._muted);
    audio.volume = 0;

    audio.addEventListener('ended', () => {
      if (!this._raceMusicRunning || this._musicAudio !== audio) return;
      this._musicTrackIndex = (this._musicTrackIndex + 1) % this._musicTracks.length;
      this._playMusicTrack(this._musicTracks[this._musicTrackIndex]);
    });

    this._musicAudio = audio;
    audio.play().catch(() => {});

    // Smoothly fade in so race start stays punchy without clipping SFX
    const targetVol = this._muted ? 0 : this._musicVolume;
    const stepMs = 40;
    const steps = 18;
    let tick = 0;
    this._musicFadeTimer = setInterval(() => {
      if (!this._raceMusicRunning || this._musicAudio !== audio) {
        clearInterval(this._musicFadeTimer);
        this._musicFadeTimer = null;
        return;
      }
      tick += 1;
      const progress = Math.min(1, tick / steps);
      audio.volume = this._muted ? 0 : targetVol * progress;
      if (progress >= 1) {
        clearInterval(this._musicFadeTimer);
        this._musicFadeTimer = null;
      }
    }, stepMs);
  }

  stopMusic() {
    this._raceMusicRunning = false;
    if (this._musicFadeTimer) {
      clearInterval(this._musicFadeTimer);
      this._musicFadeTimer = null;
    }

    const audio = this._musicAudio;
    this._musicAudio = null;
    if (!audio) return;

    const startVol = audio.volume;
    if (startVol <= 0.01 || audio.paused) {
      try {
        audio.pause();
        audio.currentTime = 0;
        audio.src = '';
      } catch (_) {}
      return;
    }

    let tick = 0;
    const steps = 6;
    const fadeOut = setInterval(() => {
      tick += 1;
      const factor = Math.max(0, 1 - tick / steps);
      try {
        audio.volume = startVol * factor;
      } catch (_) {}
      if (tick >= steps) {
        clearInterval(fadeOut);
        try {
          audio.pause();
          audio.currentTime = 0;
          audio.src = '';
        } catch (_) {}
      }
    }, 35);
  }
  playCollision() {
    this.playExhaustPop();
  }
}

function THREE_MathUtils_rand(min, max) {
  return min + Math.random() * (max - min);
}
