import { CAR_SUMMARY_LIST, PAINT_PALETTE } from '../shared/raceConfig.js';
import { FONT_DISPLAY as FONT_ORBITRON, FONT_MONO, COLOR_PANEL } from './theme.js';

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

function injectGarageStyles() {
  if (typeof document === 'undefined' || document.getElementById('ttd-garage-styles')) return;
  const style = document.createElement('style');
  style.id = 'ttd-garage-styles';
  style.textContent = `
    #garage-overlay {
      scrollbar-width: thin;
      scrollbar-color: rgba(56, 189, 248, 0.35) rgba(6, 11, 25, 0.6);
    }
    .ttd-showroom-layout {
      width: 100%;
      max-width: 1200px;
      margin: 0 auto;
      padding: 26px 24px 56px;
      display: grid;
      grid-template-columns: minmax(320px, 430px) minmax(0, 1fr);
      gap: 28px;
      align-items: start;
    }
    .ttd-showroom-sticky {
      position: sticky;
      top: 84px;
    }
    .ttd-showroom-cars-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 14px;
    }
    @media (max-width: 980px) {
      .ttd-showroom-layout {
        grid-template-columns: 1fr;
      }
      .ttd-showroom-sticky {
        position: static;
      }
      .ttd-showroom-cars-grid {
        grid-template-columns: repeat(3, minmax(0, 1fr));
      }
    }
    @media (max-width: 640px) {
      .ttd-showroom-layout {
        padding: 16px 14px 44px;
        gap: 20px;
      }
      .ttd-showroom-cars-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
  `;
  document.head.appendChild(style);
}

/**
 * Dedicated Garage & Live 3D Showroom Page.
 * Lets the player browse all 12 cars, customize paint colors, and inspect
 * their customized car rotating live in the 3D Showroom turntable.
 */
export function buildGarageOverlay({
  initialCarId,
  initialPaintHex,
  onSelectCar,
  onBackHome,
  onRaceNow,
}) {
  injectGarageStyles();

  let selectedCarId = initialCarId || CAR_SUMMARY_LIST[0].id;
  let selectedPaintHex = initialPaintHex ?? CAR_SUMMARY_LIST[0].defaultColor;

  const overlay = el('div', {
    id: 'garage-overlay',
    style: {
      position: 'absolute',
      inset: '0',
      background:
        'radial-gradient(ellipse at 25% 15%, rgba(21, 35, 72, 0.94) 0%, rgba(6, 11, 25, 0.98) 55%, rgba(4, 7, 17, 1) 100%)',
      display: 'none',
      flexDirection: 'column',
      overflowY: 'auto',
      overflowX: 'hidden',
      pointerEvents: 'auto',
      zIndex: '120',
    },
  });

  // -------------------------------------------------------------------------
  // Sticky Top Header
  // -------------------------------------------------------------------------
  const header = el('header', {
    style: {
      position: 'sticky',
      top: '0',
      zIndex: '20',
      width: '100%',
      background: 'rgba(6, 11, 25, 0.88)',
      backdropFilter: 'blur(14px)',
      borderBottom: '1px solid rgba(56, 189, 248, 0.18)',
    },
  });

  const headerInner = el('div', {
    style: {
      maxWidth: '1200px',
      margin: '0 auto',
      padding: '14px 24px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: '14px',
      flexWrap: 'wrap',
    },
  });

  const backBtn = el('button', {
    id: 'btn-garage-back-home',
    textContent: '← BACK TO HOME',
    className: 'ttd-secondary-btn',
    style: {
      fontSize: '12px',
      letterSpacing: '1.5px',
      padding: '10px 18px',
      borderRadius: '10px',
    },
    onclick: () => onBackHome && onBackHome(),
  });

  const titleGroup = el('div', {
    style: { display: 'flex', alignItems: 'center', gap: '12px' },
  }, [
    el('span', {
      textContent: 'GARAGE & SHOWROOM',
      style: {
        fontFamily: FONT_ORBITRON,
        fontSize: '18px',
        fontWeight: '900',
        letterSpacing: '2px',
        color: 'var(--ink)',
      },
    }),
    el('span', {
      textContent: 'ALL ' + CAR_SUMMARY_LIST.length + ' CARS FREE',
      style: {
        padding: '4px 10px',
        borderRadius: '999px',
        background: 'rgba(16, 185, 129, 0.15)',
        border: '1px solid rgba(16, 185, 129, 0.4)',
        color: 'var(--green)',
        fontFamily: FONT_MONO,
        fontSize: '10px',
        fontWeight: '700',
      },
    }),
  ]);

  const raceNowBtn = el('button', {
    textContent: '⚡ SAVE & RACE',
    className: 'ttd-orange-btn',
    style: {
      fontSize: '12px',
      letterSpacing: '1.5px',
      padding: '10px 20px',
      borderRadius: '10px',
    },
    onclick: () => {
      if (onRaceNow) onRaceNow();
      else if (onBackHome) onBackHome();
    },
  });

  headerInner.appendChild(backBtn);
  headerInner.appendChild(titleGroup);
  headerInner.appendChild(raceNowBtn);
  header.appendChild(headerInner);
  overlay.appendChild(header);

  // -------------------------------------------------------------------------
  // Main Two-Column Showroom + Car Grid Layout
  // -------------------------------------------------------------------------
  const layout = el('main', { className: 'ttd-showroom-layout' });

  // LEFT COLUMN: Live 3D Showroom & Paint Customizer
  const showroomCol = el('aside', { className: 'ttd-showroom-sticky' });

  const showroomCard = el('div', {
    style: {
      borderRadius: '20px',
      border: '1px solid rgba(56, 189, 248, 0.32)',
      background:
        'radial-gradient(circle at 50% 45%, rgba(56, 189, 248, 0.16) 0%, rgba(168, 85, 247, 0.10) 48%, rgba(6, 11, 25, 0.92) 100%)',
      boxShadow: '0 24px 55px rgba(0,0,0,0.55), 0 0 32px rgba(56, 189, 248, 0.14)',
      padding: '18px 20px',
      display: 'flex',
      flexDirection: 'column',
      gap: '16px',
    },
  });

  const showroomTop = el('div', {
    style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  }, [
    el('span', {
      textContent: 'SHOWROOM PREVIEW',
      style: {
        fontFamily: FONT_MONO,
        fontSize: '11px',
        fontWeight: '700',
        letterSpacing: '1.5px',
        color: 'var(--blue)',
      },
    }),
    el('span', {
      textContent: 'EQUIPPED',
      style: {
        padding: '3px 9px',
        borderRadius: '999px',
        background: 'rgba(56, 189, 248, 0.18)',
        border: '1px solid rgba(56, 189, 248, 0.45)',
        color: 'var(--blue)',
        fontFamily: FONT_MONO,
        fontSize: '10px',
        fontWeight: '700',
      },
    }),
  ]);

  const showroomStage = el('div', { className: 'ttd-scene-stage' });
  const showroomImage = el('img', {
    className: 'ttd-scene-preview', alt: '', decoding: 'async', fetchPriority: 'high'
  });
  showroomStage.appendChild(showroomImage);

  const carInfoRow = el('div', {
    className: 'ttd-showroom-info',
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'baseline',
      paddingTop: '12px',
      borderTop: '1px solid rgba(255,255,255,0.08)',
    },
  });

  const showroomCarTitleEl = el('div', {
    textContent: CAR_SUMMARY_LIST[0].name,
    style: { fontFamily: FONT_ORBITRON, fontSize: '20px', fontWeight: '900', color: 'var(--ink)' },
  });

  const showroomCarCategoryEl = el('div', {
    textContent: CAR_SUMMARY_LIST[0].category,
    style: { fontFamily: FONT_MONO, fontSize: '12px', color: 'var(--muted)' },
  });

  carInfoRow.appendChild(showroomCarTitleEl);
  carInfoRow.appendChild(showroomCarCategoryEl);

  // Paint Customizer
  const paintPanel = el('div', {
    className: 'ttd-garage-paint',
    style: {
      background: 'rgba(8, 14, 30, 0.72)',
      border: '1px solid rgba(255, 255, 255, 0.08)',
      borderRadius: '14px',
      padding: '14px 16px',
      display: 'flex',
      flexDirection: 'column',
      gap: '10px',
    },
  });

  const paintHeader = el('div', {
    style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  });
  paintHeader.appendChild(el('span', {
    textContent: 'CUSTOM PAINT FINISH',
    style: { fontFamily: FONT_MONO, fontSize: '10px', fontWeight: '700', letterSpacing: '1.5px', color: 'var(--muted)' },
  }));
  const paintNameEl = el('span', {
    textContent: PAINT_PALETTE[0].name,
    style: { fontFamily: FONT_MONO, fontSize: '11px', fontWeight: '700', color: 'var(--ink)' },
  });
  paintHeader.appendChild(paintNameEl);

  const paintSwatchesRow = el('div', {
    style: { display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' },
  });

  const swatchEls = [];
  const carCardEls = [];
  const closestPaint = hex => {
    const distance = color => [16, 8, 0].reduce((sum, shift) =>
      sum + (((color >> shift) & 255) - ((hex >> shift) & 255)) ** 2, 0);
    return PAINT_PALETTE.reduce((best, p) => distance(p.hex) < distance(best.hex) ? p : best);
  };
  const sceneUrl = (id, paint) => import.meta.env.BASE_URL + 'showroom-scenes/' + id + '--' + paint.name.toLowerCase() + '.webp?v=5';
  // Pick each tile's finish once when the garage opens.
  const tilePaints = new Map(CAR_SUMMARY_LIST.map(car => [
    car.id, PAINT_PALETTE[Math.floor(Math.random() * PAINT_PALETTE.length)]
  ]));
  showroomImage.onerror = () => { showroomImage.classList.add('is-unavailable'); };
  showroomImage.onload = () => { showroomImage.classList.remove('is-unavailable'); };

  const syncGarageSelection = () => {
    const activeCar = CAR_SUMMARY_LIST.find(c => c.id === selectedCarId) || CAR_SUMMARY_LIST[0];
    paintPanel.style.display = activeCar.fixedAppearance ? 'none' : '';
    showroomCarTitleEl.textContent = activeCar.name;
    showroomCarCategoryEl.textContent = activeCar.category;

    const activePaint = PAINT_PALETTE.find(p => p.hex === selectedPaintHex) || closestPaint(selectedPaintHex);
    tilePaints.set(selectedCarId, activePaint);
    paintNameEl.textContent = activePaint.name;
    const previewUrl = sceneUrl(activeCar.id, activePaint);
    showroomImage.alt = activeCar.name + ' showroom in ' + activePaint.name;
    if (showroomImage.getAttribute('src') !== previewUrl) {
      showroomImage.classList.remove('is-unavailable');
      showroomImage.src = previewUrl;
    }

    carCardEls.forEach(item => {
      const active = item.id === selectedCarId;
      const tilePaint = tilePaints.get(item.id);
      const tileUrl = sceneUrl(item.id, tilePaint);
      if (item.thumbImg.getAttribute('src') !== tileUrl) item.thumbImg.src = tileUrl;
      item.thumbImg.alt = item.name + ' in ' + tilePaint.name;
      item.card.setAttribute('aria-pressed', String(active));
      item.card.style.border = active ? '2px solid var(--blue)' : '1px solid rgba(255, 255, 255, 0.1)';
      item.card.style.background = active ? 'rgba(20, 36, 70, 0.94)' : CARD_BG;
      item.card.style.boxShadow = active ? '0 0 22px rgba(56, 189, 248, 0.25)' : 'none';
      item.badge.textContent = active ? 'EQUIPPED' : 'SELECT';
      item.badge.style.background = active ? 'var(--blue)' : 'rgba(255, 255, 255, 0.08)';
      item.badge.style.color = active ? '#020617' : 'var(--muted)';
    });

    swatchEls.forEach(item => {
      const active = item.hex === activePaint.hex;
      item.el.setAttribute('aria-pressed', String(active));
      item.el.style.transform = active ? 'scale(1.18)' : 'scale(1.0)';
      item.el.style.boxShadow = active ? '0 0 0 2px #ffffff, 0 0 14px rgba(56,189,248,0.7)' : 'none';
    });
  };

  PAINT_PALETTE.forEach(p => {
    const colorCss = `#${p.hex.toString(16).padStart(6, '0')}`;
    const sw = el('button', {
      title: p.name, ariaLabel: p.name + ' paint',
      style: {
        width: '28px',
        height: '28px',
        borderRadius: '50%',
        border: '1px solid rgba(255,255,255,0.45)',
        background: colorCss,
        cursor: 'pointer',
        transition: 'transform 0.14s ease, box-shadow 0.14s ease',
      },
      onclick: (e) => {
        e.stopPropagation();
        selectedPaintHex = p.hex;
        syncGarageSelection();
        if (onSelectCar) onSelectCar(selectedCarId, selectedPaintHex);
      },
    });
    paintSwatchesRow.appendChild(sw);
    swatchEls.push({ hex: p.hex, el: sw });
  });

  paintPanel.appendChild(paintHeader);
  paintPanel.appendChild(paintSwatchesRow);

  showroomCard.appendChild(showroomTop);
  showroomCard.appendChild(showroomStage);
  showroomCard.appendChild(carInfoRow);
  showroomCol.appendChild(showroomCard);

  // RIGHT COLUMN: All 12 Cars Grid
  const carsCol = el('section', {
    style: { display: 'flex', flexDirection: 'column', gap: '14px' },
  });

  carsCol.appendChild(el('div', {
    style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: '8px' },
  }, [
    el('h2', {
      textContent: 'SELECT YOUR VEHICLE',
      style: { fontFamily: FONT_ORBITRON, fontSize: '18px', fontWeight: '900', letterSpacing: '2px', margin: '0', color: 'var(--ink)' },
    }),
    el('span', {
      textContent: 'Scroll to browse · Select a vehicle',
      style: { fontFamily: FONT_MONO, fontSize: '11px', color: 'var(--muted)' },
    }),
  ]));

  const carsGrid = el('div', { className: 'ttd-showroom-cars-grid', tabIndex: 0, ariaLabel: 'Vehicle carousel' });
  const scrollCars = direction => carsGrid.scrollBy({
    left: direction * Math.max(220, carsGrid.clientWidth * 0.72),
    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
  });
  const controls = el('div', { className: 'ttd-carousel-controls' }, [
    el('button', { className: 'ttd-secondary-btn', textContent: '‹', title: 'Scroll vehicles left', ariaLabel: 'Scroll vehicles left', onclick: () => scrollCars(-1) }),
    el('button', { className: 'ttd-secondary-btn', textContent: '›', title: 'Scroll vehicles right', ariaLabel: 'Scroll vehicles right', onclick: () => scrollCars(1) })
  ]);
  carsCol.firstElementChild.appendChild(controls);

  CAR_SUMMARY_LIST.forEach(car => {
    const colorCss = `#${car.defaultColor.toString(16).padStart(6, '0')}`;
    const badge = el('span', {
      textContent: 'SELECT',
      style: {
        fontSize: '9px',
        fontFamily: FONT_MONO,
        fontWeight: '700',
        padding: '3px 8px',
        borderRadius: '999px',
      },
    });

    const thumbImg = el('img', {
      className: 'ttd-scene-thumb', alt: car.name, loading: 'lazy', decoding: 'async'
    });
    const thumbBox = el('div', { className: 'ttd-scene-thumb-box' }, [thumbImg]);

    const card = el('button', {
      className: 'ttd-scene-car-card',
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
        selectedPaintHex = tilePaints.get(car.id).hex;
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
          style: { fontFamily: FONT_ORBITRON, fontSize: '12px', fontWeight: '700', color: 'var(--ink)' },
        }),
        el('div', {
          textContent: car.category,
          style: { fontFamily: FONT_MONO, fontSize: '10px', color: 'var(--muted)', marginTop: '3px' },
        }),
      ]),
    ]);

    carsGrid.appendChild(card);
    carCardEls.push({ id: car.id, name: car.name, card, badge, thumbImg });
  });

  carsCol.appendChild(carsGrid);
  const credits = el('details', { className: 'ttd-garage-credits' }, [el('summary', { textContent: 'Model credits' })]);
  credits.appendChild(el('p', {
    style: { fontSize: '12px', color: 'var(--muted)', lineHeight: '1.6' }
  }, [
    'Model credits · ',
    el('a', {href:'https://sketchfab.com/3d-models/porsche-911-turbo-s-992-b364d1710bc24c76ac0c613fbbaea8f0', textContent:'Porsche 911 Turbo S 992', target:'_blank', rel:'noopener noreferrer'}),
    ' by S.K. · ',
    el('a', {href:'https://sketchfab.com/3d-models/2058-quadra-turbo-r-v-tech-1ebbb37384914dd3bac92b63e1643199', textContent:'2058 Quadra Turbo-R V-Tech', target:'_blank', rel:'noopener noreferrer'}),
    ' by Garage K · ',
    el('a', {href:'https://creativecommons.org/licenses/by/4.0/', textContent:'CC BY 4.0', target:'_blank', rel:'noopener noreferrer'}),
    ' · Scaled and centered for the game.'
  ]));


  carsCol.appendChild(credits);
  layout.appendChild(paintPanel);
  layout.appendChild(showroomCol);
  layout.appendChild(carsCol);
  overlay.appendChild(layout);

  syncGarageSelection();

  // Kept for UI controller compatibility. Garage artwork comes from showroom scenes.
  const setCarThumbnails = () => {};

  const setSelectedCar = (carId, paintHex) => {
    if (carId) selectedCarId = carId;
    if (paintHex !== undefined) selectedPaintHex = paintHex;
    syncGarageSelection();
  };

  return {
    el: overlay,
    showroomCanvas: null,
    setCarThumbnails,
    setSelectedCar,
  };
}
