import { TYPING_TEST_DURATIONS } from '../shared/raceConfig.js';

const ORBITRON = "'Orbitron', -apple-system, sans-serif";
const MONO = "'JetBrains Mono', monospace";

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === 'style' && typeof value === 'object') Object.assign(node.style, value);
    else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2), value);
    else node[key] = value;
  }
  children.forEach(child => node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child));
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

export function buildTypingTestOverlay({ onStart, onRestart, onBack }) {
  if (typeof document === 'undefined') return null;
  if (!document.getElementById('ttd-typing-page-styles')) {
    const style = document.createElement('style');
    style.id = 'ttd-typing-page-styles';
    style.textContent = `
      #typing-test-page {
        position: absolute; inset: 0; display: none; overflow-y: auto; pointer-events: auto;
        color: #e2e8f0; background:
          linear-gradient(90deg, transparent 0 7%, rgba(239,68,68,.06) 7% 7.2%, transparent 7.2% 100%),
          #070d1e;
      }
      .ttd-test-page-shell { width: min(1180px, 100%); min-height: 100%; margin: auto; padding: 24px 28px 54px; }
      .ttd-test-page-nav { display:flex; justify-content:space-between; align-items:center; gap:16px; padding-bottom:20px; border-bottom:1px solid rgba(148,163,184,.2); }
      .ttd-test-kicker { color:#38bdf8; font:800 11px ${MONO}; letter-spacing:2px; }
      .ttd-test-back, .ttd-test-restart { color:#cbd5e1; background:none; border:0; font:800 11px ${MONO}; letter-spacing:1px; cursor:pointer; }
      .ttd-test-back:hover, .ttd-test-restart:hover { color:#fff; }
      .ttd-test-hero { display:grid; grid-template-columns: 1fr auto; gap:24px; align-items:end; padding:42px 0 26px; }
      .ttd-test-title { margin:0; color:#f8fafc; font:900 clamp(32px,6vw,68px)/.95 ${ORBITRON}; letter-spacing:1px; }
      .ttd-test-subtitle { max-width:560px; margin:14px 0 0; color:#94a3b8; font:13px/1.7 ${MONO}; }
      .ttd-test-number { color:#fb923c; font:900 72px/.8 ${ORBITRON}; letter-spacing:-5px; }
      .ttd-test-number-label { color:#64748b; font:10px ${MONO}; letter-spacing:2px; text-align:right; }
      .ttd-session-rail { display:flex; align-items:stretch; gap:8px; margin:10px 0 26px; padding:8px; background:#0b1428; border-left:4px solid #38bdf8; clip-path:polygon(0 0,100% 0,calc(100% - 14px) 100%,0 100%); }
      .ttd-session-label { display:flex; align-items:center; padding:0 16px 0 8px; color:#64748b; font:800 10px ${MONO}; letter-spacing:1px; }
      .ttd-session-btn { position:relative; min-width:78px; padding:12px 14px; color:#94a3b8; background:#101c34; border:1px solid #243554; clip-path:polygon(8px 0,100% 0,calc(100% - 8px) 100%,0 100%); font:900 11px ${ORBITRON}; cursor:pointer; transition:color .18s,background .18s,transform .18s; }
      .ttd-session-btn::before { content:''; position:absolute; top:4px; left:9px; right:9px; height:2px; background:#334155; }
      .ttd-session-btn:hover { color:#f8fafc; transform:translateY(-2px); }
      .ttd-session-btn[data-selected="true"] { color:#07101e; background:#38bdf8; border-color:#7dd3fc; box-shadow:0 0 18px rgba(56,189,248,.35); }
      .ttd-session-btn[data-selected="true"]::before { background:#07101e; }
      .ttd-test-workspace { position:relative; padding:26px; background:#0b1428; border:1px solid #233555; border-left:4px solid #fb923c; box-shadow:16px 16px 0 rgba(3,8,20,.55); }
      .ttd-workspace-head { display:flex; justify-content:space-between; gap:12px; align-items:center; margin-bottom:18px; font:800 10px ${MONO}; letter-spacing:1.5px; color:#64748b; }
      .ttd-test-lights { display:flex; gap:5px; }
      .ttd-test-lights i { width:9px; height:9px; border-radius:50%; background:#26354d; }
      .ttd-test-lights i:nth-child(1), .ttd-test-lights i:nth-child(2) { background:#fb923c; box-shadow:0 0 8px rgba(251,146,60,.7); }
      .ttd-copy-deck { min-height:142px; padding:25px 22px; overflow:hidden; background:#070d1e; border:1px solid #1e3352; font:clamp(18px,2.2vw,26px)/1.75 ${MONO}; letter-spacing:.2px; }
      .ttd-copy-deck .typed { color:#38bdf8; }
      .ttd-copy-deck .current { color:#07101e; background:#facc15; box-shadow:0 0 14px rgba(250,204,21,.45); }
      .ttd-copy-deck .remaining { color:#64748b; }
      .ttd-workspace-foot { display:flex; justify-content:space-between; align-items:center; gap:16px; margin-top:20px; }
      .ttd-start-btn { padding:15px 26px; color:#07101e; background:#fb923c; border:0; clip-path:polygon(9px 0,100% 0,calc(100% - 9px) 100%,0 100%); font:900 12px ${ORBITRON}; letter-spacing:1px; cursor:pointer; }
      .ttd-start-btn:hover { background:#fdba74; transform:translateY(-1px); }
      .ttd-live-grid { display:grid; grid-template-columns:repeat(3, minmax(0,1fr)); gap:10px; width:100%; }
      .ttd-live-cell { padding:12px 14px; border-top:2px solid #38bdf8; background:#101c34; }
      .ttd-live-label { display:block; color:#64748b; font:10px ${MONO}; letter-spacing:1px; }
      .ttd-live-value { display:block; margin-top:5px; color:#f8fafc; font:900 22px ${ORBITRON}; }
      .ttd-history { margin-top:42px; }
      .ttd-history-head { display:flex; justify-content:space-between; align-items:end; gap:12px; border-bottom:1px solid rgba(148,163,184,.2); padding-bottom:12px; }
      .ttd-history-title { margin:0; color:#f8fafc; font:900 18px ${ORBITRON}; letter-spacing:1px; }
      .ttd-history-sub { color:#64748b; font:11px ${MONO}; }
      .ttd-history-grid { display:grid; grid-template-columns:minmax(0,1fr) 290px; gap:16px; margin-top:16px; }
      .ttd-history-panel { padding:18px; background:#0b1428; border:1px solid #1e3352; }
      .ttd-history-row { display:grid; grid-template-columns:90px 1fr 80px 62px; align-items:center; gap:12px; padding:11px 0; border-bottom:1px solid rgba(148,163,184,.1); font:11px ${MONO}; }
      .ttd-history-row:last-child { border-bottom:0; }
      .ttd-history-date { color:#64748b; }
      .ttd-history-bar { height:7px; background:#172742; }
      .ttd-history-bar span { display:block; height:100%; background:linear-gradient(90deg,#38bdf8,#10b981); }
      .ttd-history-wpm { color:#facc15; text-align:right; }
      .ttd-history-accuracy { color:#10b981; text-align:right; }
      .ttd-history-empty { color:#64748b; font:12px ${MONO}; }
      @media (max-width:760px) {
        .ttd-test-page-shell { padding:18px 16px 42px; }
        .ttd-test-hero { grid-template-columns:1fr; padding-top:28px; }
        .ttd-test-number { display:none; }
        .ttd-session-rail { overflow-x:auto; }
        .ttd-session-label { min-width:80px; padding-left:4px; }
        .ttd-session-btn { min-width:70px; }
        .ttd-test-workspace { padding:16px; }
        .ttd-workspace-foot { align-items:stretch; flex-direction:column; }
        .ttd-live-grid { grid-template-columns:repeat(3,1fr); }
        .ttd-history-grid { grid-template-columns:1fr; }
        .ttd-history-row { grid-template-columns:72px 1fr 62px 52px; gap:7px; }
      }
    `;
    document.head.appendChild(style);
  }

  let selectedDuration = 60;
  let running = false;
  const durationButtons = [];
  const typed = el('span', { className: 'typed' });
  const current = el('span', { className: 'current' });
  const remaining = el('span', { className: 'remaining' });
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

  const workspace = el('section', { className: 'ttd-test-workspace' }, [
    el('div', { className: 'ttd-workspace-head' }, [
      el('span', { textContent: 'SESSION WORKSPACE / LIVE SPLIT' }),
      el('span', { className: 'ttd-test-lights' }, [el('i'), el('i'), el('i')]),
    ]),
    el('div', { className: 'ttd-copy-deck' }, [typed, current, remaining]),
    el('div', { className: 'ttd-workspace-foot' }, [
      el('div', { className: 'ttd-live-grid' }, [
        el('div', { className: 'ttd-live-cell' }, [el('span', { className: 'ttd-live-label', textContent: 'WPM' }), wpmValue]),
        el('div', { className: 'ttd-live-cell', style: { borderTopColor: '#10b981' } }, [el('span', { className: 'ttd-live-label', textContent: 'ACCURACY' }), accuracyValue]),
        el('div', { className: 'ttd-live-cell', style: { borderTopColor: '#fb923c' } }, [el('span', { className: 'ttd-live-label', textContent: 'TIME LEFT' }), timeValue]),
      ]),
      el('div', { style: { display: 'flex', alignItems: 'center', gap: '14px' } }, [restartButton, startButton]),
    ]),
  ]);

  const historyPanel = el('div', { className: 'ttd-history-panel' }, [historyList]);
  const summaryPanel = el('div', { className: 'ttd-history-panel' }, [
    el('div', { className: 'ttd-live-label', textContent: 'PERSONAL BEST WPM' }),
    el('div', { style: { font: `900 32px ${ORBITRON}`, color: '#38bdf8', margin: '5px 0 18px' } }, [statBest]),
    el('div', { className: 'ttd-live-label', textContent: 'AVERAGE WPM' }),
    el('div', { style: { font: `900 24px ${ORBITRON}`, color: '#facc15', margin: '5px 0 18px' } }, [statAverage]),
    el('div', { className: 'ttd-live-label', textContent: 'BEST ACCURACY' }),
    el('div', { style: { font: `900 24px ${ORBITRON}`, color: '#10b981', margin: '5px 0 18px' } }, [statAccuracy]),
    el('div', { className: 'ttd-live-label', textContent: 'TESTS COMPLETED' }),
    el('div', { style: { font: `900 24px ${ORBITRON}`, color: '#fb923c' } }, [statCount]),
  ]);

  shell.appendChild(el('div', { className: 'ttd-test-page-nav' }, [
    el('span', { className: 'ttd-test-kicker', textContent: 'TYPE TO DRIVE / DRIVER DEVELOPMENT' }),
    el('button', { className: 'ttd-test-back', textContent: '← BACK TO PLAY', onclick: () => onBack && onBack() }),
  ]));
  shell.appendChild(el('header', { className: 'ttd-test-hero' }, [
    el('div', {}, [
      el('h1', { className: 'ttd-test-title', textContent: 'TYPING TEST' }),
      el('p', { className: 'ttd-test-subtitle', textContent: 'A controlled time trial for precision, rhythm and outright speed. Select a session length, then put a clean lap on the board.' }),
    ]),
    el('div', {}, [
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

  return {
    el: page,
    show() { page.style.display = 'block'; },
    hide() { page.style.display = 'none'; },
    setRunning(value) {
      running = Boolean(value);
      startButton.textContent = running ? 'SESSION LIVE' : 'START SESSION';
      startButton.disabled = running;
      startButton.style.opacity = running ? '0.55' : '1';
      restartButton.disabled = !running;
      restartButton.style.opacity = running ? '1' : '0.45';
    },
    restart() { onRestart && onRestart(); },
    updateSentence(sentence = '', charIndex = 0) {
      typed.textContent = sentence.slice(0, charIndex);
      current.textContent = sentence[charIndex] || ' ';
      remaining.textContent = sentence.slice(charIndex + 1);
    },
    updateMetrics({ liveWpm = 0, accuracy = 100, timeRemainingSec = selectedDuration } = {}) {
      wpmValue.textContent = `${Math.round(liveWpm)}`;
      accuracyValue.textContent = `${Math.round(accuracy)}%`;
      timeValue.textContent = timeLabel(timeRemainingSec);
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
