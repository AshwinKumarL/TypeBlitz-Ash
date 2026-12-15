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
      #hud-top-left {
        top: 10px !important;
        left: 10px !important;
        gap: 4px !important;
      }
      #hud-top-left > div {
        min-width: 92px !important;
        padding: 5px 8px !important;
      }
      #hud-top-center {
        bottom: 84px !important;
        width: 92% !important;
        min-width: 0 !important;
        padding: 8px 14px 10px !important;
      }
      #hud-top-center > div:last-child {
        width: 100% !important;
      }
      #hud-top-right {
        top: 10px !important;
        right: 10px !important;
        gap: 6px !important;
      }
      #hud-bottom-right {
        bottom: 14px !important;
        left: 10px !important;
        right: auto !important;
        padding: 8px 14px !important;
        min-width: 96px !important;
      }
      #hud-bottom-accuracy {
        bottom: 14px !important;
        right: 10px !important;
        padding: 8px 14px !important;
        min-width: 96px !important;
      }
      #typing-ribbon-wrapper {
        top: 118px !important;
        bottom: auto !important;
        width: 94% !important;
        min-width: 0 !important;
      }
    }
    @keyframes ttd-nitro-flow {
      0% { background-position: 0% 50%; }
      100% { background-position: 200% 50%; }
    }
    .ttd-nitro-bar-1 {
      background: linear-gradient(90deg, #0284c7, #38bdf8, #bae6fd, #38bdf8, #0284c7) !important;
      background-size: 200% 100% !important;
      box-shadow: 0 0 14px rgba(56, 189, 248, 0.95), 0 0 26px rgba(56, 189, 248, 0.55) !important;
      animation: ttd-nitro-flow 1.1s linear infinite;
    }
    .ttd-nitro-bar-2 {
      background: linear-gradient(90deg, #ea580c, #fb923c, #fde047, #fb923c, #ea580c) !important;
      background-size: 200% 100% !important;
      box-shadow: 0 0 16px rgba(251, 146, 60, 0.95), 0 0 30px rgba(245, 158, 11, 0.65) !important;
      animation: ttd-nitro-flow 0.8s linear infinite;
    }
    .ttd-nitro-bar-3 {
      background: linear-gradient(90deg, #a855f7, #e879f9, #fdf2f8, #e879f9, #a855f7) !important;
      background-size: 200% 100% !important;
      box-shadow: 0 0 18px rgba(232, 121, 249, 1), 0 0 34px rgba(168, 85, 247, 0.75) !important;
      animation: ttd-nitro-flow 0.55s linear infinite;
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
  onPlaySolo,
  onPlayEndless,
  onOpenTypingTest,
  onOpenAuth,
  onLogout,
  onOpenGarage,
  onTestNitro,
  onSelectCar,
  onSelectMap,
}) {
  injectResponsiveStyles();

  let selectedCarId = initialCarId || CAR_SUMMARY_LIST[0].id;
  let selectedPaintHex = initialPaintHex ?? CAR_SUMMARY_LIST[0].defaultColor;
  let selectedMapId = initialMapId || 'forest';

  const overlay = el('div', {
    id: 'menu-overlay',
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
  let showcaseSection;

  const scrollToSection = (targetEl) => {
    if (targetEl && typeof targetEl.getBoundingClientRect === 'function') {
      const top = overlay.scrollTop + targetEl.getBoundingClientRect().top - overlay.getBoundingClientRect().top - navbar.getBoundingClientRect().height - 12;
      overlay.scrollTo({ top, behavior: 'smooth' });
    }
  };

  const brandBox = el('button', {
    className: 'ttd-brand-btn',
    onclick: () => scrollToSection(heroSection),
  }, [
    el('span', {
      style: { display: 'flex', flexDirection: 'column', lineHeight: '1.05', gap: '3px' },
    }, [
      el('span', {
        style: {
          fontFamily: FONT_ORBITRON,
          fontSize: '22px',
          fontWeight: '900',
          fontStyle: 'italic',
          letterSpacing: '2px',
          display: 'inline-flex',
          alignItems: 'baseline',
        },
      }, [
        el('span', {
          textContent: 'TYPE',
          style: { color: 'var(--blue)', textShadow: '0 0 16px rgba(56, 189, 248, 0.45)' },
        }),
        el('span', {
          textContent: 'BLITZ',
          style: { color: 'var(--ink)' },
        }),
      ]),
      el('span', {
        textContent: 'THE FASTER YOU TYPE, THE FASTER YOU GO',
        style: {
          fontFamily: "var(--font-nav, 'Chakra Petch', sans-serif)",
          fontSize: '10.5px',
          fontWeight: '700',
          letterSpacing: '1.5px',
          color: 'var(--muted)',
        },
      }),
    ]),
  ]);

  const navButtons = [];
  const setActiveNav = (activeBtn) => {
    navButtons.forEach(btn => btn.classList.toggle('is-active', btn === activeBtn));
  };

  const btnNavPlay = el('button', {
    textContent: 'PLAY',
    className: 'ttd-nav-link is-active',
    onclick: () => {
      setActiveNav(btnNavPlay);
      scrollToSection(heroSection);
    },
  });
  const btnNavProgress = el('button', {
    textContent: 'PROGRESS',
    className: 'ttd-nav-link',
    onclick: () => {
      setActiveNav(btnNavProgress);
      scrollToSection(progressSection);
    },
  });
  const btnNavTypingTest = el('button', {
    id: 'btn-nav-typing-test',
    textContent: 'TYPING TEST',
    className: 'ttd-nav-link ttd-nav-link--accent',
    onclick: () => onOpenTypingTest && onOpenTypingTest(),
  });
  const btnNavGarage = el('button', {
    id: 'btn-nav-garage',
    textContent: 'GARAGE',
    className: 'ttd-nav-link',
    onclick: () => onOpenGarage && onOpenGarage(),
  });
  navButtons.push(btnNavPlay, btnNavProgress, btnNavGarage);

  const navLinks = el('nav', { className: 'ttd-nav-links' }, [
    btnNavPlay,
    btnNavProgress,
    btnNavTypingTest,
    btnNavGarage,
  ]);

  const navRight = el('div', { className: 'ttd-nav-right' });

  const onlineBadgeEl = el('div', {
    className: 'ttd-nav-chip ttd-nav-chip--online',
    textContent: '● 1 ONLINE',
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
  const makeQuickTrack = () => {
    const ns = 'http://www.w3.org/2000/svg';
    const d = 'M28 28 C28 17 38 9 53 9 H105 C128 9 131 27 153 27 C175 27 177 9 199 9 H300 C319 9 332 20 332 39 V101 C332 120 319 131 300 131 H58 C40 131 28 121 28 106 C28 94 39 86 58 86 H160 C178 86 190 78 190 68 C190 58 178 50 160 50 H58 C40 50 28 42 28 28 Z';
    const svgEl = (tag, attrs = {}) => {
      const node = document.createElementNS(ns, tag);
      for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
      return node;
    };
    const svg = svgEl('svg', { viewBox: '0 0 350 140', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
    const route = svgEl('path', { d, fill: 'none', stroke: 'none' });
    svg.appendChild(route);
    for (const className of ['ttd-track-glow', 'ttd-track-curb', 'ttd-track-road', 'ttd-track-center']) {
      svg.appendChild(svgEl('path', { d, class: className }));
    }

    const grid = svgEl('g', { class: 'ttd-track-grid' });
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 6; col++) {
        grid.appendChild(svgEl('rect', {
          x: 218 + col * 6, y: 1 + row * 8, width: 6, height: 8,
          fill: (row + col) % 2 ? '#111827' : 'var(--ink)',
        }));
      }
    }
    svg.appendChild(grid);

    const dots = [];
    const delays = [0, -1.15, -2.3, -3.45];
    const colors = ['var(--orange)', 'var(--blue)', 'var(--green)', 'var(--ink)'];
    const reducedMotionPositions = [.05, .3, .55, .8];
    for (let i = 0; i < delays.length; i++) {
      const dot = svgEl('circle', { class: 'ttd-track-dot', r: i ? 4.5 : 5.5, fill: colors[i], color: colors[i] });
      dots.push(dot);
      svg.appendChild(dot);
    }

    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncMotion = () => {
      dots.forEach((dot, i) => {
        dot.querySelector('animateMotion')?.remove();
        if (motionPreference.matches) {
          const point = route.getPointAtLength(route.getTotalLength() * reducedMotionPositions[i]);
          dot.setAttribute('cx', point.x);
          dot.setAttribute('cy', point.y);
        } else {
          dot.removeAttribute('cx');
          dot.removeAttribute('cy');
          dot.appendChild(svgEl('animateMotion', { path: d, dur: '4.6s', begin: `${delays[i]}s`, repeatCount: 'indefinite' }));
        }
      });
    };
    syncMotion();
    motionPreference.addEventListener?.('change', syncMotion);
    return svg;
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
    if (quick) children.push(el('div', { className: 'ttd-mini-track', ariaHidden: 'true' }, [makeQuickTrack()]), el('span', { className: 'ttd-mode-live' }, [el('i'), document.createTextNode('3 RACING NOW')]));
    children.push(el('span', { className: 'ttd-mode-cta-shell' }, [button]));
    return el('article', { id, className: `ttd-mode-card ${className}`, style: { '--c': color }, role: 'button', tabIndex: '0', onclick: () => action && action(), onkeydown: (event) => { if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); action && action(); } } }, children);
  };
  const modeGrid = el('div', { className: 'ttd-mode-grid' }, [
    makeModeCard({ id: 'btn-quick-match', className: 'ttd-mode-card-quick', number: '01', title: 'QUICK MATCH', description: 'Race live opponents on a random track. Fastest typist takes the win.', cta: 'FIND A MATCH', color: 'var(--orange)', action: onQuickMatch, quick: true }),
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
  bodyContainer.insertBefore(showcaseSection, heroSection);
  // 3. Player Progress & Recent Races Section (Real Data Only)
  // -------------------------------------------------------------------------
  progressSection = el('section', {
    id: 'stats-section',
    style: { display: 'flex', flexDirection: 'column', gap: '16px' },
  });

  const statsHeader = el('div', {
    style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: '8px' },
  }, [
    el('h2', {
      textContent: 'YOUR PROGRESS',
      style: { fontFamily: FONT_ORBITRON, fontSize: '20px', fontWeight: '900', letterSpacing: '2px', margin: '0', color: 'var(--ink)' },
    }),
    el('span', {
      textContent: 'Live recorded career & recent session stats',
      style: { fontFamily: FONT_MONO, fontSize: '12px', color: 'var(--muted)' },
    }),
  ]);

  const statsGrid = el('div', { className: 'ttd-stats-grid' });

  const makeStatCard = (label, value, accent) => {
    const valEl = el('div', {
      textContent: value,
      className: 'ttd-stat-value',
      style: { fontFamily: FONT_STAT, fontVariantNumeric: 'tabular-nums', fontSize: '30px', fontWeight: '700', color: accent },
    });
    const card = el('div', {
      style: {
        background: CARD_BG,
        border: '1px solid rgba(56, 189, 248, 0.2)',
        borderRadius: '14px',
        padding: '16px 18px',
        display: 'flex',
        flexDirection: 'column',
        gap: '6px',
        boxShadow: '0 10px 26px rgba(0,0,0,0.35)',
      },
    }, [
      el('div', { className: 'ttd-stat-label', textContent: label, style: { fontSize: '12px', color: 'var(--muted)', letterSpacing: '1px' } }),
      valEl,
    ]);
    return { card, valEl };
  };

  const statBestWpm = makeStatCard('BEST WPM', '—', 'var(--blue)');
  const statRaces = makeStatCard('RACES COMPLETED', '0', 'var(--ink)');
  const statWins = makeStatCard('RACE WINS', '0', 'var(--orange)');
  const statAccount = makeStatCard('PROFILE TYPE', 'Guest', '#c084fc');

  statsGrid.appendChild(statBestWpm.card);
  statsGrid.appendChild(statRaces.card);
  statsGrid.appendChild(statWins.card);
  statsGrid.appendChild(statAccount.card);

  // Recent Races Table / Empty State
  const recentCard = el('div', {
    style: {
      background: CARD_BG,
      border: '1px solid rgba(168, 85, 247, 0.25)',
      borderRadius: '14px',
      padding: '18px 20px',
      display: 'flex',
      flexDirection: 'column',
      gap: '10px',
    },
  });

  const recentHeader = el('div', {
    style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' },
  }, [
    el('span', {
      textContent: 'RECENT RACES',
      style: { fontFamily: FONT_ORBITRON, fontSize: '13px', fontWeight: '700', letterSpacing: '1.5px', color: 'var(--ink)' },
    }),
    el('button', {
      textContent: 'Sign In / Save Account Stats',
      style: {
        background: 'none',
        border: 'none',
        color: '#c084fc',
        fontFamily: FONT_ORBITRON,
        fontSize: '11px',
        fontWeight: '700',
        cursor: 'pointer',
        textDecoration: 'underline',
      },
      onclick: () => onOpenAuth && onOpenAuth(),
    }),
  ]);

  const recentListEl = el('div', {
    style: { display: 'flex', flexDirection: 'column', gap: '8px' },
  });

  recentCard.appendChild(recentHeader);
  recentCard.appendChild(recentListEl);

  progressSection.appendChild(statsHeader);
  progressSection.appendChild(statsGrid);
  progressSection.appendChild(recentCard);
  bodyContainer.appendChild(progressSection);

  const syncCarDisplay = () => {
    const activeCar = CAR_SUMMARY_LIST.find(c => c.id === selectedCarId) || CAR_SUMMARY_LIST[0];
    const activeHex = typeof selectedPaintHex === 'number' ? selectedPaintHex : activeCar.defaultColor;
    const cssHex = `#${activeHex.toString(16).padStart(6, '0')}`;
    showcaseCard.style.setProperty('--pit-accent', cssHex);
  };
  syncCarDisplay();

  // -------------------------------------------------------------------------
  // 5. Compact Footer
  // -------------------------------------------------------------------------
  const footer = el('footer', {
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
    const accountRaces = user?.stats?.races ?? 0;
    const accountWins = user?.stats?.wins ?? 0;
    const accountBestWpm = user?.stats?.bestWpm ?? 0;

    const localBestWpm = recentRaces.reduce((m, r) => Math.max(m, Math.round(r.wpm || 0)), 0);
    const localWins = recentRaces.filter(r => r.rank === 1).length;

    const bestWpm = user ? accountBestWpm : localBestWpm;
    const totalRaces = user ? Math.max(accountRaces, recentRaces.length) : recentRaces.length;
    const totalWins = user ? Math.max(accountWins, localWins) : localWins;

    statBestWpm.valEl.textContent = bestWpm > 0 ? `${bestWpm}` : '—';
    statRaces.valEl.textContent = `${totalRaces}`;
    statWins.valEl.textContent = `${totalWins}`;
    statAccount.valEl.textContent = user ? 'Account' : 'Guest';

    recentListEl.innerHTML = '';
    if (!recentRaces || recentRaces.length === 0) {
      recentListEl.appendChild(
        el('div', {
          textContent:
            'No completed races recorded yet — click Quick Match or Solo Practice above to log your speed and placement.',
          style: {
            padding: '14px',
            borderRadius: '10px',
            background: 'rgba(6, 11, 25, 0.55)',
            border: '1px dashed rgba(148, 163, 184, 0.25)',
            color: 'var(--muted)',
            fontFamily: FONT_MONO,
            fontSize: '18px',
            lineHeight: '1.7',
          },
        })
      );
      return;
    }

    recentRaces.slice(0, 5).forEach(r => {
      const row = el('div', {
        style: {
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '8px',
          padding: '10px 12px',
          borderRadius: '10px',
          background: 'rgba(6, 11, 25, 0.6)',
          border: '1px solid rgba(56, 189, 248, 0.14)',
          fontFamily: FONT_MONO,
          fontSize: '12px',
        },
      }, [
        el('span', {
          textContent: `#${r.rank || '?'}  ${r.mode === 'ONLINE' ? 'Quick Match' : 'Solo'} • ${r.carName || 'Race Car'}`,
          style: { color: 'var(--ink)', fontWeight: '700' },
        }),
        el('span', {
          className: 'ttd-stat-value',
          textContent: `${Math.round(r.wpm || 0)} WPM • ${Math.round(r.accuracy || 100)}% Acc • ${r.finishTimeSec ? `${Number(r.finishTimeSec).toFixed(1)}s` : '—'}`,
          style: { color: 'var(--blue)' },
        }),
      ]);
      recentListEl.appendChild(row);
    });
  };

  return {
    el: overlay,
    onlineBadgeEl,
    profilePillEl,
    signOutBtnEl,
    previewCanvas,
    updateProgress,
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
