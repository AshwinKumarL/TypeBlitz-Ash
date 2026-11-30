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
  onOpenAuth,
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
  let garageSection;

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
      textContent: 'GARAGE',
      className: 'ttd-nav-link',
      style: { background: 'none', border: 'none', padding: '4px 0' },
      onclick: () => scrollToSection(garageSection),
    }),
  ]);

  const navRight = el('div', {
    style: { display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' },
  });

  const onlineBadgeEl = el('div', {
    textContent: '🟢 1 Online',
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
    textContent: '👤 Guest (Switch / Account)',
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
  // 2. Hero Section — Quick Match First + Live 3D Car Visual Showcase
  // -------------------------------------------------------------------------
  heroSection = el('section', { id: 'hero-section', className: 'ttd-hero-grid' });

  const heroLeft = el('div', {
    style: { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '18px' },
  });

  const eyebrow = el('div', {
    textContent: 'ONLINE TYPING RACING GAME',
    style: {
      padding: '5px 12px',
      borderRadius: '999px',
      background: 'rgba(56, 189, 248, 0.12)',
      border: '1px solid rgba(56, 189, 248, 0.38)',
      color: '#38bdf8',
      fontFamily: FONT_MONO,
      fontSize: '11px',
      fontWeight: '800',
      letterSpacing: '1.5px',
    },
  });

  const heroHeading = el('h1', {
    textContent: 'TYPE FAST. RACE LIVE.',
    style: {
      fontFamily: FONT_ORBITRON,
      fontSize: 'clamp(32px, 4.6vw, 54px)',
      fontWeight: '900',
      lineHeight: '1.08',
      letterSpacing: '2px',
      margin: '0',
      color: '#f8fafc',
      textShadow: '0 0 32px rgba(56, 189, 248, 0.25)',
    },
  });

  const heroDesc = el('p', {
    textContent:
      'Jump straight into a 4-lane highway sprint on a randomized track. Clean typing streaks fire multi-level Nitro Boosts—typos dip your speed.',
    style: {
      fontFamily: FONT_MONO,
      fontSize: '14px',
      lineHeight: '1.6',
      color: '#cbd5e1',
      margin: '0',
      maxWidth: '520px',
    },
  });

  const ctaRow = el('div', {
    style: {
      display: 'flex',
      gap: '12px',
      alignItems: 'center',
      flexWrap: 'wrap',
      width: '100%',
      marginTop: '4px',
    },
  });

  const quickMatchBtn = el('button', {
    textContent: '⚡ QUICK MATCH',
    className: 'ttd-orange-btn',
    style: {
      fontSize: '17px',
      letterSpacing: '2px',
      padding: '16px 34px',
    },
    onclick: () => onQuickMatch && onQuickMatch(),
  });

  const soloBtn = el('button', {
    textContent: 'SOLO PRACTICE',
    className: 'ttd-secondary-btn',
    style: {
      fontSize: '13px',
      letterSpacing: '1.5px',
      padding: '16px 24px',
    },
    onclick: () => onPlaySolo && onPlaySolo(),
  });

  ctaRow.appendChild(quickMatchBtn);
  ctaRow.appendChild(soloBtn);

  const heroMetaRow = el('div', {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: '14px',
      flexWrap: 'wrap',
      fontSize: '12px',
      fontFamily: FONT_MONO,
      color: '#94a3b8',
    },
  });

  const heroCarSummaryEl = el('span', {
    textContent: `Equipped: ${CAR_SUMMARY_LIST[0].name}`,
    style: { color: '#e2e8f0', fontWeight: '700' },
  });

  const openGarageLink = el('button', {
    textContent: 'Customize in Garage ↓',
    style: {
      background: 'none',
      border: 'none',
      padding: '0',
      color: '#38bdf8',
      fontFamily: FONT_MONO,
      fontSize: '12px',
      fontWeight: '700',
      cursor: 'pointer',
      textDecoration: 'underline',
    },
    onclick: () => scrollToSection(garageSection),
  });

  heroMetaRow.appendChild(heroCarSummaryEl);
  heroMetaRow.appendChild(el('span', { textContent: '•' }));
  heroMetaRow.appendChild(openGarageLink);

  // Track / Map Selection Grid
  const trackSelectContainer = el('div', {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: '8px',
      marginTop: '8px',
      width: '100%',
    },
  });

  const trackHeaderRow = el('div', {
    style: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      fontSize: '11px',
      fontFamily: FONT_ORBITRON,
      fontWeight: '800',
      letterSpacing: '1.5px',
      color: '#94a3b8',
    },
    textContent: 'SELECT ACTIVE TRACK',
  });

  const trackCardsRow = el('div', {
    style: {
      display: 'grid',
      gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
      gap: '10px',
      width: '100%',
    },
  });

  const TRACK_OPTIONS = [
    {
      id: 'nightcity',
      name: 'Night City',
      tag: 'NEW MAP',
      icon: '🌆',
      sub: 'Expressway & Skyline',
      badgeColor: '#38bdf8',
    },
    {
      id: 'forest',
      name: 'Redwood',
      tag: 'NEW MAP',
      icon: '🌲',
      sub: 'Rainy Forest Canopy',
      badgeColor: '#34d399',
    },
    {
      id: 'alpine',
      name: 'Alpine Pass',
      tag: 'CLASSIC',
      icon: '🏔️',
      sub: 'Sunny Mountain Pass',
      badgeColor: '#94a3b8',
    },
  ];

  const trackButtonEls = [];

  const updateTrackButtonStyles = () => {
    trackButtonEls.forEach(({ id, buttonEl }) => {
      const isSelected = id === selectedMapId;
      buttonEl.style.borderColor = isSelected ? '#38bdf8' : 'rgba(148, 163, 184, 0.22)';
      buttonEl.style.background = isSelected
        ? 'linear-gradient(135deg, rgba(14, 165, 233, 0.28) 0%, rgba(30, 41, 59, 0.95) 100%)'
        : 'rgba(15, 23, 42, 0.72)';
      buttonEl.style.boxShadow = isSelected
        ? '0 0 16px rgba(56, 189, 248, 0.38), 0 0 0 1px #38bdf8 inset'
        : 'none';
      buttonEl.style.transform = isSelected ? 'scale(1.02)' : 'scale(1.0)';
    });
  };

  TRACK_OPTIONS.forEach((track) => {
    const isSelected = track.id === selectedMapId;
    const btn = el('button', {
      style: {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-start',
        padding: '10px 12px',
        borderRadius: '10px',
        border: '1px solid ' + (isSelected ? '#38bdf8' : 'rgba(148, 163, 184, 0.22)'),
        background: isSelected
          ? 'linear-gradient(135deg, rgba(14, 165, 233, 0.28) 0%, rgba(30, 41, 59, 0.95) 100%)'
          : 'rgba(15, 23, 42, 0.72)',
        boxShadow: isSelected ? '0 0 16px rgba(56, 189, 248, 0.38), 0 0 0 1px #38bdf8 inset' : 'none',
        cursor: 'pointer',
        textAlign: 'left',
        transition: 'all 0.15s ease',
        userSelect: 'none',
      },
      onclick: () => {
        selectedMapId = track.id;
        updateTrackButtonStyles();
        if (onSelectMap) onSelectMap(track.id);
      },
    });

    const topRow = el('div', {
      style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' },
    });
    const iconName = el('span', {
      style: {
        fontFamily: FONT_ORBITRON,
        fontSize: '12px',
        fontWeight: '800',
        color: '#f8fafc',
        letterSpacing: '0.5px',
      },
      textContent: `${track.icon} ${track.name}`,
    });
    const badge = el('span', {
      style: {
        fontSize: '9px',
        fontFamily: FONT_MONO,
        color: track.badgeColor,
        background: 'rgba(255,255,255,0.06)',
        padding: '2px 5px',
        borderRadius: '4px',
        fontWeight: '700',
      },
      textContent: track.tag,
    });
    topRow.appendChild(iconName);
    topRow.appendChild(badge);

    const sub = el('span', {
      style: {
        fontSize: '11px',
        fontFamily: FONT_MONO,
        color: '#94a3b8',
        marginTop: '3px',
      },
      textContent: track.sub,
    });

    btn.appendChild(topRow);
    btn.appendChild(sub);
    trackCardsRow.appendChild(btn);

    trackButtonEls.push({ id: track.id, buttonEl: btn });
  });

  trackSelectContainer.appendChild(trackHeaderRow);
  trackSelectContainer.appendChild(trackCardsRow);

  heroLeft.appendChild(eyebrow);
  heroLeft.appendChild(heroHeading);
  heroLeft.appendChild(heroDesc);
  heroLeft.appendChild(ctaRow);
  heroLeft.appendChild(trackSelectContainer);
  heroLeft.appendChild(heroMetaRow);

  // Right Column: Crisp 3D Turntable Showcase Card for Player's Equipped Car
  const heroRight = el('div', {
    style: {
      position: 'relative',
      height: '320px',
      borderRadius: '18px',
      border: '1px solid rgba(56, 189, 248, 0.35)',
      background:
        'radial-gradient(circle at 50% 55%, rgba(56, 189, 248, 0.14) 0%, rgba(168, 85, 247, 0.10) 48%, rgba(6, 11, 25, 0.88) 100%)',
      boxShadow: '0 20px 50px rgba(0,0,0,0.5), 0 0 28px rgba(56, 189, 248, 0.14)',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      padding: '16px 18px',
      overflow: 'hidden',
    },
  });

  const previewStage = el('div', {
    style: {
      position: 'relative',
      flex: '1',
      width: '100%',
      minHeight: '210px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
    },
  });

  const previewCanvas = el('canvas', {
    id: 'hero-preview-canvas',
    style: {
      width: '100%',
      height: '100%',
      display: 'block',
    },
  });
  previewStage.appendChild(previewCanvas);

  const showcaseTop = el('div', {
    style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  }, [
    el('span', {
      textContent: 'LIVE 3D PREVIEW',
      style: {
        fontFamily: FONT_MONO,
        fontSize: '10px',
        fontWeight: '800',
        letterSpacing: '1.5px',
        color: '#38bdf8',
      },
    }),
    el('span', {
      textContent: 'RANDOMIZED TRACK',
      style: {
        fontFamily: FONT_MONO,
        fontSize: '10px',
        fontWeight: '800',
        letterSpacing: '1px',
        color: '#c084fc',
      },
    }),
  ]);

  const showcaseBottom = el('div', {
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingTop: '8px',
      borderTop: '1px solid rgba(255,255,255,0.08)',
    },
  });

  const showcaseCarTitleEl = el('div', {
    textContent: CAR_SUMMARY_LIST[0].name,
    style: { fontFamily: FONT_ORBITRON, fontSize: '15px', fontWeight: '800', color: '#f8fafc' },
  });
  const showcaseCarCategoryEl = el('div', {
    textContent: CAR_SUMMARY_LIST[0].category,
    style: { fontFamily: FONT_MONO, fontSize: '11px', color: '#94a3b8' },
  });

  showcaseBottom.appendChild(showcaseCarTitleEl);
  showcaseBottom.appendChild(showcaseCarCategoryEl);

  heroRight.appendChild(showcaseTop);
  heroRight.appendChild(previewStage);
  heroRight.appendChild(showcaseBottom);

  heroSection.appendChild(heroLeft);
  heroSection.appendChild(heroRight);
  bodyContainer.appendChild(heroSection);

  // -------------------------------------------------------------------------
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

  const statBestWpm = makeStatCard('BEST WPM', '—', '#38bdf8');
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

  // -------------------------------------------------------------------------
  // 4. Garage Section — Free Vehicle & Paint Selection
  // -------------------------------------------------------------------------
  garageSection = el('section', {
    id: 'garage-section',
    style: { display: 'flex', flexDirection: 'column', gap: '16px' },
  });

  const garageHeaderRow = el('div', {
    style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' },
  });

  const garageTitleGroup = el('div', { style: { display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' } }, [
    el('h2', {
      textContent: 'GARAGE',
      style: { fontFamily: FONT_ORBITRON, fontSize: '20px', fontWeight: '900', letterSpacing: '2px', margin: '0', color: '#f8fafc' },
    }),
    el('span', {
      textContent: 'ALL 12 CARS FREE',
      style: {
        padding: '4px 10px',
        borderRadius: '999px',
        background: 'rgba(16, 185, 129, 0.15)',
        border: '1px solid rgba(16, 185, 129, 0.4)',
        color: '#34d399',
        fontFamily: FONT_MONO,
        fontSize: '10px',
        fontWeight: '800',
      },
    }),
  ]);

  const paintRow = el('div', {
    style: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' },
  });
  paintRow.appendChild(el('span', {
    textContent: 'PAINT:',
    style: { fontFamily: FONT_MONO, fontSize: '11px', fontWeight: '700', color: '#94a3b8' },
  }));

  const swatchEls = [];
  const carCardEls = [];

  const syncGarageSelection = () => {
    const activeCar = CAR_SUMMARY_LIST.find(c => c.id === selectedCarId) || CAR_SUMMARY_LIST[0];
    heroCarSummaryEl.textContent = `Equipped: ${activeCar.name}`;
    showcaseCarTitleEl.textContent = activeCar.name;
    showcaseCarCategoryEl.textContent = activeCar.category;

    carCardEls.forEach(item => {
      const active = item.id === selectedCarId;
      item.card.style.border = active ? '2px solid #38bdf8' : '1px solid rgba(255, 255, 255, 0.1)';
      item.card.style.background = active ? 'rgba(20, 36, 70, 0.92)' : CARD_BG;
      item.card.style.boxShadow = active ? '0 0 22px rgba(56, 189, 248, 0.25)' : 'none';
      item.badge.textContent = active ? 'EQUIPPED' : 'SELECT';
      item.badge.style.background = active ? '#38bdf8' : 'rgba(255, 255, 255, 0.08)';
      item.badge.style.color = active ? '#020617' : '#94a3b8';
    });

    swatchEls.forEach(item => {
      const active = item.hex === selectedPaintHex;
      item.el.style.transform = active ? 'scale(1.22)' : 'scale(1.0)';
      item.el.style.boxShadow = active ? '0 0 0 2px #ffffff, 0 0 12px rgba(56,189,248,0.6)' : 'none';
    });
  };

  PAINT_PALETTE.forEach(p => {
    const colorCss = `#${p.hex.toString(16).padStart(6, '0')}`;
    const sw = el('button', {
      title: p.name,
      style: {
        width: '22px',
        height: '22px',
        borderRadius: '50%',
        border: '1px solid rgba(255,255,255,0.4)',
        background: colorCss,
        cursor: 'pointer',
        transition: 'transform 0.12s ease',
      },
      onclick: (e) => {
        e.stopPropagation();
        selectedPaintHex = p.hex;
        syncGarageSelection();
        if (onSelectCar) onSelectCar(selectedCarId, selectedPaintHex);
      },
    });
    paintRow.appendChild(sw);
    swatchEls.push({ hex: p.hex, el: sw });
  });

  garageHeaderRow.appendChild(garageTitleGroup);
  garageHeaderRow.appendChild(paintRow);

  const garageGrid = el('div', { className: 'ttd-garage-grid' });

  CAR_SUMMARY_LIST.forEach(car => {
    const colorCss = `#${car.defaultColor.toString(16).padStart(6, '0')}`;
    const badge = el('span', {
      textContent: 'SELECT',
      style: {
        fontSize: '9px',
        fontFamily: FONT_MONO,
        fontWeight: '800',
        padding: '3px 8px',
        borderRadius: '999px',
      },
    });

    const thumbBox = el('div', {
      style: {
        width: '100%',
        height: '96px',
        borderRadius: '10px',
        background: 'radial-gradient(circle at 50% 60%, rgba(56, 189, 248, 0.1) 0%, rgba(6, 11, 25, 0.5) 85%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      },
    });

    const thumbImg = el('img', {
      alt: car.name,
      style: {
        width: '100%',
        height: '100%',
        objectFit: 'contain',
        display: 'none',
      },
    });
    thumbBox.appendChild(thumbImg);

    const card = el('button', {
      style: {
        textAlign: 'left',
        borderRadius: '14px',
        padding: '12px',
        cursor: 'pointer',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: '8px',
        transition: 'border-color 0.15s ease, transform 0.12s ease',
      },
      onclick: (e) => {
        e.stopPropagation();
        selectedCarId = car.id;
        selectedPaintHex = car.defaultColor;
        syncGarageSelection();
        if (onSelectCar) onSelectCar(selectedCarId, selectedPaintHex);
      },
    }, [
      el('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' } }, [
        el('span', {
          style: {
            width: '12px',
            height: '12px',
            borderRadius: '50%',
            background: colorCss,
            border: '1px solid rgba(255,255,255,0.4)',
          },
        }),
        badge,
      ]),
      thumbBox,
      el('div', {}, [
        el('div', {
          textContent: car.name,
          style: { fontFamily: FONT_ORBITRON, fontSize: '12px', fontWeight: '800', color: '#f8fafc' },
        }),
        el('div', {
          textContent: car.category,
          style: { fontFamily: FONT_MONO, fontSize: '10px', color: '#94a3b8', marginTop: '3px' },
        }),
      ]),
    ]);

    garageGrid.appendChild(card);
    carCardEls.push({ id: car.id, card, badge, thumbImg });
  });

  syncGarageSelection();
  garageSection.appendChild(garageHeaderRow);
  garageSection.appendChild(garageGrid);
  bodyContainer.appendChild(garageSection);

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
    el('span', { textContent: 'Type To Drive • Multiplayer 3D Typing Racer' }),
    el('button', {
      textContent: 'Back to Top & Race ↑',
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
          textContent: `#${r.rank || '?'}  ${r.mode === 'ONLINE' ? 'Quick Match' : 'Solo'} • ${r.carName || 'Race Car'}`,
          style: { color: '#f8fafc', fontWeight: '700' },
        }),
        el('span', {
          textContent: `${Math.round(r.wpm || 0)} WPM • ${Math.round(r.accuracy || 100)}% Acc • ${r.finishTimeSec ? `${Number(r.finishTimeSec).toFixed(1)}s` : '—'}`,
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
    setCarThumbnails: (thumbsMap) => {
      if (!thumbsMap) return;
      carCardEls.forEach(item => {
        const src = thumbsMap instanceof Map ? thumbsMap.get(item.id) : thumbsMap[item.id];
        if (src && item.thumbImg) {
          item.thumbImg.src = src;
          item.thumbImg.style.display = 'block';
        }
      });
    },
    setCarSelection: (carId, paintHex) => {
      if (carId) selectedCarId = carId;
      if (typeof paintHex === 'number') selectedPaintHex = paintHex;
      syncGarageSelection();
    },
    setSelectedMap: (mapId) => {
      if (mapId) {
        selectedMapId = mapId;
        updateTrackButtonStyles();
      }
    },
  };
}
