import * as T from 'three';

// Build each architectural assembly once. All its stonework, trim and ironwork
// share a single vertex-coloured geometry when placed in the landscape.
const V = (x, y, z) => new T.Vector3(x, y, z);
const tau = Math.PI * 2;
const stone = ['#ecd3c1', '#dfc6b8', '#e1c4b7', '#cfb1ac', '#f3ddc9'];
const tile = ['#c8613e', '#eb8958', '#dc754c', '#f2a06b', '#ca6b50'];
const gold = '#efb94e',
  blue = '#315b99',
  dark = '#503e4b';
export function random(seed) {
  let n = seed >>> 0;
  return () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296;
}
class Assembly {
  constructor(seed = 73) {
    this.rng = random(seed);
    this.p = [];
    this.n = [];
    this.c = [];
  }
  pick(a) {
    return a[Math.floor(this.rng() * a.length)];
  }
  add(g, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    g.rotateX(rx);
    g.rotateY(ry);
    g.rotateZ(rz);
    g.translate(x, y, z);
    const p = g.attributes.position,
      idx = g.index,
      col = new T.Color(color),
      a = V(),
      b = V(),
      c = V();
    const count = idx?.count ?? p.count;
    for (let i = 0; i < count; i += 3) {
      [a, b, c].forEach((v, j) => v.fromBufferAttribute(p, idx ? idx.getX(i + j) : i + j));
      const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
      for (const v of [a, b, c]) {
        this.p.push(v.x, v.y, v.z);
        this.n.push(n.x, n.y, n.z);
        this.c.push(col.r, col.g, col.b);
      }
    }
    g.dispose();
  }
  box(x, y, z, w, h, d, c, ry = 0, rz = 0) {
    this.add(new T.BoxGeometry(w, h, d), c, x, y, z, 0, ry, rz);
  }
  cyl(x, y, z, rTop, rBot, h, c, n = 16) {
    this.add(new T.CylinderGeometry(rTop, rBot, h, n), c, x, y, z);
  }
  blob(x, y, z, w, h, d, c, detail = 0) {
    this.add(new T.IcosahedronGeometry(1, detail).scale(w, h, d), c, x, y, z, 0, this.rng() * tau);
  }
  prism(points, z, depth, c) {
    const s = new T.Shape();
    points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
    s.closePath();
    this.add(new T.ExtrudeGeometry(s, { depth, bevelEnabled: false }), c, 0, 0, z);
  }
  beam(a, b, r, c, n = 6) {
    const v = b.clone().sub(a),
      g = new T.CylinderGeometry(r, r, v.length(), n);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), v.normalize()));
    const m = a.clone().lerp(b, 0.5);
    this.add(g, c, m.x, m.y, m.z);
  }
  finish() {
    const g = new T.BufferGeometry();
    for (const [name, a] of [
      ['position', this.p],
      ['normal', this.n],
      ['color', this.c],
    ])
      g.setAttribute(name, new T.Float32BufferAttribute(a, 3));
    g.computeBoundingSphere();
    return g;
  }
}
function arch(b, rx, ry, spring, thick, depth, baseZ = 0, fillHeight = 0, shade = stone) {
  for (const side of [-1, 1])
    b.box(side * (rx + thick / 2), spring / 2, baseZ, thick, spring, depth, shade[1]);
  const count = 17;
  for (let i = 0; i < count; i++) {
    let a = (Math.PI * i) / count,
      e = (Math.PI * (i + 1)) / count;
    const pt = (u, r, h) => [Math.cos(u) * r, spring + Math.sin(u) * h];
    if (fillHeight)
      b.prism(
        [
          pt(a, rx + thick - 0.04, ry + thick - 0.04),
          pt(e, rx + thick - 0.04, ry + thick - 0.04),
          [Math.cos(e) * (rx + thick), fillHeight],
          [Math.cos(a) * (rx + thick), fillHeight],
        ],
        baseZ - depth * 0.47,
        depth * 0.94,
        shade[1]
      );
    a += 0.002;
    e -= 0.002;
    const k = i === 8 ? 0.28 : 0;
    b.prism(
      [
        pt(a, rx, ry),
        pt(e, rx, ry),
        pt(e, rx + thick + k, ry + thick + k),
        pt(a, rx + thick + k, ry + thick + k),
      ],
      baseZ - depth / 2 - k,
      depth + k * 2,
      b.pick(shade)
    );
  }
}
function pennant(b, x, y, z, size = 1) {
  b.cyl(x, y + 1.5 * size, z, 0.075 * size, 0.095 * size, 3 * size, '#785243', 8);
  b.blob(x, y + 3.04 * size, z, 0.16 * size, 0.19 * size, 0.16 * size, gold);
  b.prism(
    [
      [x, y + 2.95 * size],
      [x + 1.25 * size, y + 2.77 * size],
      [x + 2.9 * size, y + 2.43 * size],
      [x + 1.4 * size, y + 2.36 * size],
      [x, y + 2.08 * size],
    ],
    z,
    0.055 * size,
    blue
  );
}
function crest(b, x, y, z, s = 1) {
  b.prism(
    [
      [-0.85, 1],
      [0.85, 1],
      [0.78, -0.44],
      [0, -1.12],
      [-0.78, -0.44],
    ].map(([a, c]) => [x + a * s, y + c * s]),
    z,
    0.13,
    gold
  );
  b.prism(
    [
      [-0.72, 0.88],
      [0.72, 0.88],
      [0.66, -0.38],
      [0, -0.93],
      [-0.66, -0.38],
    ].map(([a, c]) => [x + a * s, y + c * s]),
    z - 0.035,
    0.06,
    blue
  );
  b.blob(x, y + 0.3 * s, z - 0.08, 0.32 * s, 0.32 * s, 0.08, gold, 1);
  for (const dy of [-0.14, -0.4])
    b.prism(
      [
        [-0.42, 0],
        [-0.18, 0.09],
        [0.1, 0],
        [0.39, 0.1],
        [0.39, -0.04],
        [0.1, -0.14],
        [-0.18, -0.05],
        [-0.42, -0.14],
      ].map(([a, c]) => [x + a * s, y + (dy + c) * s]),
      z - 0.09,
      0.08,
      gold
    );
}
function windowBay(b, x, y, z, s = 1) {
  const outline = [
    [-0.78, 0],
    [0.78, 0],
    [0.78, 1.78],
    [0.52, 2.24],
    [0, 2.64],
    [-0.52, 2.24],
    [-0.78, 1.78],
  ];
  for (const [k, offset, color] of [
    [1.28, 0.04, stone[0]],
    [1.04, -0.08, '#927974'],
    [0.86, -0.15, dark],
  ])
    b.prism(
      outline.map(([a, h]) => [x + a * s * k, y + h * s * k]),
      z + offset,
      0.32,
      color
    );
  for (let j = 0; j < 4; j++)
    for (let i = -1; i <= 1; i++)
      b.prism(
        [
          [0, 0.21],
          [0.13, 0],
          [0, -0.21],
          [-0.13, 0],
        ].map(([a, h]) => [x + (i * 0.34 + a) * s, y + (0.36 + j * 0.43 + h) * s]),
        z - 0.19,
        0.06,
        '#db9d56'
      );
  b.box(x, y - 0.13 * s, z, 2.18 * s, 0.31 * s, 0.72 * s, stone[0]);
}
function tower(b, roof = true, r = 5, h = 12) {
  const n = 20;
  b.cyl(0, h * 0.5, 0, r, r * 1.075, h, stone[1], n);
  b.cyl(0, 0.65, 0, r * 1.11, r * 1.18, 1.3, stone[2], n);
  // Narrow recessed joints separate staggered ashlar courses.
  for (let row = 0; row < 9; row++) {
    const height = h / 9,
      rad = r * (1.073 - (0.073 * row) / 9);
    for (let j = 0; j < 14; j++) {
      const a = (tau * (j + (row % 2) * 0.5)) / 14,
        e = a + tau / 14 - 0.007,
        mid = (a + e) / 2;
      const bottom = row * height + 0.035,
        top = (row + 1) * height - 0.025;
      const ps = [
        [a, bottom],
        [mid, bottom],
        [a, top],
        [mid, bottom],
        [mid, top],
        [a, top],
        [mid, bottom],
        [e, bottom],
        [mid, top],
        [e, bottom],
        [e, top],
        [mid, top],
      ];
      const g = new T.BufferGeometry();
      g.setAttribute(
        'position',
        new T.Float32BufferAttribute(
          ps.flatMap(([v, y]) => [Math.sin(v) * (rad + 0.095), y, Math.cos(v) * (rad + 0.095)]),
          3
        )
      );
      b.add(g, b.pick(stone));
    }
  }
  for (let row = 0; row < 4; row++)
    for (let j = 0; j < 4; j++) {
      const a = (j / 6 + row * 0.11) * tau,
        rad = r * (1.07 - (0.066 * row) / 5);
      b.box(
        rad * Math.sin(a),
        1.6 + row * h * 0.143,
        rad * Math.cos(a),
        r * 0.53,
        0.48,
        0.18,
        b.pick(stone),
        a
      );
    }
  windowBay(b, 0, h * 0.39, -r * 1.045, 1.16);
  for (const [dh, rr, hh, c] of [
    [-0.65, 1.04, 0.39, 3],
    [-0.28, 1.12, 0.36, 2],
    [0.16, 1.17, 0.46, 0],
    [1.04, 1.15, 1.45, 1],
    [1.82, 1.19, 0.25, 0],
  ]) {
    b.cyl(0, h + dh, 0, r * rr, r * (rr - 0.015), hh, stone[c], n);
  }
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12;
    b.box(
      r * 1.07 * Math.sin(a),
      h + 2.45,
      r * 1.07 * Math.cos(a),
      r * 0.4,
      1.28,
      r * 0.29,
      stone[i % 5],
      a
    );
  }
  if (roof) {
    const eave = h + 2.45,
      rh = r * 1.36,
      rows = 6;
    for (let row = 0; row < rows; row++) {
      let v = row / rows,
        u = (row + 1) / rows,
        outer = r * 1.17 * Math.pow(1 - v, 1.23),
        inner = r * 1.17 * Math.pow(1 - u, 1.23);
      b.cyl(0, eave + ((v + u) * rh) / 2, 0, inner, outer, (u - v) * rh + 0.1, tile[row % 5], 16);
      const steps = Math.max(5, 18 - row * 2);
      for (let i = 0; i < steps; i++) {
        const a = (tau * (i + (row % 2) * 0.48)) / steps,
          l = a - (tau * 0.485) / steps,
          k = a + (tau * 0.485) / steps;
        const pt = (u, rad, y) => [Math.sin(u) * rad, y, Math.cos(u) * rad];
        const yy = eave + v * rh,
          hh = eave + u * rh + 0.09;
        const p = [
          pt(l, outer + 0.14, yy),
          pt(a, outer + 0.28, yy - 0.31),
          pt(k, outer + 0.14, yy),
          pt(k, inner + 0.04, hh),
          pt(l, inner + 0.04, hh),
        ];
        const g = new T.BufferGeometry();
        g.setAttribute(
          'position',
          new T.Float32BufferAttribute([p[0], p[1], p[4], p[1], p[3], p[4], p[1], p[2], p[3]].flat(), 3)
        );
        b.add(g, b.pick(tile));
        const edge = p.slice(0, 3).map(([x, y, z]) => [x * 0.985, y - 0.14, z * 0.985]);
        const lip = new T.BufferGeometry();
        lip.setAttribute(
          'position',
          new T.Float32BufferAttribute(
            [
              p[0],
              edge[0],
              p[1],
              p[1],
              edge[0],
              edge[1],
              p[1],
              edge[1],
              p[2],
              p[2],
              edge[1],
              edge[2],
            ].flat(),
            3
          )
        );
        b.add(lip, '#9e5446');
      }
    }
    pennant(b, 0, eave + rh, 0, 1.3);
  }
}
function gate(b) {
  arch(b, 10.8, 7.4, 4.9, 1.55, 5.2, 0, 15.55);
  for (const side of [-1, 1])
    for (let row = 0; row < 7; row++) {
      let y = 1.2 + row * 2.14;
      const inner = y < 5 ? 12.45 : Math.sqrt(Math.max(0, 1 - ((y - 4.9) / 9.1) ** 2)) * 12.5;
      const w = 12.35 - inner;
      if (w > 0.9) b.box(side * (12.3 - w / 2), y, -2.49, w - 0.12, 1.95, 0.3, stone[(row + 2) % 5]);
    }
  b.box(0, 15.7, 0, 26, 0.72, 5.8, stone[0]);
  for (let i = -5; i <= 5; i++) b.box(i * 2.42, 16.6, -1.98, 1.65, 1.45, 1.55, stone[(i + 5) % 5]);
  for (let i = -9; i <= 9; i++) {
    const x = i * 1.02,
      top = 4.9 + 7.4 * Math.sqrt(1 - (x / 10.8) ** 2);
    if (top < 8) continue;
    b.box(x, (top + 8) / 2, -0.85, 0.3, top - 8 + 0.24, 0.33, '#57424a');
    b.cyl(x, 7.77, -0.85, 0.23, 0.01, 0.65, '#493a44', 4);
  }
  for (const y of [8.6, 9.85, 11.1]) {
    const w = 21.6 * Math.sqrt(1 - ((y - 4.9) / 7.4) ** 2);
    b.box(0, y, -0.89, w, 0.31, 0.42, '#624c48');
  }
  crest(b, 0, 14.16, -2.86, 1.16);
}
function house(b) {
  b.box(0, 4.6, 0, 9, 9.2, 14, stone[1]);
  b.prism(
    [
      [-4.5, 9],
      [4.5, 9],
      [0, 14],
    ],
    -7,
    14,
    stone[0]
  );
  for (const s of [-1, 1])
    for (let row = 0; row < 5; row++)
      for (let j = 0; j < 9; j++) {
        const x = s * (4.43 - row * 0.9);
        b.box(x, 9.12 + row * 0.99, -6.84 + j * 1.7, 1.76, 0.38, 1.67, b.pick(tile), 0, -s * 0.82);
      }
  windowBay(b, 0, 6.2, -7.11, 0.92);
  windowBay(b, -2.8, 1.2, -7.12, 0.78);
  windowBay(b, 2.8, 1.2, -7.12, 0.78);
  b.prism(
    [
      [-1.18, 0],
      [1.18, 0],
      [1.18, 3],
      [0, 3.9],
      [-1.18, 3],
    ],
    -7.13,
    0.26,
    '#65443c'
  );
  for (const x of [-4.42, 4.42]) b.box(x, 5, 0, 0.46, 10, 14.18, stone[0]);
}
function tree(b) {
  b.beam(V(0, 0, 0), V(0.45, 4.9, 0.28), 0.47, '#8b5746', 7);
  for (let i = 0; i < 5; i++) {
    let a = i * 2.39,
      x = Math.sin(a) * 1.8,
      z = Math.cos(a) * 1.8,
      y = 4.5 + (i % 3) * 0.7;
    b.beam(V(0.2, 2, 0), V(x, y, z), 0.25, '#926345', 6);
    b.blob(
      x,
      y + 0.9,
      z,
      2.15,
      2.15,
      2.05,
      ['#e8b850', '#f6ce73', '#eebd55', '#f7d788', '#dba647'][i],
      0
    );
  }
  b.blob(0, 7.2, 0, 2.42, 2.08, 2.24, '#f6d07b', 1);
}
function island(b) {
  const count = 11,
    rings = [[], [], [], []];
  for (let i = 0; i < count; i++) {
    const a = (i * tau) / count,
      r = 0.84 + b.rng() * 0.17,
      y = b.rng() * 0.055;
    for (const [j, k, h] of [
      [0, 1.13, -1],
      [1, 1.035, -0.45],
      [2, 0.91, y - 0.1],
      [3, 0.84, y],
    ])
      rings[j].push([r * k * Math.cos(a), h, r * k * Math.sin(a)]);
  }
  for (let i = 0; i < count; i++) {
    const j = (i + 1) % count;
    for (let k = 0; k < 3; k++) {
      let p = [rings[k][i], rings[k + 1][i], rings[k][j], rings[k][j], rings[k + 1][i], rings[k + 1][j]];
      let g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(p.flat(), 3));
      b.add(g, k === 2 ? '#cfb977' : b.pick(['#c6a6aa', '#d4b9b0', '#b8a1ae', '#d6bdb0']));
    }
    let g = new T.BufferGeometry();
    g.setAttribute(
      'position',
      new T.Float32BufferAttribute([[0, 0.05, 0], rings[3][j], rings[3][i]].flat(), 3)
    );
    b.add(g, b.pick(['#dec780', '#dcc47c', '#e2cb8a']));
  }
}
export function buildKit(extra = {}) {
  const makers = {
    tower: (b) => tower(b),
    watch: (b) => tower(b, false),
    gate,
    house,
    tree,
    island,
    reed: (b) => {
      for (let i = 0; i < 7; i++)
        b.add(
          new T.ConeGeometry(0.13, 0.85 + b.rng() * 0.6, 3),
          i % 2 ? '#b4ab60' : '#82955c',
          (b.rng() - 0.5) * 0.8,
          0.42,
          (b.rng() - 0.5) * 0.8,
          0,
          0,
          (b.rng() - 0.5) * 0.55
        );
    },
    rock: (b) => b.blob(0, 0, 0, 1, 1, 1, '#cab6b1', 0),
    cloud: (b) => {
      for (let i = 0; i < 5; i++)
        b.blob((i - 2) * 1.8, 1.2 * Math.sin(i * 0.8), 0, 2.4, 1.2 + (i % 3) * 0.45, 1.8, '#fff0df', 1);
    },
    merlon: (b) => {
      b.box(0, 0.36, 0, 1.05, 0.72, 2.44, stone[2]);
      b.box(0, 0.8, 0, 1.17, 0.18, 2.44, stone[0]);
      b.box(0, 1.15, 0, 1.12, 0.73, 1.49, stone[1]);
      b.box(0, 1.56, 0, 1.2, 0.14, 1.53, stone[0]);
    },
    flag: (b) => {
      b.cyl(0, 1.6, 0, 0.12, 0.16, 3.2, '#7a5943');
      pennant(b, 0, 3, 0, 0.95);
    },
    wall: (b) => {
      b.box(0, 3, 0, 1, 6, 1, stone[1]);
      b.box(0, 5.85, 0, 1.1, 0.45, 1.05, stone[0]);
    },
    lily: (b) => {
      b.cyl(0, 0, 0, 0.75, 0.75, 0.08, '#94bc70', 9);
      for (let i = 0; i < 7; i++)
        b.blob(0.23 * Math.sin(i), 0.13, 0.23 * Math.cos(i), 0.22, 0.13, 0.24, '#fff2db');
      b.blob(0, 0.21, 0, 0.17, 0.14, 0.16, gold);
    },
    glint: (b) => b.blob(0, 0, 0, 1, 0.016, 0.12, '#9cdcd3'),
    ...extra,
  };
  return Object.fromEntries(
    Object.entries(makers).map(([id, fn]) => {
      const b = new Assembly();
      fn(b);
      return [id, b.finish()];
    })
  );
}
export { arch, crest, windowBay, pennant, stone, tile, gold, blue, V };
