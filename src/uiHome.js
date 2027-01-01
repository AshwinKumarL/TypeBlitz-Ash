import { CAR_SUMMARY_LIST, PAINT_PALETTE } from '../shared/raceConfig.js';
import { FONT_DISPLAY as FONT_ORBITRON, FONT_STAT, FONT_MONO, COLOR_PANEL } from './theme.js';

const garageBayUrl = new URL('./assets/home-garage-bay.webp', import.meta.url).href;

const NAVY_BG =
  'linear-gradient(180deg, color-mix(in srgb, var(--bg) 72%, transparent) 0%, color-mix(in srgb, var(--bg) 88%, transparent) 48%, var(--bg) 100%)';
const CARD_BG = COLOR_PANEL;
const ORANGE_GRAD = 'linear-gradient(135deg, color-mix(in srgb, var(--orange) 82%, white), var(--orange) 55%, color-mix(in srgb, var(--orange) 82%, black))';

function el(tag, attrs = {}, children = []) {
  const elem = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'style' && typeof v === 'object') {
      Object.assign(elem.style, v);
    } else if (k.startsWith('on') && typeof v === 'function') {
      elem[k.toLowerCase()] = v;
    } else {
      elem[k] = v;
    }
  }
  for (const c of children) {
    if (typeof c === 'string') elem.appendChild(document.createTextNode(c));
    else if (c) elem.appendChild(c);
  }
  return elem;
}

// Race history cards: display name, artwork in public/, and accent colour for each map.
const MAP_CARDS = {
  alpine: ['Alpine Valley', 'map-art/alpine.webp', '#8fd0ff'],
  forest: ['Redwood Forest', 'map-art/forest.webp', '#7fe0a0'],
  nightcity: ['Night City', 'map-art/nightcity.webp', '#ffb454'],
  snowworld: ['Snow World', 'map-art/snowworld.webp', '#b9e4ff'],
  whiteout: ['Whiteout Express', 'story-covers/whiteout.webp', '#7ff0d8'],
  meridian: ['The Meridian Run', 'story-covers/meridian.webp', '#6fdcd6'],
  ember: ['Ember Circuit', 'story-covers/ember.webp', '#ff9b5c'],
  castle: ['Castle Run', 'story-covers/castle.webp', '#f5c6d6'],
};
MAP_CARDS.redwood = MAP_CARDS.forest;

function injectResponsiveStyles() {
  if (typeof document === 'undefined' || document.getElementById('ttd-home-styles')) return;
  const style = document.createElement('style');
  style.id = 'ttd-home-styles';
  style.textContent = `
    #menu-overlay {
      scrollbar-width: thin;
      scrollbar-color: rgba(56, 189, 248, 0.35) rgba(6, 11, 25, 0.6);
    }
    .ttd-navbar {
      position: sticky;
      top: 0;
      z-index: 20;
      width: 100%;
      background: linear-gradient(180deg, rgba(6, 11, 25, 0.96) 0%, rgba(11, 20, 40, 0.9) 100%);
      backdrop-filter: blur(18px);
      border-bottom: 1px solid rgba(56, 189, 248, 0.22);
      box-shadow: 0 12px 34px rgba(2, 6, 18, 0.65);
    }
    .ttd-navbar::before {
      content: '';
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      height: 2px;
      background: linear-gradient(90deg, transparent 0%, var(--blue) 28%, var(--ink) 50%, var(--orange) 72%, transparent 100%);
      background-size: 200% 100%;
      animation: ttd-header-sweep 7s linear infinite;
      pointer-events: none;
    }
    @keyframes ttd-header-sweep {
      0% { background-position: 200% 0; }
      100% { background-position: -200% 0; }
    }
    .ttd-nav-inner {
      max-width: 1140px;
      margin: 0 auto;
      padding: 12px 24px;
      display: grid;
      grid-template-columns: 1fr auto 1fr;
      align-items: center;
      gap: 16px;
    }
    .ttd-brand-btn {
      justify-self: start;
      display: inline-flex;
      align-items: center;
      background: none;
      border: none;
      padding: 2px 6px 2px 0;
      cursor: pointer;
      text-align: left;
      transition: transform 0.18s ease, filter 0.18s ease;
    }
    .ttd-brand-btn:hover {
      transform: translateY(-1px);
      filter: drop-shadow(0 0 14px rgba(56, 189, 248, 0.38));
    }
    .ttd-nav-links {
      justify-self: center;
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 4px 6px;
      background: rgba(11, 20, 40, 0.88);
      border: 1px solid var(--edge);
      clip-path: polygon(11px 0, 100% 0, calc(100% - 11px) 100%, 0 100%);
      box-shadow: inset 0 0 16px rgba(56, 189, 248, 0.05);
    }
    .ttd-nav-link {
      position: relative;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      color: var(--muted);
      background: transparent;
      border: none;
      padding: 8px 16px;
      font-family: var(--font-nav, 'Chakra Petch', 'Saira Condensed', sans-serif);
      font-size: 14px;
      font-weight: 700;
      letter-spacing: 1.5px;
      text-transform: uppercase;
      text-decoration: none;
      cursor: pointer;
      clip-path: polygon(7px 0, 100% 0, calc(100% - 7px) 100%, 0 100%);
      transition: color 0.16s ease, background 0.16s ease, transform 0.16s ease, box-shadow 0.16s ease;
    }
    .ttd-nav-link::after {
      content: '';
      position: absolute;
      left: 12px;
      right: 12px;
      bottom: 3px;
      height: 2px;
      background: var(--blue);
      transform: scaleX(0);
      transform-origin: center;
      transition: transform 0.2s ease;
    }
    .ttd-nav-link:hover {
      color: var(--ink);
      background: rgba(56, 189, 248, 0.12);
      transform: translateY(-1px);
    }
    .ttd-nav-link:hover::after {
      transform: scaleX(1);
    }
    .ttd-nav-link.is-active {
      color: #060b19;
      background: linear-gradient(135deg, #7dd3fc 0%, var(--blue) 100%);
      box-shadow: 0 0 18px rgba(56, 189, 248, 0.38);
    }
    .ttd-nav-link.is-active::after {
      display: none;
    }
    .ttd-nav-link--accent {
      color: var(--orange);
    }
    .ttd-nav-link--accent::after {
      background: var(--orange);
    }
    .ttd-nav-link--accent:hover {
      color: #fff7ed;
      background: rgba(251, 146, 60, 0.16);
    }
    .ttd-nav-right {
      justify-self: end;
      display: flex;
      align-items: center;
      gap: 9px;
      flex-wrap: wrap;
    }
    .ttd-nav-chip {
      padding: 8px 16px;
      clip-path: polygon(8px 0, 100% 0, calc(100% - 8px) 100%, 0 100%);
      background: rgba(11, 20, 40, 0.92);
      font-size: 13px;
      font-weight: 700;
      font-family: var(--font-nav, 'Chakra Petch', 'Saira Condensed', sans-serif);
      letter-spacing: 0.9px;
      transition: transform 0.16s ease, border-color 0.16s ease, background 0.16s ease, box-shadow 0.16s ease;
    }
    .ttd-nav-chip--online {
      border: 1px solid rgba(56, 189, 248, 0.42);
      color: var(--blue);
      box-shadow: inset 0 0 12px rgba(56, 189, 248, 0.1);
      animation: ttd-online-glow 2.8s ease-in-out infinite;
    }
    @keyframes ttd-online-glow {
      0%, 100% { box-shadow: inset 0 0 12px rgba(56, 189, 248, 0.1), 0 0 8px rgba(56, 189, 248, 0.12); }
      50% { box-shadow: inset 0 0 14px rgba(56, 189, 248, 0.2), 0 0 16px rgba(56, 189, 248, 0.28); }
    }
    .ttd-nav-chip--profile {
      border: 1px solid rgba(251, 146, 60, 0.48);
      color: var(--ink);
      cursor: pointer;
      box-shadow: 0 0 14px rgba(251, 146, 60, 0.12), inset 0 0 10px rgba(56, 189, 248, 0.08);
    }
    .ttd-nav-chip--profile:hover {
      transform: translateY(-1px);
      background: rgba(20, 32, 60, 0.96);
      border-color: var(--orange);
      box-shadow: 0 0 18px rgba(251, 146, 60, 0.28);
    }
    @media (prefers-reduced-motion: reduce) {
      .ttd-navbar::before, .ttd-nav-chip--online { animation: none !important; }
    }
      border-color: rgba(192, 132, 252, 0.8);
      box-shadow: 0 0 18px rgba(168, 85, 247, 0.34);
    }
    .ttd-nav-chip--signout {
      display: none;
      padding: 7px 12px;
      border: 1px solid rgba(248, 113, 113, 0.42);
      font-size: 10px;
      color: #fecaca;
      cursor: pointer;
    }
    .ttd-nav-chip--signout:hover {
      background: rgba(127, 29, 29, 0.45);
      border-color: rgba(248, 113, 113, 0.75);
    }
    .ttd-container {
      width: 100%;
      max-width: 1120px;
      margin: 0 auto;
      padding: 28px 24px 64px;
      display: flex;
      flex-direction: column;
      gap: 44px;
    }
    .ttd-hero-grid {
      display: grid;
      grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.95fr);
      gap: 28px;
      align-items: center;
      min-height: 430px;
    }
    .ttd-stats-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 14px;
    }
    .ttd-garage-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 12px;
    }
    .ttd-orange-btn {
      background: ${ORANGE_GRAD};
      color: #0b1120;
      border: none;
      border-radius: 12px;
      font-family: ${FONT_ORBITRON};
      font-weight: 900;
      cursor: pointer;
      box-shadow: 0 8px 28px rgba(249, 115, 22, 0.42), 0 0 0 1px rgba(251, 146, 60, 0.45) inset;
      transition: transform 0.15s ease, box-shadow 0.15s ease;
    }
    .ttd-orange-btn:hover {
      transform: translateY(-2px);
      box-shadow: 0 12px 34px rgba(249, 115, 22, 0.62), 0 0 0 1px rgba(254, 215, 170, 0.6) inset;
    }
    .ttd-secondary-btn {
      background: rgba(15, 25, 48, 0.88);
      color: var(--ink);
      border: 1px solid rgba(56, 189, 248, 0.35);
      border-radius: 12px;
      font-family: ${FONT_ORBITRON};
      font-weight: 700;
      cursor: pointer;
      transition: border-color 0.15s ease, background 0.15s ease, transform 0.15s ease;
    }
    .ttd-secondary-btn:hover {
      border-color: var(--blue);
      background: rgba(23, 37, 68, 0.95);
      transform: translateY(-1px);
    }
    .ttd-mode-section { display:flex; flex-direction:column; gap:18px; }
    .ttd-mode-intro { display:flex; flex-direction:column; gap:12px; }
    .ttd-mode-grid { display:grid; grid-template-columns:1.18fr 1fr; grid-template-rows:repeat(2,minmax(0,1fr)); gap:12px; }
    .ttd-mode-card {
      --stripe-gap:12px;
      position:relative; min-height:170px; padding:26px 30px; display:flex; flex-direction:column;
      align-items:flex-start; text-align:left; color:var(--ink); background:var(--panel);
      border:1px solid #263b5c; border-left:4px solid var(--c,var(--blue));
      clip-path:polygon(0 0,calc(100% - 18px) 0,100% 18px,100% 100%,0 100%);
      cursor:pointer; overflow:hidden; transition:transform .18s ease,border-color .18s ease,background .18s ease;
    }
    .ttd-mode-card:first-child { min-height:170px; }
    .ttd-mode-card-quick { grid-row:1 / span 2; min-height:520px; }
    .ttd-mode-card::after {
      content:''; position:absolute; inset:0; z-index:0; pointer-events:none;
      background:repeating-linear-gradient(135deg,rgba(255,255,255,.07) 0 1px,transparent 1px 28px);
      -webkit-mask-image:radial-gradient(ellipse 115% 80% at 100% 0%,#000 0%,rgba(0,0,0,.8) 30%,transparent 78%);
      mask-image:radial-gradient(ellipse 115% 80% at 100% 0%,#000 0%,rgba(0,0,0,.8) 30%,transparent 78%);
    }
    .ttd-mode-card:hover { transform:translateY(-3px); background:#101e38; }
    .ttd-mode-card:focus-visible { outline:2px solid var(--c,var(--blue)); outline-offset:3px; }
    .ttd-mode-mark { position:relative; z-index:1; display:flex; align-items:center; gap:12px; margin-bottom:28px; }
    .ttd-mode-number { display:inline-flex; align-items:center; justify-content:center; width:48px; height:34px; color:#07101e; background:var(--c,var(--blue)); font:900 18px ${FONT_ORBITRON}; clip-path:polygon(6px 0,100% 0,calc(100% - 6px) 100%,0 100%); }
    .ttd-mode-lights { display:flex; gap:5px; }
    .ttd-mode-lights i { width:9px; height:9px; border-radius:50%; background:#26354d; }
    .ttd-mode-lights i:first-child,.ttd-mode-lights i:nth-child(2) { background:var(--c,var(--blue)); box-shadow:0 0 8px var(--c,var(--blue)); }
    .ttd-mode-card-quick { --c:var(--orange); --stripe-ink:#06101f; --stripe-opacity:12%; --stripe-gap:12px; --stripe-speed:1.2s; --track-max-width:360px; }
    .ttd-mode-card-solo { --c:var(--blue); --stripe-ink:#fff; --stripe-opacity:9%; --stripe-gap:12px; --stripe-speed:1.2s; }
    .ttd-mode-card-endless { --c:var(--green); --stripe-ink:#fff; --stripe-opacity:9%; --stripe-gap:12px; --stripe-speed:1.2s; }
    .ttd-mode-title { position:relative; z-index:1; font:900 17px ${FONT_ORBITRON}; letter-spacing:1px; }
    .ttd-mode-description { position:relative; z-index:1; margin-top:8px; color:var(--muted); font:18px/1.7 ${FONT_MONO}; max-width:440px; }
    .ttd-mode-live { position:relative; z-index:1; margin:0 0 14px 4px; color:var(--orange); font:700 11px ${FONT_ORBITRON}; letter-spacing:1px; }
    .ttd-mode-live i { display:inline-block; width:7px; height:7px; margin-right:5px; border-radius:50%; background:var(--orange); animation:ttd-live-pulse 1.8s infinite; }
    .ttd-mode-cta-shell { position:relative; z-index:2; width:100%; margin-top:auto; filter:drop-shadow(0 0 0 transparent); transition:filter .22s,transform .22s; }
    .ttd-mode-card-quick .ttd-mode-cta-shell { margin-top:10px; }
    .ttd-mode-card:hover .ttd-mode-cta-shell { filter:drop-shadow(0 0 10px color-mix(in srgb,var(--c) 75%,transparent)); }
    .ttd-mode-card-quick:hover .ttd-mode-cta-shell { filter:drop-shadow(0 0 7px color-mix(in srgb,var(--c) 75%,transparent)); }
    .ttd-mode-cta-shell:has(.cta:focus-visible) { filter:drop-shadow(0 0 2px #fff) drop-shadow(0 0 12px var(--c)); }
    .ttd-mode-cta-shell:active { transform:scale(.97); }
    .ttd-mode-cta-shell.flash { animation:ttd-flash .25s ease-out; }
    @keyframes ttd-flash { 0% { filter:brightness(1.9); } 100% { filter:brightness(1); } }
    .cta { --shape:polygon(14px 0,calc(100% - 12px) 0,100% 12px,calc(100% - 14px) 100%,0 100%); position:relative; isolation:isolate; overflow:hidden; display:flex; align-items:center; gap:12px; width:100%; height:50px; padding:0 28px; border:0; cursor:pointer; background:var(--c); clip-path:var(--shape); color:var(--c); font:700 .82rem ${FONT_ORBITRON}; letter-spacing:.14em; text-transform:uppercase; transition:color .22s; }
    .cta::before { content:""; position:absolute; inset:2px; z-index:-1; background:var(--panel); clip-path:var(--shape); }
    .cta::after { content:""; position:absolute; inset:2px; z-index:0; opacity:0; transition:opacity .22s; background:repeating-linear-gradient(135deg,color-mix(in srgb,var(--stripe-ink) var(--stripe-opacity),transparent) 0 1px,transparent 1px var(--stripe-gap)); -webkit-mask-image:linear-gradient(90deg,#000 0%,#000 30%,transparent 70%); mask-image:linear-gradient(90deg,#000 0%,#000 30%,transparent 70%); }
    .ttd-mode-card:hover .cta::after,.cta:focus-visible::after { opacity:1; animation:ttd-slide var(--stripe-speed) linear infinite; }
    @keyframes ttd-slide { to { background-position:calc(var(--stripe-gap) * 1.4142) 0; } }
    .cta-sheen { position:absolute; z-index:0; top:2px; bottom:2px; left:-40%; width:32%; pointer-events:none; opacity:0; background:linear-gradient(100deg,transparent,rgba(255,255,255,.25),transparent); transform:skewX(-18deg); }
    .ttd-mode-card:hover .cta-sheen,.cta:focus-visible .cta-sheen { animation:ttd-sheen .85s ease-out 1 both; }
    @keyframes ttd-sheen { 0% { left:-40%; opacity:0; } 20% { opacity:1; } 100% { left:110%; opacity:0; } }
    .ttd-mode-card:hover .arrow,.cta:focus-visible .arrow { transform:translateX(7px); }
    .arrow { margin-left:auto; transition:transform .22s; }
    .tag { margin-left:auto; font:700 .62rem ${FONT_ORBITRON}; letter-spacing:.1em; padding:3px 8px; border:1px solid currentColor; opacity:.85; white-space:nowrap; }
    .tag + .arrow { margin-left:0; }
    .cta > :not(.streak):not(.fill):not(.cta-sheen) { position:relative; z-index:1; }
    .ttd-mode-card-quick .cta { height:68px; font-size:1rem; color:#06101f; }
    .ttd-mode-card-quick .cta::before { background:var(--c); }
    .streak { position:absolute; top:0; bottom:0; left:-90px; width:34px; z-index:-1; pointer-events:none; background:linear-gradient(100deg,transparent,rgba(255,255,255,.6),transparent); transform:skewX(-20deg); animation:ttd-sweep 4.5s ease-in-out infinite; }
    @keyframes ttd-sweep { 0%,65% { left:-90px; } 100% { left:110%; } }
    .lights { display:none; margin-left:auto; gap:6px; }
    .lights i { width:28px; height:11px; transform:skewX(-20deg); background:rgba(0,0,0,.28); }
    .cta.searching .lights { display:flex; }
    .cta.searching .arrow { display:none; }
    .fill { position:absolute; inset:2px; z-index:-1; background:var(--c); transform:scaleX(0); transform-origin:left; transition:transform .22s; }
    .ttd-mode-card-solo:hover .fill,.ttd-mode-card-solo .cta:focus-visible .fill { transform:scaleX(1); }
    .ttd-mode-card-solo:hover .cta,.ttd-mode-card-solo .cta:focus-visible { color:#06101f; }
    .ttd-mode-card-endless .cta { color:#9af5c4; background:conic-gradient(from var(--a),color-mix(in srgb,var(--c) 45%,transparent) 0deg 320deg,color-mix(in srgb,var(--c) 72%,transparent) 338deg,#8affc4 360deg); box-shadow:inset 0 0 10px rgba(25,195,125,.12); animation:ttd-lap 3.2s linear infinite; }
    .ttd-mode-card-endless .cta::before { box-shadow:inset 0 0 10px rgba(25,195,125,.1); }
    @property --a { syntax:'<angle>'; inherits:false; initial-value:0deg; }
    @keyframes ttd-lap { to { --a:360deg; } }
    .ttd-infinity-icon { display:block; width:26px; height:20px; overflow:visible; color:currentColor; }
    .ttd-infinity-icon path { fill:none; stroke:currentColor; stroke-width:2; stroke-linecap:round; stroke-linejoin:round; }
    .ttd-infinity-icon .inf-base { opacity:.58; }
    .ttd-infinity-icon .inf-lap { stroke-dasharray:8 48; filter:drop-shadow(0 0 3px currentColor); animation:ttd-infinity-dash 3s linear infinite; }
    @keyframes ttd-infinity-dash { to { stroke-dashoffset:-56; } }
    .ttd-mini-track { position:relative; z-index:1; flex:none; align-self:center; width:min(100%,clamp(310px,78%,400px)); aspect-ratio:2.5 / 1; margin:auto 0; }
    .ttd-mini-track svg { display:block; width:100%; height:100%; overflow:visible; }
    .ttd-track-glow { fill:none; stroke:var(--orange); stroke-width:32; opacity:.2; filter:blur(5px); }
    .ttd-track-curb { fill:none; stroke:rgba(120,157,204,.38); stroke-width:22.5; stroke-linecap:round; stroke-linejoin:round; }
    .ttd-track-road { fill:none; stroke:#2b3a55; stroke-width:20; stroke-linecap:round; stroke-linejoin:round; }
    .ttd-track-center { fill:none; stroke:var(--ink); stroke-width:1.4; stroke-dasharray:5 7; opacity:.45; }
    .ttd-track-grid rect { stroke:#101827; stroke-width:.5; }
    .ttd-track-dot { stroke:#101827; stroke-width:1.5; filter:drop-shadow(0 0 4px currentColor); }
    @keyframes ttd-live-pulse { 50% { box-shadow:0 0 0 5px rgba(251,146,60,0); } }
    @media (prefers-reduced-motion:reduce) {
      .ttd-mode-live i,.streak,.ttd-mode-card-endless .cta,.ttd-mode-card:hover .cta::after,.cta:focus-visible::after,.ttd-mode-card:hover .cta-sheen,.cta:focus-visible .cta-sheen { animation:none !important; }
      .cta-sheen { opacity:0 !important; }
      .ttd-mode-card-endless .cta { background:rgba(25,195,125,.45); box-shadow:inset 0 0 10px rgba(25,195,125,.12); }
      .ttd-infinity-icon .inf-lap { animation:none !important; stroke-dashoffset:0; }
    }
    .ttd-showcase-section { width:100%; margin:0; }
    .ttd-showcase-card {
      --pit-accent:#38bdf8;
      --pit-shape:polygon(18px 0,calc(100% - 18px) 0,100% 18px,100% calc(100% - 18px),calc(100% - 18px) 100%,18px 100%,0 calc(100% - 18px),0 18px);
      position:relative; min-height:380px; isolation:isolate;
      clip-path:var(--pit-shape);
      background:linear-gradient(120deg,#44c8ee 0%,#4c6d88 18%,#25364a 67%,#f39232 100%);
      display:flex; flex-direction:column; padding:9px 16px 10px; overflow:hidden;
      filter:drop-shadow(0 20px 44px rgba(0,0,0,.55));
      transition:background .25s ease,filter .25s ease;
    }
    .ttd-showcase-card::before {
      content:''; position:absolute; inset:1.5px; z-index:-1;
      clip-path:var(--pit-shape);
      background:
        linear-gradient(0deg,rgba(4,10,19,.64),transparent 29%),
        url("${garageBayUrl}") center 54% / cover no-repeat #0b1725;
    }
    .ttd-showcase-card::after { display:none; }
    .ttd-showcase-card.is-nitro {
      background:linear-gradient(135deg,#ff5500 0%,#fb923c 48%,#facc15 100%);
      filter:drop-shadow(0 20px 48px rgba(255,85,0,.34));
    }
    .ttd-showcase-top { position:relative; z-index:2; }
    .ttd-pit-live-group {
      display:inline-flex; align-items:center; gap:10px; flex-wrap:wrap; padding:8px 34px 9px 16px;
      background:linear-gradient(145deg,#142943,#09121e 78%);
      border-bottom:1px solid rgba(56,189,248,.48);
      clip-path:polygon(9px 0,100% 0,calc(100% - 24px) 100%,0 100%,0 9px);
    }
    .ttd-pit-live-pill {
      display:inline-flex; align-items:center; gap:6px; padding:5px 12px; border-radius:999px;
      background:rgba(40,12,20,.88); border:1px solid rgba(239,68,68,.72);
      color:#fecaca; font:800 10px ${FONT_ORBITRON}; letter-spacing:1.2px;
      box-shadow:0 0 14px rgba(239,68,68,.28);
    }
    .ttd-pit-live-pill i { width:6px; height:6px; border-radius:50%; background:#ef4444; box-shadow:0 0 8px #ef4444; }
    .ttd-pit-orbit-tag {
      padding:3px 10px;
      border-left:1px solid rgba(148,163,184,.4); border-right:1px solid rgba(148,163,184,.4);
      border-radius:4px; color:rgba(174,189,210,.88); font:700 10px ${FONT_MONO}; letter-spacing:1px;
    }
    .ttd-pit-pill {
      padding:6px 16px; border-radius:999px;
      background:linear-gradient(135deg,rgba(13,24,48,.92),rgba(32,20,56,.92));
      border:1px solid rgba(56,189,248,.52);
      font:800 11px ${FONT_ORBITRON}; letter-spacing:1.2px; color:#e0f2fe;
      box-shadow:0 0 20px rgba(56,189,248,.22),inset 0 1px 0 rgba(255,255,255,.14);
    }
    .ttd-showcase-stage { position:relative; height:clamp(270px,30vw,338px); width:100%; }
    .ttd-showcase-viewport { position:absolute; inset:0 0 0 10%; }
    .ttd-showcase-viewport canvas { width:100%; height:100%; display:block; }
    .ttd-speedo-widget {
      position:absolute; left:16px; top:10px;
      --gauge-shape:polygon(10px 0,calc(100% - 10px) 0,100% 10px,100% calc(100% - 9px),calc(100% - 9px) 100%,10px 100%,0 calc(100% - 10px),0 10px);
      width:166px; padding:11px 12px 9px; isolation:isolate; clip-path:var(--gauge-shape);
      background:linear-gradient(152deg,#39bde7 0%,#1a637a 61%,#f39232 100%);
      box-shadow:0 12px 28px rgba(0,0,0,.4),0 0 20px rgba(56,189,248,.1),inset 0 1px 0 rgba(255,255,255,.08);
      backdrop-filter:blur(10px);
      display:flex; flex-direction:column; align-items:center; gap:4px;
      z-index:3; pointer-events:none;
      transition:border-color .22s ease,box-shadow .22s ease,transform .22s ease;
    }
    .ttd-speedo-widget::before {
      content:''; position:absolute; inset:1px; z-index:-1; clip-path:var(--gauge-shape);
      background:linear-gradient(145deg,#152e47,#091421 78%);
    }
    .ttd-speedo-widget.is-nitro {
      background:linear-gradient(152deg,#ff6900,#57270c 65%,#facc15);
      box-shadow:0 16px 40px rgba(0,0,0,.6),0 0 34px rgba(255,90,0,.55),0 0 18px rgba(250,204,21,.35) inset;
      transform:scale(1.03);
    }
    .ttd-speedo-header {
      width:100%; display:flex; justify-content:space-between; align-items:center;
      font:700 9px ${FONT_MONO}; letter-spacing:1.2px; color:#94a3b8;
    }
    .ttd-speedo-status {
      padding:2px 6px; border-radius:4px;
      background:rgba(34,211,238,.14); border:1px solid rgba(34,211,238,.35);
      color:#22d3ee; font:800 8px ${FONT_ORBITRON}; letter-spacing:1px;
      transition:all .18s ease;
    }
    .ttd-speedo-widget.is-nitro .ttd-speedo-status {
      background:rgba(255,90,0,.28); border-color:#facc15; color:#fde047;
      box-shadow:0 0 12px rgba(255,115,0,.65);
    }
    .ttd-speedo-svg { width:140px; height:112px; overflow:visible; }
    .ttd-speedo-arc-bg { fill:none; stroke:rgba(148,163,184,.18); stroke-width:10; stroke-linecap:round; }
    .ttd-speedo-arc-fill {
      fill:none; stroke:url(#ttd-speedo-grad-idle); stroke-width:10; stroke-linecap:round;
      filter:drop-shadow(0 0 6px rgba(34,211,238,.55));
      transition:filter .18s ease;
    }
    .ttd-speedo-widget.is-nitro .ttd-speedo-arc-fill {
      stroke:url(#ttd-speedo-grad-nitro);
      filter:drop-shadow(0 0 12px rgba(255,102,0,.95));
    }
    .ttd-speedo-needle {
      stroke:#38bdf8; stroke-width:3; stroke-linecap:round;
      filter:drop-shadow(0 0 6px rgba(56,189,248,.9));
      transition:stroke .16s ease,filter .16s ease;
    }
    .ttd-speedo-widget.is-nitro .ttd-speedo-needle {
      stroke:#fde047;
      filter:drop-shadow(0 0 12px rgba(255,115,0,1));
    }
    .ttd-speedo-readout {
      display:flex; align-items:baseline; gap:5px; margin-top:-12px;
    }
    .ttd-speedo-val {
      font:900 25px ${FONT_ORBITRON}; color:#f8fafc; letter-spacing:1px;
      text-shadow:0 0 14px rgba(34,211,238,.45);
      font-variant-numeric:tabular-nums;
      transition:color .16s ease,text-shadow .16s ease;
    }
    .ttd-speedo-widget.is-nitro .ttd-speedo-val {
      color:#fef08a;
      text-shadow:0 0 20px rgba(255,102,0,.95);
    }
    .ttd-speedo-unit {
      font:700 10px ${FONT_MONO}; color:#94a3b8; letter-spacing:1px;
    }
    .ttd-showcase-bottom {
      --rail-shape:polygon(40px 0,calc(100% - 40px) 0,100% 58%,calc(100% - 18px) 100%,18px 100%,0 58%);
      position:relative; isolation:isolate; z-index:2; align-self:center; width:min(83%,820px);
      display:grid; grid-template-columns:.85fr 1fr 1.1fr; align-items:center;
      gap:clamp(10px,3vw,44px); padding:10px clamp(26px,4vw,58px) 9px;
      background:linear-gradient(110deg,#48c9ef,#45627d 60%,#af774e); clip-path:var(--rail-shape);
    }
    .ttd-showcase-bottom::before {
      content:''; position:absolute; z-index:-1; inset:1px; clip-path:var(--rail-shape);
      background:linear-gradient(170deg,#1d354c,#071220 75%);
    }
    .ttd-showcase-bottom > button { min-height:46px; display:inline-flex; align-items:center; justify-content:center; white-space:nowrap; }
    .ttd-showcase-bottom .ttd-garage-cta { font-size:11px; letter-spacing:1px; padding:10px 14px; }
    .ttd-nitro-btn {
      color:#fff7ed; background:linear-gradient(180deg,rgba(194,65,12,.92) 0%,rgba(124,45,18,.95) 100%);
      border:1.5px solid rgba(251,146,60,.85); border-radius:999px; padding:10px 26px; cursor:pointer;
      font-family:${FONT_ORBITRON}; font-size:12px; font-weight:900; letter-spacing:1.6px;
      box-shadow:0 0 24px rgba(249,115,22,.52),inset 0 0 12px rgba(250,204,21,.28);
      text-shadow:0 1px 4px rgba(0,0,0,.65); transition:all .16s ease;
    }
    .ttd-nitro-btn:hover { filter:brightness(1.15); transform:translateY(-2px) scale(1.03); box-shadow:0 0 34px rgba(251,146,60,.82),inset 0 0 14px rgba(250,204,21,.4); }
    .ttd-nitro-btn:active { transform:scale(0.97); }
    .ttd-garage-cta {
      color:#e0f2fe; background:linear-gradient(135deg,rgba(14,38,76,.92),rgba(11,25,52,.94));
      border:1.5px solid rgba(56,189,248,.78); border-radius:8px; cursor:pointer;
      font-family:${FONT_ORBITRON}; font-weight:800;
      box-shadow:0 0 20px rgba(56,189,248,.28),inset 0 0 14px rgba(56,189,248,.16);
      transition:all .18s ease;
    }
    .ttd-garage-cta:hover { filter:brightness(1.14); transform:translateY(-2px); box-shadow:0 0 28px rgba(56,189,248,.48),inset 0 0 16px rgba(56,189,248,.24); }
    @media (max-width:960px) { .ttd-mode-grid { grid-template-columns:1fr 1fr; grid-template-rows:auto; } }
    @media (max-width:760px) {
      .ttd-mode-grid { grid-template-columns:1fr; grid-template-rows:none; }
      .ttd-mode-card.ttd-mode-card-quick { grid-row:auto; min-height:0; }
      .ttd-mode-card { padding:22px 20px; }
      .ttd-showcase-card { min-height:0; padding:12px 12px 14px; }
      .ttd-showcase-stage { height:290px; }
      .ttd-showcase-viewport { inset:55px 0 0; }
      .ttd-speedo-widget { width:auto; padding:6px 9px; left:0; top:5px; gap:8px; flex-direction:row; }
      .ttd-speedo-header { gap:5px; }
      .ttd-speedo-svg { width:42px; height:34px; }
      .ttd-speedo-readout { margin-top:0; }
      .ttd-speedo-val { font-size:21px; }
      .ttd-showcase-bottom { --rail-shape:polygon(10px 0,100% 0,100% calc(100% - 10px),calc(100% - 10px) 100%,0 100%,0 10px); width:100%; grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px; padding:9px; }
      .ttd-showcase-bottom > :first-child { grid-column:1 / -1; }
      .ttd-showcase-bottom .ttd-garage-cta { font-size:10px; padding:10px 8px; }
    }
    @media (max-width: 960px) {
      .ttd-nav-inner { display: flex; flex-wrap: wrap; justify-content: space-between; }
      .ttd-hero-grid {
        grid-template-columns: 1fr;
        min-height: auto;
      }
      .ttd-stats-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      .ttd-garage-grid {
        grid-template-columns: repeat(3, minmax(0, 1fr));
      }
    }
    @media (max-width: 640px) {
      .ttd-nav-inner { padding: 10px 14px; gap: 10px; }
      .ttd-nav-links { width: 100%; justify-content: space-between; gap: 2px; overflow-x: auto; }
      .ttd-nav-link { padding: 6px 10px; font-size: 10px; letter-spacing: 1px; }
      .ttd-container { padding: 18px 16px 48px; gap: 32px; }
      .ttd-stats-grid { grid-template-columns: 1fr; }
      .ttd-garage-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
  `;
  document.head.appendChild(style);
}

/**
 * Builds the redesigned Type To Drive homepage overlay:
 * - Compact Top Navbar (Nav links + Real Online Count + Profile Pill)
 * - Hero Section (Quick Match orange CTA + Solo Practice + Live 3D Car Showcase)
 * - Real Player Progress & Recent Races Section
 * - Garage Section (12 free cars + 8 paint swatches)
 */
export function buildHomeOverlay({
  initialCarId,
  initialPaintHex,
  initialMapId,
  onQuickMatch,
  onRoomMatch,
  onPlaySolo,
  onPlayEndless,
  onOpenTypingTest,
  onOpenAuth,
  onOpenSettings,
  onLogout,
  onOpenGarage,
  onTestNitro,
  onSelectCar,
  onSelectMap,
  onLeaveTypingTest,
}) {
  injectResponsiveStyles();

  let selectedCarId = initialCarId || CAR_SUMMARY_LIST[0].id;
  let selectedPaintHex = initialPaintHex ?? CAR_SUMMARY_LIST[0].defaultColor;
  let selectedMapId = initialMapId || 'forest';

  const overlay = el('div', {
    id: 'menu-overlay',
    className: 'is-play-page',
    style: {
      position: 'absolute',
      inset: '0',
      background:
        'radial-gradient(ellipse at 50% 25%, rgba(11, 20, 40, 0.32) 0%, rgba(6, 11, 25, 0.52) 55%, rgba(4, 7, 17, 0.68) 100%)',
      display: 'flex',
      flexDirection: 'column',
      overflowY: 'auto',
      overflowX: 'hidden',
      pointerEvents: 'auto',
    },
  });

  // -------------------------------------------------------------------------
  // 1. Compact Top Navigation Bar
  // -------------------------------------------------------------------------
  const navbar = el('header', {
    className: 'ttd-navbar',
  });

  const navInner = el('div', { className: 'ttd-nav-inner' });

  let heroSection;
  let progressSection;
  let footer;
  let showPlayPage = () => {};
  let showProgressPage = () => {};
  let showTypingTestTab = () => {};
  let showcaseSection;

  const scrollToSection = (targetEl) => {
    if (targetEl && typeof targetEl.getBoundingClientRect === 'function') {
      const top = overlay.scrollTop + targetEl.getBoundingClientRect().top - overlay.getBoundingClientRect().top - navbar.getBoundingClientRect().height - 12;
      overlay.scrollTo({ top, behavior: 'smooth' });
    }
  };

  const brandBox = el('button', {
    className:'ttd-brand-btn', onclick:() => showPlayPage(), 'aria-label':'TypeBlitz home'
  }, [
    el('img',{className:'ttd-brand-wordmark',src:new URL('./assets/typeblitz-wordmark.svg', import.meta.url).href,alt:'TypeBlitz'})
  ]);

  const brandEmblem = el('span', { className: 'ttd-brand-emblem' });
  brandEmblem.setAttribute('aria-hidden', 'true');
  brandBox.prepend(brandEmblem);
  const navButtons = [];
  const setActiveNav = (activeBtn) => {
    navButtons.forEach(btn => btn.classList.toggle('is-active', btn === activeBtn));
  };

  const btnNavPlay = el('button', {
    textContent: 'Play',
    className: 'ttd-nav-link is-active',
    onclick: () => {
      showPlayPage();
    },
  });
  const btnNavProgress = el('button', {
    textContent: 'Progress',
    className: 'ttd-nav-link',
    onclick: () => {
      showProgressPage();
    },
  });
  const btnNavTypingTest = el('button', {
    id: 'btn-nav-typing-test',
    textContent: 'Typing Test',
    className: 'ttd-nav-link',
    onclick: () => onOpenTypingTest && onOpenTypingTest(),
  });
  const btnNavGarage = el('button', {
    id: 'btn-nav-garage',
    textContent: 'Garage',
    className: 'ttd-nav-link',
    onclick: () => {
      onLeaveTypingTest?.();
      if (onOpenGarage) onOpenGarage();
    },
  });
  navButtons.push(btnNavPlay, btnNavProgress, btnNavTypingTest, btnNavGarage);

  const navLinks = el('nav', { className: 'ttd-nav-links' }, [
    btnNavPlay,
    btnNavProgress,
    btnNavTypingTest,
    btnNavGarage,
  ]);

  const navRight = el('div', { className: 'ttd-nav-right' });

  const onlineBadgeEl = el('div', {
    className: 'ttd-nav-chip ttd-nav-chip--online',
    textContent: 'Connecting',
  });

  const profilePillEl = el('button', {
    className: 'ttd-nav-chip ttd-nav-chip--profile',
    textContent: 'Guest (Switch / Account)',
    onclick: () => onOpenAuth && onOpenAuth(),
  });

  const signOutBtnEl = el('button', {
    className: 'ttd-nav-chip ttd-nav-chip--signout',
    textContent: 'SIGN OUT',
    onclick: () => onLogout && onLogout(),
  });

  const settingsBtn = el('button', { className: 'ttd-nav-link ttd-settings-gear', title: 'Settings', ariaLabel: 'Settings', onclick: () => onOpenSettings?.() });
  settingsBtn.innerHTML = '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M9.5 3.5h5l.6 2.5 2 .9 2.2-1.3 2.5 4.3-1.9 1.7v2.3l1.9 1.7-2.5 4.3-2.2-1.3-2 .9-.6 2.5h-5l-.6-2.5-2-.9-2.2 1.3-2.5-4.3 1.9-1.7v-2.3L2.2 9.9l2.5-4.3 2.2 1.3 2-.9z"/><circle cx="12" cy="12.5" r="3.2"/></svg>';
  navRight.appendChild(settingsBtn);

  navRight.appendChild(onlineBadgeEl);
  navRight.appendChild(profilePillEl);
  navRight.appendChild(signOutBtnEl);

  navInner.appendChild(brandBox);
  navInner.appendChild(navLinks);
  navInner.appendChild(navRight);
  navbar.appendChild(navInner);
  overlay.appendChild(navbar);

  // Main scrollable body container
  const bodyContainer = el('main', { className: 'ttd-container' });

  // -------------------------------------------------------------------------
  // 2. Hero Section — Quick Match First + Live 3D Car Visual Showcase
  // -------------------------------------------------------------------------
  heroSection = el('section', { id: 'hero-section', className: 'ttd-mode-section' });
  const modeIntro = el('div', { className: 'ttd-mode-intro' }, [
    el('div', {
      textContent: 'TYPEBLITZ • RACE MODES',
      style: {
        alignSelf: 'flex-start',
        padding: '6px 14px',
        clipPath: 'polygon(7px 0, 100% 0, calc(100% - 7px) 100%, 0 100%)',
        background: 'rgba(11, 20, 40, 0.9)',
        border: '1px solid rgba(56, 189, 248, 0.42)',
        color: 'var(--blue)',
        fontFamily: "var(--font-nav, 'Chakra Petch', sans-serif)",
        fontSize: '12px',
        fontWeight: '700',
        letterSpacing: '1.6px',
      },
    }),
    el('h1', {
      style: {
        fontFamily: FONT_ORBITRON,
        fontSize: 'clamp(32px, 4.6vw, 52px)',
        fontWeight: '900',
        fontStyle: 'italic',
        lineHeight: '1.08',
        letterSpacing: '2px',
        margin: '0',
        color: 'var(--ink)',
      },
    }, [
      el('span', { textContent: 'CHOOSE YOUR ', style: { color: 'var(--ink)' } }),
      el('span', { textContent: 'RACE MODE', style: { color: 'var(--blue)', textShadow: '0 0 18px rgba(56, 189, 248, 0.4)' } }),
    ]),
    el('p', {
      textContent: 'Pick a mode and race a randomly assigned track. Clean typing streaks fire Nitro Boosts—typos cost you speed.',
      style: {
        fontFamily: "var(--font-nav, 'Chakra Petch', sans-serif)",
        fontSize: '17px',
        fontWeight: '600',
        lineHeight: '1.6',
        color: 'var(--muted)',
        margin: '0',
        maxWidth: '640px',
      },
    }),
  ]);
  let circuitInstance = 0;
  const makeQuickTrack = () => {
    const ns='http://www.w3.org/2000/svg', id='tb-pitlane-'+(++circuitInstance);
    const node=(tag,attrs={})=>{
      const el=document.createElementNS(ns,tag);
      for(const [k,v] of Object.entries(attrs)) el.setAttribute(k,v);
      return el;
    };
    const svg=node('svg',{viewBox:'38 20 432 255',class:'tb-circuit-svg','aria-hidden':'true'});
    const defs=node('defs');
    const asphalt=node('linearGradient',{id:id+'-asphalt',x1:'0%',y1:'0%',x2:'100%',y2:'100%'});
    for(const [offset,color] of [['0%','#405560'],['50%','#263842'],['100%','#344b55']])
      asphalt.appendChild(node('stop',{offset,'stop-color':color}));
    defs.appendChild(asphalt);
    const roof=node('linearGradient',{id:id+'-roof',x1:'0%',y1:'0%',x2:'0%',y2:'100%'});
    roof.appendChild(node('stop',{offset:'0%','stop-color':'#6e8490'}));
    roof.appendChild(node('stop',{offset:'100%','stop-color':'#394c57'})); defs.appendChild(roof);
    svg.appendChild(defs);
    const d='M108 242 H407 C438 242 457 227 457 201 C457 177 437 165 411 165 H375 C354 165 342 153 342 137 C342 119 354 108 374 108 H407 C430 108 446 94 446 73 C446 50 429 34 405 34 C383 34 373 47 356 57 L311 82 C294 91 281 88 266 77 L229 49 C207 33 187 30 165 40 L101 70 C78 81 73 99 82 115 C91 131 111 133 133 129 L214 112 C232 108 247 116 251 130 C255 146 244 159 226 164 L111 191 C81 198 65 208 65 224 C65 235 81 242 108 242 Z';
    const route=node('path',{d,fill:'none',stroke:'none'}); svg.appendChild(route);
    const roadLayer=attrs=>svg.appendChild(node('path',{d,fill:'none','stroke-linecap':'round','stroke-linejoin':'round',...attrs}));
    roadLayer({stroke:'#101d25','stroke-width':23,opacity:'.7'});
    roadLayer({stroke:'#8297a0','stroke-width':21,opacity:'.85'});
    roadLayer({stroke:'#d0d9d9','stroke-width':19,opacity:'.65'});
    roadLayer({stroke:'#243640','stroke-width':17});
    roadLayer({stroke:'url(#'+id+'-asphalt)','stroke-width':15});
    roadLayer({stroke:'#b9cbd1','stroke-width':1,'stroke-dasharray':'4 7',opacity:'.65'});
    // Pit lane and covered starting area, drawn over transparent infield.
    const pit='M185 242 Q196 242 201 225 Q204 216 218 216 H325 Q340 216 351 230 Q360 242 373 242';
    svg.appendChild(node('path',{d:pit,fill:'none',stroke:'#82959e','stroke-width':8,'stroke-linecap':'round',opacity:'.75'}));
    svg.appendChild(node('path',{d:pit,fill:'none',stroke:'#30444e','stroke-width':5,'stroke-linecap':'round'}));
    const shelter=node('g',{class:'tb-pit-shelter'});
    shelter.appendChild(node('rect',{x:224,y:190,width:91,height:19,rx:2,fill:'#101b22',opacity:'.8'}));
    shelter.appendChild(node('path',{d:'M220 188 H309 L316 205 H225 Z',fill:'url(#'+id+'-roof)',stroke:'#94a7ae','stroke-width':1}));
    for(let x=230;x<306;x+=12) shelter.appendChild(node('path',{d:'M'+x+' 190 l5 13',stroke:'#263b46','stroke-width':1,opacity:'.8'}));
    shelter.appendChild(node('path',{d:'M225 205 H316',stroke:'#a6bdc5','stroke-width':1.5}));
    for(let x=230;x<=306;x+=19) shelter.appendChild(node('path',{d:'M'+x+' 205 v10',stroke:'#849ba5','stroke-width':1.4,opacity:'.8'}));
    svg.appendChild(shelter);
    const grid=node('g',{stroke:'#b7cbd1','stroke-width':1,opacity:'.8',fill:'none'});
    for(let x=111;x<=151;x+=13) {
      grid.appendChild(node('path',{d:'M'+x+' 235 v5 h7 M'+x+' 249 v-5 h7'}));
    }
    svg.appendChild(grid);
    const finish=node('g',{transform:'translate(160 234)'});
    for(let y=0;y<4;y++) for(let x=0;x<3;x++)
      finish.appendChild(node('rect',{x:x*3,y:y*4,width:3,height:4,fill:(x+y)%2?'#30434d':'#e2ebea'}));
    svg.appendChild(finish);
    // The last car is the player's: their paint, outlined in white, in its own lane so it can pass.
    const LAP_SEC=11, mine=2;
    const cars=[],colors=['#b9ed48','#56d7eb','#ffad62'];
    colors.forEach((color,i)=>{
      const car=node('g',{class:'tb-circuit-runner'});
      const body=node('g',{fill:color,transform:i===mine?'translate(0 3.5) scale(1.15)':'translate(0 -3)'});
      body.appendChild(node('path',{d:'M-15 -2 L-4 -3 V3 L-15 2Z',opacity:'.3'}));
      body.appendChild(node('rect',{x:-5,y:-3,width:11,height:6,rx:2,stroke:i===mine?'#ffffff':'#172731','stroke-width':1}));
      body.appendChild(node('path',{d:'M0 -2 H2 L4 0 2 2 H0Z',fill:'#293d47'}));
      car.appendChild(body);
      svg.appendChild(car); cars.push(car);
    });
    let myLapSec=LAP_SEC, myBegin=-mine*LAP_SEC/3;
    const preference=window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync=()=>cars.forEach((car,i)=>{
      car.querySelector('animateMotion')?.remove();
      if(preference.matches){
        const p=route.getPointAtLength(route.getTotalLength()*(i+.12)/3);
        car.setAttribute('transform','translate('+p.x+' '+p.y+')');
      } else {
        car.removeAttribute('transform');
        const [dur,begin]=i===mine?[myLapSec,myBegin]:[LAP_SEC,-i*LAP_SEC/3];
        car.appendChild(node('animateMotion',{path:d,rotate:'auto',dur:dur.toFixed(2)+'s',begin:begin.toFixed(2)+'s',repeatCount:'indefinite'}));
      }
    });
    sync(); preference.addEventListener?.('change',sync);
    const setMyPaint=color=>cars[mine].firstChild.setAttribute('fill',color);
    // The other two lap at a 60 WPM pace, so a faster typist passes them. No best yet: keep their pace.
    const setMyWpm=wpm=>{
      const lapSec=wpm>0?Math.min(22,Math.max(4.5,LAP_SEC*60/wpm)):LAP_SEC;
      if(lapSec===myLapSec) return;
      // Carry on from the same spot on the track at the new speed.
      const now=svg.getCurrentTime(), lapPart=((now-myBegin)/myLapSec)%1;
      myLapSec=lapSec; myBegin=now-lapPart*lapSec;
      sync();
    };
    return { svg, setMyPaint, setMyWpm };
  };
  const makeModeCard = ({ id, className, number, title, description, cta, color, icon, tag, action, quick = false }) => {
    const makeInfinityIcon = () => {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'ttd-infinity-icon');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('aria-hidden', 'true');
      const d = 'M12 12C8 5 3 5 3 12s5 7 9 0 9-7 9 0-5 7-9 0Z';
      for (const className of ['inf-base', 'inf-lap']) {
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('class', className);
        path.setAttribute('d', d);
        svg.appendChild(path);
      }
      return svg;
    };
    const button = el('button', { type: 'button', className: 'cta', style: { '--c': color }, onclick: (event) => { event.stopPropagation(); action && action(); } }, [
      quick ? el('i', { className: 'streak', ariaHidden: 'true' }) : null,
      className.includes('solo') ? el('span', { className: 'fill', ariaHidden: 'true' }) : null,
      icon ? (className.includes('endless') ? makeInfinityIcon() : el('span', { className: 'ttd-cta-icon', textContent: icon, ariaHidden: 'true' })) : null,
      el('span', { textContent: cta }), tag || null,
      quick ? el('span', { className: 'lights', ariaHidden: 'true' }, [el('i'), el('i'), el('i')]) : null,
      el('span', { className: 'cta-sheen', ariaHidden: 'true' }), el('span', { textContent: '→', className: 'arrow', ariaHidden: 'true' }),
    ]);
    const children = [
      el('span', { className: 'ttd-mode-mark' }, [el('span', { className: 'ttd-mode-number', textContent: number }), el('span', { className: 'ttd-mode-lights', ariaHidden: 'true' }, [el('i'), el('i'), el('i')])]),
      el('span', { className: 'ttd-mode-title', textContent: title }),
      el('span', { className: 'ttd-mode-description', textContent: description }),
    ];
    if (quick) children.push(el('div', { className: 'ttd-mini-track', ariaHidden: 'true' }, [makeQuickTrack().svg]), el('span', { className: 'ttd-mode-live' }, [el('i'), document.createTextNode('3 RACING NOW')]));
    children.push(el('span', { className: 'ttd-mode-cta-shell' }, [button]));
    return el('article', { id, className: `ttd-mode-card ${className}`, style: { '--c': color }, role: 'button', tabIndex: '0', onclick: () => action && action(), onkeydown: (event) => { if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); action && action(); } } }, children);
  };
  const modeGrid = el('div', { className: 'ttd-mode-grid' }, [
    makeModeCard({ id: 'btn-quick-match', className: 'ttd-mode-card-quick', number: '01', title: 'QUICK MATCH', description: 'A 2 km race against live opponents. First across the line wins.', cta: 'FIND A MATCH', color: 'var(--orange)', action: onQuickMatch, quick: true }),
    makeModeCard({ id: 'btn-solo-practice', className: 'ttd-mode-card-solo', number: '02', title: 'SOLO PRACTICE', description: 'Race the AI fleet with no pressure. Warm up your hands and chase a clean finish.', cta: 'START PRACTICE', color: 'var(--blue)', icon: '◷', tag: el('span', { className: 'tag', textContent: 'WARM UP' }), action: onPlaySolo }),
    makeModeCard({ id: 'btn-endless-mode', className: 'ttd-mode-card-endless', number: '03', title: 'ENDLESS', description: 'Keep typing through continuous passages. How long can you hold top speed?', cta: 'GO ENDLESS', color: 'var(--green)', icon: '∞', tag: el('span', { className: 'tag', textContent: 'NO BEST YET' }), action: onPlayEndless }),
  ]);
  heroSection.appendChild(modeIntro);
  heroSection.appendChild(modeGrid);
  bodyContainer.appendChild(heroSection);

  showcaseSection = el('section', { id: 'garage-preview-section', className: 'ttd-showcase-section' });
  const previewCanvas = el('canvas', { id: 'hero-preview-canvas' });
  const showcaseCard = el('div', { className: 'ttd-showcase-card' });

  const trackMeta = {
    nightcity: { label: '🌆 NIGHT CITY', border: 'rgba(56, 189, 248, 0.45)', color: '#7dd3fc' },
    snowworld: { label: '❄️ SNOW WORLD', border: 'rgba(147, 197, 253, 0.45)', color: '#bfdbfe' },
    forest: { label: '🌲 REDWOOD FOREST', border: 'rgba(16, 185, 129, 0.45)', color: '#6ee7b7' },
    alpine: { label: '🏔️ ALPINE PASS', border: 'rgba(192, 132, 252, 0.45)', color: '#d8b4fe' },
  };
  const trackNameEl = el('span', {
    className: 'ttd-pit-pill',
    textContent: trackMeta[selectedMapId]?.label || '🏁 TRACK',
    style: {
      borderColor: trackMeta[selectedMapId]?.border || 'rgba(192,132,252,0.45)',
      color: trackMeta[selectedMapId]?.color || '#d8b4fe',
    },
  });

  let nitroCardTimeout = null;
  let speedoRaf = null;
  let currentSpeed = 0;
  let targetSpeed = 0;

  // Cyber-HUD Speedometer SVG Widget (dials up & glows on Nitro)
  const SPEEDO_MAX = 260;
  const SPEEDO_CX = 80;
  const SPEEDO_CY = 76;
  const SPEEDO_R = 58;
  const START_DEG = 135;
  const SWEEP_DEG = 270;

  const polarToXY = (deg, r) => {
    const rad = (deg * Math.PI) / 180;
    return [SPEEDO_CX + r * Math.cos(rad), SPEEDO_CY + r * Math.sin(rad)];
  };
  const describeArc = (startDeg, endDeg, r) => {
    const [sx, sy] = polarToXY(startDeg, r);
    const [ex, ey] = polarToXY(endDeg, r);
    const largeArc = endDeg - startDeg <= 180 ? '0' : '1';
    return `M ${sx.toFixed(2)} ${sy.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${ex.toFixed(2)} ${ey.toFixed(2)}`;
  };

  const svgNs = 'http://www.w3.org/2000/svg';
  const makeSvg = (tag, attrs = {}) => {
    const node = document.createElementNS(svgNs, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    return node;
  };

  const speedoSvg = makeSvg('svg', { viewBox: '0 0 160 132', class: 'ttd-speedo-svg', 'aria-hidden': 'true' });
  const defs = makeSvg('defs');
  const gradIdle = makeSvg('linearGradient', { id: 'ttd-speedo-grad-idle', x1: '0%', y1: '100%', x2: '100%', y2: '0%' });
  gradIdle.appendChild(makeSvg('stop', { offset: '0%', 'stop-color': '#22d3ee' }));
  gradIdle.appendChild(makeSvg('stop', { offset: '100%', 'stop-color': '#a855f7' }));
  const gradNitro = makeSvg('linearGradient', { id: 'ttd-speedo-grad-nitro', x1: '0%', y1: '100%', x2: '100%', y2: '0%' });
  gradNitro.appendChild(makeSvg('stop', { offset: '0%', 'stop-color': '#ff4500' }));
  gradNitro.appendChild(makeSvg('stop', { offset: '60%', 'stop-color': '#f97316' }));
  gradNitro.appendChild(makeSvg('stop', { offset: '100%', 'stop-color': '#fde047' }));
  defs.appendChild(gradIdle);
  defs.appendChild(gradNitro);
  speedoSvg.appendChild(defs);

  const fullArcD = describeArc(START_DEG, START_DEG + SWEEP_DEG, SPEEDO_R);
  const arcBg = makeSvg('path', { d: fullArcD, class: 'ttd-speedo-arc-bg' });
  const arcLength = Math.PI * SPEEDO_R * (SWEEP_DEG / 180);
  const arcFill = makeSvg('path', {
    d: fullArcD,
    class: 'ttd-speedo-arc-fill',
    'stroke-dasharray': `${arcLength.toFixed(1)}`,
    'stroke-dashoffset': `${arcLength.toFixed(1)}`,
  });
  speedoSvg.appendChild(arcBg);
  speedoSvg.appendChild(arcFill);

  // Tick marks around the gauge
  for (let i = 0; i <= 10; i++) {
    const deg = START_DEG + (SWEEP_DEG * i) / 10;
    const [x1, y1] = polarToXY(deg, SPEEDO_R - 11);
    const [x2, y2] = polarToXY(deg, SPEEDO_R - 6);
    speedoSvg.appendChild(makeSvg('line', {
      x1: x1.toFixed(1), y1: y1.toFixed(1),
      x2: x2.toFixed(1), y2: y2.toFixed(1),
      stroke: i >= 8 ? 'rgba(249, 115, 22, 0.7)' : 'rgba(148, 163, 184, 0.45)',
      'stroke-width': i % 2 === 0 ? '2' : '1.2',
      'stroke-linecap': 'round',
    }));
  }

  const [initNx, initNy] = polarToXY(START_DEG, SPEEDO_R - 14);
  const speedoNeedle = makeSvg('line', {
    x1: SPEEDO_CX, y1: SPEEDO_CY,
    x2: initNx.toFixed(1), y2: initNy.toFixed(1),
    class: 'ttd-speedo-needle',
  });
  const speedoPivot = makeSvg('circle', {
    cx: SPEEDO_CX, cy: SPEEDO_CY, r: 5,
    fill: '#0f172a', stroke: '#38bdf8', 'stroke-width': 2.5,
  });
  speedoSvg.appendChild(speedoNeedle);
  speedoSvg.appendChild(speedoPivot);

  const speedoStatusEl = el('span', { className: 'ttd-speedo-status', textContent: 'READY' });
  const speedoValEl = el('span', { className: 'ttd-speedo-val', textContent: '0' });

  const speedoWidget = el('div', { className: 'ttd-speedo-widget' }, [
    el('div', { className: 'ttd-speedo-header' }, [
      el('span', { textContent: 'SPEEDOMETER' }),
      speedoStatusEl,
    ]),
    speedoSvg,
    el('div', { className: 'ttd-speedo-readout' }, [
      speedoValEl,
      el('span', { className: 'ttd-speedo-unit', textContent: 'KM/H' }),
    ]),
  ]);

  const renderSpeedo = (kmh) => {
    const clamped = Math.max(0, Math.min(SPEEDO_MAX, kmh));
    const ratio = clamped / SPEEDO_MAX;
    const offset = arcLength * (1 - ratio);
    arcFill.setAttribute('stroke-dashoffset', offset.toFixed(1));
    const needleDeg = START_DEG + SWEEP_DEG * ratio;
    const [nx, ny] = polarToXY(needleDeg, SPEEDO_R - 14);
    speedoNeedle.setAttribute('x2', nx.toFixed(1));
    speedoNeedle.setAttribute('y2', ny.toFixed(1));
    speedoValEl.textContent = String(Math.round(clamped));
  };

  const stepSpeedo = () => {
    const diff = targetSpeed - currentSpeed;
    const rate = targetSpeed > currentSpeed ? 0.16 : 0.065;
    currentSpeed += diff * rate;
    if (Math.abs(diff) < 0.4) currentSpeed = targetSpeed;

    // Slight realistic rev flutter when at peak nitro
    const jitter = targetSpeed > 200 ? (Math.sin(performance.now() * 0.045) * 2.5) : 0;
    renderSpeedo(currentSpeed + jitter);

    if (Math.abs(targetSpeed - currentSpeed) > 0.3 || targetSpeed > 0) {
      speedoRaf = requestAnimationFrame(stepSpeedo);
    } else {
      speedoRaf = null;
      renderSpeedo(0);
    }
  };

  showcaseCard.appendChild(el('div', { className: 'ttd-showcase-top' }, [
    el('div', { className: 'ttd-pit-live-group' }, [
      el('span', { className: 'ttd-pit-live-pill' }, [el('i'), document.createTextNode('LIVE 3D')]),
      el('span', { className: 'ttd-pit-orbit-tag', textContent: 'VIEW: 360° ORBIT' }),
    ]),
  ]));
  const previewViewport = el('div', { className: 'ttd-showcase-viewport' }, [previewCanvas]);
  showcaseCard.appendChild(el('div', { className: 'ttd-showcase-stage' }, [speedoWidget, previewViewport]));
  showcaseCard.appendChild(el('div', { className: 'ttd-showcase-bottom' }, [
    el('button', {
      id: 'btn-hero-test-nitro',
      type: 'button',
      textContent: '🔥 NITRO',
      className: 'ttd-nitro-btn',
      onclick: () => {
        if (onTestNitro) onTestNitro();
        showcaseCard.style.setProperty('--pit-accent', '#ff4500');
        showcaseCard.classList.add('is-nitro');
        speedoWidget.classList.add('is-nitro');
        speedoStatusEl.textContent = 'NITRO MAX';
        targetSpeed = 248;
        if (!speedoRaf && typeof requestAnimationFrame === 'function') {
          speedoRaf = requestAnimationFrame(stepSpeedo);
        }
        clearTimeout(nitroCardTimeout);
        nitroCardTimeout = setTimeout(() => {
          showcaseCard.classList.remove('is-nitro');
          speedoWidget.classList.remove('is-nitro');
          speedoStatusEl.textContent = 'READY';
          targetSpeed = 0;
          syncCarDisplay();
        }, 1600);
      },
    }),
    el('button', {
      id: 'btn-hero-randomize',
      type: 'button',
      textContent: '🎲 RANDOMIZE',
      className: 'ttd-garage-cta',
      onclick: () => {
        const otherCars = CAR_SUMMARY_LIST.filter(c => c.id !== selectedCarId);
        const carPool = otherCars.length > 0 ? otherCars : CAR_SUMMARY_LIST;
        const randomCar = carPool[Math.floor(Math.random() * carPool.length)] || CAR_SUMMARY_LIST[0];
        const randomPaint = PAINT_PALETTE[Math.floor(Math.random() * PAINT_PALETTE.length)] || PAINT_PALETTE[0];
        selectedCarId = randomCar.id;
        selectedPaintHex = randomPaint.hex;
        syncCarDisplay();
        if (onSelectCar) onSelectCar(selectedCarId, selectedPaintHex);
      },
    }),
    el('button', {
      id: 'btn-hero-open-garage',
      type: 'button',
      textContent: '🎨 CUSTOMIZE CAR',
      className: 'ttd-garage-cta',
      onclick: () => onOpenGarage && onOpenGarage(),
    }),
  ]));
  showcaseSection.appendChild(showcaseCard);

  const homeWpm = el('strong', { textContent: '—' });
  const homeAccuracy = el('strong', { textContent: '—' });
  const homeRaces = el('strong', { textContent: '0' });
  const randomizeCar = () => {
    const pool = CAR_SUMMARY_LIST.filter(c => c.id !== selectedCarId);
    const car = (pool.length ? pool : CAR_SUMMARY_LIST)[Math.floor(Math.random() * (pool.length || CAR_SUMMARY_LIST.length))];
    if (!car) return;
    selectedCarId = car.id;
    const colors = PAINT_PALETTE.filter(p => p.hex !== selectedPaintHex);
    selectedPaintHex = colors[Math.floor(Math.random() * colors.length)]?.hex ?? car.defaultColor;
    syncCarDisplay();
    onSelectCar?.(selectedCarId, selectedPaintHex);
  };
  const homeStats = el('div', { className: 'tb-home-stats' }, [
    ...[['BEST WPM', homeWpm], ['ACCURACY', homeAccuracy], ['RACES', homeRaces]].map(([label, value]) =>
      el('div', { className: 'tb-home-stat' }, [el('span', { textContent: label }), value]))
  ]);
  const homeTrack = makeQuickTrack();
  const heroCopy = el('div', { className: 'tb-hero-copy' }, [
    el('span', { className: 'tb-hero-slashes', textContent: '//' }),
    el('h1', { textContent: 'READY TO RACE' }),

    el('div', { className: 'tb-hero-track', ariaHidden: 'true' }, [
      el('div', {className:'tb-circuit-caption'}, [el('span',{textContent:'CIRCUIT / 01'}), el('span',{textContent:'●  RACE SIM'})]),
      homeTrack.svg
    ])
  ]);
  const homeCarImage = el('img', {
    className: 'tb-hero-image', alt: '', decoding: 'async', fetchPriority: 'high'
  });
  homeCarImage.onerror = () => {
    const activeCar = CAR_SUMMARY_LIST.find(c => c.id === selectedCarId) || CAR_SUMMARY_LIST[0];
    const fallback = import.meta.env.BASE_URL + 'showroom-scenes/' + activeCar.id + '--cobalt.webp?v=5';
    if (homeCarImage.getAttribute('src') !== fallback) {
      homeCarImage.src = fallback;
    } else {
      homeCarImage.classList.add('is-unavailable');
    }
  };
  homeCarImage.onload = () => homeCarImage.classList.remove('is-unavailable');
  const homeHero = el('section', { className: 'tb-home-hero' }, [
    el('div', { className: 'tb-hero-car' }, [homeCarImage]), heroCopy, homeStats,
    el('div', { className: 'tb-hero-car-actions' }, [
      el('button', { textContent: '↻ Randomize car', onclick: randomizeCar }),
      el('button', { textContent: 'Garage', onclick: () => onOpenGarage?.() })
    ])
  ]);
  showcaseSection.remove();
  heroSection.before(homeHero);
  modeIntro.remove();
  modeGrid.replaceChildren(...[
    ['01', '4P ONLINE', 'RANKED', 'QUICK MATCH', 'First to the 2 km line wins', 'LIVE QUEUE · FAST MATCHMAKING', onQuickMatch],
    ['02', 'AI FLEET', 'PRACTICE', 'SOLO PRACTICE', 'Sharpen your typing against the AI grid', 'GHOST CAR MODE · TYPING TRAINING', onPlaySolo],
    ['03', 'ENDURANCE', 'HIGH SCORE', 'ENDLESS', 'Continuous passages with no finish line', 'NO LIMIT · SPEED RUN', onPlayEndless],
    ['04', 'PRIVATE ROOM', 'CUSTOM', 'ROOM MATCH', 'Host a private grid or join by code', '2–4 PLAYERS · PRIVATE LOBBY', onRoomMatch]
  ].map(([num, tagMain, tagSub, title, description, footer, action], idx) =>
    el('button', { className: 'tb-mode-tile', onclick: () => action?.() }, [
      el('div', { className: 'tb-mode-art', ariaHidden: 'true' }, [
        el('div', { className: `tb-mode-art-img tb-mode-art-${idx + 1}` }),
      ]),
      el('div', { className: 'tb-mode-left' }, [
        el('div', { className: 'tb-mode-top' }, [
          el('span', { className: 'tb-mode-checkers', ariaHidden: 'true' }),
          el('span', { className: 'tb-mode-num', textContent: num }),
        ]),
        el('div', { className: 'tb-mode-tags' }, [
          el('span', { className: 'tb-mode-tag-main', textContent: tagMain }),
          el('span', { className: 'tb-mode-tag-sub', textContent: tagSub }),
        ]),
        el('strong', { textContent: title }),
        el('span', { className: 'tb-mode-description', textContent: description }),
        el('div', { className: 'tb-mode-footer', textContent: footer }),
      ]),
    ])
  ));
  // 3. Player Progress & Recent Races Section (Real Data Only)
  // -------------------------------------------------------------------------
  progressSection = el('section', { id: 'stats-section', className: 'tb-progress' });
  const progressSignIn = el('button', { className: 'tb-progress-signin', textContent: 'Sign in / Save stats', onclick: () => onOpenAuth?.() });
  const statsHeader = el('div', { className: 'tb-progress-heading' }, [
    el('div', {}, [
      el('div', { className: 'tb-progress-kicker', textContent: 'DRIVER DASHBOARD' }),
      el('h2', { textContent: 'YOUR PROGRESS' })
    ]),
    progressSignIn
  ]);
  const statsGrid = el('div', { className: 'tb-progress-stats' });
  const makeStatCard = (label, value, accent, index) => {
    const valEl = el('strong', { className: 'tb-progress-value', textContent: value });
    const card = el('div', { className: 'tb-progress-stat' }, [
      el('span', { className: 'tb-progress-stat-index', textContent: index }),
      el('span', { className: 'tb-progress-stat-label', textContent: label }), valEl
    ]);
    card.style.setProperty('--stat-accent', accent);
    card.style.setProperty('--i', Number(index) - 1);
    return { card, valEl, text: value, frame: 0 };
  };
  const setStat = (stat, text) => {
    cancelAnimationFrame(stat.frame);
    stat.text = text;
    stat.valEl.textContent = text;
  };
  // Count a stat up from zero, keeping any suffix such as "%".
  const countUpStat = (stat, delayMs) => {
    const target = parseInt(stat.text, 10);
    if (!(target > 0)) return;
    const suffix = stat.text.slice(String(target).length);
    const start = performance.now() + delayMs;
    const tick = (now) => {
      const t = Math.min(1, Math.max(0, (now - start) / 900));
      stat.valEl.textContent = Math.round(target * (1 - (1 - t) ** 3)) + suffix;
      if (t < 1) stat.frame = requestAnimationFrame(tick);
    };
    cancelAnimationFrame(stat.frame);
    tick(performance.now());
  };
  const statBestWpm = makeStatCard('BEST WPM', '—', '#65dce6', '01');
  const statAccuracy = makeStatCard('RECENT ACCURACY', '—', '#65dce6', '02');
  const statRaces = makeStatCard('RACES COMPLETED', '0', '#dcebf2', '03');
  const statWins = makeStatCard('RACE WINS', '0', '#ffc27c', '04');
  const progressStats = [statBestWpm, statAccuracy, statRaces, statWins];
  progressStats.forEach(stat => statsGrid.appendChild(stat.card));
  const recentListEl = el('div', { className: 'tb-race-history', tabIndex: 0, ariaLabel: 'Recent race history' });
  const recentCard = el('section', { className: 'tb-history-section' }, [
    el('div', { className: 'tb-history-heading' }, [
      el('h3', { textContent: 'RECENT RACES' }),
      el('span', { textContent: 'Latest 20 results' })
    ]),
    recentListEl
  ]);
  progressSection.appendChild(statsHeader);
  progressSection.appendChild(statsGrid);
  progressSection.appendChild(recentCard);
  bodyContainer.appendChild(progressSection);
  progressSection.style.display = 'none';
  showPlayPage = () => {
    onLeaveTypingTest?.();
    overlay.classList.remove('is-progress-page');
    overlay.classList.add('is-play-page');
    bodyContainer.style.display = '';
    homeHero.style.display = '';
    heroSection.style.display = '';
    progressSection.style.display = 'none';
    if (footer) footer.style.display = '';
    setActiveNav(btnNavPlay);
    overlay.scrollTo({ top: 0, behavior: 'smooth' });
  };
  showProgressPage = () => {
    onLeaveTypingTest?.();
    overlay.classList.add('is-progress-page');
    overlay.classList.remove('is-play-page');
    bodyContainer.style.display = '';
    homeHero.style.display = 'none';
    heroSection.style.display = 'none';
    // Showing the section restarts its CSS entrance animations; the counters follow along.
    const entering = progressSection.style.display === 'none';
    progressSection.style.display = 'flex';
    if (entering && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      progressStats.forEach((stat, i) => countUpStat(stat, 150 + i * 80));
    }
    if (footer) footer.style.display = '';
    setActiveNav(btnNavProgress);
    overlay.scrollTo({ top: 0, behavior: 'smooth' });
  };
  showTypingTestTab = () => {
    overlay.classList.add('is-progress-page');
    overlay.classList.remove('is-play-page');
    bodyContainer.style.display = 'none';
    homeHero.style.display = 'none';
    heroSection.style.display = 'none';
    progressSection.style.display = 'none';
    if (footer) footer.style.display = 'none';
    setActiveNav(btnNavTypingTest);
    overlay.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const syncCarDisplay = () => {
    const activeCar = CAR_SUMMARY_LIST.find(c => c.id === selectedCarId) || CAR_SUMMARY_LIST[0];
    const activeHex = typeof selectedPaintHex === 'number' ? selectedPaintHex : activeCar.defaultColor;
    const cssHex = `#${activeHex.toString(16).padStart(6, '0')}`;
    showcaseCard.style.setProperty('--pit-accent', cssHex);
    homeTrack.setMyPaint(cssHex);
    const distance = hex => [16, 8, 0].reduce((sum, shift) =>
      sum + (((hex >> shift) & 255) - ((activeHex >> shift) & 255)) ** 2, 0);
    const paint = PAINT_PALETTE.find(p => p.hex === activeHex) ||
      PAINT_PALETTE.reduce((best, p) => distance(p.hex) < distance(best.hex) ? p : best);
    const imageUrl = import.meta.env.BASE_URL + 'showroom-scenes/' + activeCar.id + '--' + paint.name.toLowerCase() + '.webp?v=5';
    homeCarImage.alt = activeCar.name + ' in ' + paint.name;
    if (homeCarImage.getAttribute('src') !== imageUrl) {
      homeCarImage.classList.remove('is-unavailable');
      homeCarImage.src = imageUrl;
    }
  };
  syncCarDisplay();

  // -------------------------------------------------------------------------
  // 5. Compact Footer
  // -------------------------------------------------------------------------
  footer = el('footer', {
    style: {
      paddingTop: '18px',
      borderTop: '1px solid rgba(255,255,255,0.08)',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: '12px',
      fontFamily: FONT_MONO,
      fontSize: '11px',
      color: 'var(--muted)',
    },
  }, [
    el('span', { textContent: 'TypeBlitz • Multiplayer 3D Typing Racer' }),
    el('button', {
      textContent: 'Back to Top & Race ↑',
      style: {
        background: 'none',
        border: 'none',
        color: 'var(--orange)',
        fontFamily: FONT_ORBITRON,
        fontSize: '11px',
        fontWeight: '700',
        cursor: 'pointer',
      },
      onclick: () => scrollToSection(heroSection),
    }),
  ]);

  bodyContainer.appendChild(footer);
  overlay.appendChild(bodyContainer);

  const updateProgress = ({ user = null, recentRaces = [] } = {}) => {
    progressSignIn.hidden = Boolean(user);
    const accountRaces = user?.stats?.races ?? 0;
    const accountWins = user?.stats?.wins ?? 0;
    const accountBestWpm = user?.stats?.bestWpm ?? 0;

    const localBestWpm = recentRaces.reduce((m, r) => Math.max(m, Math.round(r.wpm || 0)), 0);
    const localWins = recentRaces.filter(r => r.rank === 1).length;

    const bestWpm = user ? accountBestWpm : localBestWpm;
    const totalRaces = user ? Math.max(accountRaces, recentRaces.length) : recentRaces.length;
    const totalWins = user ? Math.max(accountWins, localWins) : localWins;

    homeTrack.setMyWpm(bestWpm);
    homeWpm.textContent = bestWpm > 0 ? String(bestWpm) : '—';
    const accuracySamples = recentRaces.map(r => Number(r.accuracy)).filter(Number.isFinite);
    homeAccuracy.textContent = accuracySamples.length ? Math.round(accuracySamples.reduce((a,b) => a+b, 0) / accuracySamples.length) + '%' : '—';
    homeRaces.textContent = String(totalRaces);
    setStat(statAccuracy, homeAccuracy.textContent);
    setStat(statBestWpm, bestWpm > 0 ? `${bestWpm}` : '—');
    setStat(statRaces, `${totalRaces}`);
    setStat(statWins, `${totalWins}`);

    recentListEl.replaceChildren();
    const records = Array.isArray(recentRaces) ? recentRaces.slice(0, 20) : [];
    if (!records.length) {
      recentListEl.appendChild(el('div', { className: 'tb-history-empty', textContent: 'No completed races yet. Your next race will appear here.' }));
      return;
    }
    records.forEach((r, i) => {
      const [mapName, artPath, accent] = MAP_CARDS[r.mapId] || ['Unknown route'];
      const mode = r.mode === 'ONLINE' ? 'Quick Match' : r.mode === 'ENDLESS' ? 'Endless' : 'Solo Practice';
      const time = Number(r.finishTimeSec);
      const art = el('div', { className: 'tb-race-art', ariaHidden: 'true' });
      if (artPath) art.style.backgroundImage = `url("${import.meta.env.BASE_URL}${artPath}")`;
      const card = el('article', { className: 'tb-race-card' }, [
        art,
        el('div', { className: 'tb-race-card-top' }, [
          el('span', { className: 'tb-race-mode', textContent: mode }),
          el('span', { className: 'tb-race-rank' + (r.rank === 1 ? ' is-win' : ''), textContent: r.rank ? '#' + r.rank : '—' })
        ]),
        el('div', { className: 'tb-race-card-bottom' }, [
          el('div', { className: 'tb-race-info' }, [
            el('strong', { textContent: mapName }),
            el('span', { textContent: Math.round(r.accuracy ?? 0) + '% accuracy' +
              (Number.isFinite(time) && time > 0 ? ' · ' + time.toFixed(1) + 's' : '') }),
            el('small', { textContent: r.carName || 'Race Car' })
          ]),
          el('div', { className: 'tb-race-wpm' }, [
            el('b', { textContent: String(Math.round(r.wpm || 0)) }),
            ' WPM'
          ])
        ])
      ]);
      card.style.setProperty('--i', Math.min(i, 11));
      if (accent) card.style.setProperty('--map-accent', accent);
      recentListEl.appendChild(card);
    });
  };

  return {
    el: overlay,
    onlineBadgeEl,
    profilePillEl,
    signOutBtnEl,
    previewCanvas: null,
    updateProgress,
    showPlayPage,
    showTypingTestTab,
    setCarSelection: (carId, paintHex) => {
      if (carId) selectedCarId = carId;
      if (typeof paintHex === 'number') selectedPaintHex = paintHex;
      syncCarDisplay();
    },
    setSelectedMap: (mapId) => {
      if (mapId) {
        selectedMapId = mapId;
        const meta = trackMeta[mapId];
        trackNameEl.textContent = meta ? meta.label : '🏁 RANDOMIZED TRACK';
        if (meta) {
          trackNameEl.style.borderColor = meta.border;
          trackNameEl.style.color = meta.color;
        }
      }
    },
  };
}
