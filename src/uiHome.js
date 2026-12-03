import { CAR_SUMMARY_LIST, PAINT_PALETTE } from '../shared/raceConfig.js';
import { FONT_DISPLAY as FONT_ORBITRON, FONT_STAT, FONT_MONO, COLOR_PANEL } from './theme.js';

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
      color: var(--muted);
      font-family: ${FONT_ORBITRON};
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 1.5px;
      text-decoration: none;
      cursor: pointer;
      transition: color 0.15s ease;
    }
    .ttd-nav-link:hover { color: var(--blue); }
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
    .ttd-mini-track { position:relative; z-index:1; flex:none; align-self:center; width:min(100%,clamp(292px,72%,var(--track-max-width))); aspect-ratio:2.5 / 1; margin:auto 0; }
    .ttd-mini-track svg { display:block; width:100%; height:100%; overflow:visible; }
    .ttd-track-glow { fill:none; stroke:var(--orange); stroke-width:28; opacity:.22; filter:blur(5px); }
    .ttd-track-curb { fill:none; stroke:var(--ink); stroke-width:22; stroke-linecap:round; stroke-linejoin:round; }
    .ttd-track-curb-stripe { fill:none; stroke:#ef4444; stroke-width:22; stroke-dasharray:9 8; }
    .ttd-track-road { fill:none; stroke:#35445e; stroke-width:15; stroke-linecap:round; stroke-linejoin:round; }
    .ttd-track-center { fill:none; stroke:var(--ink); stroke-width:1.4; stroke-dasharray:5 7; opacity:.48; }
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
    .ttd-showcase-card { position:relative; height:400px; border-radius:16px; border:1px solid var(--edge); background:radial-gradient(circle at 50% 55%,color-mix(in srgb,var(--blue) 14%,transparent),rgba(168,85,247,.1) 48%,color-mix(in srgb,var(--bg) 88%,transparent)); box-shadow:0 20px 50px rgba(0,0,0,.45),0 0 28px color-mix(in srgb,var(--blue) 12%,transparent); display:flex; flex-direction:column; padding:12px 16px; }
    .ttd-showcase-top { display:flex; justify-content:space-between; align-items:center; gap:8px; font:700 10px ${FONT_MONO}; letter-spacing:1.2px; }
    .ttd-showcase-stage { position:relative; flex:1; min-height:280px; }
    .ttd-showcase-stage canvas { width:100%; height:100%; display:block; }
    .ttd-showcase-bottom { display:flex; justify-content:space-between; align-items:center; gap:10px; padding-top:8px; border-top:1px solid rgba(255,255,255,.08); }
    .ttd-garage-cta {
      color:#07101e; background:linear-gradient(135deg,#67e8f9,var(--blue)); border:0; cursor:pointer;
      font-family:${FONT_ORBITRON}; font-weight:900; clip-path:polygon(12px 0,calc(100% - 10px) 0,100% 10px,calc(100% - 12px) 100%,0 100%);
      box-shadow:0 0 18px rgba(56,189,248,.24); transition:filter .18s ease,transform .18s ease;
    }
    .ttd-garage-cta:hover { filter:brightness(1.1); transform:translateY(-2px); }
    @media (max-width:960px) { .ttd-mode-grid { grid-template-columns:1fr 1fr; grid-template-rows:auto; } }
    @media (max-width:760px) {
      .ttd-mode-grid { grid-template-columns:1fr; grid-template-rows:none; }
      .ttd-mode-card.ttd-mode-card-quick { grid-row:auto; min-height:0; }
      .ttd-mode-card { padding:22px 20px; }
      .ttd-showcase-card { height:260px; }
      .ttd-showcase-stage { min-height:175px; }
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
        background: 'linear-gradient(135deg, #ffffff 20%, var(--blue) 70%, #a855f7 100%)',
        WebkitBackgroundClip: 'text',
        WebkitTextFillColor: 'transparent',
      },
    }),
  ]);

  const scrollToSection = (targetEl) => {
    if (targetEl && typeof targetEl.getBoundingClientRect === 'function') {
      const top = overlay.scrollTop + targetEl.getBoundingClientRect().top - overlay.getBoundingClientRect().top - navbar.getBoundingClientRect().height - 12;
      overlay.scrollTo({ top, behavior: 'smooth' });
    }
  };

  let heroSection;
  let progressSection;
  let showcaseSection;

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
      id: 'btn-nav-typing-test',
      textContent: 'TYPING TEST',
      className: 'ttd-nav-link',
      style: { background: 'none', border: 'none', padding: '4px 0' },
      onclick: () => onOpenTypingTest && onOpenTypingTest(),
    }),
    el('button', {
      id: 'btn-nav-garage',
      textContent: 'GARAGE',
      className: 'ttd-nav-link',
      style: { background: 'none', border: 'none', padding: '4px 0' },
      onclick: () => scrollToSection(showcaseSection),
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
      color: 'var(--blue)',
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
      color: 'var(--ink)',
      fontFamily: FONT_MONO,
      cursor: 'pointer',
      boxShadow: '0 0 12px rgba(168, 85, 247, 0.18)',
    },
    onclick: () => onOpenAuth && onOpenAuth(),
  });

  const signOutBtnEl = el('button', {
    textContent: 'SIGN OUT',
    style: {
      display: 'none',
      padding: '7px 11px',
      borderRadius: '999px',
      background: 'rgba(13, 22, 44, 0.9)',
      border: '1px solid rgba(248, 113, 113, 0.4)',
      fontSize: '10px',
      fontWeight: '700',
      color: '#fecaca',
      fontFamily: FONT_MONO,
      cursor: 'pointer',
    },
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
  // 2. Hero Section ΓÇö Quick Match First + Live 3D Car Visual Showcase
  // -------------------------------------------------------------------------
  heroSection = el('section', { id: 'hero-section', className: 'ttd-mode-section' });
  const modeIntro = el('div', { className: 'ttd-mode-intro' }, [
    el('div', { textContent: 'TYPE TO DRIVE • RACE MODES', style: { alignSelf: 'flex-start', padding: '5px 12px', borderRadius: '999px', background: 'rgba(56, 189, 248, 0.12)', border: '1px solid rgba(56, 189, 248, 0.38)', color: 'var(--blue)', fontFamily: FONT_MONO, fontSize: '11px', fontWeight: '700', letterSpacing: '1.5px' } }),
    el('h1', { textContent: 'CHOOSE YOUR RACE MODE', style: { fontFamily: FONT_ORBITRON, fontSize: 'clamp(32px, 4.6vw, 54px)', fontWeight: '900', lineHeight: '1.08', letterSpacing: '2px', margin: '0', color: 'var(--ink)' } }),
    el('p', { textContent: 'Pick a mode and race a randomly assigned track. Clean typing streaks fire Nitro Boosts—typos cost you speed.', style: { fontFamily: FONT_MONO, fontSize: '18px', lineHeight: '1.7', color: 'var(--muted)', margin: '0', maxWidth: '620px' } }),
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
    for (const className of ['ttd-track-glow', 'ttd-track-curb', 'ttd-track-curb-stripe', 'ttd-track-road', 'ttd-track-center']) {
      svg.appendChild(svgEl('path', { d, class: className }));
    }

    const grid = svgEl('g', { class: 'ttd-track-grid' });
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 6; col++) {
        grid.appendChild(svgEl('rect', {
          x: 218 + col * 6, y: 3 + row * 6, width: 6, height: 6,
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
  const showcaseCarTitleEl = el('div', { textContent: CAR_SUMMARY_LIST[0].name, style: { fontFamily: FONT_ORBITRON, fontSize: '15px', fontWeight: '700', color: 'var(--ink)' } });
  const showcaseCarCategoryEl = el('div', { textContent: CAR_SUMMARY_LIST[0].category, style: { fontFamily: FONT_MONO, fontSize: '11px', color: 'var(--muted)' } });
  const trackNames = { nightcity: 'NIGHT CITY', forest: 'REDWOOD', alpine: 'ALPINE PASS' };
  const trackNameEl = el('span', { textContent: `TRACK: ${trackNames[selectedMapId] || 'RANDOMIZED'}`, style: { color: '#c084fc' } });
  showcaseSection.appendChild(el('div', { className: 'ttd-showcase-card' }, [
    el('div', { className: 'ttd-showcase-top' }, [el('span', { textContent: 'LIVE 3D PREVIEW', style: { color: 'var(--blue)' } }), trackNameEl]),
    el('div', { className: 'ttd-showcase-stage' }, [previewCanvas]),
    el('div', { className: 'ttd-showcase-bottom' }, [el('div', {}, [showcaseCarTitleEl, showcaseCarCategoryEl]), el('button', { id: 'btn-hero-open-garage', textContent: '🎨 CUSTOMIZE CAR', className: 'ttd-garage-cta', style: { fontSize: '11px', letterSpacing: '1px', padding: '10px 20px' }, onclick: () => onOpenGarage && onOpenGarage() })]),
  ]));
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

  const statBestWpm = makeStatCard('BEST WPM', 'ΓÇö', 'var(--blue)');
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
      color: 'var(--muted)',
    },
  }, [
    el('span', { textContent: 'Type To Drive ΓÇó Multiplayer 3D Typing Racer' }),
    el('button', {
      textContent: 'Back to Top & Race Γåæ',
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
          textContent: `#${r.rank || '?'}  ${r.mode === 'ONLINE' ? 'Quick Match' : 'Solo'} ΓÇó ${r.carName || 'Race Car'}`,
          style: { color: 'var(--ink)', fontWeight: '700' },
        }),
        el('span', {
          className: 'ttd-stat-value',
          textContent: `${Math.round(r.wpm || 0)} WPM ΓÇó ${Math.round(r.accuracy || 100)}% Acc ΓÇó ${r.finishTimeSec ? `${Number(r.finishTimeSec).toFixed(1)}s` : 'ΓÇö'}`,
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
        trackNameEl.textContent = `TRACK: ${trackNames[mapId] || 'RANDOMIZED'}`;
      }
    },
  };
}
