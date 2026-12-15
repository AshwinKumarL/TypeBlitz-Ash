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
      textContent: 'ALL 12 CARS FREE',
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
      textContent: 'LIVE 3D SHOWROOM',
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

  const showroomStage = el('div', {
    style: {
      position: 'relative',
      width: '100%',
      height: '270px',
      background: `linear-gradient(0deg, rgba(4, 10, 19, .55), transparent 40%), url("${new URL('./assets/home-garage-bay.webp', import.meta.url).href}") center / cover no-repeat #0b1725`,
      borderRadius: '9px',
      overflow: 'hidden',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
    },
  });

  const showroomCanvas = el('canvas', {
    id: 'garage-showroom-canvas',
    style: {
      width: '100%',
      height: '100%',
      display: 'block',
    },
  });
  showroomStage.appendChild(showroomCanvas);

  const carInfoRow = el('div', {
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

  const syncGarageSelection = () => {
    const activeCar = CAR_SUMMARY_LIST.find(c => c.id === selectedCarId) || CAR_SUMMARY_LIST[0];
    showroomCarTitleEl.textContent = activeCar.name;
    showroomCarCategoryEl.textContent = activeCar.category;

    const activePaint = PAINT_PALETTE.find(p => p.hex === selectedPaintHex);
    paintNameEl.textContent = activePaint ? activePaint.name : 'Custom Finish';

    carCardEls.forEach(item => {
      const active = item.id === selectedCarId;
      item.card.style.border = active ? '2px solid var(--blue)' : '1px solid rgba(255, 255, 255, 0.1)';
      item.card.style.background = active ? 'rgba(20, 36, 70, 0.94)' : CARD_BG;
      item.card.style.boxShadow = active ? '0 0 22px rgba(56, 189, 248, 0.25)' : 'none';
      item.badge.textContent = active ? 'EQUIPPED' : 'SELECT';
      item.badge.style.background = active ? 'var(--blue)' : 'rgba(255, 255, 255, 0.08)';
      item.badge.style.color = active ? '#020617' : 'var(--muted)';
    });

    swatchEls.forEach(item => {
      const active = item.hex === selectedPaintHex;
      item.el.style.transform = active ? 'scale(1.18)' : 'scale(1.0)';
      item.el.style.boxShadow = active ? '0 0 0 2px #ffffff, 0 0 14px rgba(56,189,248,0.7)' : 'none';
    });
  };

  PAINT_PALETTE.forEach(p => {
    const colorCss = `#${p.hex.toString(16).padStart(6, '0')}`;
    const sw = el('button', {
      title: p.name,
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
  showroomCard.appendChild(paintPanel);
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
      textContent: 'Click any car or paint to preview live in the showroom',
      style: { fontFamily: FONT_MONO, fontSize: '11px', color: 'var(--muted)' },
    }),
  ]));

  const carsGrid = el('div', { className: 'ttd-showroom-cars-grid' });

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

    const thumbBox = el('div', {
      style: {
        width: '100%',
        height: '100px',
        borderRadius: '10px',
        background: 'radial-gradient(circle at 50% 60%, rgba(56, 189, 248, 0.12) 0%, rgba(6, 11, 25, 0.55) 85%)',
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
          style: { fontFamily: FONT_ORBITRON, fontSize: '12px', fontWeight: '700', color: 'var(--ink)' },
        }),
        el('div', {
          textContent: car.category,
          style: { fontFamily: FONT_MONO, fontSize: '10px', color: 'var(--muted)', marginTop: '3px' },
        }),
      ]),
    ]);

    carsGrid.appendChild(card);
    carCardEls.push({ id: car.id, card, badge, thumbImg });
  });

  carsCol.appendChild(carsGrid);

  layout.appendChild(showroomCol);
  layout.appendChild(carsCol);
  overlay.appendChild(layout);

  syncGarageSelection();

  const setCarThumbnails = (thumbsMap) => {
    if (!thumbsMap || typeof thumbsMap.get !== 'function') return;
    carCardEls.forEach(item => {
      const url = thumbsMap.get(item.id);
      if (url && item.thumbImg) {
        item.thumbImg.src = url;
        item.thumbImg.style.display = 'block';
      }
    });
  };

  const setSelectedCar = (carId, paintHex) => {
    if (carId) selectedCarId = carId;
    if (paintHex !== undefined) selectedPaintHex = paintHex;
    syncGarageSelection();
  };

  return {
    el: overlay,
    showroomCanvas,
    setCarThumbnails,
    setSelectedCar,
  };
}
