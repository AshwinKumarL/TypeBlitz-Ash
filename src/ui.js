import { layoutNameplates } from './nameplateLayout.js';
// ui.js — Modern Type To Drive UI & HUD Controller
import { buildSettingsDialog, readSettings } from './settings.js';
import { buildAuthOverlay, buildLobbyOverlay } from './uiAuthLobby.js';
import { openRoomMatchDialog } from './roomMatchDialog.js';
import { buildHomeOverlay } from './uiHome.js';
import { buildGarageOverlay } from './uiGarage.js';
import { buildTypingTestOverlay } from './uiTypingTest.js';
import {
  COLOR_BLUE as CYAN, COLOR_GREEN as EMERALD, COLOR_DANGER as RED,
  COLOR_GOLD as GOLD, COLOR_SILVER as SILVER, COLOR_BRONZE as BRONZE,
  COLOR_PANEL as BG_PANEL, FONT_DISPLAY as FONT_ORBITRON, FONT_STAT, FONT_MONO,
} from './theme.js';

function el(tag, attrs = {}, ...children) {
  const elem = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'style' && typeof v === 'object') {
      Object.assign(elem.style, v);
    } else if (k.startsWith('on') && typeof v === 'function') {
      elem.addEventListener(k.slice(2).toLowerCase(), v);
    } else {
      elem[k] = v;
    }
  }
  for (const child of children) {
    if (typeof child === 'string') {
      elem.appendChild(document.createTextNode(child));
    } else if (child) {
      elem.appendChild(child);
    }
  }
  return elem;
}

function formatTime(seconds) {
  if (isNaN(seconds) || seconds < 0) seconds = 0;
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const tenths = Math.floor((seconds % 1) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export class UIController {
  constructor() {
    this.container = null;

    // HUD Elements
    this.hudRoot = null;
    this.elapsedTimeValueEl = null;
    this.elapsedTimeLabelEl = null;
    this.wordsLabelEl = null;
    this.positionCardEl = null;
    this.wordsCounterValueEl = null;
    this.positionBadgeEl = null;
    this.finishDistanceValueEl = null;

    this.wpmValueEl = null;
    this.accuracyValueEl = null;

    this.typingContainerEl = null;
    this.typedSpan = null;
    this.cursorSpan = null;
    this.remainingSpan = null;
    this.typoIndicatorEl = null;
    this.typingTestTrackEl = null;
    this.typingTestCarMotionEl = null;
    this.typingTestCarEl = null;
    this.typingTestTrailEl = null;
    this.typingTestLapEl = null;
    this.typingTestHintEl = null;
    this.typingTestControls = null;
    this.typingTestRestartBtn = null;
    this.defaultTypingHint = null;
    this._typingTestHUD = false;
    this._typingTestLapCount = 1;

    this.speedValueEl = null;
    this.speedometerEl = null;

    // Modals
    this.menuOverlay = null;
    this.typingTestPage = null;
    this.pauseOverlay = null;
    this.finishOverlay = null;
    this.finishPlacementHeader = null;
    this.finishStatsContainer = null;

    // Sound toggle button
    this.soundBtn = null;
    this.isMuted = false;

    // Callbacks
    this.onPlay = null;
    this.onPlayEndless = null;
    this.onPlayTypingTest = null;
    this.onQuickMatch = null;
    this.onCancelQueue = null;
    this.onRetryQueue = null;
    this.onLeaveMatch = null;
    this.onReturnHome = null;
    this.onResume = null;
    this.onRestart = null;
    this.onPauseClick = null;
    this.onMuteToggle = null;
    this.onTestNitro = null;
    this.onSelectMap = null;
    this.onSelectCar = null;
    this.onGuestSubmit = null;
    this.onRegister = null;
    this.onLogin = null;
    this.onOpenAuth = null;
    this.onLogout = null;
    this.onOpenTypingTest = null;
    this.onModeHover = null;
    this.onModeClick = null;

    // Track / Map & Car Selection
    this.selectedMapId = 'alpine';
    this.selectedCarId = 'race-car';
    this.selectedPaintHex = 0xdc2626;
    this.mapButtons = [];

    this._init();
  }

  _init() {
    if (typeof document === 'undefined') return;

    this.container = el('div', {
      id: 'ui-root',
      style: {
        position: 'fixed',
        inset: '0',
        pointerEvents: 'none',
        userSelect: 'none',
        fontFamily: FONT_MONO,
        color: '#fff',
        zIndex: '100',
        overflow: 'hidden',
      },
    });

    this._createNameplatesLayer();
    this._createHUD();
    this._createMenuOverlay();
    this._createAuthOverlay();
    this._createLobbyOverlay();
    this._createCountdownOverlay();
    this._createRaceIntro();
    this._createPauseOverlay();
    this._createFinishOverlay();

    document.body.appendChild(this.container);
  }

  // -------------------------------------------------------------------------
  // 1. Live Game HUD
  // -------------------------------------------------------------------------
  _createHUD() {
    this.hudRoot = el('div', {
      id: 'hud-root',
      style: {
        position: 'absolute',
        inset: '0',
        display: 'none',
        pointerEvents: 'none',
      },
    });

    const topLeft = el('div', { id: 'hud-top-left' });
    const stat = (label, value, icon) => {
      const labelEl = el('span', { className: 'race-stat-label', textContent: label });
      const valueEl = el('strong', { className: 'race-stat-value', textContent: value });
      const symbol = el('span', { className: 'race-stat-icon', textContent: icon });
      symbol.setAttribute('aria-hidden', 'true');
      const card = el('div', { className: 'race-glass race-stat' }, symbol,
        el('div', { className: 'race-stat-copy' }, labelEl, valueEl));
      topLeft.appendChild(card);
      return { card, labelEl, valueEl };
    };
    const elapsed = stat('ELAPSED TIME', '00:00.0', '◷');
    this.elapsedTimeLabelEl = elapsed.labelEl;
    this.elapsedTimeValueEl = elapsed.valueEl;
    const words = stat('WORDS TYPED', '0 / 55', '≡');
    this.wordsLabelEl = words.labelEl;
    this.wordsCounterValueEl = words.valueEl;
    const position = stat('POSITION', '1st', '◇');
    this.posLabelEl = position.labelEl;
    this.positionBadgeEl = position.valueEl;
    this.positionCardEl = position.card;
    this.hudRoot.appendChild(topLeft);

    const typingRibbonWrapper = el('div', { id: 'typing-ribbon-wrapper' });

    const topRight = el('div', {
      id: 'hud-top-right',
      style: {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-end',
        gap: '8px',
        pointerEvents: 'auto',
      },
    });

    const topRightBtns = el('div', {
      style: { display: 'flex', alignItems: 'center', gap: '8px' },
    });

    const ctrlBtnStyle = {
      width: '38px', height: '38px', color: 'var(--ink)', fontSize: '16px',
      cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    };

    const pauseBtn = el('button', {
      innerHTML: '⏸',
      title: 'Pause (Esc)',
      className: 'race-glass race-control',
      style: ctrlBtnStyle,
      onclick: (e) => {
        e.currentTarget?.blur?.();
        if (this.onPauseClick) this.onPauseClick();
      },
    });
    pauseBtn.onmouseenter = () => pauseBtn.style.transform = 'scale(1.08)';
    pauseBtn.onmouseleave = () => pauseBtn.style.transform = 'scale(1)';

    this.soundBtn = el('button', {
      innerHTML: '🔊',
      title: 'Toggle Sound',
      className: 'race-glass race-control',
      style: ctrlBtnStyle,
      onclick: (e) => {
        e.currentTarget?.blur?.();
        this._toggleSound();
      },
    });
    this.soundBtn.onmouseenter = () => this.soundBtn.style.transform = 'scale(1.08)';
    this.soundBtn.onmouseleave = () => this.soundBtn.style.transform = 'scale(1)';

    this.leaveEndlessBtn = el('button', {
      id: 'btn-hud-leave-endless',
      className: 'race-glass race-control',
      textContent: 'LEAVE',
      title: 'Leave Endless Run & View Summary',
      style: {
        display: 'none',
        alignItems: 'center',
        height: '38px',
        padding: '0 14px',
        borderRadius: '9px',
        color: '#ffdadd',
        fontFamily: FONT_ORBITRON,
        fontSize: '11px',
        fontWeight: '800',
        letterSpacing: '1.4px',
        cursor: 'pointer',
        backdropFilter: 'blur(10px)',
        boxShadow: '0 6px 16px rgba(0,0,0,0.35)',
        transition: 'all 0.15s ease',
      },
      onclick: (e) => {
        e.currentTarget?.blur?.();
        if (this.onLeaveMatch) this.onLeaveMatch();
      },
    });
    this.leaveEndlessBtn.onmouseenter = () => this.leaveEndlessBtn.style.transform = 'scale(1.05)';
    this.leaveEndlessBtn.onmouseleave = () => this.leaveEndlessBtn.style.transform = 'scale(1)';

    topRightBtns.appendChild(this.leaveEndlessBtn);
    topRightBtns.appendChild(pauseBtn);
    topRightBtns.appendChild(this.soundBtn);

    topRight.appendChild(topRightBtns);
    this.hudRoot.appendChild(topRight);


    // ───────────────────────────────────────────────────────────────────────
    // CENTERED-TAPE TYPING BOX (Inside Top-Center Ribbon Wrapper)
    // ───────────────────────────────────────────────────────────────────────

    this.typingContainerEl = el('div', { id: 'typing-box', className: 'race-glass' });
    const typingInnerEl = el('div', { className: 'race-typing-inner' });

    this.typingViewportEl = el('div', {
      style: {
        width: '100%',
        overflow: 'hidden',
        position: 'relative',
        zIndex: '1',
        WebkitMaskImage: 'linear-gradient(90deg, transparent 0%, #000 16%, #000 84%, transparent 100%)',
        maskImage: 'linear-gradient(90deg, transparent 0%, #000 16%, #000 84%, transparent 100%)',
      },
    });

    this.typingTrackEl = el('div', {
      style: {
        position: 'relative',
        display: 'inline-block',
        whiteSpace: 'nowrap',
        fontFamily: FONT_MONO,
        fontSize: 'clamp(19px, 2vw, 23px)',
        lineHeight: '1.7',
        letterSpacing: '0.8px',
        textAlign: 'left',
        willChange: 'transform',
        transition: 'transform 0.14s cubic-bezier(0.22, 1, 0.36, 1)',
      },
    });

    this._trackOffsetPx = 0;
    this._lastSentenceText = '';

    // 3 Visual states spans:
    this.typedSpan = el('span', {
      style: {
        color: 'var(--green)',
        opacity: '0.72',
        textShadow: '0 0 10px rgba(16, 185, 129, 0.45)',
        fontWeight: '700',
      },
    });

    this.cursorSpan = el('span', {
      style: {
        display: 'inline-block',
        color: '#ffffff',
        background: 'rgba(56, 189, 248, 0.32)',
        border: `1.5px solid ${CYAN}`,
        borderRadius: '6px',
        padding: '1px 5px',
        margin: '0 1px',
        fontWeight: '700',
        boxShadow: '0 0 14px rgba(56, 189, 248, 0.78)',
      },
    });

    this.remainingSpan = el('span', {
      style: {
        color: 'var(--ink)',
        fontWeight: '500',
      },
    });

    this.typingTrackEl.appendChild(this.typedSpan);
    this.typingTrackEl.appendChild(this.cursorSpan);
    this.typingTrackEl.appendChild(this.remainingSpan);
    this.typingViewportEl.appendChild(this.typingTrackEl);
    typingInnerEl.appendChild(this.typingViewportEl);

    const boxProgressBg = el('div', {
      style: {
        position: 'absolute',
        left: '0',
        right: '0',
        bottom: '0',
        height: '3px',
        background: 'rgba(255, 255, 255, 0.06)',
      },
    });
    this.boxProgressFillEl = el('div', {
      style: {
        width: '0%',
        height: '100%',
        background: 'linear-gradient(90deg, var(--blue), var(--green))',
        transition: 'width 0.12s ease-out',
        boxShadow: '0 0 8px rgba(56, 189, 248, 0.7)',
      },
    });
    boxProgressBg.appendChild(this.boxProgressFillEl);
    typingInnerEl.appendChild(boxProgressBg);
    this.typingContainerEl.appendChild(typingInnerEl);

    this.typingTestTrackEl = el('div', {
      id: 'typing-test-track',
      style: {
        display: 'none',
        position: 'relative',
        width: '100%',
        height: '28px',
        overflow: 'hidden',
        border: '1px solid rgba(148, 163, 184, 0.22)',
        borderRadius: '8px',
        background: 'linear-gradient(180deg, #182236, #0b1220)',
        boxShadow: 'inset 0 1px 5px rgba(0,0,0,0.65)',
      },
    });
    this.typingTestTrackEl.setAttribute('aria-hidden', 'true');
    this.typingTestLapEl = el('span', {
      textContent: 'LAP 01',
      style: { position: 'absolute', right: '8px', top: '1px', zIndex: '2', color: 'var(--muted)', fontFamily: FONT_MONO, fontSize: '8px', letterSpacing: '0.5px', opacity: '0.8' },
    });
    this.typingTestTrackEl.appendChild(el('div', {
      style: {
        position: 'absolute',
        left: '3%',
        right: '3%',
        top: '50%',
        height: '2px',
        transform: 'translateY(-50%)',
        background: 'repeating-linear-gradient(90deg, rgba(226,232,240,0.5) 0 12px, transparent 12px 24px)',
      },
    }));
    this.typingTestTrackEl.appendChild(el('div', {
      style: { position: 'absolute', left: '3%', top: '4px', bottom: '4px', width: '2px', background: 'var(--blue)', boxShadow: '0 0 8px rgba(56,189,248,0.7)' },
    }));
    this.typingTestTrackEl.appendChild(el('div', {
      style: { position: 'absolute', right: '3%', top: '4px', bottom: '4px', width: '4px', background: 'repeating-linear-gradient(180deg, var(--ink) 0 4px, #0f172a 4px 8px)' },
    }));
    this.typingTestCarMotionEl = el('div', {
      id: 'typing-test-car-motion',
      style: { position: 'absolute', left: '4%', top: '0', bottom: '0', width: '92%', transform: 'translate3d(0,0,0)', transition: 'transform 120ms linear, opacity 120ms ease-out', willChange: 'transform', pointerEvents: 'none' },
    });
    const testCarMarker = el('div', {
      style: { position: 'absolute', left: '0', top: '50%', width: '44px', height: '22px', transform: 'translate(-50%, -50%)' },
    });
    this.typingTestTrailEl = el('span', {
      style: { position: 'absolute', left: '-12px', top: '50%', width: '14px', height: '3px', transform: 'translateY(-50%)', borderRadius: '3px', background: 'linear-gradient(90deg, transparent, rgba(56,189,248,0.75))', opacity: '0' },
    });
    const testCarSvg = el('span');
    testCarSvg.innerHTML = '<svg viewBox="0 0 64 28" width="44" height="20" aria-hidden="true"><path d="M4 10 12 8 19 3h26l7 5 8 2 3 4-3 5H5l-3-5z" fill="#dc2626" stroke="#fecaca" stroke-width="1.2"/><path d="m20 5 5-2h14l5 2-3 5H22z" fill="#142033" stroke="var(--blue)" stroke-width="1"/><path d="M8 11h10v3H6zm40 0h8v3h-8z" fill="var(--ink)" opacity=".8"/><path d="M2 9v9m60-9v9" stroke="#020617" stroke-width="3"/></svg>';
    testCarMarker.appendChild(this.typingTestTrailEl);
    testCarMarker.appendChild(testCarSvg);
    this.typingTestCarMotionEl.appendChild(testCarMarker);
    this.typingTestTrackEl.appendChild(this.typingTestCarMotionEl);
    this.typingTestTrackEl.appendChild(this.typingTestLapEl);

    const typingTestControls = el('div', {
      style: { display: 'none', width: '100%', justifyContent: 'flex-end' },
    });
    this.typingTestControls = typingTestControls;
    this.typingTestRestartBtn = el('button', {
      textContent: 'RESTART TEST',
      style: { pointerEvents: 'auto', padding: '7px 12px', borderRadius: '8px', border: '1px solid rgba(56,189,248,0.35)', background: 'rgba(15,25,48,0.88)', color: 'var(--ink)', fontFamily: FONT_ORBITRON, fontSize: '10px', fontWeight: '700', letterSpacing: '1px', cursor: 'pointer' },
      onclick: () => this.onRestart && this.onRestart(),
    });
    typingTestControls.appendChild(this.typingTestRestartBtn);

    const hintEl = el('div', {
      textContent: 'TYPE SHORT EASY WORDS • STREAKS UNLOCK MULTI-LEVEL NITRO BOOST',
      style: {
        fontSize: '10px',
        color: 'var(--muted)',
        letterSpacing: '1.5px',
        fontWeight: '700',
        textShadow: '0 2px 4px rgba(0,0,0,0.8)',
      },
    });
    this.typingTestHintEl = hintEl;
    this.defaultTypingHint = hintEl.textContent;

    this.zoneBannerEl = el('div', {
      id: 'zone-banner',
      style: {
        display: 'none',
        alignItems: 'center',
        gap: '8px',
        padding: '5px 18px',
        background: 'linear-gradient(90deg, rgba(16, 185, 129, 0.92), rgba(56, 189, 248, 0.92))',
        border: '1px solid #a7f3d0',
        borderRadius: '20px',
        boxShadow: '0 0 18px rgba(16, 185, 129, 0.7)',
        color: '#020617',
        fontFamily: FONT_ORBITRON,
        fontSize: '11px',
        fontWeight: '900',
        letterSpacing: '2px',
        textTransform: 'uppercase',
      },
    });

    this.typoIndicatorEl = el('div', {
      id: 'race-typo-indicator',
      className: 'race-typo-indicator',
      hidden: true,
    });

    typingRibbonWrapper.appendChild(this.typingContainerEl);
    typingRibbonWrapper.appendChild(this.typoIndicatorEl);
    typingRibbonWrapper.appendChild(this.zoneBannerEl);
    typingRibbonWrapper.appendChild(this.typingTestTrackEl);
    typingRibbonWrapper.appendChild(typingTestControls);
    this.hudRoot.appendChild(typingRibbonWrapper);
    this._createRaceInstruments();

    this.container.appendChild(this.hudRoot);
    if (typeof ResizeObserver === 'function') {
      this._typingResizeObserver = new ResizeObserver(() => this._centerTypingTrack(false));
      this._typingResizeObserver.observe(this.typingViewportEl);
    }
  }

  // -------------------------------------------------------------------------
  // 2. Redesigned Dark-Navy Homepage (Quick Match Hero + Stats + Free Garage)
  // -------------------------------------------------------------------------

  _createRaceInstruments() {
    const metric = (label, initial) => {
      const value = el('strong', { className: 'race-stat-value', textContent: initial });
      const row = el('div', { className: 'race-instrument-row' },
        el('span', { className: 'race-stat-label', textContent: label }), value);
      return { row, value };
    };
    const distance = metric('DISTANCE COVERED', '0 m');
    const accuracy = metric('ACCURACY', '100%');
    const wpm = metric('WPM', '0');
    this.distanceRowEl = distance.row;
    this.distanceValueEl = distance.value;
    this.accuracyValueEl = accuracy.value;
    this.wpmValueEl = wpm.value;
    this.wpmBoostTagEl = el('span', { className: 'race-nitro-label', hidden: true });
    this.wpmBoxEl = el('div', { id: 'race-telemetry', className: 'race-glass' },
      distance.row, el('div', { className: 'race-telemetry-pair' }, accuracy.row, wpm.row), this.wpmBoostTagEl);

    const gauge = el('div', { className: 'race-gauge-face' });
    const startAngle = 145;
    const sweepAngle = 250;
    const point = (angle, radius) => {
      const radians = angle * Math.PI / 180;
      return [110 + Math.cos(radians) * radius, 110 + Math.sin(radians) * radius];
    };
    const dialArc = (from, to, radius) =>
      `M${point(from, radius)} A${radius} ${radius} 0 ${to - from > 180 ? 1 : 0} 1 ${point(to, radius)}`;
    const tickMarks = Array.from({ length: 46 }, (_, i) => {
      const angle = startAngle + i * sweepAngle / 45;
      const major = i % 5 === 0;
      const start = point(angle, major ? 92 : 98);
      const end = point(angle, 103);
      const label = point(angle, 80);
      const zoneClass = i >= 40 ? ' class="race-gauge-redline"' : '';
      return `<path${zoneClass} d="M${start} L${end}" opacity="${major ? 0.94 : 0.54}"/>`
        + (major ? `<text${zoneClass} x="${label[0]}" y="${label[1]}">${i / 5}</text>` : '');
    }).join('');
    const redlineStart = startAngle + sweepAngle * 7.85 / 9;
    gauge.innerHTML = `<svg viewBox="-4 -4 228 222" aria-hidden="true">
      <defs>
        <linearGradient id="race-dial-rim" x2="100%" y2="25%">
          <stop stop-color="#fff" stop-opacity=".9"/>
          <stop offset=".66" stop-color="#f2f8fb" stop-opacity=".62"/>
          <stop offset="1" stop-color="#dce7ee" stop-opacity=".28"/>
        </linearGradient>
      </defs>
      <path class="race-gauge-track" d="${dialArc(startAngle, redlineStart, 108)}" />
      <g class="race-gauge-ticks">${tickMarks}</g>
      <path class="race-gauge-limit" d="${dialArc(redlineStart, startAngle + sweepAngle, 108)}" />
      <path class="race-gauge-marker" d="M15 110 H-2" transform="rotate(-35 110 110)" />
      <rect class="race-gauge-gear-frame" x="88" y="49" width="44" height="28" rx="4"/>
      <text class="race-gauge-gear" x="110" y="70">M1</text>
      <text class="race-gauge-speed" x="108" y="146">0</text>
      <text class="race-gauge-unit" x="110" y="167">KM/H</text>
      <text class="race-gauge-mode" x="110" y="203">SPORT</text>
      <text class="race-gauge-nitro" x="184" y="203">NITRO</text>
    </svg>`;
    this.speedMarkerEl = gauge.querySelector('.race-gauge-marker');
    this.speedGearEl = gauge.querySelector('.race-gauge-gear');
    this.speedValueEl = gauge.querySelector('.race-gauge-speed');
    this.speedNitroEl = gauge.querySelector('.race-gauge-nitro');
    this.speedometerEl = el('div', { id: 'hud-bottom-right', className: 'race-gauge', title: 'Speed and engine RPM' }, gauge);
    this.hudRoot.append(this.wpmBoxEl, this.speedometerEl);
  }

  _createMenuOverlay() {
    this.homeView = buildHomeOverlay({
      initialCarId: this.selectedCarId,
      initialPaintHex: this.selectedPaintHex,
      initialMapId: this.selectedMapId,
      onQuickMatch: () => this.onQuickMatch && this.onQuickMatch(),
      onRoomMatch: () => openRoomMatchDialog((action, code) => this.onRoomMatch?.(action, code)),
      onPlaySolo: () => this.onPlay && this.onPlay(),
      onPlayEndless: () => this.onPlayEndless && this.onPlayEndless(),
      onOpenTypingTest: () => this.showTypingTestPage(),
      onOpenAuth: () => this.onOpenAuth && this.onOpenAuth(),
      onOpenSettings: () => this.onOpenSettings?.(),
      onLogout: () => this.onLogout && this.onLogout(),
      onOpenGarage: () => this.showGarage(),
      onTestNitro: () => this.onTestNitro && this.onTestNitro(),
      onCancelQuickMatch: () => this.onCancelQueue && this.onCancelQueue(),
      onModeHover: (mode) => this.onModeHover && this.onModeHover(mode),
      onModeClick: (mode) => this.onModeClick && this.onModeClick(mode),
      onSelectCar: (carId, paintHex) => {
        this.selectedCarId = carId;
        this.selectedPaintHex = paintHex;
        if (this.onSelectCar) this.onSelectCar(carId, paintHex);
      },
      onSelectMap: (mapId) => {
        this.selectedMapId = mapId;
        if (this.onSelectMap) this.onSelectMap(mapId);
      },
    });
    this.menuOverlay = this.homeView.el;
    this.onlineBadgeEl = this.homeView.onlineBadgeEl;
    this.profilePillEl = this.homeView.profilePillEl;
    this.signOutBtnEl = this.homeView.signOutBtnEl;
    this.previewCanvas = this.homeView.previewCanvas;
    this.container.appendChild(this.menuOverlay);

    this.typingTestPage = buildTypingTestOverlay({
      onStart: (durationSec) => {
        this.setTypingTestPageRunning(true);
        if (this.onPlayTypingTest) this.onPlayTypingTest(durationSec);
      },
      onRestart: () => this.onRestart && this.onRestart(),
      onBack: () => this.onReturnHome && this.onReturnHome(),
    });
    if (this.typingTestPage) this.container.appendChild(this.typingTestPage.el);

    this.garageView = buildGarageOverlay({
      initialCarId: this.selectedCarId,
      initialPaintHex: this.selectedPaintHex,
      onSelectCar: (carId, paintHex) => {
        this.selectedCarId = carId;
        this.selectedPaintHex = paintHex;
        if (this.homeView && this.homeView.setCarSelection) {
          this.homeView.setCarSelection(carId, paintHex);
        }
        if (this.onSelectCar) this.onSelectCar(carId, paintHex);
      },
      onBackHome: () => this.hideGarage(),
      onRaceNow: () => {
        this.hideGarage();
        if (this.onQuickMatch) this.onQuickMatch();
      },
    });
    this.garageOverlay = this.garageView.el;
    this.garagePreviewCanvas = this.garageView.showroomCanvas;
    this.container.appendChild(this.garageOverlay);
  }

  getPreviewCanvas() {
    return this.previewCanvas || null;
  }

  getGaragePreviewCanvas() {
    return this.garagePreviewCanvas || null;
  }

  showGarage() {
    if (this.garageView && this.garageView.setSelectedCar) {
      this.garageView.setSelectedCar(this.selectedCarId, this.selectedPaintHex);
    }
    if (this.garageOverlay) this.garageOverlay.style.display = 'flex';
  }

  hideGarage() {
    if (this.garageOverlay) this.garageOverlay.style.display = 'none';
  }

  isGarageOpen() {
    return Boolean(this.garageOverlay && this.garageOverlay.style.display !== 'none');
  }

  setSelectedMap(mapId) {
    this.selectedMapId = mapId;
    if (this.homeView && this.homeView.setSelectedMap) {
      this.homeView.setSelectedMap(mapId);
    }
  }

  updateProgress(data) {
    if (this.homeView) this.homeView.updateProgress(data);
    if (this.typingTestPage) this.typingTestPage.updateRecords(data);
  }

  setCarThumbnails(thumbsMap) {
    if (this.garageView && this.garageView.setCarThumbnails) {
      this.garageView.setCarThumbnails(thumbsMap);
    }
  }

  // -------------------------------------------------------------------------
  // Multiplayer Overlays: Nameplates, Auth Gate, Quick Match Lobby, Countdown
  // -------------------------------------------------------------------------
  _createNameplatesLayer() {
    this.nameplatesLayer = el('div', {
      id: 'nameplates-layer',
      style: {
        position: 'absolute',
        inset: '0',
        pointerEvents: 'none',
        overflow: 'hidden',
        zIndex: '90',
      },
    });
    this.nameplateEls = new Map();
    this.container.appendChild(this.nameplatesLayer);
  }

  _createAuthOverlay() {
    this.authView = buildAuthOverlay({
      onGuestSubmit: (name) => this.onGuestSubmit && this.onGuestSubmit(name),
      onRegister: (payload) => this.onRegister ? this.onRegister(payload) : { error: 'Not ready' },
      onLogin: (payload) => this.onLogin ? this.onLogin(payload) : { error: 'Not ready' },
    });
    this.container.appendChild(this.authView.el);
  }

  _createLobbyOverlay() {
    this.lobbyView = buildLobbyOverlay({
      onCancel: () => this.onCancelQueue && this.onCancelQueue(),
      onRetry: () => this.onRetryQueue && this.onRetryQueue(),
      onStartPrivate: () => this.onStartPrivate?.(),
    });
    this.container.appendChild(this.lobbyView.el);

    this.connectionBannerEl = el('div', {
      id: 'connection-notice',
      style: {
        position: 'absolute',
        top: '18px',
        left: '50%',
        transform: 'translateX(-50%)',
        padding: '9px 18px',
        borderRadius: '999px',
        background: 'rgba(15, 23, 42, 0.92)',
        border: '1px solid rgba(245, 158, 11, 0.7)',
        color: 'var(--gold)',
        fontFamily: FONT_MONO,
        fontSize: '12px',
        fontWeight: '700',
        display: 'none',
        zIndex: '130',
        backdropFilter: 'blur(8px)',
      },
    });
    this.container.appendChild(this.connectionBannerEl);
  }

  _createCountdownOverlay() {
    this.countdownOverlay = el('div', {
      id: 'countdown-overlay',
      style: {
        position: 'absolute',
        inset: '0',
        display: 'none',
        alignItems: 'center',
        justifyContent: 'center',
        pointerEvents: 'none',
        zIndex: '112',
      },
    });
    this.countdownTextEl = el('div', {
      textContent: '3',
      style: {
        fontFamily: FONT_STAT,
        fontVariantNumeric: 'tabular-nums',
        fontSize: '120px',
        fontWeight: '700',
        color: '#ffffff',
        textShadow: '0 0 40px rgba(56, 189, 248, 0.9), 0 8px 24px rgba(0,0,0,0.8)',
      },
    });
    this.countdownOverlay.appendChild(this.countdownTextEl);
    this.container.appendChild(this.countdownOverlay);
  }

  _createRaceIntro() {
    this.raceIntroEl = el('div', {
      id: 'race-intro-overlay',
      style: {
        position: 'absolute',
        inset: '0',
        display: 'none',
        alignItems: 'center',
        justifyContent: 'center',
        pointerEvents: 'none',
        overflow: 'hidden',
        zIndex: '110',
        background: 'rgba(2, 6, 18, 0.2)',
      },
    });
    this.raceIntroEl.setAttribute('aria-hidden', 'true');
    this.raceIntroTopBar = el('div', {
      style: { position: 'absolute', top: '0', left: '0', right: '0', height: '8vh', background: '#020617', transform: 'translateY(-100%)' },
    });
    this.raceIntroBottomBar = el('div', {
      style: { position: 'absolute', bottom: '0', left: '0', right: '0', height: '8vh', background: '#020617', transform: 'translateY(100%)' },
    });
    const title = el('div', {
      textContent: 'REDWOOD FOREST',
      style: { fontFamily: FONT_ORBITRON, fontSize: 'clamp(28px, 6vw, 72px)', fontWeight: '900', letterSpacing: '0.14em', textAlign: 'center', textShadow: '0 0 26px color-mix(in srgb, var(--blue) 35%, transparent)' },
    });
    this.raceIntroCaption = el('div', {
      textContent: 'RACE SEQUENCE  •  READY TO LAUNCH',
      style: { marginTop: '14px', color: CYAN, fontFamily: FONT_MONO, fontSize: 'clamp(10px, 1.4vw, 14px)', letterSpacing: '0.22em', textAlign: 'center' },
    });
    const titleGroup = el('div', {
      style: { position: 'relative', marginTop: '-8vh', padding: '20px 28px', textAlign: 'center' },
    }, title, this.raceIntroCaption);
    this.raceIntroTitle = title;
    this.raceIntroEl.appendChild(this.raceIntroTopBar);
    this.raceIntroEl.appendChild(this.raceIntroBottomBar);
    this.raceIntroEl.appendChild(titleGroup);
    this.container.appendChild(this.raceIntroEl);
  }

  showRaceIntro(mapId) {
    if (!this.raceIntroEl) return;
    this.hideRaceIntro();
    const names = { alpine: 'ALPINE PASS', forest: 'REDWOOD FOREST', nightcity: 'NIGHT CITY' };
    this.raceIntroTitle.textContent = names[mapId] || 'RACE GRID';
    this.raceIntroEl.style.display = 'flex';
    this.raceIntroEl.style.opacity = '1';

    const reduceMotion = typeof window !== 'undefined'
      && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion || typeof this.raceIntroEl.animate !== 'function') {
      this.raceIntroTopBar.style.transform = 'translateY(0)';
      this.raceIntroBottomBar.style.transform = 'translateY(0)';
      this._raceIntroTimeout = setTimeout(() => this.hideRaceIntro(), reduceMotion ? 700 : 1800);
      return;
    }

    const duration = 2200;
    const options = { duration, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' };
    const animations = [
      this.raceIntroEl.animate([{ opacity: 0 }, { opacity: 1, offset: 0.16 }, { opacity: 1, offset: 0.72 }, { opacity: 0 }], options),
      this.raceIntroTopBar.animate([{ transform: 'translateY(-100%)' }, { transform: 'translateY(0)', offset: 0.16 }, { transform: 'translateY(0)', offset: 0.78 }, { transform: 'translateY(-100%)' }], options),
      this.raceIntroBottomBar.animate([{ transform: 'translateY(100%)' }, { transform: 'translateY(0)', offset: 0.16 }, { transform: 'translateY(0)', offset: 0.78 }, { transform: 'translateY(100%)' }], options),
    ];
    this._raceIntroAnimations = animations;
    animations[0].onfinish = () => {
      if (this._raceIntroAnimations !== animations) return;
      this.hideRaceIntro();
    };
  }

  hideRaceIntro() {
    clearTimeout(this._raceIntroTimeout);
    this._raceIntroTimeout = null;
    this._raceIntroAnimations?.forEach((animation) => animation.cancel());
    this._raceIntroAnimations = null;
    if (this.raceIntroEl) {
      this.raceIntroEl.style.display = 'none';
      this.raceIntroEl.style.opacity = '1';
      this.raceIntroTopBar.style.transform = 'translateY(-100%)';
      this.raceIntroBottomBar.style.transform = 'translateY(100%)';
    }
  }

  initSettings(callbacks) {
    this.settingsDialog = buildSettingsDialog(callbacks);
    this.applyTypingPosition(readSettings().position);
  }

  applyTypingPosition(position) {
    if (this.hudRoot) this.hudRoot.dataset.typingPosition = position === 'bottom' ? 'bottom' : 'middle';
  }

  showAuth(initialName = '', accountMode = false) {
    if (this.authView) {
      this.authView.setInitialName(initialName);
      if (accountMode) this.authView.setAccountMode?.();
      this.authView.el.style.display = 'flex';
    }
  }

  hideAuth() {
    if (this.authView) this.authView.el.style.display = 'none';
  }

  showLobby() {
    if (this.lobbyView) this.lobbyView.el.style.display = 'flex';
  }

  hideLobby() {
    if (this.lobbyView) this.lobbyView.el.style.display = 'none';
  }

  setLobbyConnecting() {
    if (this.lobbyView) this.lobbyView.setConnecting();
  }

  setLobbyError(msg) {
    if (this.lobbyView) this.lobbyView.setError(msg);
  }

  updateLobby(data) {
    if (this.lobbyView) this.lobbyView.update(data);
  }

  showConnectionNotice(msg) {
    if (this.connectionBannerEl) {
      this.connectionBannerEl.textContent = msg;
      this.connectionBannerEl.style.display = 'block';
    }
  }

  hideConnectionNotice() {
    if (this.connectionBannerEl) {
      this.connectionBannerEl.style.display = 'none';
    }
  }

  showCountdown(val) {
    if (!this.countdownOverlay || !this.countdownTextEl) return;
    this.countdownOverlay.style.display = 'flex';
    this.countdownTextEl.textContent = val > 0 ? String(val) : 'GO!';
    this.countdownTextEl.style.color = val > 0 ? '#ffffff' : EMERALD;
  }

  hideCountdown() {
    if (this.countdownOverlay) this.countdownOverlay.style.display = 'none';
  }

  updateOnlineCount(counts) {
    if (!this.onlineBadgeEl) return;
    if (counts == null) {
      this.onlineBadgeEl.textContent = 'Offline';
      this.onlineBadgeEl.dataset.state = 'offline';
      return;
    }
    this.onlineBadgeEl.dataset.state = 'online';
    if (typeof counts === 'object' && counts !== null) {
      const online = counts.online ?? counts.count ?? 1;
      const active = counts.active ?? 0;
      this.onlineBadgeEl.textContent =
        `● ${online} ONLINE`;
    } else {
      this.onlineBadgeEl.textContent = `● ${counts} ONLINE`;
    }
  }

  updateProfileBadge(name, user = null) {
    if (this.profilePillEl) {
      const statsHint = user && user.stats ? ` • ${user.stats.wins}W / ${user.stats.bestWpm} WPM` : ' (Guest)';
      this.profilePillEl.textContent = `${name}${statsHint}`;
    }
    if (this.signOutBtnEl) this.signOutBtnEl.style.display = user ? 'inline-flex' : 'none';
  }

  updateNameplates(plates = []) {
    if (!this.nameplatesLayer) return;
    const seen = new Set();
    for (const p of plates) {
      seen.add(p.id);
      let badge = this.nameplateEls.get(p.id);
      if (!badge) {
        badge = el('div', { className: 'race-nameplate', style: {
          position: 'absolute', padding: '4px 9px', borderRadius: '8px',
          background: 'rgba(15, 23, 42, 0.88)', border: '1px solid rgba(56, 189, 248, 0.55)',
          color: 'var(--ink)', fontFamily: FONT_MONO, fontSize: '11px', fontWeight: '700',
          whiteSpace: 'nowrap', pointerEvents: 'none', maxWidth: 'min(220px, 90vw)',
          overflow: 'hidden', textOverflow: 'ellipsis', boxSizing: 'border-box'
        }});
        this.nameplatesLayer.appendChild(badge); this.nameplateEls.set(p.id, badge);
      }
      badge.style.display = 'block';
      badge.style.borderColor = p.isBoosting ? '#f59e0b' : 'rgba(56, 189, 248, 0.55)';
      const label = p.name + ' • ' + Math.round(p.wpm || 0) + ' WPM';
      if (badge.textContent !== label) badge.textContent = label;
    }
    const width = this.nameplatesLayer.clientWidth, height = this.nameplatesLayer.clientHeight;
    const measured = plates.map(p => ({ ...p, labelWidth: this.nameplateEls.get(p.id).offsetWidth,
      labelHeight: this.nameplateEls.get(p.id).offsetHeight }));
    const positions = layoutNameplates(measured, width, height);
    for (const [id, badge] of this.nameplateEls) {
      const rect = positions.get(id);
      if (!seen.has(id) || !rect) { badge.style.display = 'none'; continue; }
      badge.style.left = rect.left + 'px'; badge.style.top = rect.top + 'px';
    }
  }

  // -------------------------------------------------------------------------
  // 3. Pause Overlay
  // -------------------------------------------------------------------------
  _createPauseOverlay() {
    this.pauseOverlay = el('div', {
      id: 'pause-overlay',
      style: {
        position: 'absolute',
        inset: '0',
        background: 'rgba(15, 23, 42, 0.85)',
        backdropFilter: 'blur(10px)',
        display: 'none',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        pointerEvents: 'auto',
        gap: '20px',
        zIndex: '150',
      },
    });

    const titleEl = el('h2', {
      textContent: 'PAUSED',
      style: {
        fontSize: '48px',
        fontWeight: '900',
        letterSpacing: '4px',
        margin: '0',
        color: 'var(--ink)',
      },
    });

    this.pauseLiveNoticeEl = el('div', {
      textContent: 'LIVE MATCH — Race clock continues.',
      style: {
        display: 'none',
        padding: '8px 18px',
        borderRadius: '999px',
        background: 'rgba(245, 158, 11, 0.16)',
        border: '1px solid rgba(245, 158, 11, 0.55)',
        color: 'var(--gold)',
        fontFamily: FONT_MONO,
        fontSize: '12px',
        fontWeight: '700',
        letterSpacing: '0.5px',
      },
    });

    const resumeBtn = el('button', {
      textContent: 'RESUME (ESC)',
      style: {
        fontFamily: FONT_ORBITRON,
        fontSize: '18px',
        fontWeight: '700',
        letterSpacing: '2px',
        color: '#020617',
        background: CYAN,
        border: 'none',
        borderRadius: '10px',
        padding: '14px 40px',
        cursor: 'pointer',
        boxShadow: '0 0 20px rgba(56, 189, 248, 0.4)',
      },
      onclick: () => this.onResume && this.onResume(),
    });

    this.pauseRestartBtn = el('button', {
      textContent: 'RESTART RACE',
      style: {
        fontFamily: FONT_ORBITRON,
        fontSize: '16px',
        fontWeight: '700',
        letterSpacing: '2px',
        color: 'var(--ink)',
        background: 'rgba(255, 255, 255, 0.12)',
        border: '1px solid rgba(255, 255, 255, 0.2)',
        borderRadius: '10px',
        padding: '12px 32px',
        cursor: 'pointer',
      },
      onclick: () => this.onRestart && this.onRestart(),
    });

    this.pauseLeaveBtn = el('button', {
      textContent: 'LEAVE MATCH',
      style: {
        display: 'none',
        fontFamily: FONT_ORBITRON,
        fontSize: '15px',
        fontWeight: '700',
        letterSpacing: '2px',
        color: '#fecaca',
        background: 'rgba(239, 68, 68, 0.18)',
        border: '1px solid rgba(239, 68, 68, 0.5)',
        borderRadius: '10px',
        padding: '12px 32px',
        cursor: 'pointer',
      },
      onclick: () => this.onLeaveMatch && this.onLeaveMatch(),
    });

    this.pauseOverlay.appendChild(titleEl);
    this.pauseOverlay.appendChild(this.pauseLiveNoticeEl);
    this.pauseOverlay.appendChild(resumeBtn);
    this.pauseOverlay.appendChild(this.pauseRestartBtn);
    this.pauseOverlay.appendChild(this.pauseLeaveBtn);

    this.container.appendChild(this.pauseOverlay);
  }

  // -------------------------------------------------------------------------
  // 4. Finish / Results Overlay
  // -------------------------------------------------------------------------
  _createFinishOverlay() {
    this.finishOverlay = el('div', {
      id: 'finish-overlay',
      style: {
        position: 'absolute',
        inset: '0',
        background: 'radial-gradient(ellipse at center, rgba(11, 18, 36, 0.92) 0%, rgba(5, 9, 22, 0.98) 100%)',
        backdropFilter: 'blur(16px)',
        display: 'none',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        pointerEvents: 'auto',
        overflowY: 'auto',
        padding: '24px 16px',
        gap: '20px',
        zIndex: '160',
      },
    });

    this.finishPlacementHeader = el('div', {
      id: 'finish-placement-header',
      textContent: '🏆 1st PLACE - RACE WINNER!',
      style: {
        fontFamily: FONT_ORBITRON,
        fontSize: 'clamp(24px, 4vw, 42px)',
        fontWeight: '900',
        letterSpacing: '3px',
        color: GOLD,
        textShadow: `0 0 30px color-mix(in srgb, ${GOLD} 55%, transparent)`,
        textAlign: 'center',
      },
    });

    this.finishStatsContainer = el('div', {
      style: {
        width: 'min(92vw, 560px)',
        background: 'rgba(13, 22, 44, 0.9)',
        border: '1px solid rgba(56, 189, 248, 0.3)',
        borderRadius: '20px',
        padding: '24px 28px',
        display: 'grid',
        gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
        gap: '18px',
        boxShadow: '0 24px 60px rgba(0,0,0,0.6)',
      },
    });

    const finishActions = el('div', {
      style: { display: 'flex', gap: '12px', flexWrap: 'wrap', justifyContent: 'center' },
    });

    const restartBtn = el('button', {
      textContent: 'PLAY AGAIN [ENTER]',
      style: {
        fontFamily: FONT_ORBITRON,
        fontSize: '17px',
        fontWeight: '900',
        letterSpacing: '2px',
        color: '#0b1120',
        background: 'linear-gradient(135deg, var(--orange) 0%, var(--orange) 55%, #ea580c 100%)',
        border: 'none',
        borderRadius: '12px',
        padding: '15px 38px',
        cursor: 'pointer',
        boxShadow: '0 0 28px rgba(249, 115, 22, 0.55)',
        transition: 'all 0.15s ease',
      },
      onclick: () => this.onRestart && this.onRestart(),
    });
    restartBtn.onmouseenter = () => restartBtn.style.transform = 'scale(1.04)';
    restartBtn.onmouseleave = () => restartBtn.style.transform = 'scale(1)';
    this.finishRestartBtn = restartBtn;

    const homeBtn = el('button', {
      textContent: 'BACK TO HOME',
      style: {
        fontFamily: FONT_ORBITRON,
        fontSize: '14px',
        fontWeight: '700',
        letterSpacing: '1.5px',
        color: 'var(--ink)',
        background: 'rgba(15, 25, 48, 0.9)',
        border: '1px solid rgba(56, 189, 248, 0.35)',
        borderRadius: '12px',
        padding: '15px 24px',
        cursor: 'pointer',
      },
      onclick: () => this.onReturnHome && this.onReturnHome(),
    });

    finishActions.appendChild(restartBtn);
    finishActions.appendChild(homeBtn);

    this.finishOverlay.appendChild(this.finishPlacementHeader);
    this.finishOverlay.appendChild(this.finishStatsContainer);
    this.finishOverlay.appendChild(finishActions);

    this.container.appendChild(this.finishOverlay);
  }

  // -------------------------------------------------------------------------
  // Public UI API
  // -------------------------------------------------------------------------
  showMenu() {
    if (this.homeView?.setQuickMatchSearching) this.homeView.setQuickMatchSearching();
    if (this.menuOverlay) this.menuOverlay.style.display = 'flex';
  }

  hideMenu() {
    if (this.menuOverlay) this.menuOverlay.style.display = 'none';
  }

  showTypingTestPage() {
    if (!this.typingTestPage) return;
    this.hideMenu();
    this.hideGarage();
    this.typingTestPage.show();
    this.typingTestPage.setRunning(false);
  }

  hideTypingTestPage() {
    if (!this.typingTestPage) return;
    this.typingTestPage.hide();
    this.typingTestPage.setRunning(false);
  }

  setTypingTestPageRunning(enabled) {
    this.typingTestPage?.setRunning(enabled);
  }

  updateTypingTestPageRecords(data) {
    this.typingTestPage?.updateRecords(data);
  }

  showHUD() {
    if (this.hudRoot) this.hudRoot.style.display = 'block';
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => this._centerTypingTrack(false));
    }
  }

  hideHUD() {
    if (this.hudRoot) this.hudRoot.style.display = 'none';
  }

  setEndlessHUD(enabled) {
    this._isEndlessHUD = Boolean(enabled);
    if (this.leaveEndlessBtn) {
      this.leaveEndlessBtn.style.display = enabled ? 'inline-flex' : 'none';
      this.leaveEndlessBtn.textContent = 'LEAVE';
    }
    if (this.posLabelEl) this.posLabelEl.textContent = enabled ? 'MODE' : 'POSITION';
    if (enabled && this.positionBadgeEl) {
      this.positionBadgeEl.textContent = '♾️ SOLO';
      this.positionBadgeEl.style.color = EMERALD;
      this.positionBadgeEl.style.textShadow = `0 0 12px color-mix(in srgb, ${EMERALD} 55%, transparent)`;
    }
  }

  setTypingTestHUD(enabled) {
    this._typingTestHUD = Boolean(enabled);
    if (this.elapsedTimeLabelEl) this.elapsedTimeLabelEl.textContent = enabled ? 'TIME LEFT' : 'ELAPSED TIME';
    if (this.positionCardEl) this.positionCardEl.style.display = enabled ? 'none' : 'flex';
    if (this.distanceRowEl) this.distanceRowEl.hidden = enabled;
    this.hudRoot?.classList.toggle('is-typing-test', enabled);
    if (this.typingTestTrackEl) this.typingTestTrackEl.style.display = enabled ? 'block' : 'none';
    if (this.typingTestControls) this.typingTestControls.style.display = enabled ? 'flex' : 'none';
    if (this.speedometerEl) this.speedometerEl.hidden = enabled;
    if (this.typingTestHintEl) this.typingTestHintEl.style.display = enabled ? 'none' : '';
    if (this.typingTestHintEl) this.typingTestHintEl.textContent = this.defaultTypingHint;
    if (this.leaveEndlessBtn) {
      this.leaveEndlessBtn.style.display = enabled ? 'inline-flex' : (this._isEndlessHUD ? 'inline-flex' : 'none');
      this.leaveEndlessBtn.textContent = enabled ? 'END TEST' : 'LEAVE';
    }
    if (enabled) {
      this._typingTestLapCount = 1;
      if (this.typingTestLapEl) this.typingTestLapEl.textContent = 'LAP 01';
      if (this.typingTestCarMotionEl) {
        this.typingTestCarMotionEl.style.transition = 'none';
        this.typingTestCarMotionEl.style.transform = 'translate3d(0,0,0)';
        this.typingTestCarMotionEl.style.opacity = '1';
        requestAnimationFrame(() => {
          if (!this._typingTestHUD || !this.typingTestCarMotionEl) return;
          this.typingTestCarMotionEl.style.transition = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
            ? 'none'
            : 'transform 120ms linear, opacity 120ms ease-out';
        });
      }
      this._lastSentenceText = '';
      this._trackOffsetPx = 0;
    }
  }

  showZoneBanner(mapId, distanceM = 0) {
    if (!this.zoneBannerEl) return;
    const names = {
      nightcity: '🌆 NIGHT CITY',
      forest: '🌲 REDWOOD FOREST',
      alpine: '🏔️ ALPINE PASS',
    };
    const label = names[mapId] || mapId.toUpperCase();
    this.zoneBannerEl.textContent = `🗺️ ${Math.round(distanceM)}M — ${label}`;
    this.zoneBannerEl.style.display = 'flex';
    clearTimeout(this._zoneBannerTimeout);
    this._zoneBannerTimeout = setTimeout(() => {
      if (this.zoneBannerEl) this.zoneBannerEl.style.display = 'none';
    }, 2400);
  }

  showPause(isOnline = false, isEndless = false, isTypingTest = false) {
    if (!this.pauseOverlay) return;
    if (this.pauseLiveNoticeEl) {
      this.pauseLiveNoticeEl.style.display = isOnline ? 'block' : 'none';
    }
    if (this.pauseLeaveBtn) {
      this.pauseLeaveBtn.style.display = 'inline-block';
      this.pauseLeaveBtn.textContent = isTypingTest ? 'END TEST' : (isEndless ? 'LEAVE ENDLESS RUN' : (isOnline ? 'LEAVE MATCH' : 'LEAVE RACE'));
    }
    if (this.pauseRestartBtn) {
      this.pauseRestartBtn.style.display = isOnline ? 'none' : 'inline-block';
      this.pauseRestartBtn.textContent = isTypingTest ? 'RESTART TEST' : (isEndless ? 'CONTINUE STORY' : 'RESTART RACE');
    }
    this.pauseOverlay.style.display = 'flex';
  }

  hidePause() {
    if (this.pauseOverlay) this.pauseOverlay.style.display = 'none';
  }

  showFinish(stats = {}) {
    if (!this.finishOverlay) return;

    if (this.finishRestartBtn) this.finishRestartBtn.textContent = stats.isTypingTest ? 'RESTART TEST [ENTER]' : 'PLAY AGAIN [ENTER]';
    if (stats.isTypingTest) {
      this.finishPlacementHeader.textContent = 'TYPING TEST COMPLETE';
      this.finishPlacementHeader.style.color = CYAN;
      this.finishPlacementHeader.style.textShadow = `0 0 30px color-mix(in srgb, ${CYAN} 55%, transparent)`;
    } else if (stats.isEndless) {
      this.finishPlacementHeader.textContent = '♾️ ENDLESS RUN COMPLETE';
      this.finishPlacementHeader.style.color = EMERALD;
      this.finishPlacementHeader.style.textShadow = `0 0 30px color-mix(in srgb, ${EMERALD} 55%, transparent)`;
    } else {
      const pos = stats.position !== undefined ? stats.position : (stats.placement || 1);
      if (pos === 1 || String(pos).includes('1')) {
        this.finishPlacementHeader.textContent = '🏆 1st PLACE - RACE WINNER!';
        this.finishPlacementHeader.style.color = GOLD;
        this.finishPlacementHeader.style.textShadow = `0 0 30px color-mix(in srgb, ${GOLD} 55%, transparent)`;
      } else if (pos === 2 || String(pos).includes('2')) {
        this.finishPlacementHeader.textContent = '🥈 2nd PLACE';
        this.finishPlacementHeader.style.color = SILVER;
        this.finishPlacementHeader.style.textShadow = `0 0 30px color-mix(in srgb, ${SILVER} 55%, transparent)`;
      } else if (pos === 3 || String(pos).includes('3')) {
        this.finishPlacementHeader.textContent = '🥉 3rd PLACE';
        this.finishPlacementHeader.style.color = BRONZE;
        this.finishPlacementHeader.style.textShadow = `0 0 30px color-mix(in srgb, ${BRONZE} 55%, transparent)`;
      } else {
        this.finishPlacementHeader.textContent = `${pos}th PLACE`;
        this.finishPlacementHeader.style.color = 'var(--muted)';
        this.finishPlacementHeader.style.textShadow = '0 0 20px rgba(148, 163, 184, 0.5)';
      }
    }

    this.finishStatsContainer.innerHTML = '';

    const finishTimeStr = stats.finishTimeFormatted || formatTime(stats.finishTimeSec || stats.elapsedTimeSec || 0);
    const avgWpmVal = stats.avgWpm !== undefined ? stats.avgWpm.toFixed(1) : '0.0';
    const peakWpmVal = stats.peakWpm !== undefined ? stats.peakWpm.toFixed(1) : '0.0';
    const accuracyVal = stats.accuracy !== undefined ? `${stats.accuracy.toFixed(1)}%` : '100%';
    const totalWordsVal = (stats.isEndless || stats.isTypingTest)
      ? `${stats.wordsTyped ?? 0}`
      : (stats.wordsTyped !== undefined ? `${stats.wordsTyped} / ${stats.totalWords || stats.wordsTyped}` : (stats.totalWords || '60'));

    const statItems = stats.isTypingTest
      ? [
        { label: 'TEST LENGTH', value: formatTime(stats.testDurationSec || 0), color: CYAN },
        { label: 'AVERAGE WPM', value: avgWpmVal, color: 'var(--ink)' },
        { label: 'PEAK WPM', value: peakWpmVal, color: EMERALD },
        { label: 'ACCURACY', value: accuracyVal, color: 'var(--ink)' },
        { label: 'WORDS TYPED', value: totalWordsVal, color: 'var(--ink)' },
      ]
      : [
        { label: stats.isEndless ? 'RUN TIME' : 'FINISH TIME', value: finishTimeStr, color: CYAN },
        { label: 'AVERAGE WPM', value: avgWpmVal, color: 'var(--ink)' },
        { label: 'PEAK WPM', value: peakWpmVal, color: EMERALD },
        { label: 'ACCURACY', value: accuracyVal, color: 'var(--ink)' },
        { label: 'TOTAL WORDS TYPED', value: `${totalWordsVal}`, color: 'var(--ink)' },
        { label: stats.isEndless ? 'DISTANCE TRAVELED' : 'RACE DISTANCE', value: stats.distance >= 1000 ? `${(stats.distance / 1000).toFixed(2)} KM` : `${Math.round(stats.distance ?? (stats.isEndless ? 0 : 1250))} M`, color: 'var(--ink)' },
      ];

    statItems.forEach(item => {
      const box = el('div', {
        style: {
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '4px',
        },
      });
      const lbl = el('div', {
        className: 'ttd-stat-label',
        textContent: item.label,
        style: { fontSize: '11px', color: 'var(--muted)', letterSpacing: '1.5px' },
      });
      const val = el('div', {
        className: 'ttd-stat-value',
        textContent: item.value,
        style: { fontSize: '28px', fontWeight: '900', color: item.color, letterSpacing: '-0.5px' },
      });
      box.appendChild(lbl);
      box.appendChild(val);
      this.finishStatsContainer.appendChild(box);
    });

    if (Array.isArray(stats.standings) && stats.standings.length > 0) {
      const podiumBox = el('div', {
        style: {
          gridColumn: '1 / -1',
          marginTop: '8px',
          paddingTop: '14px',
          borderTop: '1px solid rgba(255,255,255,0.12)',
          display: 'flex',
          flexDirection: 'column',
          gap: '6px',
        },
      });
      podiumBox.appendChild(el('div', {
        textContent: 'RACE STANDINGS',
        style: { fontSize: '11px', color: 'var(--muted)', letterSpacing: '2px', marginBottom: '4px', textAlign: 'center' },
      }));
      stats.standings.forEach(s => {
        const row = el('div', {
          style: {
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '6px 12px',
            borderRadius: '8px',
            background: s.isLocal ? 'rgba(56, 189, 248, 0.18)' : 'rgba(15, 23, 42, 0.6)',
            border: s.isLocal ? '1px solid rgba(56, 189, 248, 0.5)' : '1px solid rgba(255,255,255,0.06)',
            fontFamily: FONT_MONO,
            fontSize: '18px',
            lineHeight: '1.7',
          },
        });
        const left = el('span', { textContent: `#${s.rank}  ${s.name} (${s.carName || 'Racer'})`, style: { fontWeight: '700', color: 'var(--ink)' } });
        const right = el('span', { textContent: `${s.wpm} WPM • ${s.finishTime ? `${s.finishTime}s` : 'Racing'}`, style: { color: CYAN } });
        row.appendChild(left);
        row.appendChild(right);
        podiumBox.appendChild(row);
      });
      this.finishStatsContainer.appendChild(podiumBox);
    }

    this.finishOverlay.style.display = 'flex';
  }

  hideFinish() {
    if (this.finishOverlay) this.finishOverlay.style.display = 'none';
  }

  // Sample the rendered scene beneath the floating text at a low cadence.
  updateTypingContrast(sceneCanvas) {
    if (!this.hudRoot || !this.typingViewportEl || !sceneCanvas || this.hudRoot.style.display === 'none') return;
    const now = performance.now();
    if (now < (this._nextContrastSample || 0)) return;
    this._nextContrastSample = now + 500;
    const rect = this.typingViewportEl.getBoundingClientRect();
    const scene = sceneCanvas.getBoundingClientRect();
    if (!rect.width || !rect.height || !scene.width || !scene.height) return;
    try {
      if (!this._contrastCanvas) {
        this._contrastCanvas = document.createElement('canvas');
        this._contrastCanvas.width = 24;
        this._contrastCanvas.height = 4;
      }
      const ctx = this._contrastCanvas.getContext('2d', { willReadFrequently: true });
      const sx = (rect.left - scene.left) * sceneCanvas.width / scene.width;
      const sy = (rect.top - scene.top) * sceneCanvas.height / scene.height;
      const sw = rect.width * sceneCanvas.width / scene.width;
      const sh = rect.height * sceneCanvas.height / scene.height;
      ctx.drawImage(sceneCanvas, sx, sy, sw, sh, 0, 0, 24, 4);
      const pixels = ctx.getImageData(0, 0, 24, 4).data;
      let luminance = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        luminance += (0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2]) / 255;
      }
      luminance /= pixels.length / 4;
      const previous = this.hudRoot.dataset.textContrast || 'dark';
      this.hudRoot.dataset.textContrast = luminance > 0.64 ? 'light' : luminance < 0.49 ? 'dark' : previous;
    } catch {
      this.hudRoot.dataset.textContrast = 'dark';
    }
  }

  _centerTypingTrack(smooth = true) {
    if (!this.typingViewportEl || !this.typingTrackEl || !this.cursorSpan) return;
    const viewportWidth = this.typingViewportEl.clientWidth;
    if (viewportWidth <= 0) return;

    const cursorCenter = this.cursorSpan.offsetLeft + (this.cursorSpan.offsetWidth / 2);
    const shiftX = Math.round((viewportWidth / 2) - cursorCenter);
    this._trackOffsetPx = shiftX;

    if (!smooth) {
      this.typingTrackEl.style.transition = 'none';
      this.typingTrackEl.style.transform = `translateX(${shiftX}px)`;
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => {
          if (this.typingTrackEl) {
            this.typingTrackEl.style.transition = 'transform 0.14s cubic-bezier(0.22, 1, 0.36, 1)';
          }
        });
      }
    } else {
      this.typingTrackEl.style.transform = `translateX(${shiftX}px)`;
    }
  }

  // -------------------------------------------------------------------------
  // Update Live Sentence Text (Centered-Tape Smooth Scrolling)
  // Active character stays anchored in the horizontal center while text glides!
  // -------------------------------------------------------------------------
  updateSentenceText(sentence, charIndex) {
    if (!this.typedSpan || !this.cursorSpan || !this.remainingSpan) return;

    const startsNewTestLap = this._typingTestHUD && Boolean(this._lastSentenceText) && sentence !== this._lastSentenceText && charIndex === 0;
    const isNewSentence = (sentence !== this._lastSentenceText) || (charIndex === 0 && this._trackOffsetPx !== 0);
    if (isNewSentence) {
      this._lastSentenceText = sentence;
    }

    this.cursorSpan.classList.remove('race-cursor-error');
    clearTimeout(this._typoIndicatorTimeout);
    if (this.typoIndicatorEl) {
      this.typoIndicatorEl.hidden = true;
    }
    this.typingTestPage?.clearTypo?.();
    const typedPart = sentence.slice(0, charIndex);
    const cursorChar = charIndex < sentence.length ? sentence[charIndex] : '';
    const remainingPart = charIndex < sentence.length ? sentence.slice(charIndex + 1) : '';

    this.typedSpan.textContent = typedPart;

    if (cursorChar === ' ') {
      this.cursorSpan.innerHTML = '&nbsp;';
    } else {
      this.cursorSpan.textContent = cursorChar;
    }

    this.remainingSpan.textContent = remainingPart;
    this.typingTestPage?.updateSentence(sentence, charIndex);

    // Keep the active character smoothly centered inside the typing tape
    this._centerTypingTrack(!isNewSentence);

    // Update Type Box bottom hairline (current sentence progress)
    const pct = sentence.length > 0 ? Math.min(100, (charIndex / sentence.length) * 100) : 0;
    if (this.boxProgressFillEl) {
      this.boxProgressFillEl.style.width = `${pct}%`;
    }
    if (this._typingTestHUD && this.typingTestCarMotionEl) {
      const target = `translate3d(${pct}%,0,0)`;
      if (startsNewTestLap) {
        this._typingTestLapCount++;
        if (this.typingTestLapEl) this.typingTestLapEl.textContent = `LAP ${String(this._typingTestLapCount).padStart(2, '0')}`;
        this.typingTestCarMotionEl.style.transition = 'none';
        this.typingTestCarMotionEl.style.opacity = '0';
        this.typingTestCarMotionEl.style.transform = 'translate3d(0,0,0)';
        requestAnimationFrame(() => {
          if (!this._typingTestHUD || !this.typingTestCarMotionEl) return;
          this.typingTestCarMotionEl.style.transition = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
            ? 'none'
            : 'transform 120ms linear, opacity 120ms ease-out';
          this.typingTestCarMotionEl.style.transform = target;
          this.typingTestCarMotionEl.style.opacity = '1';
        });
      } else {
        this.typingTestCarMotionEl.style.transform = target;
      }
    }
  }


  showBoostBanner(level = 1, durationSec = 3.0) {
    if (!this.wpmBoostTagEl) return;
    const [label, color] = {
      1: ['TURBO', '#7dd3fc'],
      2: ['TWIN NITRO', '#fdba74'],
      3: ['HYPER OVERDRIVE', '#f0abfc'],
    }[level] ?? ['TURBO', '#7dd3fc'];
    clearTimeout(this._boostTimeout);
    this.hudRoot.style.setProperty('--race-boost', color);
    this.wpmBoostTagEl.textContent = label;
    this.wpmBoostTagEl.hidden = false;
    this._boostTimeout = setTimeout(() => {
      this.hudRoot.style.removeProperty('--race-boost');
      this.wpmBoostTagEl.hidden = true;
    }, durationSec * 1000);
  }

  _formatWrongKeyLabel(typed) {
    if (typed === ' ') return 'SPACE';
    if (typed === '\t') return 'TAB';
    if (typed === '\n' || typed === '\r') return 'ENTER';
    return typed ? String(typed) : '';
  }

  flashTypo(expected, typed) {
    if (!this.typingContainerEl) return;
    clearTimeout(this._typoTimeout);
    clearTimeout(this._typoIndicatorTimeout);
    if (this.cursorSpan) {
      this.cursorSpan.classList.remove('race-cursor-error');
      void this.cursorSpan.offsetWidth;
      this.cursorSpan.classList.add('race-cursor-error');
    }
    if (this.typoIndicatorEl) {
      const label = this._formatWrongKeyLabel(typed);
      this.typoIndicatorEl.textContent = label ? `✗ ${label}` : '✗';
      this.typoIndicatorEl.hidden = false;
    }
    this.typingTestPage?.showTypo?.(expected, typed);
    this.typingContainerEl.classList.add('race-typing-error');
    this._typoTimeout = setTimeout(() => this.typingContainerEl?.classList.remove('race-typing-error'), 140);
    this._typoIndicatorTimeout = setTimeout(() => {
      this.cursorSpan?.classList.remove('race-cursor-error');
      if (this.typoIndicatorEl) {
        this.typoIndicatorEl.hidden = true;
      }
    }, 900);
  }

  // -------------------------------------------------------------------------
  // Update Live HUD Metrics
  // -------------------------------------------------------------------------
  updateHUD({
    liveWpm = 0,
    accuracy = 100,
    speedKmh = 0,
    engine = { gear: 1, rpm: 1200 },
    nitroActive = false,
    elapsedTimeSec = 0,
    wordsTyped = 0,
    totalWords = 60,
    position = 1,
    distanceM = 0,
    timeRemainingSec = undefined,
    isEndless = false,
    isTypingTest = false,
    typingTestLap = 1,
  } = {}) {
    if (this.wpmValueEl) {
      this.wpmValueEl.textContent = Math.round(liveWpm);
    }
    if (isTypingTest) {
      this.typingTestPage?.updateMetrics({ liveWpm, accuracy, timeRemainingSec });
    }
    const accClamped = Math.max(0, Math.min(100, accuracy));
    if (this.accuracyValueEl) {
      this.accuracyValueEl.textContent = `${accClamped.toFixed(0)}%`;
    }

    if (this.speedValueEl) {
      const speed = Math.max(0, Math.round(speedKmh));
      const fraction = Math.max(0, Math.min(engine.rpm / 9000, 1));
      this.speedValueEl.textContent = String(speed);
      this.speedGearEl.textContent = 'M' + engine.gear;
      this.speedNitroEl.classList.toggle('is-active', nitroActive);
      this.speedMarkerEl.setAttribute('transform', `rotate(${-35 + 250 * fraction} 110 110)`);
    }

    // 1. Timer
    if (this.elapsedTimeValueEl) {
      this.elapsedTimeValueEl.textContent = formatTime(isTypingTest ? (timeRemainingSec ?? 0) : elapsedTimeSec);
      if (isTypingTest && timeRemainingSec <= 10) this.elapsedTimeValueEl.style.color = 'var(--orange)';
      else this.elapsedTimeValueEl.style.color = CYAN;
    }

    // 2. Words Counter
    if (this.wordsCounterValueEl) {
      this.wordsCounterValueEl.textContent = (isEndless || isTypingTest)
        ? `${wordsTyped} WORDS`
        : `${wordsTyped} / ${totalWords}`;
    }
    if (this.typingTestLapEl && isTypingTest) {
      this.typingTestLapEl.textContent = `LAP ${String(typingTestLap).padStart(2, '0')}`;
    }
    if (this.typingTestTrailEl && isTypingTest) {
      const intensity = Math.min(1, Math.max(0, liveWpm / 120));
      this.typingTestTrailEl.style.opacity = String(intensity * 0.72);
      this.typingTestTrailEl.style.width = `${8 + intensity * 14}px`;
    }

    // 3. Position Badge (or Endless Mode indicator)
    if (this.positionBadgeEl) {
      if (isEndless) {
        this.positionBadgeEl.textContent = '♾️ SOLO';
        this.positionBadgeEl.style.color = EMERALD;
        this.positionBadgeEl.style.textShadow = `0 0 12px color-mix(in srgb, ${EMERALD} 55%, transparent)`;
      } else {
        let posText = '1st';
        let posColor = GOLD;
        if (position === 1 || position === '1st') {
          posText = '1st';
          posColor = GOLD;
        } else if (position === 2 || position === '2nd') {
          posText = '2nd';
          posColor = SILVER;
        } else if (position === 3 || position === '3rd') {
          posText = '3rd';
          posColor = BRONZE;
        } else {
          posText = typeof position === 'number' ? `${position}th` : position;
          posColor = 'var(--muted)';
        }
        this.positionBadgeEl.textContent = posText;
        this.positionBadgeEl.style.color = posColor;
        this.positionBadgeEl.style.textShadow = `0 0 12px ${posColor}88`;
      }
    }


    if (this.distanceValueEl && !isTypingTest) {
      const meters = Math.max(0, distanceM);
      this.distanceValueEl.textContent = meters >= 1000
        ? `${(meters / 1000).toFixed(2)} km`
        : `${Math.floor(meters)} m`;
    }
  }

  _toggleSound() {
    this.isMuted = !this.isMuted;
    if (this.soundBtn) {
      this.soundBtn.innerHTML = this.isMuted ? '🔇' : '🔊';
    }
    if (typeof this.onMuteToggle === 'function') {
      this.onMuteToggle(this.isMuted);
    }
  }
}

export { UIController as HUDController, UIController as UIManager };
