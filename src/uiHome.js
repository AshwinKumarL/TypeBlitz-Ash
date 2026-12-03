import { CAR_SUMMARY_LIST, PAINT_PALETTE } from '../shared/raceConfig.js';

const FONT_ORBITRON = "'Orbitron', -apple-system, sans-serif";
const FONT_MONO = "'JetBrains Mono', monospace";

const NAVY_BG =
  'linear-gradient(180deg, rgba(6, 11, 25, 0.72) 0%, rgba(7, 13, 30, 0.88) 48%, rgba(5, 9, 22, 0.98) 100%)';
const CARD_BG = 'rgba(13, 22, 44, 0.82)';
const ORANGE_GRAD = 'linear-gradient(135deg, #fb923c 0%, #f97316 55%, #ea580c 100%)';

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
    .ttd-nav-inner {
      max-width: 1120px;
      margin: 0 auto;
      padding: 14px 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 14px;
      flex-wrap: wrap;
    }
    .ttd-nav-links {
      display: flex;
      align-items: center;
      gap: 18px;
    }
    .ttd-nav-link {
      color: #94a3b8;
      font-family: ${FONT_ORBITRON};
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 1.5px;
      text-decoration: none;
      cursor: pointer;
      transition: color 0.15s ease;
    }
    .ttd-nav-link:hover { color: #38bdf8; }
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
      color: #e2e8f0;
      border: 1px solid rgba(56, 189, 248, 0.35);
      border-radius: 12px;
      font-family: ${FONT_ORBITRON};
      font-weight: 800;
      cursor: pointer;
      transition: border-color 0.15s ease, background 0.15s ease, transform 0.15s ease;
    }
    .ttd-secondary-btn:hover {
      border-color: #38bdf8;
      background: rgba(23, 37, 68, 0.95);
      transform: translateY(-1px);
    }
    .ttd-mode-section { display:flex; flex-direction:column; gap:18px; }
    .ttd-mode-intro { display:flex; flex-direction:column; gap:12px; }
    .ttd-mode-grid { display:grid; grid-template-columns:1.18fr 1fr; grid-template-rows:repeat(2,minmax(0,1fr)); gap:12px; }
    .ttd-mode-card {
      --panel:#0b1428; --stripe-gap:12px;
      position:relative; min-height:170px; padding:26px 30px; display:flex; flex-direction:column;
      align-items:flex-start; text-align:left; color:#f8fafc; background:#0b1428;
      border:1px solid #263b5c; border-left:4px solid var(--c,#38bdf8);
      clip-path:polygon(0 0,calc(100% - 18px) 0,100% 18px,100% 100%,0 100%);
      cursor:pointer; overflow:hidden; transition:transform .18s ease,border-color .18s ease,background .18s ease;
    }
    .ttd-mode-card::after { content:''; position:absolute; inset:0; pointer-events:none; opacity:.11; background:repeating-linear-gradient(135deg,transparent 0 18px,#fff 18px 20px,transparent 20px 38px); }
    .ttd-mode-card:hover { transform:translateY(-3px); background:#101e38; }
    .ttd-mode-card:focus-visible { outline:2px solid var(--c,#38bdf8); outline-offset:3px; }
    .ttd-mode-mark { position:relative; z-index:1; display:flex; align-items:center; gap:12px; margin-bottom:28px; }
    .ttd-mode-number { display:inline-flex; align-items:center; justify-content:center; width:48px; height:34px; color:#07101e; background:var(--c,#38bdf8); font:900 18px ${FONT_ORBITRON}; clip-path:polygon(6px 0,100% 0,calc(100% - 6px) 100%,0 100%); }
    .ttd-mode-lights { display:flex; gap:5px; }
    .ttd-mode-lights i { width:9px; height:9px; border-radius:50%; background:#26354d; }
    .ttd-mode-lights i:first-child,.ttd-mode-lights i:nth-child(2) { background:var(--c,#38bdf8); box-shadow:0 0 8px var(--c,#38bdf8); }
    .ttd-mode-card-quick { --c:#ff7a1a; --stripe-ink:#06101f; --stripe-opacity:12%; --stripe-gap:12px; --stripe-speed:1.2s; --track-max-width:255px; }
    .ttd-mode-card-solo { --c:#2fa8ff; --stripe-ink:#fff; --stripe-opacity:9%; --stripe-gap:12px; --stripe-speed:1.2s; }
    .ttd-mode-card-endless { --c:#19c37d; --stripe-ink:#fff; --stripe-opacity:9%; --stripe-gap:12px; --stripe-speed:1.2s; }
    .ttd-mode-title { position:relative; z-index:1; font:900 17px ${FONT_ORBITRON}; letter-spacing:1px; }
    .ttd-mode-description { position:relative; z-index:1; margin-top:8px; color:#94a3b8; font:12px/1.6 ${FONT_MONO}; max-width:440px; }
    .ttd-mode-live { position:relative; z-index:1; margin:0 0 14px 4px; color:#fb923c; font:800 11px ${FONT_MONO}; letter-spacing:1px; }
    .ttd-mode-live i { display:inline-block; width:7px; height:7px; margin-right:5px; border-radius:50%; background:#fb923c; animation:ttd-live-pulse 1.8s infinite; }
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
    .tag { margin-left:auto; font:700 .62rem ${FONT_MONO}; letter-spacing:.1em; padding:3px 8px; border:1px solid currentColor; opacity:.85; white-space:nowrap; }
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
    .ttd-mode-card-endless .cta { background:conic-gradient(from var(--a),color-mix(in srgb,var(--c) 22%,transparent) 0 55%,var(--c) 100%); animation:ttd-lap 3.2s linear infinite; }
    @property --a { syntax:'<angle>'; inherits:false; initial-value:0deg; }
    @keyframes ttd-lap { to { --a:360deg; } }
    .inf { display:inline-block; font-size:1.5rem; line-height:1; animation:ttd-spin 9s linear infinite; }
    @keyframes ttd-spin { to { transform:rotate(360deg); } }
    .ttd-mini-track { position:relative; z-index:1; flex:1; align-self:center; width:55%; max-width:var(--track-max-width); max-height:102px; aspect-ratio:2.5 / 1; margin:auto; overflow:hidden; }
    .ttd-mini-track::before { content:''; position:absolute; inset:5px 4%; border:8px solid #704526; border-radius:999px; }
    .ttd-mini-track::after { content:''; position:absolute; inset:9px calc(4% + 4px); border:1px dashed rgba(23,32,51,.82); border-radius:999px; }
    .ttd-track-start { position:absolute; z-index:2; left:54%; top:0; width:2%; height:24%; transform:translateX(-50%); background:repeating-linear-gradient(180deg,#f8fafc 0 8px,#172033 8px 16px); }
    .ttd-track-dot { position:absolute; left:50%; top:50%; width:8px; height:8px; border-radius:50%; background:var(--dot-color); box-shadow:0 0 7px var(--dot-color); offset-path:inset(9px calc(4% + 4px) round 999px); offset-rotate:0deg; animation:ttd-track-race var(--dot-speed) linear infinite; }
    .ttd-track-dot:nth-child(2) { width:10px; height:10px; --dot-color:#ff7a1a; --dot-speed:3.8s; }
    .ttd-track-dot:nth-child(3) { --dot-color:#2fa8ff; --dot-speed:4.2s; animation-delay:-1.3s; }
    .ttd-track-dot:nth-child(4) { --dot-color:#19c37d; --dot-speed:4.8s; animation-delay:-2.7s; }
    .ttd-track-dot:nth-child(5) { --dot-color:#f8fafc; --dot-speed:5.3s; animation-delay:-3.4s; }
    @keyframes ttd-live-pulse { 50% { box-shadow:0 0 0 5px rgba(251,146,60,0); } }
    @keyframes ttd-track-race { to { offset-distance:100%; } }
    @media (prefers-reduced-motion:reduce) {
      .ttd-mode-live i,.streak,.inf,.ttd-track-dot,.ttd-mode-card-endless .cta,.ttd-mode-card:hover .cta::after,.cta:focus-visible::after,.ttd-mode-card:hover .cta-sheen,.cta:focus-visible .cta-sheen { animation:none !important; }
      .cta-sheen { opacity:0 !important; }
      .ttd-mode-card *,.ttd-mode-card *::before,.ttd-mode-card *::after { transition-duration:.01ms !important; }
    }
    .ttd-showcase-section { width:100%; margin:0; }
    .ttd-showcase-card { position:relative; height:400px; border-radius:16px; border:1px solid rgba(56,189,248,.3); background:radial-gradient(circle at 50% 55%,rgba(56,189,248,.14),rgba(168,85,247,.1) 48%,rgba(6,11,25,.88)); box-shadow:0 20px 50px rgba(0,0,0,.45),0 0 28px rgba(56,189,248,.12); display:flex; flex-direction:column; padding:12px 16px; }
    .ttd-showcase-top { display:flex; justify-content:space-between; align-items:center; gap:8px; font:800 10px ${FONT_MONO}; letter-spacing:1.2px; }
    .ttd-showcase-stage { position:relative; flex:1; min-height:280px; }
    .ttd-showcase-stage canvas { width:100%; height:100%; display:block; }
    .ttd-showcase-bottom { display:flex; justify-content:space-between; align-items:center; gap:10px; padding-top:8px; border-top:1px solid rgba(255,255,255,.08); }
    @media (max-width:960px) { .ttd-mode-grid { grid-template-columns:1fr 1fr; grid-template-rows:auto; } }
    @media (max-width:760px) {
      .ttd-mode-grid { grid-template-columns:1fr; grid-template-rows:none; }
      .ttd-mode-card.ttd-mode-card-quick { grid-row:auto; min-height:0; }
      .ttd-mode-card { padding:22px 20px; }
      .ttd-mini-track { width:min(70%,var(--track-max-width)); }
      .ttd-showcase-card { height:260px; }
      .ttd-showcase-stage { min-height:175px; }
    }
    @media (prefers-reduced-motion:reduce) {
      .ttd-track-dot:nth-child(2) { offset-distance:5%; }
      .ttd-track-dot:nth-child(3) { offset-distance:30%; }
      .ttd-track-dot:nth-child(4) { offset-distance:55%; }
      .ttd-track-dot:nth-child(5) { offset-distance:80%; }
    }
    @media (max-width: 960px) {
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
      .ttd-nav-inner { padding: 12px 16px; }
      .ttd-nav-links { gap: 12px; }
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
        top: 10px !important;
        padding: 8px 14px !important;
      }
      #hud-top-center > div:last-child {
        width: 130px !important;
      }
      #hud-top-right {
        top: 10px !important;
        right: 10px !important;
        gap: 6px !important;
      }
      #hud-bottom-right {
        bottom: 112px !important;
        right: 10px !important;
        padding: 8px 14px !important;
        min-width: 96px !important;
      }
      #typing-ribbon-wrapper {
        bottom: 12px !important;
        width: 94% !important;
      }
    }
    /* =====================================================================
       FIXES for the Type to Drive mode cards.
       ===================================================================== */
    .ttd-mode-card { border-left-color: var(--c, #38bdf8); }
    .ttd-mode-number { background: var(--c, #38bdf8); }
    .ttd-mode-lights i:first-child,
    .ttd-mode-lights i:nth-child(2) {
      background: var(--c, #38bdf8);
      box-shadow: 0 0 8px var(--c, #38bdf8);
    }
    .ttd-mode-card:hover {
      transform: translateY(-3px);
      border-color: color-mix(in srgb, var(--c, #38bdf8) 55%, #263b5c);
      border-left-color: var(--c, #38bdf8);
    }
    .ttd-mode-card:first-child { min-height: 170px; }
    .ttd-mode-card.ttd-mode-card-quick { grid-row: 1 / span 2; min-height: 520px; }
    @keyframes ttd-slide {
      to { background-position: calc(var(--stripe-gap) * 1.4142) 0; }
    }
    .cta:focus-visible { outline: none; }
    .ttd-mini-track {
      flex: none;
      max-height: none;
      align-self: center;
      margin: auto 0;
      width: min(55%, var(--track-max-width));
      aspect-ratio: 2.5 / 1;
    }
    @media (prefers-reduced-motion: reduce) {
      .ttd-track-dot:nth-child(2) { offset-distance: 5%; }
      .ttd-track-dot:nth-child(3) { offset-distance: 30%; }
      .ttd-track-dot:nth-child(4) { offset-distance: 55%; }
      .ttd-track-dot:nth-child(5) { offset-distance: 80%; }
    }
    @media (max-width: 760px) {
      .ttd-mode-grid { grid-template-columns: 1fr; grid-template-rows: none; }
      .ttd-mode-card.ttd-mode-card-quick { grid-row: auto; min-height: 0; }
      .ttd-mode-card { padding: 22px 20px; }
      .ttd-mini-track { width: min(70%, var(--track-max-width)); }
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
  onOpenAuth,
  onOpenGarage,
  onSelectCar,
  onSelectMap,
}) {
  injectResponsiveStyles();

  let selectedCarId = initialCarId || CAR_SUMMARY_LIST[0].id;
  let selectedPaintHex = initialPaintHex ?? CAR_SUMMARY_LIST[0].defaultColor;
  let selectedMapId = initialMapId || 'nightcity';

  const overlay = el('div', {
    id: 'menu-overlay',
    style: {
      position: 'absolute',
      inset: '0',
      background:
        'radial-gradient(ellipse at 25% 15%, rgba(21, 35, 72, 0.92) 0%, rgba(6, 11, 25, 0.96) 55%, rgba(4, 7, 17, 0.99) 100%)',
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
    style: {
      position: 'sticky',
      top: '0',
      zIndex: '20',
      width: '100%',
      background: 'rgba(6, 11, 25, 0.86)',
      backdropFilter: 'blur(14px)',
      borderBottom: '1px solid rgba(56, 189, 248, 0.16)',
    },
  });

  const navInner = el('div', { className: 'ttd-nav-inner' });

  const brandBox = el('div', {
    style: { display: 'flex', alignItems: 'center', gap: '10px' },
  }, [
    el('span', {
      textContent: 'TYPE TO DRIVE',
      style: {
        fontFamily: FONT_ORBITRON,
        fontSize: '18px',
        fontWeight: '900',
        letterSpacing: '2.5px',
        background: 'linear-gradient(135deg, #ffffff 20%, #38bdf8 70%, #a855f7 100%)',
        WebkitBackgroundClip: 'text',
        WebkitTextFillColor: 'transparent',
      },
    }),
  ]);

  const scrollToSection = (targetEl) => {
    if (targetEl && typeof targetEl.scrollIntoView === 'function') {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  let heroSection;
  let progressSection;

  const navLinks = el('nav', { className: 'ttd-nav-links' }, [
    el('button', {
      textContent: 'PLAY',
      className: 'ttd-nav-link',
      style: { background: 'none', border: 'none', padding: '4px 0' },
      onclick: () => scrollToSection(heroSection),
    }),
    el('button', {
      textContent: 'PROGRESS',
      className: 'ttd-nav-link',
      style: { background: 'none', border: 'none', padding: '4px 0' },
      onclick: () => scrollToSection(progressSection),
    }),
    el('button', {
      id: 'btn-nav-garage',
      textContent: 'GARAGE',
      className: 'ttd-nav-link',
      style: { background: 'none', border: 'none', padding: '4px 0' },
      onclick: () => onOpenGarage && onOpenGarage(),
    }),
  ]);

  const navRight = el('div', {
    style: { display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' },
  });

  const onlineBadgeEl = el('div', {
    textContent: '≡ƒƒó 1 Online',
    style: {
      padding: '7px 12px',
      borderRadius: '999px',
      background: 'rgba(13, 22, 44, 0.9)',
      border: '1px solid rgba(56, 189, 248, 0.3)',
      fontSize: '11px',
      fontWeight: '700',
      color: '#38bdf8',
      fontFamily: FONT_MONO,
    },
  });

  const profilePillEl = el('button', {
    textContent: '≡ƒæñ Guest (Switch / Account)',
    style: {
      padding: '7px 14px',
      borderRadius: '999px',
      background: 'rgba(13, 22, 44, 0.9)',
      border: '1px solid rgba(168, 85, 247, 0.45)',
      fontSize: '11px',
      fontWeight: '700',
      color: '#f8fafc',
      fontFamily: FONT_MONO,
      cursor: 'pointer',
      boxShadow: '0 0 12px rgba(168, 85, 247, 0.18)',
    },
    onclick: () => onOpenAuth && onOpenAuth(),
  });

  navRight.appendChild(onlineBadgeEl);
  navRight.appendChild(profilePillEl);

  navInner.appendChild(brandBox);
  navInner.appendChild(navLinks);
  navInner.appendChild(navRight);
  navbar.appendChild(navInner);
  overlay.appendChild(navbar);

  // Main scrollable body container
  const bodyContainer = el('main', { className: 'ttd-container' });

  // -------------------------------------------------------------------------
  // 2. Hero Section ΓÇö Quick Match First + Live 3D Car Visual Showcase
  // -------------------------------------------------------------------------
  heroSection = el('section', { id: 'hero-section', className: 'ttd-mode-section' });
  const modeIntro = el('div', { className: 'ttd-mode-intro' }, [
    el('div', { textContent: 'TYPE TO DRIVE • RACE MODES', style: { alignSelf: 'flex-start', padding: '5px 12px', borderRadius: '999px', background: 'rgba(56, 189, 248, 0.12)', border: '1px solid rgba(56, 189, 248, 0.38)', color: '#38bdf8', fontFamily: FONT_MONO, fontSize: '11px', fontWeight: '800', letterSpacing: '1.5px' } }),
    el('h1', { textContent: 'CHOOSE YOUR RACE MODE', style: { fontFamily: FONT_ORBITRON, fontSize: 'clamp(32px, 4.6vw, 54px)', fontWeight: '900', lineHeight: '1.08', letterSpacing: '2px', margin: '0', color: '#f8fafc' } }),
    el('p', { textContent: 'Pick a mode and race a randomly assigned track. Clean typing streaks fire Nitro Boosts—typos cost you speed.', style: { fontFamily: FONT_MONO, fontSize: '14px', lineHeight: '1.6', color: '#cbd5e1', margin: '0', maxWidth: '620px' } }),
  ]);
  const makeModeCard = ({ id, className, number, title, description, cta, color, icon, tag, action, quick = false }) => {
    const button = el('button', { type: 'button', className: 'cta', style: { '--c': color }, onclick: (event) => { event.stopPropagation(); action && action(); } }, [
      quick ? el('i', { className: 'streak', ariaHidden: 'true' }) : null,
      className.includes('solo') ? el('span', { className: 'fill', ariaHidden: 'true' }) : null,
      icon ? el('span', { className: className.includes('endless') ? 'inf' : 'ttd-cta-icon', textContent: icon, ariaHidden: 'true' }) : null,
      el('span', { textContent: cta }), tag || null,
      quick ? el('span', { className: 'lights', ariaHidden: 'true' }, [el('i'), el('i'), el('i')]) : null,
      el('span', { className: 'cta-sheen', ariaHidden: 'true' }), el('span', { textContent: '→', className: 'arrow', ariaHidden: 'true' }),
    ]);
    const children = [
      el('span', { className: 'ttd-mode-mark' }, [el('span', { className: 'ttd-mode-number', textContent: number }), el('span', { className: 'ttd-mode-lights', ariaHidden: 'true' }, [el('i'), el('i'), el('i')])]),
      el('span', { className: 'ttd-mode-title', textContent: title }),
      el('span', { className: 'ttd-mode-description', textContent: description }),
    ];
    if (quick) children.push(el('div', { className: 'ttd-mini-track', ariaHidden: 'true' }, [el('span', { className: 'ttd-track-start' }), el('span', { className: 'ttd-track-dot' }), el('span', { className: 'ttd-track-dot' }), el('span', { className: 'ttd-track-dot' }), el('span', { className: 'ttd-track-dot' })]), el('span', { className: 'ttd-mode-live' }, [el('i'), document.createTextNode('3 RACING NOW')]));
    children.push(el('span', { className: 'ttd-mode-cta-shell' }, [button]));
    return el('article', { id, className: `ttd-mode-card ${className}`, style: { '--c': color }, role: 'button', tabIndex: '0', onclick: () => action && action(), onkeydown: (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); action && action(); } } }, children);
  };
  const modeGrid = el('div', { className: 'ttd-mode-grid' }, [
    makeModeCard({ id: 'btn-quick-match', className: 'ttd-mode-card-quick', number: '01', title: 'QUICK MATCH', description: 'Race live opponents on a random track. Fastest typist takes the win.', cta: 'FIND A MATCH', color: '#ff7a1a', action: onQuickMatch, quick: true }),
    makeModeCard({ id: 'btn-solo-practice', className: 'ttd-mode-card-solo', number: '02', title: 'SOLO PRACTICE', description: 'Race the AI fleet with no pressure. Warm up your hands and chase a clean finish.', cta: 'START PRACTICE', color: '#2fa8ff', icon: '◷', tag: el('span', { className: 'tag', textContent: 'WARM UP' }), action: onPlaySolo }),
    makeModeCard({ id: 'btn-endless-mode', className: 'ttd-mode-card-endless', number: '03', title: 'ENDLESS', description: 'Keep typing through continuous passages. How long can you hold top speed?', cta: 'GO ENDLESS', color: '#19c37d', icon: '∞', tag: el('span', { className: 'tag', textContent: 'NO BEST YET' }), action: onPlayEndless }),
  ]);
  heroSection.appendChild(modeIntro);
  heroSection.appendChild(modeGrid);
  bodyContainer.appendChild(heroSection);

  const showcaseSection = el('section', { className: 'ttd-showcase-section' });
  const previewCanvas = el('canvas', { id: 'hero-preview-canvas' });
  const showcaseCarTitleEl = el('div', { textContent: CAR_SUMMARY_LIST[0].name, style: { fontFamily: FONT_ORBITRON, fontSize: '15px', fontWeight: '800', color: '#f8fafc' } });
  const showcaseCarCategoryEl = el('div', { textContent: CAR_SUMMARY_LIST[0].category, style: { fontFamily: FONT_MONO, fontSize: '11px', color: '#94a3b8' } });
  const heroCarSummaryEl = el('span', { textContent: `Equipped: ${CAR_SUMMARY_LIST[0].name}` });
  showcaseSection.appendChild(el('div', { className: 'ttd-showcase-card' }, [
    el('div', { className: 'ttd-showcase-top' }, [el('span', { textContent: 'LIVE 3D PREVIEW', style: { color: '#38bdf8' } }), el('span', { textContent: 'RANDOMIZED TRACK', style: { color: '#c084fc' } })]),
    el('div', { className: 'ttd-showcase-stage' }, [previewCanvas]),
    el('div', { className: 'ttd-showcase-bottom' }, [el('div', {}, [showcaseCarTitleEl, showcaseCarCategoryEl, heroCarSummaryEl]), el('button', { id: 'btn-hero-open-garage', textContent: '🎨 CUSTOMIZE CAR', className: 'ttd-secondary-btn', style: { fontSize: '11px', letterSpacing: '1px', padding: '8px 14px', borderRadius: '10px' }, onclick: () => onOpenGarage && onOpenGarage() })]),
  ]));
  bodyContainer.appendChild(showcaseSection);
  const updateTrackButtonStyles = () => {};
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
      style: { fontFamily: FONT_ORBITRON, fontSize: '20px', fontWeight: '900', letterSpacing: '2px', margin: '0', color: '#f8fafc' },
    }),
    el('span', {
      textContent: 'Live recorded career & recent session stats',
      style: { fontFamily: FONT_MONO, fontSize: '12px', color: '#94a3b8' },
    }),
  ]);

  const statsGrid = el('div', { className: 'ttd-stats-grid' });

  const makeStatCard = (label, value, accent) => {
    const valEl = el('div', {
      textContent: value,
      style: { fontFamily: FONT_ORBITRON, fontSize: '26px', fontWeight: '900', color: accent },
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
      el('div', { textContent: label, style: { fontFamily: FONT_MONO, fontSize: '11px', color: '#94a3b8', letterSpacing: '1px' } }),
      valEl,
    ]);
    return { card, valEl };
  };

  const statBestWpm = makeStatCard('BEST WPM', 'ΓÇö', '#38bdf8');
  const statRaces = makeStatCard('RACES COMPLETED', '0', '#f8fafc');
  const statWins = makeStatCard('RACE WINS', '0', '#fb923c');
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
      style: { fontFamily: FONT_ORBITRON, fontSize: '13px', fontWeight: '800', letterSpacing: '1.5px', color: '#e2e8f0' },
    }),
    el('button', {
      textContent: 'Sign In / Save Account Stats',
      style: {
        background: 'none',
        border: 'none',
        color: '#c084fc',
        fontFamily: FONT_MONO,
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
    heroCarSummaryEl.textContent = `Equipped: ${activeCar.name}`;
    showcaseCarTitleEl.textContent = activeCar.name;
    showcaseCarCategoryEl.textContent = activeCar.category;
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
      color: '#64748b',
    },
  }, [
    el('span', { textContent: 'Type To Drive ΓÇó Multiplayer 3D Typing Racer' }),
    el('button', {
      textContent: 'Back to Top & Race Γåæ',
      style: {
        background: 'none',
        border: 'none',
        color: '#fb923c',
        fontFamily: FONT_MONO,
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

    statBestWpm.valEl.textContent = bestWpm > 0 ? `${bestWpm}` : 'ΓÇö';
    statRaces.valEl.textContent = `${totalRaces}`;
    statWins.valEl.textContent = `${totalWins}`;
    statAccount.valEl.textContent = user ? 'Account' : 'Guest';

    recentListEl.innerHTML = '';
    if (!recentRaces || recentRaces.length === 0) {
      recentListEl.appendChild(
        el('div', {
          textContent:
            'No completed races recorded yet ΓÇö click Quick Match or Solo Practice above to log your speed and placement.',
          style: {
            padding: '14px',
            borderRadius: '10px',
            background: 'rgba(6, 11, 25, 0.55)',
            border: '1px dashed rgba(148, 163, 184, 0.25)',
            color: '#94a3b8',
            fontFamily: FONT_MONO,
            fontSize: '12px',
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
          textContent: `#${r.rank || '?'}  ${r.mode === 'ONLINE' ? 'Quick Match' : 'Solo'} ΓÇó ${r.carName || 'Race Car'}`,
          style: { color: '#f8fafc', fontWeight: '700' },
        }),
        el('span', {
          textContent: `${Math.round(r.wpm || 0)} WPM ΓÇó ${Math.round(r.accuracy || 100)}% Acc ΓÇó ${r.finishTimeSec ? `${Number(r.finishTimeSec).toFixed(1)}s` : 'ΓÇö'}`,
          style: { color: '#38bdf8' },
        }),
      ]);
      recentListEl.appendChild(row);
    });
  };

  return {
    el: overlay,
    onlineBadgeEl,
    profilePillEl,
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
        updateTrackButtonStyles();
      }
    },
  };
}
