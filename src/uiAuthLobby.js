import { CAR_SUMMARY_LIST, PAINT_PALETTE, FINISH_LINE_Z } from '../shared/raceConfig.js';
import { FONT_DISPLAY as FONT_ORBITRON, FONT_MONO, COLOR_BLUE as CYAN, COLOR_GREEN as EMERALD } from './theme.js';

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

function inputStyle() {
  return {
    width: '100%',
    padding: '11px 14px',
    borderRadius: '10px',
    border: '1px solid rgba(56, 189, 248, 0.3)',
    background: 'rgba(2, 6, 23, 0.75)',
    color: 'var(--ink)',
    fontFamily: FONT_MONO,
    fontSize: '18px',
    lineHeight: '1.7',
    outline: 'none',
    userSelect: 'text',
    WebkitUserSelect: 'text',
  };
}

/**
 * Builds the Welcome / Auth Gate overlay (Guest vs Email Account).
 */
export function buildAuthOverlay(callbacks) {
  let mode = 'guest'; // 'guest' | 'register' | 'login'

  const overlay = el('div', {
    id: 'auth-overlay',
    style: {
      position: 'absolute',
      inset: '0',
      background: 'radial-gradient(ellipse at center, rgba(15, 23, 42, 0.78) 0%, rgba(2, 6, 23, 0.96) 100%)',
      backdropFilter: 'blur(12px)',
      display: 'none',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      pointerEvents: 'auto',
      gap: '18px',
      zIndex: '120',
    },
  });

  const title = el('h1', {
    textContent: 'TYPEBLITZ',
    style: {
      fontSize: '48px',
      fontWeight: '900',
      letterSpacing: '5px',
      margin: '0',
      background: 'linear-gradient(135deg, #ffffff 25%, var(--blue) 70%, var(--green) 100%)',
      WebkitBackgroundClip: 'text',
      WebkitTextFillColor: 'transparent',
    },
  });

  const subtitle = el('div', {
    textContent: 'Enter Your Driver Name to Hit the Track',
    style: { fontSize: '18px', lineHeight: '1.7', color: 'var(--muted)', letterSpacing: '1px', fontFamily: FONT_MONO },
  });

  const card = el('div', {
    style: {
      width: '92%',
      maxWidth: '440px',
      background: 'rgba(15, 23, 42, 0.88)',
      border: '1px solid rgba(56, 189, 248, 0.3)',
      borderRadius: '18px',
      padding: '24px',
      display: 'flex',
      flexDirection: 'column',
      gap: '16px',
      boxShadow: '0 24px 60px rgba(0,0,0,0.65)',
    },
  });

  // Top mode tabs: Guest vs Email Account
  const tabRow = el('div', { style: { display: 'flex', gap: '8px' } });
  const guestTab = el('button', {
    textContent: 'CONTINUE AS GUEST',
    style: {
      flex: '1',
      padding: '10px',
      borderRadius: '10px',
      border: `1px solid ${CYAN}`,
      background: 'rgba(56, 189, 248, 0.2)',
      color: 'var(--ink)',
      fontFamily: FONT_ORBITRON,
      fontSize: '11px',
      fontWeight: '700',
      cursor: 'pointer',
    },
  });
  const accountTab = el('button', {
    textContent: 'EMAIL ACCOUNT',
    style: {
      flex: '1',
      padding: '10px',
      borderRadius: '10px',
      border: '1px solid rgba(255,255,255,0.14)',
      background: 'rgba(255,255,255,0.05)',
      color: 'var(--muted)',
      fontFamily: FONT_ORBITRON,
      fontSize: '11px',
      fontWeight: '700',
      cursor: 'pointer',
    },
  });
  tabRow.appendChild(guestTab);
  tabRow.appendChild(accountTab);

  // Guest Panel
  const guestPanel = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px' } });
  const guestNameInput = el('input', {
    type: 'text',
    placeholder: 'Display Name (e.g. SpeedTyper99)',
    maxLength: 18,
    style: inputStyle(),
  });
  const guestBtn = el('button', {
    textContent: 'RACE AS GUEST',
    style: {
      width: '100%',
      padding: '13px',
      borderRadius: '10px',
      border: 'none',
      background: 'linear-gradient(135deg, var(--orange) 0%, var(--orange) 55%, #ea580c 100%)',
      color: '#0b1120',
      fontFamily: FONT_ORBITRON,
      fontSize: '14px',
      fontWeight: '900',
      letterSpacing: '1.5px',
      cursor: 'pointer',
      boxShadow: '0 6px 20px rgba(249, 115, 22, 0.4)',
    },
  });
  guestPanel.appendChild(guestNameInput);
  guestPanel.appendChild(guestBtn);

  // Account Panel (Create Account / Sign In)
  const accountPanel = el('div', { style: { display: 'none', flexDirection: 'column', gap: '10px' } });
  const subToggleRow = el('div', { style: { display: 'flex', gap: '12px', justifyContent: 'center', fontSize: '11px' } });
  const regToggle = el('span', {
    textContent: 'Create Account',
    style: { color: EMERALD, fontWeight: '700', cursor: 'pointer', textDecoration: 'underline' },
  });
  const loginToggle = el('span', {
    textContent: 'Sign In',
    style: { color: 'var(--muted)', fontWeight: '700', cursor: 'pointer' },
  });
  subToggleRow.appendChild(regToggle);
  subToggleRow.appendChild(el('span', { textContent: '•', style: { color: 'var(--muted)' } }));
  subToggleRow.appendChild(loginToggle);

  const accNameInput = el('input', { type: 'text', placeholder: 'Display Name', maxLength: 18, style: inputStyle() });
  const accEmailInput = el('input', { type: 'email', placeholder: 'Email Address', style: inputStyle() });
  const accPassInput = el('input', { type: 'password', placeholder: 'Password (6+ chars)', style: inputStyle() });
  const accErrorEl = el('div', { style: { color: 'var(--danger)', fontSize: '12px', fontFamily: FONT_MONO, display: 'none' } });
  const accNoticeEl = el('div', { style: { color: 'var(--green)', fontSize: '12px', fontFamily: FONT_MONO, display: 'none' } });
  const accSubmitBtn = el('button', {
    textContent: 'CREATE ACCOUNT',
    style: {
      width: '100%',
      padding: '13px',
      borderRadius: '10px',
      border: 'none',
      background: 'linear-gradient(135deg, var(--green), #059669)',
      color: '#020617',
      fontFamily: FONT_ORBITRON,
      fontSize: '14px',
      fontWeight: '900',
      letterSpacing: '1.5px',
      cursor: 'pointer',
    },
  });

  accountPanel.appendChild(subToggleRow);
  accountPanel.appendChild(accNameInput);
  accountPanel.appendChild(accEmailInput);
  accountPanel.appendChild(accPassInput);
  accountPanel.appendChild(accErrorEl);
  accountPanel.appendChild(accNoticeEl);
  accountPanel.appendChild(accSubmitBtn);

  const syncTabs = () => {
    const isGuest = mode === 'guest';
    guestPanel.style.display = isGuest ? 'flex' : 'none';
    accountPanel.style.display = isGuest ? 'none' : 'flex';
    guestTab.style.borderColor = isGuest ? CYAN : 'rgba(255,255,255,0.14)';
    guestTab.style.background = isGuest ? 'rgba(56, 189, 248, 0.2)' : 'rgba(255,255,255,0.05)';
    guestTab.style.color = isGuest ? 'var(--ink)' : 'var(--muted)';

    accountTab.style.borderColor = !isGuest ? EMERALD : 'rgba(255,255,255,0.14)';
    accountTab.style.background = !isGuest ? 'rgba(16, 185, 129, 0.2)' : 'rgba(255,255,255,0.05)';
    accountTab.style.color = !isGuest ? 'var(--ink)' : 'var(--muted)';

    const isReg = mode === 'register';
    accNameInput.style.display = isReg ? 'block' : 'none';
    accSubmitBtn.textContent = isReg ? 'CREATE ACCOUNT' : 'SIGN IN';
    regToggle.style.color = isReg ? EMERALD : 'var(--muted)';
    regToggle.style.textDecoration = isReg ? 'underline' : 'none';
    loginToggle.style.color = !isReg ? EMERALD : 'var(--muted)';
    loginToggle.style.textDecoration = !isReg ? 'underline' : 'none';
    accErrorEl.style.display = 'none';
    accNoticeEl.style.display = 'none';
  };

  guestTab.onclick = () => { mode = 'guest'; syncTabs(); };
  accountTab.onclick = () => { mode = 'register'; syncTabs(); };
  regToggle.onclick = () => { mode = 'register'; syncTabs(); };
  loginToggle.onclick = () => { mode = 'login'; syncTabs(); };

  guestBtn.onclick = () => {
    const name = guestNameInput.value.trim() || 'Guest';
    callbacks.onGuestSubmit(name);
  };
  guestNameInput.onkeydown = (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') guestBtn.click();
  };

  [accNameInput, accEmailInput, accPassInput].forEach(inp => {
    inp.onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') accSubmitBtn.click();
    };
  });

  accSubmitBtn.onclick = async () => {
    accErrorEl.style.display = 'none';
    accNoticeEl.style.display = 'none';
    accSubmitBtn.disabled = true;
    try {
      const payload = {
        name: accNameInput.value.trim(),
        email: accEmailInput.value.trim(),
        password: accPassInput.value,
      };
      const res =
        mode === 'register'
          ? await callbacks.onRegister(payload)
          : await callbacks.onLogin(payload);

      if (res && res.requiresConfirmation) {
        mode = 'login';
        syncTabs();
        accNoticeEl.textContent =
          res.message || 'Check your email to confirm your account, then sign in.';
        accNoticeEl.style.display = 'block';
      } else if (res && res.error) {
        accErrorEl.textContent = res.error;
        accErrorEl.style.display = 'block';
      }
    } catch {
      accErrorEl.textContent = 'Request failed. Please check your connection and try again.';
      accErrorEl.style.display = 'block';
    } finally {
      accSubmitBtn.disabled = false;
    }
  };

  card.appendChild(tabRow);
  card.appendChild(guestPanel);
  card.appendChild(accountPanel);

  overlay.appendChild(title);
  overlay.appendChild(subtitle);
  overlay.appendChild(card);

  return {
    el: overlay,
    setAccountMode: () => { mode = 'login'; syncTabs(); },
    setInitialName: (n) => { if (n) guestNameInput.value = n; },
  };
}

/**
 * Builds the Home Screen Car & Paint Selector UI.
 */
export function buildCarSelectorUI(initialCarId, initialPaintHex, onSelectCar) {
  let selectedCarId = initialCarId || CAR_SUMMARY_LIST[0].id;
  let selectedPaintHex = initialPaintHex ?? CAR_SUMMARY_LIST[0].defaultColor;

  const wrapper = el('div', {
    style: {
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: '8px',
      width: '100%',
      maxWidth: '640px',
      background: 'rgba(15, 23, 42, 0.72)',
      border: '1px solid rgba(56, 189, 248, 0.25)',
      borderRadius: '14px',
      padding: '12px 16px',
      backdropFilter: 'blur(10px)',
    },
  });

  const topRow = el('div', {
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      width: '100%',
      gap: '10px',
      flexWrap: 'wrap',
    },
  });

  const label = el('div', {
    textContent: 'CHOOSE YOUR CAR & PAINT',
    style: { fontSize: '11px', fontWeight: '700', color: 'var(--muted)', letterSpacing: '1.5px' },
  });

  const swatchesRow = el('div', { style: { display: 'flex', gap: '6px', alignItems: 'center' } });
  const swatchEls = [];
  const carBtnEls = [];

  const syncSelection = () => {
    carBtnEls.forEach(item => {
      const active = item.id === selectedCarId;
      item.el.style.border = active ? `2px solid ${CYAN}` : '1px solid rgba(255,255,255,0.12)';
      item.el.style.background = active ? 'rgba(56, 189, 248, 0.22)' : 'rgba(30, 41, 59, 0.6)';
      item.el.style.color = active ? '#ffffff' : 'var(--ink)';
    });
    swatchEls.forEach(item => {
      const active = item.hex === selectedPaintHex;
      item.el.style.transform = active ? 'scale(1.22)' : 'scale(1.0)';
      item.el.style.boxShadow = active ? '0 0 0 2px #ffffff' : 'none';
    });
  };

  PAINT_PALETTE.forEach(p => {
    const colorCss = `#${p.hex.toString(16).padStart(6, '0')}`;
    const sw = el('button', {
      title: p.name,
      style: {
        width: '18px',
        height: '18px',
        borderRadius: '50%',
        border: '1px solid rgba(255,255,255,0.35)',
        background: colorCss,
        cursor: 'pointer',
        transition: 'transform 0.12s ease',
      },
      onclick: (e) => {
        e.stopPropagation();
        selectedPaintHex = p.hex;
        syncSelection();
        onSelectCar(selectedCarId, selectedPaintHex);
      },
    });
    swatchesRow.appendChild(sw);
    swatchEls.push({ hex: p.hex, el: sw });
  });

  topRow.appendChild(label);
  topRow.appendChild(swatchesRow);

  const carGrid = el('div', {
    style: {
      display: 'grid',
      gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
      gap: '6px',
      width: '100%',
    },
  });

  CAR_SUMMARY_LIST.forEach(car => {
    const btn = el('button', {
      textContent: car.name,
      style: {
        padding: '7px 6px',
        borderRadius: '8px',
        border: '1px solid rgba(255,255,255,0.12)',
        background: 'rgba(30, 41, 59, 0.6)',
        color: 'var(--ink)',
        fontFamily: FONT_ORBITRON,
        fontSize: '10px',
        fontWeight: '700',
        cursor: 'pointer',
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
      },
      onclick: (e) => {
        e.stopPropagation();
        selectedCarId = car.id;
        selectedPaintHex = car.defaultColor;
        syncSelection();
        onSelectCar(selectedCarId, selectedPaintHex);
      },
    });
    carGrid.appendChild(btn);
    carBtnEls.push({ id: car.id, el: btn });
  });

  syncSelection();
  wrapper.appendChild(topRow);
  wrapper.appendChild(carGrid);

  return {
    el: wrapper,
    getSelection: () => ({ carId: selectedCarId, paintHex: selectedPaintHex }),
  };
}

/**
 * Builds the Quick Match Lobby overlay (no bot labels anywhere).
 */
export function buildLobbyOverlay({ onCancel, onRetry, onStartPrivate }) {
  if (typeof document !== 'undefined' && !document.getElementById('lobby-anim-styles')) {
    const styleEl = document.createElement('style');
    styleEl.id = 'lobby-anim-styles';
    styleEl.textContent = `
      @keyframes lobbyCountdownTick {
        0% { transform: skewX(-10deg) scale(1.24); }
        100% { transform: skewX(-10deg) scale(1); }
      }
      @keyframes lobbyPulseSquare {
        0%, 100% { opacity: 0.45; transform: scale(0.85); }
        50% { opacity: 1; transform: scale(1.1); }
      }
      .lobby-tick-pop {
        animation: lobbyCountdownTick 0.32s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .lobby-radar-dot {
        width: 10px;
        height: 10px;
        background: #ff5a1f;
        display: inline-block;
        animation: lobbyPulseSquare 1.0s steps(2, end) infinite;
      }
    `;
    document.head.appendChild(styleEl);
  }

  const MAP_NAMES = {
    alpine: 'ALPINE VALLEY',
    forest: 'REDWOOD FOREST',
    nightcity: 'NIGHT CITY',
    snowworld: 'WHITEOUT',
  };

  const overlay = el('div', {
    id: 'lobby-overlay',
    style: {
      position: 'absolute',
      inset: '0',
      background: 'transparent',
      display: 'none',
      flexDirection: 'column',
      justifyContent: 'space-between',
      pointerEvents: 'auto',
      zIndex: '115',
    },
  });

  // 1. Full-width Top Broadcast Banner
  const topBanner = el('div', {
    style: {
      width: '100%',
      boxSizing: 'border-box',
      background: '#0b0f17',
      borderBottom: '3px solid #ff5a1f',
      padding: '12px 28px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: '20px',
      flexWrap: 'wrap',
    },
  });

  const bannerLeft = el('div', {
    style: { display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' },
  });

  const title = el('h2', {
    textContent: 'QUICK MATCH',
    style: {
      margin: '0',
      padding: '6px 16px',
      background: '#ff5a1f',
      color: '#0b0f17',
      fontFamily: FONT_ORBITRON,
      fontSize: '18px',
      fontWeight: '900',
      fontStyle: 'italic',
      letterSpacing: '2px',
      textTransform: 'uppercase',
      transform: 'skewX(-10deg)',
      boxShadow: '4px 4px 0 #000000',
    },
  });

  const mapBadge = el('div', {
    style: {
      display: 'none',
      padding: '6px 14px',
      background: '#111827',
      border: '3px solid #334155',
      borderLeft: '6px solid #facc15',
      fontSize: '12px',
      fontFamily: FONT_MONO,
      letterSpacing: '1.5px',
      color: '#f8fafc',
      fontWeight: '700',
      textTransform: 'uppercase',
      boxShadow: '4px 4px 0 #000000',
    },
  });

  bannerLeft.appendChild(title);
  bannerLeft.appendChild(mapBadge);

  const timerWrap = el('div', {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: '16px',
    },
  });

  const timerRow = el('div', {
    style: { display: 'flex', alignItems: 'center', gap: '10px' },
  });
  const radarDot = el('span', { className: 'lobby-radar-dot' });
  const timerLabel = el('span', {
    textContent: 'CONNECTING TO SERVER',
    style: {
      fontSize: '12px',
      fontFamily: FONT_MONO,
      color: '#cbd5e1',
      fontWeight: '700',
      letterSpacing: '1.5px',
      textTransform: 'uppercase',
    },
  });
  const timerCount = el('span', {
    textContent: '',
    style: {
      display: 'none',
      padding: '4px 12px',
      background: '#111827',
      border: '3px solid #facc15',
      fontSize: '20px',
      fontFamily: FONT_MONO,
      color: '#facc15',
      fontWeight: '900',
      letterSpacing: '1px',
      transform: 'skewX(-10deg)',
      boxShadow: '3px 3px 0 #000000',
    },
  });
  timerRow.appendChild(radarDot);
  timerRow.appendChild(timerLabel);
  timerRow.appendChild(timerCount);

  const progressTrack = el('div', {
    style: {
      display: 'none',
      width: '160px',
      height: '12px',
      background: '#111827',
      border: '2px solid #334155',
      transform: 'skewX(-10deg)',
      overflow: 'hidden',
    },
  });
  const progressFill = el('div', {
    style: {
      width: '100%',
      height: '100%',
      background: '#ff5a1f',
      transition: 'width 0.9s linear, background-color 0.2s ease',
    },
  });
  progressTrack.appendChild(progressFill);
  timerWrap.appendChild(timerRow);
  timerWrap.appendChild(progressTrack);

  topBanner.appendChild(bannerLeft);
  topBanner.appendChild(timerWrap);

  // 2. Left-Aligned Vertical Roster (keeps 3D car & road unobstructed on the right)
  const midStage = el('div', {
    style: {
      flex: '1',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'flex-start',
      padding: '16px 28px',
      pointerEvents: 'none',
    },
  });

  const rosterPanel = el('div', {
    style: {
      width: '340px',
      maxWidth: '92vw',
      background: '#0b0f17',
      border: '3px solid #334155',
      borderLeft: '6px solid #ff5a1f',
      boxShadow: '6px 6px 0 #000000',
      pointerEvents: 'auto',
      display: 'flex',
      flexDirection: 'column',
    },
  });

  const rosterHeader = el('div', {
    style: {
      padding: '10px 14px',
      background: '#111827',
      borderBottom: '3px solid #334155',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      fontFamily: FONT_MONO,
      fontSize: '11px',
      fontWeight: '700',
      letterSpacing: '1.5px',
      color: '#f8fafc',
      textTransform: 'uppercase',
    },
  });
  rosterHeader.appendChild(el('span', { textContent: 'STARTING GRID // P1–P4' }));
  rosterHeader.appendChild(el('span', { textContent: 'LIVE TELEMETRY', style: { color: '#ff5a1f' } }));
  rosterPanel.appendChild(rosterHeader);

  const slotEls = [];
  for (let i = 0; i < 4; i++) {
    const slot = el('div', {
      style: {
        background: '#0b0f17',
        borderBottom: i < 3 ? '1px solid #1e293b' : 'none',
        borderLeft: '6px solid #334155',
        padding: '11px 14px',
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
      },
    });
    const posBadge = el('div', {
      textContent: `P${i + 1}`,
      style: {
        minWidth: '34px',
        padding: '4px 6px',
        background: '#1e293b',
        color: '#f8fafc',
        fontFamily: FONT_MONO,
        fontSize: '12px',
        fontWeight: '900',
        textAlign: 'center',
        transform: 'skewX(-10deg)',
      },
    });
    const infoCol = el('div', {
      style: { display: 'flex', flexDirection: 'column', gap: '2px', minWidth: '0', flex: '1' },
    });
    const nameEl = el('div', {
      textContent: 'CONNECTING...',
      style: {
        fontSize: '13px',
        fontWeight: '800',
        color: '#94a3b8',
        textTransform: 'uppercase',
        letterSpacing: '0.5px',
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
      },
    });
    const carEl = el('div', {
      textContent: 'OPEN LANE',
      style: {
        fontSize: '11px',
        fontFamily: FONT_MONO,
        color: '#64748b',
        textTransform: 'uppercase',
      },
    });
    infoCol.appendChild(nameEl);
    infoCol.appendChild(carEl);
    slot.appendChild(posBadge);
    slot.appendChild(infoCol);
    rosterPanel.appendChild(slot);
    slotEls.push({ slot, posBadge, nameEl, carEl });
  }

  midStage.appendChild(rosterPanel);

  // 3. Bottom-Anchored Status Bar
  const bottomBar = el('div', {
    style: {
      width: '100%',
      boxSizing: 'border-box',
      background: '#0b0f17',
      borderTop: '3px solid #334155',
      padding: '12px 28px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: '16px',
      flexWrap: 'wrap',
    },
  });

  const bottomLeft = el('div', {
    style: { display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' },
  });

  const roomCodeText = el('div', {
    style: {
      display: 'none',
      padding: '6px 12px',
      background: '#111827',
      border: '3px solid #38bdf8',
      fontFamily: FONT_MONO,
      fontSize: '14px',
      fontWeight: '900',
      color: '#f8fafc',
      letterSpacing: '1.5px',
      userSelect: 'text',
      boxShadow: '3px 3px 0 #000000',
    },
  });

  const errorBanner = el('div', {
    style: {
      display: 'none',
      padding: '6px 14px',
      background: '#450a0a',
      border: '3px solid #ef4444',
      color: '#fecaca',
      fontFamily: FONT_MONO,
      fontSize: '12px',
      fontWeight: '700',
      textTransform: 'uppercase',
    },
  });

  const statusHint = el('div', {
    textContent: 'LIVE TRACK PREVIEW // AUTO-DISPATCH AT 0:00',
    style: {
      fontFamily: FONT_MONO,
      fontSize: '11px',
      color: '#94a3b8',
      letterSpacing: '1.2px',
      textTransform: 'uppercase',
    },
  });

  bottomLeft.appendChild(roomCodeText);
  bottomLeft.appendChild(errorBanner);
  bottomLeft.appendChild(statusHint);

  const btnRow = el('div', { style: { display: 'flex', gap: '12px', alignItems: 'center' } });
  const retryBtn = el('button', {
    textContent: 'RETRY',
    style: {
      display: 'none',
      padding: '10px 22px',
      border: '3px solid #facc15',
      background: '#facc15',
      color: '#0b0f17',
      fontFamily: FONT_ORBITRON,
      fontSize: '13px',
      fontWeight: '900',
      letterSpacing: '1px',
      cursor: 'pointer',
      boxShadow: '4px 4px 0 #000000',
    },
    onclick: () => onRetry && onRetry(),
  });
  const startPrivateBtn = el('button', {
    textContent: 'START RACE',
    style: {
      display: 'none',
      padding: '10px 22px',
      border: '3px solid #10b981',
      background: '#10b981',
      color: '#0b0f17',
      fontFamily: FONT_ORBITRON,
      fontSize: '13px',
      fontWeight: '900',
      letterSpacing: '1px',
      cursor: 'pointer',
      boxShadow: '4px 4px 0 #000000',
    },
    onclick: () => onStartPrivate?.(),
  });
  const cancelBtn = el('button', {
    textContent: 'CANCEL',
    style: {
      padding: '10px 22px',
      border: '3px solid #475569',
      background: '#1e293b',
      color: '#f8fafc',
      fontFamily: FONT_ORBITRON,
      fontSize: '13px',
      fontWeight: '800',
      letterSpacing: '1px',
      cursor: 'pointer',
      boxShadow: '4px 4px 0 #000000',
    },
    onclick: () => onCancel && onCancel(),
  });
  btnRow.appendChild(startPrivateBtn);
  btnRow.appendChild(retryBtn);
  btnRow.appendChild(cancelBtn);

  bottomBar.appendChild(bottomLeft);
  bottomBar.appendChild(btnRow);

  overlay.appendChild(topBanner);
  overlay.appendChild(midStage);
  overlay.appendChild(bottomBar);

  let lastCountdown = null;

  return {
    el: overlay,
    setConnecting: () => {
      lastCountdown = null;
      title.textContent = 'QUICK MATCH';
      mapBadge.style.display = 'none';
      roomCodeText.style.display = 'none';
      startPrivateBtn.style.display = 'none';
      errorBanner.style.display = 'none';
      statusHint.style.display = 'block';
      retryBtn.style.display = 'none';
      radarDot.style.display = 'inline-block';
      timerLabel.style.color = '#cbd5e1';
      timerLabel.textContent = 'CONNECTING TO SERVER';
      timerCount.style.display = 'none';
      progressTrack.style.display = 'none';
      slotEls.forEach(s => {
        s.slot.style.borderLeftColor = '#334155';
        s.posBadge.style.background = '#1e293b';
        s.posBadge.style.color = '#f8fafc';
        s.nameEl.textContent = 'WAITING FOR SERVER...';
        s.nameEl.style.color = '#94a3b8';
        s.carEl.textContent = 'OPEN LANE';
        s.carEl.style.color = '#64748b';
      });
    },
    setError: (msg) => {
      lastCountdown = null;
      startPrivateBtn.style.display = 'none';
      retryBtn.style.display = 'inline-block';
      radarDot.style.display = 'none';
      timerLabel.style.color = '#ef4444';
      timerLabel.textContent = 'CONNECTION ISSUE';
      timerCount.style.display = 'none';
      progressTrack.style.display = 'none';
      statusHint.style.display = 'none';
      errorBanner.textContent = msg || 'UNABLE TO JOIN QUEUE. PLEASE RETRY.';
      errorBanner.style.display = 'block';
    },
    update: ({ countdown, racers = [], privateCode, isHost, canStart, mapId }) => {
      errorBanner.style.display = 'none';
      retryBtn.style.display = 'none';
      statusHint.style.display = 'block';
      timerLabel.style.color = '#cbd5e1';
      title.textContent = privateCode ? 'ROOM MATCH' : 'QUICK MATCH';
      if (mapId && MAP_NAMES[mapId]) {
        mapBadge.style.display = 'inline-block';
        mapBadge.textContent = `NEXT TRACK // ${MAP_NAMES[mapId]}`;
      } else {
        mapBadge.style.display = 'none';
      }
      roomCodeText.style.display = privateCode ? 'block' : 'none';
      roomCodeText.textContent = privateCode ? 'CODE: ' + privateCode : '';
      startPrivateBtn.style.display = privateCode && isHost ? 'inline-block' : 'none';
      startPrivateBtn.disabled = !canStart;
      startPrivateBtn.style.opacity = canStart ? '1' : '.5';

      if (privateCode) {
        lastCountdown = null;
        radarDot.style.display = 'inline-block';
        timerCount.style.display = 'none';
        progressTrack.style.display = 'none';
        timerLabel.textContent = isHost
          ? 'SHARE CODE · START WHEN READY'
          : 'WAITING FOR HOST TO START';
        statusHint.textContent = 'PRIVATE ROOM // MANUAL GRID LAUNCH';
      } else {
        const secs = Math.max(0, Number(countdown) || 0);
        radarDot.style.display = 'inline-block';
        timerLabel.textContent = 'GRID DISPATCH';
        timerCount.style.display = 'inline-block';
        timerCount.textContent = `0:0${secs}`;
        const urgent = secs <= 3;
        timerCount.style.color = urgent ? '#facc15' : '#f8fafc';
        timerCount.style.borderColor = urgent ? '#ff5a1f' : '#334155';
        if (secs !== lastCountdown) {
          lastCountdown = secs;
          timerCount.classList.remove('lobby-tick-pop');
          void timerCount.offsetWidth;
          timerCount.classList.add('lobby-tick-pop');
        }
        progressTrack.style.display = 'block';
        const pct = Math.max(0, Math.min(100, (secs / 8) * 100));
        progressFill.style.width = `${pct}%`;
        progressFill.style.background = urgent ? '#facc15' : '#ff5a1f';
        statusHint.textContent = 'LIVE TRACK PREVIEW // AUTO-DISPATCH AT 0:00';
      }
      for (let i = 0; i < 4; i++) {
        const r = racers[i];
        const s = slotEls[i];
        if (r) {
          s.slot.style.borderLeftColor = '#10b981';
          s.posBadge.style.background = '#10b981';
          s.posBadge.style.color = '#0b0f17';
          s.nameEl.textContent = r.name;
          s.nameEl.style.color = '#f8fafc';
          s.carEl.textContent = `${r.carName || 'RACE CAR'} · READY`;
          s.carEl.style.color = '#10b981';
        } else {
          s.slot.style.borderLeftColor = '#334155';
          s.posBadge.style.background = '#1e293b';
          s.posBadge.style.color = '#f8fafc';
          s.nameEl.textContent = privateCode ? 'OPEN SLOT' : 'SEARCHING...';
          s.nameEl.style.color = '#94a3b8';
          s.carEl.textContent = 'OPEN LANE';
          s.carEl.style.color = '#64748b';
        }
      }
    },
  };
}
