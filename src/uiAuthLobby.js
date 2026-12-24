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
  const overlay = el('div', {
    id: 'lobby-overlay',
    style: {
      position: 'absolute',
      inset: '0',
      background: 'radial-gradient(ellipse at center, rgba(15, 23, 42, 0.82) 0%, rgba(2, 6, 23, 0.96) 100%)',
      backdropFilter: 'blur(12px)',
      display: 'none',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      pointerEvents: 'auto',
      gap: '20px',
      zIndex: '115',
    },
  });

  const title = el('h2', {
    textContent: 'QUICK MATCH LOBBY',
    style: { fontSize: '32px', fontWeight: '900', letterSpacing: '4px', margin: '0', color: 'var(--ink)' },
  });

  const timerText = el('div', {
    textContent: 'Connecting to matchmaking server...',
    style: { fontSize: '15px', fontFamily: FONT_MONO, color: CYAN, fontWeight: '700' },
  });

  const errorBanner = el('div', {
    style: {
      display: 'none',
      padding: '10px 16px',
      borderRadius: '10px',
      background: 'rgba(239, 68, 68, 0.16)',
      border: '1px solid rgba(239, 68, 68, 0.5)',
      color: '#fca5a5',
      fontFamily: FONT_MONO,
      fontSize: '13px',
      textAlign: 'center',
      maxWidth: '460px',
    },
  });

  const slotsGrid = el('div', {
    style: {
      width: '92%',
      maxWidth: '560px',
      display: 'grid',
      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
      gap: '12px',
    },
  });

  const slotEls = [];
  for (let i = 0; i < 4; i++) {
    const slot = el('div', {
      style: {
        background: 'rgba(30, 41, 59, 0.78)',
        border: '1px solid rgba(255,255,255,0.12)',
        borderRadius: '12px',
        padding: '14px 16px',
        display: 'flex',
        flexDirection: 'column',
        gap: '4px',
      },
    });
    const nameEl = el('div', { textContent: 'Connecting...', style: { fontSize: '14px', fontWeight: '700', color: 'var(--muted)' } });
    const carEl = el('div', { textContent: 'Open Lane', style: { fontSize: '11px', fontFamily: FONT_MONO, color: 'var(--muted)' } });
    slot.appendChild(nameEl);
    slot.appendChild(carEl);
    slotsGrid.appendChild(slot);
    slotEls.push({ slot, nameEl, carEl });
  }

  const btnRow = el('div', { style: { display: 'flex', gap: '12px' } });
  const retryBtn = el('button', {
    textContent: 'RETRY',
    style: {
      display: 'none',
      padding: '12px 28px',
      borderRadius: '10px',
      border: 'none',
      background: 'linear-gradient(135deg, var(--blue), #0284c7)',
      color: '#020617',
      fontFamily: FONT_ORBITRON,
      fontSize: '14px',
      fontWeight: '900',
      cursor: 'pointer',
    },
    onclick: () => onRetry && onRetry(),
  });
  const cancelBtn = el('button', {
    textContent: 'CANCEL',
    style: {
      padding: '12px 24px',
      borderRadius: '10px',
      border: '1px solid rgba(255,255,255,0.2)',
      background: 'rgba(255,255,255,0.08)',
      color: 'var(--ink)',
      fontFamily: FONT_ORBITRON,
      fontSize: '14px',
      fontWeight: '700',
      cursor: 'pointer',
    },
    onclick: () => onCancel && onCancel(),
  });
  const roomCodeText = el('div', { style: { display: 'none', fontFamily: FONT_MONO, fontSize: '18px', color: 'var(--ink)', userSelect: 'text' } });
  const startPrivateBtn = el('button', {
    textContent: 'START RACE',
    style: { display: 'none', padding: '12px 24px', borderRadius: '10px', border: '1px solid var(--blue)', background: '#17394a', color: 'var(--ink)', cursor: 'pointer', fontFamily: FONT_ORBITRON },
    onclick: () => onStartPrivate?.(),
  });
  btnRow.appendChild(startPrivateBtn);
  btnRow.appendChild(retryBtn);
  btnRow.appendChild(cancelBtn);

  overlay.appendChild(title);
  overlay.appendChild(roomCodeText);
  overlay.appendChild(timerText);
  overlay.appendChild(errorBanner);
  overlay.appendChild(slotsGrid);
  overlay.appendChild(btnRow);

  return {
    el: overlay,
    setConnecting: () => {
      title.textContent = 'QUICK MATCH LOBBY';
      roomCodeText.style.display = 'none';
      startPrivateBtn.style.display = 'none';
      errorBanner.style.display = 'none';
      retryBtn.style.display = 'none';
      timerText.style.color = CYAN;
      timerText.textContent = 'Connecting to matchmaking server...';
      slotEls.forEach(s => {
        s.slot.style.borderColor = 'rgba(255,255,255,0.12)';
        s.nameEl.textContent = 'Waiting for server...';
        s.nameEl.style.color = 'var(--muted)';
        s.carEl.textContent = 'Open Lane';
        s.carEl.style.color = 'var(--muted)';
      });
    },
    setError: (msg) => {
      startPrivateBtn.style.display = 'none';
      retryBtn.style.display = 'inline-block';
      timerText.style.color = 'var(--danger)';
      timerText.textContent = 'Connection Issue';
      errorBanner.textContent = msg || 'Unable to join Quick Match queue. Please retry.';
      errorBanner.style.display = 'block';
    },
    update: ({ countdown, racers = [], privateCode, isHost, canStart }) => {
      errorBanner.style.display = 'none';
      retryBtn.style.display = 'none';
      timerText.style.color = CYAN;
      title.textContent = privateCode ? 'ROOM MATCH' : 'QUICK MATCH LOBBY';
      roomCodeText.style.display = privateCode ? 'block' : 'none';
      roomCodeText.textContent = privateCode ? 'ROOM CODE  ' + privateCode : '';
      startPrivateBtn.style.display = privateCode && isHost ? 'inline-block' : 'none';
      startPrivateBtn.disabled = !canStart;
      startPrivateBtn.style.opacity = canStart ? '1' : '.5';
      timerText.textContent = privateCode
        ? (isHost ? 'Share the code with friends. Start when everyone is ready.' : 'Waiting for the host to start.')
        : `Finding racers... 0:0${Math.max(0, countdown)}`;
      for (let i = 0; i < 4; i++) {
        const r = racers[i];
        const s = slotEls[i];
        if (r) {
          s.slot.style.borderColor = 'rgba(16, 185, 129, 0.6)';
          s.nameEl.textContent = r.name;
          s.nameEl.style.color = 'var(--ink)';
          s.carEl.textContent = `${r.carName || 'Race Car'} • READY`;
          s.carEl.style.color = EMERALD;
        } else {
          s.slot.style.borderColor = 'rgba(255,255,255,0.12)';
          s.nameEl.textContent = privateCode ? 'Open slot' : 'Searching...';
          s.nameEl.style.color = 'var(--muted)';
          s.carEl.textContent = 'Open Lane';
          s.carEl.style.color = 'var(--muted)';
        }
      }
    },
  };
}
