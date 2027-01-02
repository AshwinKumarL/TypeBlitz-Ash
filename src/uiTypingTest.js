import { CAR_SUMMARY_LIST, PAINT_PALETTE, TYPING_TEST_DURATIONS } from '../shared/raceConfig.js';
import { TEST_LEVELS } from '../shared/testWords.js';
import { LICENCES, LICENCE_MIN_SECONDS, bestKey, licenceBest, licenceFor, paceTarget } from './typingTestSession.js';

const SETUP_KEY = 'ttd_typing_test_setup';
const SVG_NS = 'http://www.w3.org/2000/svg';

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key.startsWith('aria-') || key === 'role') node.setAttribute(key, value);
    else node[key] = value;
  }
  node.append(...children.filter(child => child !== null));
  return node;
}

function svg(tag, attrs = {}, children = []) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  node.append(...children);
  return node;
}

const setText = (node, text) => { if (node.textContent !== text) node.textContent = text; };
const durationLabel = seconds => (seconds < 60 ? `${seconds} sec` : `${seconds / 60} min`);
const clock = seconds => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
const signed = value => (value > 0 ? `+${value}` : value < 0 ? `−${-value}` : '±0');
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// The same showroom pictures as the Garage.
const sceneUrl = (carId, paint) => `${import.meta.env.BASE_URL}showroom-scenes/${carId}--${paint}.webp?v=5`;

// A colour and a taste of the text for each level.
const LEVEL_STYLE = {
  standard: { color: '#5fe3d2', sample: 'abc' },
  pro: { color: '#a3a0ff', sample: 'Ab,c!' },
  expert: { color: '#ff9d5c', sample: 'A1,b2!' },
};

function loadSetup() {
  try {
    const saved = JSON.parse(localStorage.getItem(SETUP_KEY)) || {};
    return {
      durationSec: TYPING_TEST_DURATIONS.includes(saved.durationSec) ? saved.durationSec : 60,
      level: TEST_LEVELS.some(level => level.id === saved.level) ? saved.level : 'standard',
    };
  } catch {
    return { durationSec: 60, level: 'standard' };
  }
}

// One symbol for each licence, on a 24 x 24 grid: wheel, road, flag, gauge, helmet, corner, cup.
const EMBLEMS = [
  { line: 'M21 12a9 9 0 1 1-18 0a9 9 0 1 1 18 0M4 10.5l5.5 1M20 10.5l-5.5 1M12 15v5.5', fill: 'M15.2 12a3.2 3.2 0 1 1-6.4 0a3.2 3.2 0 1 1 6.4 0' },
  { fill: 'M8 2h8l5.5 20h-19zM11.2 4.5v3.5h1.6V4.5zM11 10.5v4h2v-4zM10.8 17v5h2.4v-5z' },
  { line: 'M8 3h12v12H8z', fill: 'M5 2h2.2v21H5zM8 3h4v4H8zM16 3h4v4h-4zM12 7h4v4h-4zM8 11h4v4H8zM16 11h4v4h-4z' },
  { line: 'M4.5 18.5a9.5 9.5 0 1 1 15 0M12 14l4.5-6', fill: 'M14.5 14a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0' },
  { fill: 'M12 3C6.5 3 2.5 7 2.5 12.5V18c0 1.6 1 2.7 2.6 2.7H12.5l2-4.2h7V12C21.5 6.7 17.5 3 12 3zM11.5 8.8h8.7c.7 1.2 1 2.6 1 4.2h-8.5c-1.5 0-2.5-1-2.5-2.3c0-1.1.5-1.9 1.3-1.9z' },
  { road: 'M6 22v-8a8 8 0 0 1 8-8h8', fill: 'M19 16.5a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0' },
  { line: 'M7 5H3.5v2A4 4 0 0 0 7.5 11M17 5h3.5v2a4 4 0 0 1-4 4', fill: 'M6.8 2.5h10.4v7.5a5.2 5.2 0 0 1-10.4 0zM10.8 14h2.4v4h-2.4zM7 18h10v3.5H7z' },
];

// What surrounds the disc. Each licence is dressed a little more than the last.
function badgeRim(tier) {
  const ring = (r, className, dash = '', offset = 0) => svg('circle', {
    cx: 40, cy: 40, r, class: className, ...(dash ? { 'stroke-dasharray': dash, 'stroke-dashoffset': offset, pathLength: 48 } : {}),
  });
  switch (tier) {
    case 1: return [ring(32, 'rim thin')];
    case 2: return [ring(31, 'rim check', '1 1'), ring(34, 'rim check', '1 1', 1)];
    case 3: return [ring(32.5, 'rim', '6 2', -1)];
    case 4: return [ring(31, 'rim cream'), ring(35.5, 'rim')];
    case 5: return [ring(33, 'rim kerb-light'), ring(33, 'rim kerb', '2 2')];
    case 6: {
      const leaves = [-38, -16, 6, 28, 50, 72].map(angle => svg('ellipse', {
        cx: 0, cy: 0, rx: 6.2, ry: 2.8, class: 'leaf',
        transform: `rotate(${angle} 40 40) translate(74.5 40) rotate(-62)`,
      }));
      return [ring(31, 'rim'), svg('g', {}, leaves), svg('g', { transform: 'matrix(-1 0 0 1 80 0)' }, leaves.map(leaf => leaf.cloneNode()))];
    }
    default: return [];
  }
}

function licenceBadge(licence, size = '') {
  const { line, road, fill } = EMBLEMS[licence.index];
  const badge = el('span', { className: `tt-badge ${size}`, 'aria-hidden': 'true' }, [
    svg('svg', { viewBox: '0 0 80 80' }, [
      svg('circle', { cx: 40, cy: 40, r: [28, 33, 35, 34, 37, 36, 32][licence.index], class: 'base' }),
      ...badgeRim(licence.index),
      svg('circle', { cx: 40, cy: 40, r: 27, class: 'disc' }),
      svg('circle', { cx: 40, cy: 40, r: 23.5, class: 'inline' }),
      svg('g', { transform: 'translate(25.6 25.6) scale(1.2)' }, [
        ...(line ? [svg('path', { d: line, class: 'mark-line' })] : []),
        ...(road ? [svg('path', { d: road, class: 'mark-line is-road' })] : []),
        svg('path', { d: fill, class: 'mark', 'fill-rule': 'evenodd' }),
      ]),
    ]),
  ]);
  badge.style.setProperty('--licence', licence.color);
  return badge;
}

export function buildTypingTestOverlay({ getCar, onStart, onRestart, onExit, onSound }) {
  if (typeof document === 'undefined') return null;
  const setup = loadSetup();
  let bests = {};
  let phase = 'setup';

  // ---- Setup -------------------------------------------------------------
  const carImage = el('img', { className: 'tt-car' });
  carImage.onerror = () => { carImage.hidden = true; };
  const carNameEl = el('strong');
  const carPaintEl = el('span');
  const noticeEl = el('p', { className: 'tt-notice', role: 'status', hidden: true });
  const paceEl = el('p', { className: 'tt-pace-line' });
  const startButton = el('button', { className: 'tt-primary', onclick: () => { onSound('start'); onStart({ ...setup }); } }, ['Start test']);
  const choice = (key, value, children) => {
    const button = el('button', {
      className: 'tt-choice',
      onclick: () => {
        setup[key] = value;
        onSound('pick', (key === 'level' ? TEST_LEVELS.findIndex(level => level.id === value) * 2 : TYPING_TEST_DURATIONS.indexOf(value)));
        try { localStorage.setItem(SETUP_KEY, JSON.stringify(setup)); } catch { /* choice still applies */ }
        renderSetup();
      },
    }, children);
    return { key, value, button };
  };
  const durationChoices = TYPING_TEST_DURATIONS.map(s => choice('durationSec', s, [durationLabel(s)]));
  const levelChoices = TEST_LEVELS.map(level => {
    const item = choice('level', level.id, [
      el('span', { className: 'tt-sample', 'aria-hidden': 'true' }, [LEVEL_STYLE[level.id].sample]),
      el('strong', {}, [level.name]),
      el('small', {}, [level.detail]),
    ]);
    item.button.style.setProperty('--level', LEVEL_STYLE[level.id].color);
    return item;
  });
  const group = (label, choices, className = '') => el('div', { className: 'tt-group', role: 'group', 'aria-label': label }, [
    el('span', { className: 'tt-group-label' }, [label]),
    el('div', { className: `tt-choices ${className}` }, choices.map(({ button }) => button)),
  ]);

  const ladderItems = LICENCES.map((licence, index) => {
    const bar = el('i');
    const item = el('li', {}, [
      licenceBadge({ ...licence, index }),
      el('strong', {}, [licence.name]),
      el('small', {}, [licence.wpm ? `${licence.wpm} WPM` : 'Start']),
      el('span', { className: 'tt-step-bar', 'aria-hidden': 'true' }, [bar]),
    ]);
    item.style.setProperty('--licence', licence.color);
    item.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') onSound('badge', index); });
    return { item, bar };
  });
  const ladder = el('ol', { className: 'tt-ladder' }, ladderItems.map(({ item }) => item));
  const ladderNote = el('p', { className: 'tt-muted' });
  const historyList = el('ol', { className: 'tt-history' });

  const hero = el('section', { className: 'tt-card tt-hero' }, [
      carImage,
      el('div', { className: 'tt-hero-main' }, [
        el('h1', {}, ['Typing Test']),
        el('p', { className: 'tt-lead' }, ['Your typing drives the car. The clock starts on your first key, and only correctly typed words count. Use Backspace to fix mistakes.']),
        noticeEl,
        group('Time', durationChoices),
        group('Text', levelChoices, 'tt-choices--wide'),
        el('div', { className: 'tt-start' }, [startButton, paceEl]),
      ]),
      el('p', { className: 'tt-car-name' }, [carNameEl, carPaintEl]),
  ]);
  const setupView = el('div', { className: 'tt-setup' }, [
    hero,
    el('section', { className: 'tt-card tt-licences' }, [
      el('header', {}, [el('h2', {}, ['Your licence']), ladderNote]),
      ladder,
    ]),
    el('section', { className: 'tt-card tt-recent' }, [el('h2', {}, ['Recent tests']), historyList]),
  ]);

  function renderSetup() {
    for (const { key, value, button } of [...durationChoices, ...levelChoices]) {
      button.setAttribute('aria-pressed', String(setup[key] === value));
    }
    setupView.style.setProperty('--level', LEVEL_STYLE[setup.level].color);
    const pace = paceTarget(bests, setup.level, setup.durationSec);
    paceEl.replaceChildren(el('i', { className: 'tt-ghost-dot' }), pace.isBest
      ? `Race the ghost of your best: ${Math.round(pace.wpm)} WPM`
      : `Race the ghost at ${pace.label}: ${pace.wpm} WPM`);

    const best = licenceBest(bests);
    const current = licenceFor(best);
    ladderItems.forEach(({ item, bar }, index) => {
      item.className = index === current.index ? 'is-current' : index < current.index ? 'is-earned' : 'is-locked';
      if (index === current.index) item.setAttribute('aria-current', 'true');
      else item.removeAttribute('aria-current');
      // The current licence fills up as you close in on the next one.
      const part = current.next ? (best - current.wpm) / (current.next.wpm - current.wpm) : 1;
      bar.style.width = `${index < current.index ? 100 : index === current.index ? part * 100 : 0}%`;
    });
    ladderNote.textContent = (best
      ? `Best so far: ${Math.round(best)} WPM. ${current.next ? `${Math.max(1, Math.ceil(current.next.wpm - best))} more for ${current.next.name}.` : 'Top licence earned.'} `
      : '') + `Earned on tests of ${LICENCE_MIN_SECONDS} seconds or longer.`;
  }

  // ---- Live run ----------------------------------------------------------
  const timeEl = el('strong', { className: 'tt-time' });
  const timeBar = el('i');
  const wpmEl = el('strong', {}, ['0']);
  const licenceEl = el('span', { className: 'tt-hud-sub' });
  const accuracyEl = el('strong', {}, ['100%']);
  const streakEl = el('span', { className: 'tt-hud-sub tt-streak' });
  const gapEl = el('span', { className: 'tt-gap' });
  const caret = el('i', { className: 'tt-caret', 'aria-hidden': 'true' });
  const wordsEl = el('div', { className: 'tt-words' }, [caret]);
  const panel = el('div', { className: 'tt-panel' }, [el('div', { className: 'tt-window' }, [wordsEl])]);
  const promptEl = el('p', { className: 'tt-prompt' }, ['Start typing when you are ready']);
  const capsEl = el('span', { className: 'tt-caps', hidden: true }, ['Caps Lock is on']);
  const liveView = el('div', { className: 'tt-live', hidden: true }, [
    el('div', { className: 'tt-timebar' }, [timeBar]),
    el('div', { className: 'tt-hud' }, [
      el('div', { className: 'tt-dial' }, [el('span', {}, ['WPM']), wpmEl, licenceEl]),
      el('div', { className: 'tt-clock' }, [timeEl, gapEl]),
      el('div', { className: 'tt-dial' }, [el('span', {}, ['Accuracy']), accuracyEl, streakEl]),
    ]),
    el('div', { className: 'tt-dock' }, [
      promptEl,
      panel,
      el('div', { className: 'tt-keys' }, [
        el('button', { onclick: () => onRestart() }, [el('kbd', {}, ['Tab']), 'Restart']),
        el('button', { onclick: () => onExit() }, [el('kbd', {}, ['Esc']), 'Leave']),
        capsEl,
      ]),
    ]),
  ]);

  let wordNodes = [];
  let activeIndex = 0;
  let lastNumbersAt = 0;

  function appendWords(session) {
    for (let i = wordNodes.length; i < session.words.length; i++) {
      const node = el('span', { className: 'tt-word' });
      wordNodes.push(node);
      renderWord(session, i);
      wordsEl.append(node);
    }
  }

  function renderWord(session, i) {
    const target = session.words[i];
    const input = session.inputs[i] ?? '';
    const node = wordNodes[i];
    node.classList.toggle('is-wrong', i < session.index && input !== target);
    node.replaceChildren(...Array.from({ length: Math.max(target.length, input.length) }, (_, c) => {
      const state = c >= target.length ? 'is-extra' : c >= input.length ? '' : input[c] === target[c] ? 'is-ok' : 'is-bad';
      return el('span', { className: state }, [c < target.length ? target[c] : input[c]]);
    }));
  }

  function placeCaret(session) {
    const word = wordNodes[session.index];
    const typed = session.inputs[session.index].length;
    const last = word.children[Math.min(typed, word.children.length) - 1];
    const x = word.offsetLeft + (last ? last.offsetLeft + last.offsetWidth : 0);
    caret.style.transform = `translate(${x}px, ${word.offsetTop}px)`;
    // Keep the active line second, so the next words are always visible.
    const line = word.offsetHeight;
    wordsEl.style.transform = `translateY(${-Math.max(0, word.offsetTop - line)}px)`;
  }

  function refresh(session) {
    appendWords(session);
    const from = Math.min(activeIndex, session.index);
    for (let i = from; i <= Math.max(activeIndex, session.index); i++) renderWord(session, i);
    activeIndex = session.index;
    promptEl.classList.toggle('is-gone', session.started);
    placeCaret(session);
    setText(streakEl, session.streak >= 3 ? `${session.streak} clean words` : 'Clean streak');
    streakEl.dataset.tier = session.streak >= 20 ? '3' : session.streak >= 10 ? '2' : session.streak >= 5 ? '1' : '0';
  }

  let liveSession = null;
  new ResizeObserver(() => { if (phase === 'live' && liveSession) placeCaret(liveSession); }).observe(panel);
  // Letter widths change when the web font arrives.
  document.fonts?.ready.then(() => { if (phase === 'live' && liveSession) placeCaret(liveSession); });

  // ---- Results -----------------------------------------------------------
  const resultsView = el('div', { className: 'tt-results', hidden: true });

  function buildChart(result, pace) {
    const W = 640, H = 210, L = 38, R = 12, T = 12, B = 26;
    // The first seconds of a running average swing wildly, so they are left out.
    const skip = Math.min(2, result.timeline.length - 2);
    const points = result.timeline.map((p, i) => ({ ...p, second: i + 1 })).slice(skip);
    // Long tests are averaged into at most 60 points to keep the raw line readable.
    const size = Math.ceil(points.length / 60);
    const data = [];
    for (let i = 0; i < points.length; i += size) {
      const part = points.slice(i, i + size);
      data.push({
        second: part.at(-1).second,
        net: part.at(-1).net,
        raw: part.reduce((sum, p) => sum + p.raw, 0) / part.length,
        errors: part.reduce((sum, p) => sum + p.errors, 0),
      });
    }
    const top = Math.max(20, Math.ceil(Math.max(pace.wpm, ...data.flatMap(p => [p.net, p.raw])) / 20) * 20);
    const first = data[0].second;
    const x = s => L + ((s - first) / Math.max(1, result.durationSec - first)) * (W - L - R);
    const y = v => T + (1 - v / top) * (H - T - B);
    const path = key => data.map((p, i) => `${i ? 'L' : 'M'}${x(p.second).toFixed(1)} ${y(p[key]).toFixed(1)}`).join('');
    const label = (tx, ty, text, anchor) => svg('text', { x: tx, y: ty, 'text-anchor': anchor }, [text]);

    const cross = svg('line', { y1: T, y2: H - B, class: 'tt-cross', visibility: 'hidden' });
    const dot = svg('circle', { r: 4.5, class: 'tt-dot', visibility: 'hidden' });
    const chart = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `Speed through the test, finishing at ${Math.round(result.avgWpm)} WPM` }, [
      ...[0, top / 2, top].flatMap(v => [
        svg('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), class: 'tt-grid' }),
        label(L - 8, y(v) + 4, String(Math.round(v)), 'end'),
      ]),
      label(L, H - 6, `${first}s`, 'start'),
      label(W - R, H - 6, `${result.durationSec}s`, 'end'),
      svg('line', { x1: L, x2: W - R, y1: y(pace.wpm), y2: y(pace.wpm), class: 'tt-pace' }),
      svg('path', { d: path('raw'), class: 'tt-raw' }),
      svg('path', { d: path('net'), class: 'tt-net' }),
      ...data.filter(p => p.errors).map(p => svg('path', {
        d: `M${x(p.second) - 3} ${H - B - 9}l6 6m0 -6l-6 6`, class: 'tt-miss',
      })),
      cross, dot,
    ]);
    const tip = el('div', { className: 'tt-tip', hidden: true });
    const wrap = el('div', { className: 'tt-chart' }, [chart, tip]);
    wrap.addEventListener('pointermove', event => {
      const box = chart.getBoundingClientRect();
      const px = ((event.clientX - box.left) / box.width) * W;
      const p = data.reduce((a, b) => (Math.abs(x(b.second) - px) < Math.abs(x(a.second) - px) ? b : a));
      for (const [key, value] of [['x1', x(p.second)], ['x2', x(p.second)], ['visibility', 'visible']]) cross.setAttribute(key, value);
      for (const [key, value] of [['cx', x(p.second)], ['cy', y(p.net)], ['visibility', 'visible']]) dot.setAttribute(key, value);
      tip.textContent = `${p.second}s: ${Math.round(p.net)} WPM, raw ${Math.round(p.raw)}${p.errors ? `, ${p.errors} missed` : ''}`;
      tip.hidden = false;
      tip.style.left = `${Math.min(78, Math.max(22, (x(p.second) / W) * 100))}%`;
    });
    wrap.addEventListener('pointerleave', () => {
      tip.hidden = true;
      cross.setAttribute('visibility', 'hidden');
      dot.setAttribute('visibility', 'hidden');
    });
    const key = (className, text) => el('span', { className }, [text]);
    return el('figure', { className: 'tt-figure' }, [
      el('figcaption', {}, [
        key('k-net', 'WPM so far'), key('k-raw', 'Raw speed'),
        key('k-pace', `Ghost (${Math.round(pace.wpm)})`),
        result.wrongKeys ? key('k-miss', 'Missed key') : null,
      ]),
      wrap,
    ]);
  }

  function countUp(node, value) {
    if (reducedMotion()) { node.textContent = String(value); return; }
    const start = performance.now();
    const step = now => {
      const t = Math.min(1, Math.max(0, (now - start) / 900));
      node.textContent = String(Math.round(value * (1 - (1 - t) ** 3)));
      if (t < 1 && node.isConnected) requestAnimationFrame(step);
    };
    step(start);
  }

  function renderResults(result, { pace, previousBest, saved, newLicence }) {
    const wpm = Math.round(result.avgWpm);
    const earns = result.durationSec >= LICENCE_MIN_SECONDS;
    const licence = licenceFor(result.avgWpm);
    const gap = wpm - Math.round(previousBest);
    const verdict = !saved ? 'Not saved: too few correct keys to score'
      : !previousBest ? 'First time on the board'
      : gap > 0 ? `New best, up ${gap} WPM`
      : gap === 0 ? 'Level with your best'
      : `${-gap} WPM off your best`;
    const wpmNode = el('strong');
    const stat = (label, value, hint) => el('div', { className: 'tt-stat', title: hint }, [el('span', {}, [label]), el('strong', {}, [value])]);
    const hero = el('div', { className: 'tt-score' }, [
      earns ? licenceBadge(licence, 'is-large') : null,
      el('div', { className: 'tt-score-wpm' }, [wpmNode, el('span', {}, ['WPM'])]),
      el('p', { className: `tt-verdict${saved && (gap > 0 || !previousBest) ? ' is-best' : ''}` }, [verdict]),
      el('p', { className: 'tt-muted' }, [
        newLicence ? `${licence.name} licence earned!`
          : earns ? `${licence.name} pace${licence.next ? `. ${Math.max(1, Math.ceil(licence.next.wpm - result.avgWpm))} more for ${licence.next.name}.` : ''}`
          : `Licences need a test of ${LICENCE_MIN_SECONDS} seconds or longer.`,
      ]),
    ]);
    hero.classList.toggle('has-licence', Boolean(newLicence));
    hero.style.setProperty('--licence', licence.color);

    resultsView.replaceChildren(el('div', { className: 'tt-card tt-report' }, [
      el('h2', {}, [`${durationLabel(result.durationSec)}, ${TEST_LEVELS.find(level => level.id === result.level).name}`]),
      el('div', { className: 'tt-report-grid' }, [
        hero,
        el('div', { className: 'tt-report-side' }, [
          el('div', { className: 'tt-stats' }, [
            stat('Accuracy', `${result.accuracy.toFixed(1)}%`, 'Correct key presses out of all key presses, including typos you fixed'),
            stat('Raw', String(Math.round(result.rawWpm)), 'Speed counting every key, right or wrong'),
            stat('Consistency', `${Math.round(result.consistency)}%`, 'How steady your speed was from second to second'),
            stat('Words', String(result.wordsTyped), 'Words typed correctly'),
            stat('Best streak', String(result.bestStreak), 'Words in a row without a single wrong key'),
          ]),
          buildChart(result, pace),
        ]),
      ]),
      result.missedKeys.length ? el('div', { className: 'tt-missed' }, [
        el('span', {}, ['Keys to practise']),
        ...result.missedKeys.map(({ key, misses }) => el('span', { className: 'tt-keycap' }, [
          el('kbd', {}, [key === ' ' ? 'Space' : key]), `×${misses}`,
        ])),
      ]) : null,
      el('div', { className: 'tt-actions' }, [
        el('button', { className: 'tt-primary', onclick: () => onRestart() }, ['Go again', el('kbd', {}, ['Enter'])]),
        el('button', { className: 'tt-secondary', onclick: () => onExit() }, ['Change test', el('kbd', {}, ['Esc'])]),
      ]),
    ]));
    countUp(wpmNode, wpm);
    // Lands with the badge, once the finish fanfare has made its point.
    if (newLicence) setTimeout(() => onSound('licence'), 600);
  }

  // ---- Page --------------------------------------------------------------
  const page = el('div', { id: 'typing-test-page' }, [setupView, liveView, resultsView]);
  page.style.display = 'none';

  function setPhase(next) {
    phase = next;
    page.dataset.phase = next;
    setupView.hidden = next !== 'setup';
    liveView.hidden = next !== 'live';
    resultsView.hidden = next !== 'results';
    // The 3D world shows through during a run and behind its results.
    page.closest('#menu-overlay')?.classList.toggle('is-test-live', next !== 'setup');
  }

  return {
    el: page,
    show() {
      page.style.display = 'block';
      setPhase('setup');
      noticeEl.hidden = true;
      const { carId, paintHex } = getCar();
      const car = CAR_SUMMARY_LIST.find(item => item.id === carId) || CAR_SUMMARY_LIST[0];
      const paint = PAINT_PALETTE.find(item => item.hex === paintHex)?.name || 'Cobalt';
      carImage.hidden = false;
      carImage.alt = `${car.name} in ${paint}`;
      const scene = sceneUrl(car.id, paint.toLowerCase());
      if (carImage.getAttribute('src') !== scene) carImage.src = scene;
      carNameEl.textContent = car.name;
      carPaintEl.textContent = paint;
      renderSetup();
      startButton.focus({ preventScroll: true });
    },
    hide() {
      page.style.display = 'none';
      liveSession = null;
      setPhase('setup');
    },
    showNotice(text) {
      noticeEl.textContent = text;
      noticeEl.hidden = false;
    },
    startRun(session) {
      page.style.display = 'block';
      document.activeElement?.blur?.();
      liveSession = session;
      wordNodes.forEach(node => node.remove());
      wordNodes = [];
      activeIndex = 0;
      lastNumbersAt = 0;
      setPhase('live');
      panel.classList.remove('is-typo');
      refresh(session);
    },
    refresh,
    showTypo() {
      if (reducedMotion()) return;
      panel.animate([
        { transform: 'translateX(0)' }, { transform: 'translateX(-4px)' },
        { transform: 'translateX(3px)' }, { transform: 'translateX(0)' },
      ], { duration: 150 });
    },
    setCapsLock(on) { capsEl.hidden = !on; },
    // Runs every frame. The WPM itself only changes four times a second, so it stays readable.
    tick(session, pace, now) {
      const elapsed = session.elapsedSec(now);
      const left = Math.ceil(session.durationSec - elapsed);
      setText(timeEl, clock(left));
      timeEl.classList.toggle('is-low', session.started && left <= 5);
      timeBar.style.transform = `scaleX(${1 - elapsed / session.durationSec})`;
      if (lastNumbersAt && now - lastNumbersAt < 250) return;
      lastNumbersAt = now;
      // An average over the first moments means nothing yet.
      const settled = elapsed >= 2;
      const wpm = settled ? session.netWpm(now) : 0;
      const licence = licenceFor(wpm);
      setText(wpmEl, settled ? String(Math.round(wpm)) : '–');
      setText(licenceEl, settled ? `${licence.name} pace` : 'Settling in');
      licenceEl.style.setProperty('--licence', licence.color);
      setText(accuracyEl, `${Math.round(session.accuracy())}%`);
      const gap = Math.round(wpm) - Math.round(pace.wpm);
      setText(gapEl, settled ? `${signed(gap)} WPM vs ${pace.label.toLowerCase()}` : `Ghost: ${pace.label}, ${Math.round(pace.wpm)} WPM`);
      gapEl.dataset.side = !settled ? '' : gap >= 0 ? 'ahead' : 'behind';
    },
    showResults(result, context) {
      liveSession = null;
      renderResults(result, context);
      setPhase('results');
      page.scrollTop = 0;
    },
    updateRecords({ recentTypingTests = [], typingTestBests = {} } = {}) {
      bests = typingTestBests;
      renderSetup();
      if (!recentTypingTests.length) {
        historyList.replaceChildren(el('li', { className: 'tt-empty' }, ['Finish a test and it will show up here.']));
        return;
      }
      const tests = recentTypingTests.slice(0, 7);
      const top = Math.max(1, ...tests.map(test => Number(test.avgWpm) || 0));
      historyList.replaceChildren(...tests.map(test => {
        const wpm = Number(test.avgWpm) || 0;
        const bar = el('i');
        bar.style.width = `${Math.max(2, (wpm / top) * 100)}%`;
        const isBest = Math.round(wpm) === Math.round(bests[bestKey(test.level || 'standard', test.durationSec)] || -1);
        return el('li', {}, [
          el('span', {}, [test.completedAt ? new Date(test.completedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '']),
          el('span', {}, [durationLabel(test.durationSec)]),
          el('span', { className: 'tt-bar' }, [bar]),
          el('strong', {}, [`${Math.round(wpm)} WPM`]),
          el('span', {}, [isBest ? 'Best' : `${Math.round(Number(test.accuracy) || 0)}%`]),
        ]);
      }));
    },
  };
}
