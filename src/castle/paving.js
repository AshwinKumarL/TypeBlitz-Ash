import * as T from 'three';
import { random } from './kit.js';

// A periodic clipped Voronoi mosaic. The bevel is drawn inside the same cell
// as the flagstone, so even the smallest stones keep a consistent mortar gap.
export function paving() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const c = canvas.getContext('2d'),
    rng = random(1149),
    size = 1024,
    count = 9,
    step = size / count;
  c.fillStyle = '#9e8985';
  c.fillRect(0, 0, size, size);
  const seeds = [];
  for (let j = 0; j < count; j++)
    for (let i = 0; i < count; i++)
      seeds.push({
        x: (i + 0.1 + 0.78 * rng()) * step,
        y: (j + 0.1 + 0.78 * rng()) * step,
        color: ['#d2b8ac', '#dec4b3', '#d9bfb1', '#d4b8af', '#e3cbb8', '#cfb4aa'][Math.floor(rng() * 6)],
      });
  const sites = [];
  for (const s of seeds)
    for (const x of [-size, 0, size])
      for (const y of [-size, 0, size]) sites.push({ ...s, x: s.x + x, y: s.y + y });
  for (const a of sites) {
    if (a.x < -step || a.x > size + step || a.y < -step || a.y > size + step) continue;
    let poly = [
      [-step * 2, -step * 2],
      [step * 2, -step * 2],
      [step * 2, step * 2],
      [-step * 2, step * 2],
    ];
    for (const b of sites) {
      let dx = b.x - a.x,
        dy = b.y - a.y,
        h = (dx * dx + dy * dy) / 2;
      if (!h || h > step * step * 5) continue;
      const out = [];
      for (let i = 0; i < poly.length; i++) {
        const p = poly[i],
          q = poly[(i + 1) % poly.length],
          u = p[0] * dx + p[1] * dy - h,
          v = q[0] * dx + q[1] * dy - h;
        if (u <= 0) out.push(p);
        if (u <= 0 !== v <= 0)
          out.push([p[0] + ((q[0] - p[0]) * u) / (u - v), p[1] + ((q[1] - p[1]) * u) / (u - v)]);
      }
      poly = out;
    }
    const clipped = [];
    for (let i = 0; i < poly.length; i++) {
      const prev = poly[(i + poly.length - 1) % poly.length],
        p = poly[i],
        next = poly[(i + 1) % poly.length];
      for (const v of [prev, next]) clipped.push([p[0] * 0.91 + v[0] * 0.09, p[1] * 0.91 + v[1] * 0.09]);
    }
    function face(points, color, scale) {
      c.beginPath();
      points.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](a.x + x * scale, a.y + y * scale));
      c.closePath();
      c.fillStyle = color;
      c.fill();
    }
    face(clipped, '#b69b91', 0.989);
    face(clipped, '#efdbc6', 0.96);
    const gradient = c.createLinearGradient(
      a.x - step * 0.4,
      a.y - step * 0.33,
      a.x + step * 0.5,
      a.y + step * 0.56
    );
    gradient.addColorStop(0, a.color);
    gradient.addColorStop(1, new T.Color(a.color).multiplyScalar(0.93).getStyle());
    face(clipped, gradient, 0.925);
  }
  const texture = new T.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
