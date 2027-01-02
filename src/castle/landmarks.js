import * as T from 'three';
import { arch, crest, windowBay, pennant, stone, gold, blue, V } from './kit.js';
import { sample, smooth } from './route.js';

const tau = 2 * Math.PI,
  tileRoof = '#ce7350';
const vaultStone = ['#aba1ac', '#a297a5', '#ada6ad', '#c8b5b2', '#b6a5ae'];
function column(b, x, h, r = 1) {
  for (const [y, rt, rb, ht] of [
    [0.43, 1.45, 1.58, 0.86],
    [1.13, 1.14, 1.41, 0.54],
    [h / 2 + 0.6, 0.82, 1.03, h - 1.7],
    [h - 0.4, 1.22, 0.9, 0.67],
    [h + 0.09, 1.42, 1.25, 0.36],
  ])
    b.cyl(x, y, 0, rt * r, rb * r, ht, stone[2], 8);
}
function roof(b, rx, ry, spring, depth, c) {
  for (let i = 0; i < 14; i++) {
    const a = (Math.PI * i) / 14,
      e = (Math.PI * (i + 1)) / 14;
    const pt = (v, k) => [Math.cos(v) * (rx + k), spring + Math.sin(v) * (ry + k)];
    b.prism([pt(a, 0), pt(e, 0), pt(e, 1.4), pt(a, 1.4)], -depth / 2, depth, c[i % c.length]);
  }
}
function vaultBay(b, hall) {
  const spring = hall ? 8.4 : 4.1,
    rx = hall ? 14.6 : 14.2,
    ry = hall ? 8.1 : 6.1;
  roof(
    b,
    rx,
    ry,
    spring,
    1,
    hall ? ['#c1a9a5', '#c8b2a8', '#d0bab0'] : ['#656279', '#68657a', '#716a7d']
  );
  for (const side of [-1, 1]) {
    const x = side * (rx + 0.64);
    if (hall) {
      b.box(x, 1.75, 0, 1.38, 3.5, 1, stone[1]);
      b.box(x, spring - 0.48, 0, 1.38, 0.96, 1, stone[1]);
      for (const z of [-0.36, 0.36]) b.box(x, 5.65, z, 1.38, 4.45, 0.28, stone[1]);
      b.box(x - side * 0.25, 3.51, 0, 1.65, 0.29, 1, stone[0]);
      b.box(x - side * 0.25, spring - 0.85, 0, 1.58, 0.29, 1, stone[0]);
    } else b.box(x, spring / 2, 0, 1.38, spring, 1, '#777184');
  }
}
function rib(b, hall) {
  const rx = hall ? 12.65 : 13.7,
    h = hall ? 8.4 : 4.1,
    ry = hall ? 7.9 : 6;
  arch(b, rx, ry, h, 0.72, 0.96, 0, 0, hall ? stone : vaultStone);
  for (const side of [-1, 1]) {
    column(b, side * rx, h, 0.9);
    if (hall) {
      b.box(side * rx, 1.7, 0, 2.32, 0.34, 2.1, stone[0]);
      b.box(side * rx, 6.9, 0, 1.98, 0.34, 1.8, stone[0]);
      for (const dz of [-1, 1])
        for (let i = 0; i < 7; i++) {
          const point = (k) => {
            let a = ((k / 7) * Math.PI) / 2;
            return V(side * rx * Math.cos(a), h + ry * Math.sin(a), (dz * 6 * k) / 7);
          };
          b.beam(point(i), point(i + 1), 0.23, stone[0], 7);
        }
      b.box(side * 11.98, 7.1, 0.34, 1.1, 3.5, 0.13, blue);
      crest(b, side * 11.98, 7.52, 0.2, 0.54);
    }
  }
}
function torch(b) {
  b.cyl(0, 0.18, 0, 0.55, 0.7, 0.36, '#867169', 8);
  b.cyl(0, 0.91, 0, 0.16, 0.27, 1.24, '#57464b', 8);
  b.cyl(0, 1.59, 0, 0.67, 0.31, 0.52, '#806655', 9);
  b.blob(0, 2.11, 0, 0.39, 0.68, 0.39, '#ffa02d');
  b.blob(0.08, 2.04, -0.19, 0.22, 0.41, 0.22, '#fff4ab');
}
function wheel(b) {
  for (const z of [-0.75, 0.75]) {
    b.add(new T.TorusGeometry(3.35, 0.21, 5, 20), '#754c3a', 0, 0, z);
    for (let i = 0; i < 10; i++) {
      let a = (i * tau) / 10;
      b.beam(V(0, 0, z), V(3.3 * Math.cos(a), 3.3 * Math.sin(a), z), 0.15, '#855c43');
    }
  }
  for (let i = 0; i < 16; i++) {
    let a = (i * tau) / 16;
    b.box(3.52 * Math.cos(a), 3.52 * Math.sin(a), 0, 0.28, 0.98, 1.85, '#ab7651', 0, a);
  }
  b.beam(V(0, 0, -1.3), V(0, 0, 1.3), 0.43, '#5a4a45');
}
function keep(b) {
  b.box(0, 7.5, 0, 13, 15, 12, stone[1]);
  b.box(0, 14.7, 0, 14, 1.1, 13, stone[0]);
  for (let i = -2; i <= 2; i++)
    for (const s of [-1, 1]) {
      b.box(i * 2.55, 16, s * 5.85, 1.75, 1.9, 1.4, stone[2]);
      b.box(s * 6, 16, i * 2.43, 1.45, 1.9, 1.52, stone[0]);
    }
  for (const x of [-4, 0, 4]) windowBay(b, x, 8.4, -6.14, 0.96);
  crest(b, 0, 5.1, -6.15, 1.15);
}
function fountain(b) {
  b.cyl(0, 0.6, 0, 3.8, 4, 1.2, stone[2]);
  b.cyl(0, 1.23, 0, 3.53, 3.53, 0.09, '#60c3c3', 24);
  b.cyl(0, 2.13, 0, 0.45, 0.78, 1.9, stone[0]);
  b.cyl(0, 3, 0, 1.62, 0.53, 0.68, stone[1]);
  b.blob(0, 3.82, 0, 0.3, 0.65, 0.31, '#a8e1e0', 1);
}
function market(b) {
  for (const x of [-2.1, 2.1]) for (const z of [-1.4, 1.4]) b.box(x, 1.7, z, 0.16, 3.4, 0.16, '#865b42');
  for (let i = 0; i < 8; i++)
    for (const s of [-1, 1])
      b.box(-2.28 + i * 0.65, 3.48, s * 0.83, 0.66, 0.16, 1.95, i % 2 ? '#e9c989' : blue, 0, 0);
  b.box(0, 1, 0, 4.7, 0.35, 2.6, '#996a4e');
  for (let i = 0; i < 9; i++)
    b.blob(-1.8 + i * 0.43, 1.38, 0.28, 0.25, 0.27, 0.24, i % 2 ? '#c78642' : '#e9b755');
}
function bridgePier(b) {
  // A real opening through the longitudinal arcade, viewed from the valley.
  arch(b, 5.1, 4.8, 0.12, 1.1, 1.55, 0, 6.28);
}
function king(b) {
  b.cyl(0, 1.3, 0, 2.1, 2.6, 2.6, stone[2], 8);
  b.cyl(0, 4.45, 0, 0.88, 1.75, 3.9, '#af9893', 8);
  b.blob(0, 7.05, 0, 1.05, 1.12, 0.88, stone[0], 1);
  b.cyl(0, 8.04, 0, 1.13, 1, 0.65, gold, 8);
  for (let i = 0; i < 6; i++)
    b.cyl(
      Math.sin((i * tau) / 6) * 0.88,
      8.62,
      Math.cos((i * tau) / 6) * 0.88,
      0.02,
      0.33,
      0.74,
      gold,
      4
    );
}
export const buildings = {
  hallShell: (b) => vaultBay(b, true),
  hallRib: (b) => rib(b, true),
  vaultShell: (b) => vaultBay(b, false),
  vaultRib: (b) => rib(b, false),
  torch,
  wheel,
  keep,
  fountain,
  market,
  arcade: bridgePier,
  king,
  pillar: (b) => column(b, 0, 8.4, 1.08),
  window: (b) => {
    arch(b, 1.33, 1.63, 2.4, 0.27, 0.49);
    for (const x of [-0.48, 0.48]) b.box(x, 1.62, 0, 0.11, 3.24, 0.13, gold);
    for (const y of [1.24, 2.65]) b.box(0, y, 0, 2.64, 0.11, 0.16, gold);
  },
  banner: (b) => {
    b.box(0, 0, 0, 2.3, 4.6, 0.14, blue);
    crest(b, 0, 0.56, -0.14, 0.96);
    b.box(0, 2.35, 0, 2.8, 0.18, 0.26, gold);
  },
  bench: (b) => {
    b.box(0, 0.8, 0, 2.7, 0.28, 0.88, '#96684f');
    for (const x of [-0.95, 0.95]) b.box(x, 0.38, 0, 0.23, 0.76, 0.77, '#795446');
  },
  crystal: (b) => {
    for (let i = 0; i < 4; i++)
      b.add(
        new T.OctahedronGeometry(1).scale(0.35, 0.85 + i * 0.22, 0.38),
        i % 2 ? '#77dfed' : '#8caef1',
        i * 0.36 - 0.6,
        0.62,
        (i % 2) * 0.33,
        0,
        0,
        (i - 1) * 0.22
      );
  },
  chain: (b) => {
    for (let i = 0; i < 13; i++)
      b.add(
        new T.TorusGeometry(0.23, 0.062, 4, 8),
        '#554b4d',
        0,
        i * 0.32,
        0,
        0,
        ((i % 2) * Math.PI) / 2
      );
  },
  plank: (b) => {
    b.box(0, -0.29, 0, 20.3, 0.38, 0.91, '#6e503f');
    for (let i = 0; i < 15; i++) {
      const x = (i - 7) * 1.35;
      b.box(
        x,
        -0.075,
        0,
        1.322,
        0.15,
        0.885,
        ['#a97351', '#b48058', '#b38560', '#9f7153', '#bb8960'][i % 5]
      );
      for (let j = 0; j < 2; j++) b.box(x + 0.22 * j, 0.004, 0, 0.012, 0.008, 0.74, '#8d684e');
    }
    for (const s of [-1, 1]) {
      b.box(s * 8.6, 0.033, 0, 0.45, 0.066, 0.9, '#635652');
      b.cyl(s * 8.6, 0.09, 0, 0.105, 0.12, 0.064, '#978371', 6);
    }
  },
  belfry: (b) => {
    for (const x of [-1.7, 1.7]) for (const z of [-1.5, 1.5]) b.box(x, 2, z, 0.52, 4, 0.52, stone[1]);
    b.box(0, 4, 0, 4.7, 0.45, 4.4, stone[0]);
    b.cyl(0, 5.55, 0, 0, 3.42, 3, tileRoof, 4);
    b.box(0, 3.45, 0, 3.7, 0.32, 0.38, '#755441');
  },
  bell: (b) => {
    b.cyl(0, 0, 0, 0.61, 1.17, 1.7, '#b88a50', 12);
    b.cyl(0, -0.94, 0, 1.24, 1.42, 0.3, gold, 12);
    b.blob(0, -1.19, 0, 0.33, 0.44, 0.33, '#755844');
  },
  torrent: (b) => {
    for (let i = 0; i < 7; i++)
      b.box(i * 0.51 - 1.54, 0, Math.sin(i) * 0.19, 0.55, 1, 0.29, i % 3 ? '#7cd1d0' : '#c0ebe4');
  },
  lantern: (b) => {
    b.box(0, 0, 0, 0.66, 1.04, 0.66, '#ffd583');
    b.cyl(0, 0.64, 0, 0.11, 0.58, 0.35, '#71574d', 4);
    b.box(0, -0.56, 0, 0.74, 0.13, 0.74, '#745347');
    for (const x of [-0.31, 0.31])
      for (const z of [-0.31, 0.31]) b.box(x, 0, z, 0.09, 1.13, 0.09, '#6f5244');
  },
  inlay: (b) => b.box(0, 0, 0, 0.16, 0.07, 1, gold),
  sunpatch: (b) => {
    for (const x of [-0.25, 0.25])
      for (const z of [-0.26, 0.26]) b.box(x, 0, z, 0.47, 0.002, 0.48, '#ecd2aa');
  },
};
function covered(id, t) {
  if (id === 'hall') return t > 0.095 && t < 0.9;
  if (id === 'descent') return t > 0.3;
  if (id === 'spring') return t < 0.37;
  return id === 'vault';
}
export function underground(id, t) {
  if (id === 'vault') return 1;
  if (id === 'descent') return smooth((t - 0.3) / 0.18);
  if (id === 'spring') return 1 - smooth((t - 0.19) / 0.2);
  return 0;
}
export function decorate({ id, put, at, path, rng, span, materials, ribbon }) {
  const L = path.length,
    D = (t) => L * t,
    config = {};
  const shore = (d, side, w = 10, h = 0) => {
    at('island', d, side * (12 + w * 0.66), h, w, 9, w * 1.12);
  };
  const flagline = (step = 18) => {
    for (let d = 8; d < L - 4; d += step) for (const sign of [-1, 1]) at('flag', d, sign * 10.7, 1, 0.7);
  };
  function arcade(first = 7, last = L, step = 12.1) {
    for (let d = first; d < last; d += step)
      for (const s of [-1, 1]) {
        const p = sample(path, d);
        if (
          (id === 'spiral' || id === 'bells') &&
          path.samples.some((f) => p.p.y - f.p.y > 6 && Math.hypot(p.p.x - f.p.x, p.p.z - f.p.z) < 23)
        )
          continue;
        const bottom = Math.max(6.6, p.p.y + 5.3);
        at('arcade', d, s * 7.9, -bottom - 1.35, step / 12.2, bottom / 6.3, 1, Math.PI / 2);
      }
  }
  if (id === 'gate') {
    arcade();
    for (const s of [-1, 1]) {
      at('flag', 40, s * 10.6, 1, 0.76);
      at('lantern', 40, s * 10.6, 3.35, 0.92);
    }
    return config;
  }
  if (['hall', 'descent', 'vault', 'spring'].includes(id)) {
    const hall = id === 'hall',
      spacing = hall ? 12 : 10;
    const first = id === 'descent' ? D(0.3) : hall ? D(0.095) : 0,
      last = id === 'spring' ? D(0.37) : hall ? D(0.9) : L;
    const bays = Math.ceil((last - first) / spacing),
      width = (last - first) / bays;
    for (let i = 0; i < bays; i++) {
      const d = first + (i + 0.5) * width;
      at(hall ? 'hallShell' : 'vaultShell', d, 0, -0.18, 1, 1, width + 1.0);
      at(hall ? 'hallRib' : 'vaultRib', first + i * width);
      for (const side of [-1, 1]) {
        at(hall ? 'torch' : 'lantern', d, side * (hall ? 11.65 : 12.1), hall ? 0 : 3.5, 1);
        if (hall) {
          at('window', d, side * 14.7, 3.55, 1.12, 1.04, 1, (side * Math.PI) / 2);
          at('banner', d - 3.9, side * 13.5, 5.84, 0.79, 0.96, 0.7, -side * 0.72);
          at('bench', d + 2, side * 12.45, 0, 1, 1, 1, Math.PI / 2);
        } else if (i % 2 === 0) {
          at('crystal', d + 2, side * 10.6, 0.4, 1.1);
          at('chain', d, side * 13.1, 3.9, 0.67);
        }
      }
      if (hall && i % 2 === 0) at('sunpatch', d, 3, 0.062, 6.8, 1, 2.22, -0.49);
    }
    at(hall ? 'hallRib' : 'vaultRib', last);
    config.noRail = (d) => covered(id, d / L);
    config.noWater = true;
    ribbon(hall ? materials.trim : materials.channel, -15, 15, -0.14);
    if (hall) for (const s of [-1, 1]) ribbon(materials.paving, s * 10.1, s * 14.8, 0.035);
    if (id === 'descent' || id === 'spring') {
      const d = id === 'spring' ? last : first;
      for (const s of [-1, 1]) {
        at('watch', d, s * 18, -1, 0.78, 0.87, 0.78);
        for (let j = 0; j < 4; j++)
          at('island', Math.max(0, Math.min(L, d + (j - 1) * 12)), s * 23, 5.2, 10, 15, 16);
      }
      at('keep', d, id === 'spring' ? -29 : 30, 7, 1.15);
      if (id === 'spring') {
        at('wheel', D(0.65), 16, 2.9, 1.35);
        at('house', D(0.65), 24, 1, 0.98);
        at('torrent', D(0.64), 15, -0.4, 1, 4, 1);
        at('gate', D(0.85), 0, 0, 1, 0.92, 1);
      }
    }
    return config;
  }
  switch (id) {
    case 'court':
      for (const side of [-1, 1]) {
        for (let d = 12; d < L; d += 25) {
          shore(d, side, 16, -0.36);
          at('market', d, side * 16, 0, 1.2);
          at('banner', d, side * 13.5, 4.3);
        }
      }
      at('fountain', D(0.55), -19, 0, 1.28);
      at('house', D(0.57), 26, 0, 1.6);
      at('gate', D(0.87));
      break;
    case 'oak':
      for (let d = 3; d < L; d += 7.8)
        for (const s of [-1, 1]) {
          shore(d, s, 10, -0.2);
          at('tree', d, s * (14 + rng() * 4), 0, 0.95 + rng() * 0.67);
        }
      at('house', D(0.64), -27, 2, 0.92);
      at('tower', D(0.68), -32, 1, 0.48, 1, 0.48);
      break;
    case 'rampart':
      config.farShore = 91;
      put('tower', -12, 4, span * 0.48, 1.15, 1.42, 1.15);
      arcade();
      flagline(15);
      break;
    case 'keeps':
      arcade();
      for (const [d, s] of [
        [D(0.23), 1],
        [D(0.73), -1],
      ]) {
        shore(d, s, 19);
        at('keep', d, s * 23, 0, 1.25);
        at('tower', d + 10, s * 30, 0, 0.92);
        at('watch', d - 13, s * 17, 0, 0.8);
      }
      at('gate', D(0.54), 0, 0, 1, 1.22, 1.8);
      break;
    case 'spiral':
      put('island', 39, 1, 66, 23, 12, 23);
      put('tower', 39, 0.2, 66, 3.35, 2.95, 3.35);
      arcade(69, L - 21, 13);
      flagline(21);
      config.farShore = 128;
      break;
    case 'drawbridge': {
      const start = D(0.33),
        end = D(0.55),
        gapA = D(0.5),
        gapB = D(0.55);
      config.omit = (d) => d >= start && d < end;
      const n = Math.ceil((gapA - start) / 0.91);
      for (let i = 0; i < n; i++)
        at('plank', start + ((i + 0.5) * (gapA - start)) / n, 0, 0, 1, 1, (gapA - start) / n / 0.91);
      for (const s of [-1, 1]) {
        at('watch', gapA - 2, s * 13, -2, 0.51, 0.7, 0.51);
        at('chain', gapA - 6, s * 10.7, 0.9, 1.2);
        at('watch', gapB + 3, s * 14, -3, 0.59, 0.79, 0.59);
      }
      for (const s of [-1, 1]) {
        at('wall', start + 9, s * 8.5, -1.8, 1, 0.24, 19);
      }
      at('gate', D(0.85));
      arcade(7, start - 4);
      arcade(gapB + 7);
      break;
    }
    case 'bells':
      put('watch', -31, 0, 60, 1.33, 1.7, 1.33);
      put('tower', -79, 1, 76, 0.95, 1.55, 0.95);
      put('belfry', -31, 24, 60, 1.55);
      put('bell', -31, 27.1, 60, 1.19);
      put('belfry', -79, 23, 76, 1.15);
      put('bell', -79, 25.3, 76, 0.93);
      arcade(7, 40);
      arcade(L - 36);
      flagline(25);
      config.farShore = 105;
      break;
    case 'falls':
      for (let d = D(0.15); d < D(0.85); d += 8) {
        for (const s of [-1, 1]) at('pillar', d, s * 12.1, 0, 1.1);
        at('wall', d, 0, 9, 26, 0.17, 8.5);
        at('island', d, -28, 7, 13, 19, 11);
      }
      for (let i = 0; i < 5; i++) at('torrent', D(0.48) + 3.3 * i, -16, 1, 1, 14, 1);
      arcade();
      break;
    case 'round':
      config.farShore = 89;
      put('island', -9, 0, span * 0.5, 13, 6, 19);
      put('fountain', -10, 0.2, span * 0.5, 1.9, 0.95, 1.9);
      put('king', -10, 1.5, span * 0.5, 1.12);
      flagline(17);
      break;
    case 'loop':
      for (let d = 66; d < L - 112; d += 2)
        for (const s of [-1, 1]) at('inlay', d, s * 9.63, 0.036, 1, 1, 2.03);
      for (let d = 75; d < L - 117; d += 8)
        for (const s of [-1, 1]) at('merlon', d, s * 10.64, -1.42, 1.13, 0.99, 2.75);
      for (const s of [-1, 1]) {
        put('island', s < 0 ? -20 : 48, -1, 68, 9, 14, 14);
        put('keep', s < 0 ? -18 : 46, -1, 70, 0.64, 1.78, 0.9);
      }
      put('tower', -65, 2, 75, 1.45);
      put('house', -61, 2, 59, 1.3);
      put('keep', -27, 0, 100, 1.6);
      put('tower', -39, 0, 104, 1.08);
      for (const [x, z] of [
        [-13, 70],
        [41, 69],
      ])
        put('watch', x, -3, z, 0.91, 1.8, 0.91);
      config.farShore = 100;
      break;
    case 'bypass':
      config.farShore = 84;
      for (let i = 0; i < 4; i++) at('gate', D(0.24 + 0.17 * i), 0, 0, 1, 1.1 + i * 0.09, 0.72);
      at('king', D(0.51), 22, 0, 1.4);
      flagline(21);
      break;
    case 'return':
      flagline(15);
      arcade();
      at('gate', D(0.65));
      for (const s of [-1, 1]) {
        at('tower', D(0.65), s * 16, -1, 1.05);
        at('house', D(0.8), s * 24, 0, 1.25);
        shore(D(0.74), s, 17);
      }
      break;
    default:
      arcade();
      flagline(32);
  }
  return config;
}
