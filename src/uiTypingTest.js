import { TYPING_TEST_DURATIONS } from '../shared/raceConfig.js';
import { FONT_DISPLAY as ORBITRON, FONT_STAT, FONT_MONO as MONO } from './theme.js';

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === 'style' && typeof value === 'object') Object.assign(node.style, value);
    else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2), value);
    else node[key] = value;
  }
  children.forEach(child => {
    if (child) node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
  });
  return node;
}

function svgEl(tag, attrs = {}, children = []) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attrs)) {
    node.setAttribute(key, String(value));
  }
  children.forEach(child => {
    if (child) node.appendChild(child);
  });
  return node;
}

function durationLabel(seconds) {
  if (seconds < 60) return `${seconds} SEC`;
  if (seconds === 60) return '1 MIN';
  return `${seconds / 60} MIN`;
}

function timeLabel(seconds) {
  const value = Math.max(0, Math.ceil(Number(seconds) || 0));
  return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`;
}

function buildCarMascotSvg() {
  const wheelRear = svgEl('g', { transform: 'translate(36 47)' }, [
    svgEl('g', { class: 'ttd-wheel ttd-wheel-rear' }, [
      svgEl('circle', { r: 9.8, fill: '#060c1a', stroke: '#38bdf8', 'stroke-width': 2.3 }),
      svgEl('circle', { r: 6.4, fill: 'none', stroke: '#7dd3fc', 'stroke-width': 0.9, opacity: 0.75 }),
      svgEl('circle', { r: 3.4, fill: '#0c203d', stroke: '#38bdf8', 'stroke-width': 1.2 }),
      svgEl('path', { d: 'M-6.2 0 L6.2 0 M0 -6.2 L0 6.2 M-4.4 -4.4 L4.4 4.4 M-4.4 4.4 L4.4 -4.4', stroke: '#7dd3fc', 'stroke-width': 1.25, 'stroke-linecap': 'round' }),
    ]),
  ]);

  const wheelFront = svgEl('g', { transform: 'translate(96 47)' }, [
    svgEl('g', { class: 'ttd-wheel ttd-wheel-front' }, [
      svgEl('circle', { r: 9.8, fill: '#060c1a', stroke: '#38bdf8', 'stroke-width': 2.3 }),
      svgEl('circle', { r: 6.4, fill: 'none', stroke: '#7dd3fc', 'stroke-width': 0.9, opacity: 0.75 }),
      svgEl('circle', { r: 3.4, fill: '#0c203d', stroke: '#38bdf8', 'stroke-width': 1.2 }),
      svgEl('path', { d: 'M-6.2 0 L6.2 0 M0 -6.2 L0 6.2 M-4.4 -4.4 L4.4 4.4 M-4.4 4.4 L4.4 -4.4', stroke: '#7dd3fc', 'stroke-width': 1.25, 'stroke-linecap': 'round' }),
    ]),
  ]);

  const exhaustGroup = svgEl('g', { class: 'ttd-exhaust-group' }, [
    svgEl('polygon', {
      class: 'ttd-exhaust-flame ttd-exhaust-outer',
      points: '20,40 3,35 9,41 1,45 20,46',
      fill: '#fb923c',
    }),
    svgEl('polygon', {
      class: 'ttd-exhaust-flame ttd-exhaust-inner',
      points: '20,41.5 9,39.5 13,42.5 8,44.5 20,45',
      fill: '#fde047',
    }),
    svgEl('polygon', {
      class: 'ttd-exhaust-puff ttd-puff-1',
      points: '6,31 11,28 15,32 10,35',
      fill: '#38bdf8',
    }),
    svgEl('polygon', {
      class: 'ttd-exhaust-puff ttd-puff-2',
      points: '1,41 5,38 8,42 4,45',
      fill: '#f59e0b',
    }),
  ]);

  const skidSparks = svgEl('g', { class: 'ttd-skid-sparks' }, [
    svgEl('polygon', { points: '18,52 8,47 13,53 5,56 19,56', fill: '#ef4444' }),
    svgEl('polygon', { points: '25,54 16,51 20,56 14,58 26,57', fill: '#fb923c' }),
    svgEl('circle', { cx: 20, cy: 36, r: 5, fill: '#ef4444', opacity: 0.85 }),
  ]);

  const headlightBeam = svgEl('polygon', {
    class: 'ttd-headlight-beam',
    points: '117,35 136,27 136,49 117,43',
    fill: 'url(#ttd-beam-grad)',
  });

  const chassis = svgEl('g', { class: 'ttd-car-chassis' }, [
    // Sleek fastback coupe silhouette — upper ice-cyan faceted roofline & hood
    svgEl('polygon', { points: '18,33 34,27 52,18 76,18 93,28 117,34 119,41 111,46 21,46 16,40', fill: '#0284c7', stroke: '#7dd3fc', 'stroke-width': 1.25 }),
    // Glowing cyan/ice-blue faceted roofline & shoulder highlight
    svgEl('polygon', { points: '34,27 52,18 76,18 93,28 84,29 53,21 37,28', fill: '#7dd3fc' }),
    svgEl('polygon', { points: '18,33 36,28 88,28 117,34 114,37 22,36', fill: '#38bdf8' }),
    // Side body low-poly facets
    svgEl('polygon', { points: '22,36 86,36 74,43 24,43', fill: '#0369a1' }),
    svgEl('polygon', { points: '86,36 114,37 110,43 74,43', fill: '#38bdf8', opacity: 0.82 }),
    // Dark cockpit window
    svgEl('polygon', { points: '41,28 53,20 75,20 88,28', fill: '#071226', stroke: '#38bdf8', 'stroke-width': 0.9 }),
    svgEl('polygon', { points: '63,20 66,20 64,28 61,28', fill: '#1e3a5f' }),
    // Amber lower rocker accent stripe
    svgEl('polygon', { points: '25,43.5 107,43.5 105,46 23,46', fill: '#fb923c' }),
    // Subtle amber taillight glint (flares red on brake via .ttd-brake-light)
    svgEl('polygon', { class: 'ttd-brake-light', points: '16,35 22,34 21,39 16,39', fill: '#f59e0b' }),
    // Sharp amber/orange headlight
    svgEl('polygon', { class: 'ttd-car-headlight', points: '108,34 118,35.5 117,39.5 106,38.5', fill: '#fb923c', stroke: '#fde047', 'stroke-width': 0.7 }),
    // Chomping front bumper / splitter jaw
    svgEl('g', { class: 'ttd-car-jaw' }, [
      svgEl('polygon', { points: '106,40 120,40.5 118,46.5 104,46.5', fill: '#0284c7', stroke: '#7dd3fc', 'stroke-width': 0.9 }),
      svgEl('polygon', { points: '106,44 119,44 118,46.5 104,46.5', fill: '#fb923c' }),
      svgEl('polygon', { points: '113,41 118,43.5 113,45.5', fill: '#060b19' }),
    ]),
  ]);

  const defs = svgEl('defs', {}, [
    svgEl('linearGradient', { id: 'ttd-beam-grad', x1: '0%', y1: '50%', x2: '100%', y2: '50%' }, [
      svgEl('stop', { offset: '0%', 'stop-color': '#fb923c', 'stop-opacity': '0.52' }),
      svgEl('stop', { offset: '45%', 'stop-color': '#7dd3fc', 'stop-opacity': '0.26' }),
      svgEl('stop', { offset: '100%', 'stop-color': '#38bdf8', 'stop-opacity': '0' }),
    ]),
  ]);

  return svgEl('svg', {
    class: 'ttd-car-svg',
    viewBox: '0 0 136 62',
    width: '124',
    height: '56',
    'aria-hidden': 'true',
  }, [defs, headlightBeam, exhaustGroup, skidSparks, chassis, wheelRear, wheelFront]);
}

export function buildTypingTestOverlay({ onStart, onRestart, onBack }) {
  if (typeof document === 'undefined') return null;
  if (!document.getElementById('ttd-typing-page-styles')) {
    const style = document.createElement('style');
    style.id = 'ttd-typing-page-styles';
    style.textContent = `
      #typing-test-page {
        position: relative; width: 100%; flex: 1 1 0; min-height: 0; overflow-y: auto; display: none; pointer-events: auto;
        color: var(--ink); background: transparent;
        scrollbar-width: thin;
        scrollbar-color: rgba(148, 163, 184, 0.35) transparent;
      }
      .ttd-test-page-shell { width: min(1240px, 100%); min-height: 100%; margin: auto; padding: clamp(16px, 2.8vh, 36px) clamp(16px, 3vw, 48px) 52px; }
      .ttd-test-kicker { font: 700 11px/1.2 ${MONO}; letter-spacing: .16em; color: #9bced7; }
      .ttd-test-restart {
        padding: 12px 18px; color: #e2f4f8; background: rgba(39, 64, 75, 0.85);
        border: 1px solid #52727f; border-radius: 8px;
        font: 700 12px ${ORBITRON}; letter-spacing: 0.8px; cursor: pointer;
        transition: border-color .16s, color .16s, transform .16s;
      }
      .ttd-test-restart:hover:not(:disabled) { color: #fff; border-color: #7dd3fc; transform: translateY(-1px); }
      .ttd-test-restart:disabled { cursor: default; }

      .ttd-test-hero { display: grid; grid-template-columns: 1fr auto; gap: 20px; align-items: end; padding: 6px 0 20px; }
      .ttd-test-title {
        margin: 5px 0 0; color: #f1f7fa; font: italic 700 clamp(28px, 4.4vh, 52px)/1 ${ORBITRON};
        letter-spacing: -.025em; text-shadow: none;
      }
      .ttd-test-subtitle { max-width: 580px; margin: 10px 0 0; color: #b4c8d0; font: 13px/1.6 ${MONO}; }
      .ttd-test-badge-card {
        padding: 12px 20px; text-align: right;
        background: rgba(20, 34, 54, 0.72);
        backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
        border: 1px solid rgba(148, 163, 184, 0.22); border-radius: 12px;
        box-shadow: inset 0 1px rgba(220, 245, 255, 0.08);
      }
      .ttd-test-number { color: #f59e0b; font: italic 700 36px/.95 ${ORBITRON}; letter-spacing: -1px; }
      .ttd-test-number-label { margin-top: 4px; color: #9bced7; font: 700 11px ${FONT_STAT}; letter-spacing: 1.8px; }

      .ttd-session-rail {
        display: flex; align-items: center; gap: 8px; margin: 4px 0 20px; padding: 10px 14px;
        background: rgba(20, 34, 54, 0.72);
        backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
        border: 1px solid rgba(148, 163, 184, 0.22); border-radius: 12px;
        box-shadow: inset 0 1px rgba(220, 245, 255, 0.08);
      }
      .ttd-session-label { display: flex; align-items: center; padding: 0 10px 0 4px; color: #b4c8d0; font: 700 11px ${ORBITRON}; letter-spacing: 1.2px; white-space: nowrap; }
      .ttd-session-btn {
        position: relative; min-width: 78px; padding: 9px 14px; color: #b4c8d0;
        background: rgba(15, 26, 44, 0.78); border: 1px solid rgba(148, 163, 184, 0.22); border-radius: 8px;
        font: 700 11px ${ORBITRON}; letter-spacing: 0.6px; cursor: pointer;
        transition: color .16s, background .16s, border-color .16s, transform .16s;
      }
      .ttd-session-btn:hover:not([data-selected="true"]) { color: #f1f7fa; border-color: rgba(56, 189, 248, 0.5); transform: translateY(-1px); }
      .ttd-session-btn[data-selected="true"] {
        color: #061217; background: #38bdf8;
        border-color: #7dd3fc; box-shadow: 0 0 14px rgba(56, 189, 248, 0.28);
      }

      .ttd-test-workspace {
        position: relative; padding: 20px 22px 22px;
        background: rgba(20, 34, 54, 0.72);
        backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
        border: 1px solid rgba(148, 163, 184, 0.22); border-radius: 12px;
        box-shadow: inset 0 1px rgba(220, 245, 255, 0.08);
      }
      .ttd-workspace-head {
        display: flex; justify-content: space-between; gap: 12px; align-items: center;
        margin-bottom: 14px; font: 700 11px ${MONO}; letter-spacing: 1.4px; color: #9bced7;
      }
      .ttd-test-lights { display: flex; gap: 6px; align-items: center; }
      .ttd-test-lights i { width: 8px; height: 8px; border-radius: 50%; background: rgba(148, 163, 184, 0.28); }
      .ttd-test-lights i:nth-child(1) { background: #38bdf8; box-shadow: 0 0 6px rgba(56, 189, 248, 0.65); }
      .ttd-test-lights i:nth-child(2) { background: #f59e0b; box-shadow: 0 0 6px rgba(245, 158, 11, 0.65); }
      .ttd-typo-badge {
        padding: 3px 10px; border-radius: 999px; color: #fff1f2;
        background: rgba(153, 27, 27, 0.94); border: 1px solid #fca5a5;
        font: 700 11px/1.2 ${MONO}; letter-spacing: .06em;
        box-shadow: 0 0 12px rgba(239, 68, 68, 0.45);
      }
      .ttd-typo-badge[hidden] { display: none; }

      /* Arcade Road / Tape Typing Stage */
      .ttd-arcade-stage {
        position: relative; height: 124px; overflow: hidden;
        background: rgba(11, 20, 36, 0.84);
        border: 1px solid rgba(148, 163, 184, 0.24); border-radius: 12px;
        box-shadow: inset 0 0 24px rgba(2, 6, 18, 0.65);
      }
      .ttd-arcade-stage.is-typo-flash {
        border-color: #ef4444;
        box-shadow: inset 0 0 28px rgba(185, 28, 28, 0.45);
      }
      .ttd-road-surface { position: absolute; inset: 0; pointer-events: none; }
      .ttd-road-curb {
        position: absolute; left: 0; right: 0; height: 3px;
        background: repeating-linear-gradient(90deg, rgba(56, 189, 248, 0.45) 0 24px, rgba(251, 146, 60, 0.35) 24px 48px);
      }
      .ttd-road-curb--top { top: 6px; opacity: 0.7; }
      .ttd-road-curb--bottom { bottom: 8px; opacity: 0.7; }
      .ttd-road-dashes {
        position: absolute; left: 0; right: 0; top: 50%; height: 2px; transform: translateY(-50%);
        background: repeating-linear-gradient(90deg, rgba(148, 163, 184, 0.22) 0 28px, transparent 28px 56px);
        background-size: 56px 2px;
      }
      .ttd-arcade-stage.is-running .ttd-road-dashes {
        animation: ttd-road-scroll var(--road-dur, 0.55s) linear infinite;
      }
      @keyframes ttd-road-scroll {
        from { background-position: 0 0; }
        to { background-position: -56px 0; }
      }

      /* Eaten wake behind the car */
      .ttd-eaten-wake {
        position: absolute; left: 0; top: 50%; width: 120px; transform: translateY(-50%);
        display: flex; justify-content: flex-end; overflow: hidden; pointer-events: none; z-index: 2;
        mask-image: linear-gradient(90deg, transparent 5%, rgba(0, 0, 0, 0.45) 70%, transparent 100%);
        -webkit-mask-image: linear-gradient(90deg, transparent 5%, rgba(0, 0, 0, 0.45) 70%, transparent 100%);
      }
      .ttd-eaten-wake .typed {
        white-space: pre; color: rgba(56, 189, 248, 0.55);
        font: 600 clamp(16px, 1.8vw, 20px)/1 ${MONO};
        filter: blur(0.4px);
      }

      /* Car Mascot Bay */
      .ttd-car-bay {
        position: absolute; left: 10px; top: 50%; transform: translateY(-50%);
        width: 124px; height: 56px; z-index: 4; pointer-events: none;
        display: flex; align-items: center; justify-content: center;
      }
      .ttd-car-svg { display: block; overflow: visible; filter: drop-shadow(0 6px 10px rgba(0, 0, 0, 0.65)); }
      .ttd-car-bay.is-chomping .ttd-car-chassis {
        animation: ttd-car-chomp 140ms cubic-bezier(0.22, 1, 0.36, 1);
      }
      .ttd-car-bay.is-chomping .ttd-car-jaw {
        animation: ttd-jaw-snap 140ms ease-out;
        transform-origin: 106px 43px;
      }
      @keyframes ttd-car-chomp {
        0% { transform: translate(0, 0) scale(1); }
        45% { transform: translate(5px, -2px) scale(1.03, 0.96); }
        100% { transform: translate(0, 0) scale(1); }
      }
      @keyframes ttd-jaw-snap {
        0% { transform: rotate(0deg); }
        45% { transform: rotate(-14deg) translateX(2px); }
        100% { transform: rotate(0deg); }
      }

      .ttd-wheel { transform-box: fill-box; transform-origin: center; }
      .ttd-arcade-stage.is-running .ttd-wheel {
        animation: ttd-wheel-spin var(--wheel-dur, 0.45s) linear infinite;
      }
      @keyframes ttd-wheel-spin {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }

      .ttd-car-headlight { filter: drop-shadow(0 0 6px #7dd3fc); }
      .ttd-exhaust-group { opacity: 0; transition: opacity 0.2s ease; }
      .ttd-car-bay[data-turbo="1"] .ttd-exhaust-group { opacity: 0.72; transform: scale(0.85); transform-origin: 22px 40px; }
      .ttd-car-bay[data-turbo="2"] .ttd-exhaust-group { opacity: 0.95; transform: scale(1.05); transform-origin: 22px 40px; }
      .ttd-car-bay[data-turbo="3"] .ttd-exhaust-group { opacity: 1; transform: scale(1.25); transform-origin: 22px 40px; }
      .ttd-car-bay[data-turbo="1"] .ttd-exhaust-flame,
      .ttd-car-bay[data-turbo="2"] .ttd-exhaust-flame,
      .ttd-car-bay[data-turbo="3"] .ttd-exhaust-flame {
        animation: ttd-flame-flicker 110ms ease-in-out infinite alternate;
        transform-origin: 22px 40px;
      }
      .ttd-car-bay[data-turbo="2"] .ttd-exhaust-puff,
      .ttd-car-bay[data-turbo="3"] .ttd-exhaust-puff {
        animation: ttd-puff-drift 320ms ease-out infinite;
      }
      @keyframes ttd-flame-flicker {
        from { transform: scaleX(0.88) scaleY(0.95); }
        to { transform: scaleX(1.16) scaleY(1.06); }
      }
      @keyframes ttd-puff-drift {
        0% { transform: translate(0, 0) scale(0.8); opacity: 0.85; }
        100% { transform: translate(-14px, -4px) scale(1.3); opacity: 0; }
      }

      .ttd-skid-sparks { opacity: 0; transition: opacity 0.12s ease; }
      .ttd-car-bay.is-braking .ttd-skid-sparks { opacity: 1; }
      .ttd-car-bay.is-braking .ttd-brake-light { filter: drop-shadow(0 0 8px #ef4444); }
      .ttd-car-bay.is-braking .ttd-car-svg { animation: ttd-car-brake 220ms cubic-bezier(.36,.07,.19,.97); }
      @keyframes ttd-car-brake {
        0%, 100% { transform: translateX(0) rotate(0deg); }
        25% { transform: translateX(-5px) rotate(-3deg); }
        60% { transform: translateX(2px) rotate(1deg); }
      }

      /* Typing Tape Viewport right at the car's chomping bumper */
      .ttd-tape-viewport {
        position: absolute; left: 132px; right: 18px; top: 50%; transform: translateY(-50%);
        overflow: hidden; z-index: 3; padding: 10px 0;
        mask-image: linear-gradient(90deg, #000 0%, #000 84%, transparent 100%);
        -webkit-mask-image: linear-gradient(90deg, #000 0%, #000 84%, transparent 100%);
      }
      .ttd-tape-track {
        display: inline-flex; align-items: center; white-space: pre;
        font: 700 clamp(20px, 2.2vw, 26px)/1.2 ${MONO}; letter-spacing: 0.3px;
        will-change: transform;
      }
      .ttd-tape-track .current {
        display: inline-block; min-width: 0.65ch; text-align: center;
        padding: 4px 5px; margin-right: 2px; border-radius: 4px;
        color: #ffffff; background: rgba(251, 146, 60, 0.24);
        border: 1px solid #fb923c; border-bottom: 3px solid #38bdf8;
        box-shadow: 0 0 16px rgba(56, 189, 248, 0.38);
      }
      @keyframes ttd-typo-shake {
        0%, 100% { transform: translateX(0); }
        25% { transform: translateX(-4px); }
        50% { transform: translateX(4px); }
        75% { transform: translateX(-2px); }
      }
      .ttd-tape-track .current.is-typo {
        color: #fff; background: #b91c1c; border-color: #fca5a5; border-bottom-color: #ef4444;
        box-shadow: 0 0 18px #ef4444;
        animation: ttd-typo-shake 220ms cubic-bezier(.36,.07,.19,.97);
      }
      .ttd-tape-track .remaining { color: #cbd5e1; }

      .ttd-stage-progress {
        position: absolute; left: 0; right: 0; bottom: 0; height: 3px;
        background: rgba(15, 23, 42, 0.9); z-index: 5;
      }
      .ttd-stage-progress-fill {
        display: block; height: 100%; width: 0%;
        background: linear-gradient(90deg, var(--blue), var(--orange));
        box-shadow: 0 0 10px rgba(56, 189, 248, 0.6);
        transition: width 90ms linear;
      }

      /* Telemetry & Actions Footer */
      .ttd-workspace-foot { display: flex; justify-content: space-between; align-items: center; gap: 16px; margin-top: 18px; }
      .ttd-start-btn {
        padding: 13px 24px; color: #061217;
        background: #38bdf8;
        border: 1px solid #7dd3fc; border-radius: 8px;
        font: 800 12px ${ORBITRON}; letter-spacing: 0.9px; cursor: pointer;
        box-shadow: 0 0 16px rgba(56, 189, 248, 0.28);
        transition: filter .16s, transform .16s;
      }
      .ttd-start-btn:hover:not(:disabled) { filter: brightness(1.08); transform: translateY(-1px); }
      .ttd-start-btn:disabled { cursor: default; }

      .ttd-live-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; width: 100%; }
      .ttd-live-cell {
        position: relative; overflow: hidden;
        padding: 14px 16px;
        background: rgba(20, 34, 54, 0.72);
        backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
        border: 1px solid rgba(148, 163, 184, 0.22); border-radius: 12px;
        box-shadow: inset 0 1px rgba(220, 245, 255, 0.08);
      }
      .ttd-live-index {
        position: absolute; right: 12px; top: 10px;
        font: 700 11px ${MONO}; color: #91abb7;
      }
      .ttd-live-label { display: block; color: #b4c8d0; font: 700 11px ${FONT_STAT}; font-variant-numeric: tabular-nums; letter-spacing: 1.2px; }
      .ttd-live-value { display: block; margin-top: 4px; color: var(--cell-accent, #38bdf8); font: 700 30px/1.05 ${FONT_STAT}; font-variant-numeric: tabular-nums; }

      /* Timing Board & Personal Records */
      .ttd-history { margin-top: 28px; }
      .ttd-history-head { display: flex; justify-content: space-between; align-items: end; gap: 12px; padding-bottom: 12px; }
      .ttd-history-title { margin: 0; color: #eaf5fa; font: italic 700 clamp(18px, 2.7vh, 28px)/1 ${ORBITRON}; letter-spacing: -.015em; text-shadow: none; }
      .ttd-history-sub { color: #aac0ca; font: 500 12px ${MONO}; }
      .ttd-history-grid { display: grid; grid-template-columns: minmax(0, 1fr) 295px; gap: 16px; margin-top: 8px; }
      .ttd-history-panel {
        padding: 18px 20px;
        background: rgba(20, 34, 54, 0.72);
        backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
        border: 1px solid rgba(148, 163, 184, 0.22); border-radius: 12px;
        box-shadow: inset 0 1px rgba(220, 245, 255, 0.08);
      }
      .ttd-history-row { display: grid; grid-template-columns: 86px 1fr 84px 62px; align-items: center; gap: 12px; padding: 11px 0; border-bottom: 1px solid rgba(148, 163, 184, 0.14); font: 11px ${MONO}; }
      .ttd-history-row:last-child { border-bottom: 0; }
      .ttd-history-date { color: #91abb7; }
      .ttd-history-bar { height: 7px; background: rgba(15, 26, 44, 0.85); border-radius: 999px; overflow: hidden; }
      .ttd-history-bar span { display: block; height: 100%; border-radius: 999px; background: linear-gradient(90deg, #38bdf8, #f59e0b); }
      .ttd-history-wpm { color: #ffc27c; text-align: right; }
      .ttd-history-accuracy { color: #65dce6; text-align: right; }
      .ttd-history-wpm, .ttd-history-accuracy { font: 700 16px ${FONT_STAT}; font-variant-numeric: tabular-nums; }
      .ttd-history-empty { color: #b4c8d0; font: 14px/1.7 ${MONO}; }
      .ttd-session-result {
        display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 10px;
        margin-top: 16px; padding: 14px 16px;
        background: rgba(14, 24, 40, 0.85);
        border: 1px solid rgba(56, 189, 248, 0.35); border-radius: 10px;
      }
      .ttd-session-result[hidden] { display: none; }
      .ttd-result-item span { display: block; color: #91abb7; font: 700 10px ${MONO}; letter-spacing: 1px; }
      .ttd-result-item strong { display: block; margin-top: 4px; font: 700 22px ${FONT_STAT}; font-variant-numeric: tabular-nums; color: #eaf5fa; }

      @media (max-width: 760px) {
        .ttd-test-page-shell { padding: 16px 14px 40px; }
        .ttd-test-hero { grid-template-columns: 1fr; padding-top: 20px; }
        .ttd-test-badge-card { display: none; }
        .ttd-session-rail { overflow-x: auto; }
        .ttd-session-label { flex: 0 0 auto; min-width: 80px; max-width: 80px; white-space: normal; padding-left: 4px; }
        .ttd-session-btn { min-width: 72px; }
        .ttd-test-workspace { padding: 14px; }
        .ttd-arcade-stage { height: 102px; }
        .ttd-car-bay { left: 6px; width: 88px; height: 42px; }
        .ttd-car-svg { width: 88px; height: 40px; }
        .ttd-eaten-wake { width: 84px; }
        .ttd-tape-viewport { left: 96px; right: 10px; }
        .ttd-tape-track { font-size: 18px; }
        .ttd-workspace-foot { align-items: stretch; flex-direction: column; }
        .ttd-live-grid { grid-template-columns: repeat(3, 1fr); gap: 8px; }
        .ttd-live-value { font-size: 21px; }
        .ttd-history-grid { grid-template-columns: 1fr; }
        .ttd-history-row { grid-template-columns: 70px 1fr 64px 50px; gap: 7px; }
      }

      @media (prefers-reduced-motion: reduce) {
        #typing-test-page *, #typing-test-page *::before, #typing-test-page *::after {
          animation-duration: 0.001ms !important;
          animation-iteration-count: 1 !important;
          transition-duration: 0.001ms !important;
        }
      }
    `;
    document.head.appendChild(style);
  }

  let selectedDuration = 60;
  let running = false;
  let typoTimer = null;
  let chompTimer = null;
  let brakeTimer = null;
  let lastSentence = '';
  let lastCharIndex = 0;

  const durationButtons = [];
  const typed = el('span', { className: 'typed' });
  const current = el('span', { className: 'current', textContent: ' ' });
  const remaining = el('span', { className: 'remaining', textContent: 'PRESS START SESSION TO HIT THE ROAD...' });
  const tapeTrack = el('div', { className: 'ttd-tape-track' }, [current, remaining]);
  const progressFill = el('span', { className: 'ttd-stage-progress-fill' });
  const carBay = el('div', { className: 'ttd-car-bay' }, [buildCarMascotSvg()]);
  carBay.dataset.turbo = '0';

  const arcadeStage = el('div', { className: 'ttd-arcade-stage' }, [
    el('div', { className: 'ttd-road-surface' }, [
      el('div', { className: 'ttd-road-curb ttd-road-curb--top' }),
      el('div', { className: 'ttd-road-dashes' }),
      el('div', { className: 'ttd-road-curb ttd-road-curb--bottom' }),
    ]),
    el('div', { className: 'ttd-eaten-wake' }, [typed]),
    carBay,
    el('div', { className: 'ttd-tape-viewport' }, [tapeTrack]),
    el('div', { className: 'ttd-stage-progress' }, [progressFill]),
  ]);

  const typoBadge = el('span', { className: 'ttd-typo-badge', hidden: true });
  const wpmValue = el('span', { className: 'ttd-live-value', textContent: '0' });
  const accuracyValue = el('span', { className: 'ttd-live-value', textContent: '100%' });
  const timeValue = el('span', { className: 'ttd-live-value', textContent: timeLabel(selectedDuration) });
  const startButton = el('button', { className: 'ttd-start-btn', textContent: 'START SESSION' });
  const historyList = el('div');
  const statBest = el('strong', { textContent: '—' });
  const statAverage = el('strong', { textContent: '—' });
  const statAccuracy = el('strong', { textContent: '—' });
  const statCount = el('strong', { textContent: '0' });
  const restartButton = el('button', { className: 'ttd-test-restart', textContent: 'RESTART SESSION', onclick: () => onRestart && onRestart() });

  const page = el('div', { id: 'typing-test-page' });
  const shell = el('div', { className: 'ttd-test-page-shell' });
  const selectDuration = (seconds) => {
    selectedDuration = seconds;
    durationButtons.forEach(({ seconds: value, button }) => {
      button.dataset.selected = String(value === selectedDuration);
    });
    timeValue.textContent = timeLabel(seconds);
  };

  TYPING_TEST_DURATIONS.forEach(seconds => {
    const button = el('button', {
      className: 'ttd-session-btn',
      textContent: durationLabel(seconds),
      onclick: () => !running && selectDuration(seconds),
    });
    durationButtons.push({ seconds, button });
  });
  selectDuration(selectedDuration);

  const resLen = el('strong', { textContent: '01:00' });
  const resAvg = el('strong', { textContent: '0.0', style: { color: '#38bdf8' } });
  const resPeak = el('strong', { textContent: '0.0', style: { color: '#34d399' } });
  const resAcc = el('strong', { textContent: '100.0%' });
  const resWords = el('strong', { textContent: '0', style: { color: '#fb923c' } });
  const sessionResultBox = el('div', { className: 'ttd-session-result', hidden: true }, [
    el('div', { className: 'ttd-result-item' }, [el('span', { textContent: 'TEST LENGTH' }), resLen]),
    el('div', { className: 'ttd-result-item' }, [el('span', { textContent: 'AVG WPM' }), resAvg]),
    el('div', { className: 'ttd-result-item' }, [el('span', { textContent: 'PEAK WPM' }), resPeak]),
    el('div', { className: 'ttd-result-item' }, [el('span', { textContent: 'ACCURACY' }), resAcc]),
    el('div', { className: 'ttd-result-item' }, [el('span', { textContent: 'WORDS TYPED' }), resWords]),
  ]);

  const workspace = el('section', { className: 'ttd-test-workspace' }, [
    el('div', { className: 'ttd-workspace-head' }, [
      el('span', { textContent: 'ARCADE ROAD STAGE · LIVE SPLIT' }),
      typoBadge,
      el('span', { className: 'ttd-test-lights' }, [el('i'), el('i'), el('i')]),
    ]),
    arcadeStage,
    sessionResultBox,
    el('div', { className: 'ttd-workspace-foot' }, [
      el('div', { className: 'ttd-live-grid' }, [
        el('div', { className: 'ttd-live-cell', style: { '--cell-accent': '#38bdf8' } }, [
          el('span', { className: 'ttd-live-index', textContent: '01' }),
          el('span', { className: 'ttd-live-label', textContent: 'WPM' }),
          wpmValue,
        ]),
        el('div', { className: 'ttd-live-cell', style: { '--cell-accent': '#34d399' } }, [
          el('span', { className: 'ttd-live-index', textContent: '02' }),
          el('span', { className: 'ttd-live-label', textContent: 'ACCURACY' }),
          accuracyValue,
        ]),
        el('div', { className: 'ttd-live-cell', style: { '--cell-accent': '#f59e0b' } }, [
          el('span', { className: 'ttd-live-index', textContent: '03' }),
          el('span', { className: 'ttd-live-label', textContent: 'TIME LEFT' }),
          timeValue,
        ]),
      ]),
      el('div', { style: { display: 'flex', alignItems: 'center', gap: '12px' } }, [restartButton, startButton]),
    ]),
  ]);

  const historyPanel = el('div', { className: 'ttd-history-panel' }, [historyList]);
  const summaryPanel = el('div', { className: 'ttd-history-panel' }, [
    el('div', { className: 'ttd-live-label', textContent: 'PERSONAL BEST WPM' }),
    el('div', { style: { font: `700 34px ${FONT_STAT}`, fontVariantNumeric: 'tabular-nums', color: '#65dce6', margin: '5px 0 18px' } }, [statBest]),
    el('div', { className: 'ttd-live-label', textContent: 'AVERAGE WPM' }),
    el('div', { style: { font: `700 26px ${FONT_STAT}`, fontVariantNumeric: 'tabular-nums', color: '#ffc27c', margin: '5px 0 18px' } }, [statAverage]),
    el('div', { className: 'ttd-live-label', textContent: 'BEST ACCURACY' }),
    el('div', { style: { font: `700 26px ${FONT_STAT}`, fontVariantNumeric: 'tabular-nums', color: '#34d399', margin: '5px 0 18px' } }, [statAccuracy]),
    el('div', { className: 'ttd-live-label', textContent: 'TESTS COMPLETED' }),
    el('div', { style: { font: `700 26px ${FONT_STAT}`, fontVariantNumeric: 'tabular-nums', color: '#f59e0b' } }, [statCount]),
  ]);

  shell.appendChild(el('header', { className: 'ttd-test-hero' }, [
    el('div', {}, [
      el('div', { className: 'ttd-test-kicker', textContent: 'DRIVER DEVELOPMENT' }),
      el('h1', { className: 'ttd-test-title', textContent: 'TYPING TEST' }),
      el('p', { className: 'ttd-test-subtitle', textContent: 'Feed the TypeBlitz GT as words glide down the strip. Keep your rhythm clean, build turbo flame, and put a lap on the board.' }),
    ]),
    el('div', { className: 'ttd-test-badge-card' }, [
      el('div', { className: 'ttd-test-number', textContent: 'TT' }),
      el('div', { className: 'ttd-test-number-label', textContent: 'TIME TRIAL' }),
    ]),
  ]));
  shell.appendChild(el('div', { className: 'ttd-session-rail' }, [
    el('span', { className: 'ttd-session-label', textContent: 'SESSION LENGTH' }),
    ...durationButtons.map(({ button }) => button),
  ]));
  shell.appendChild(workspace);
  shell.appendChild(el('section', { className: 'ttd-history' }, [
    el('div', { className: 'ttd-history-head' }, [
      el('h2', { className: 'ttd-history-title', textContent: 'TIMING BOARD' }),
      el('span', { className: 'ttd-history-sub', textContent: 'PERSONAL PERFORMANCE HISTORY' }),
    ]),
    el('div', { className: 'ttd-history-grid' }, [historyPanel, summaryPanel]),
  ]));
  page.appendChild(shell);

  startButton.addEventListener('click', () => onStart && onStart(selectedDuration));

  const prefersReducedMotion = () =>
    typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

  const triggerChomp = () => {
    if (prefersReducedMotion()) return;
    clearTimeout(chompTimer);
    carBay.classList.remove('is-chomping');
    void carBay.offsetWidth;
    carBay.classList.add('is-chomping');
    chompTimer = setTimeout(() => carBay.classList.remove('is-chomping'), 150);

    tapeTrack.style.transition = 'none';
    tapeTrack.style.transform = 'translateX(1ch)';
    requestAnimationFrame(() => {
      tapeTrack.style.transition = 'transform 90ms cubic-bezier(0.22, 1, 0.36, 1)';
      tapeTrack.style.transform = 'translateX(0)';
    });
  };

  const clearTypoState = () => {
    clearTimeout(typoTimer);
    clearTimeout(brakeTimer);
    current.classList.remove('is-typo');
    arcadeStage.classList.remove('is-typo-flash');
    carBay.classList.remove('is-braking');
    typoBadge.hidden = true;
  };

  return {
    el: page,
    show() { page.style.display = 'block'; },
    hide() { page.style.display = 'none'; },
    setRunning(value) {
      running = Boolean(value);
      arcadeStage.classList.toggle('is-running', running);
      if (!running) carBay.dataset.turbo = '0';
      startButton.textContent = running ? 'SESSION LIVE' : 'START SESSION';
      startButton.disabled = running;
      startButton.style.opacity = running ? '0.55' : '1';
      restartButton.disabled = !running;
      restartButton.style.opacity = running ? '1' : '0.45';
    },
    restart() { onRestart && onRestart(); },
    showTypo(_expected, typedKey) {
      clearTimeout(typoTimer);
      clearTimeout(brakeTimer);
      current.classList.remove('is-typo');
      carBay.classList.remove('is-braking');
      void current.offsetWidth;
      current.classList.add('is-typo');
      arcadeStage.classList.add('is-typo-flash');
      carBay.classList.add('is-braking');
      const label = typedKey === ' ' ? 'SPACE' : typedKey === '\t' ? 'TAB' : (typedKey === '\n' || typedKey === '\r') ? 'ENTER' : (typedKey ? String(typedKey) : '');
      typoBadge.textContent = label ? `✗ ${label}` : '✗';
      typoBadge.hidden = false;
      brakeTimer = setTimeout(() => {
        carBay.classList.remove('is-braking');
        arcadeStage.classList.remove('is-typo-flash');
      }, 280);
      typoTimer = setTimeout(() => {
        current.classList.remove('is-typo');
        typoBadge.hidden = true;
      }, 900);
    },
    clearTypo() {
      clearTypoState();
    },
    updateSentence(sentence = '', charIndex = 0) {
      clearTypoState();
      const advanced = sentence === lastSentence && charIndex > lastCharIndex;
      lastSentence = sentence;
      lastCharIndex = charIndex;

      typed.textContent = sentence.slice(0, charIndex);
      current.textContent = sentence[charIndex] || ' ';
      remaining.textContent = sentence.slice(charIndex + 1);

      const pct = sentence.length > 0 ? Math.min(100, (charIndex / sentence.length) * 100) : 0;
      progressFill.style.width = `${pct}%`;
      if (advanced) triggerChomp();
    },
    updateMetrics({ liveWpm = 0, accuracy = 100, timeRemainingSec = selectedDuration } = {}) {
      const wpm = Math.max(0, Number(liveWpm) || 0);
      wpmValue.textContent = `${Math.round(wpm)}`;
      accuracyValue.textContent = `${Math.round(accuracy)}%`;
      timeValue.textContent = timeLabel(timeRemainingSec);

      const turboTier = wpm >= 90 ? '3' : wpm >= 60 ? '2' : wpm >= 25 ? '1' : '0';
      carBay.dataset.turbo = running ? turboTier : '0';
      const wheelDur = Math.max(0.14, 0.55 - Math.min(wpm, 120) * 0.0032);
      const roadDur = Math.max(0.18, 0.68 - Math.min(wpm, 120) * 0.004);
      arcadeStage.style.setProperty('--wheel-dur', `${wheelDur.toFixed(2)}s`);
      arcadeStage.style.setProperty('--road-dur', `${roadDur.toFixed(2)}s`);
    },
    showResults({ durationSec = selectedDuration, avgWpm = 0, peakWpm = 0, accuracy = 100, wordsTyped = 0 } = {}) {
      resLen.textContent = timeLabel(durationSec);
      resAvg.textContent = Number(avgWpm).toFixed(1);
      resPeak.textContent = Number(peakWpm).toFixed(1);
      resAcc.textContent = `${Number(accuracy).toFixed(1)}%`;
      resWords.textContent = `${Math.max(0, Math.round(wordsTyped))}`;
      sessionResultBox.hidden = false;
    },
    clearResults() {
      sessionResultBox.hidden = true;
    },
    updateRecords({ user = null, recentTypingTests = [], localTypingStats = {} } = {}) {
      const stats = user?.stats || localTypingStats;
      const tests = recentTypingTests || [];
      const average = tests.length ? tests.reduce((sum, test) => sum + (Number(test.avgWpm) || 0), 0) / tests.length : 0;
      statBest.textContent = stats.bestWpm ? `${Math.round(stats.bestWpm)}` : '—';
      statAverage.textContent = average ? `${Math.round(average)}` : '—';
      statAccuracy.textContent = stats.bestAccuracy ? `${Number(stats.bestAccuracy).toFixed(1)}%` : '—';
      statCount.textContent = `${stats.typingTests || 0}`;
      historyList.innerHTML = '';
      if (!tests.length) {
        historyList.appendChild(el('div', { className: 'ttd-history-empty', textContent: 'No completed sessions yet. Your verified laps will appear here.' }));
        return;
      }
      const maxWpm = Math.max(1, ...tests.map(test => Number(test.peakWpm || test.avgWpm) || 0));
      tests.slice(0, 8).forEach(test => {
        const wpm = Number(test.avgWpm || 0);
        historyList.appendChild(el('div', { className: 'ttd-history-row' }, [
          el('span', { className: 'ttd-history-date', textContent: test.completedAt ? new Date(test.completedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'SESSION' }),
          el('span', { className: 'ttd-history-bar' }, [el('span', { style: { width: `${Math.max(3, (wpm / maxWpm) * 100)}%` } })]),
          el('span', { className: 'ttd-history-wpm', textContent: `${Math.round(wpm)} WPM` }),
          el('span', { className: 'ttd-history-accuracy', textContent: `${Math.round(Number(test.accuracy) || 0)}%` }),
        ]));
      });
    },
  };
}
