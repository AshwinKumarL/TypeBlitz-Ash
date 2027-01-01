import * as T from 'three';
import { random } from './kit.js';

// A distant basin surrounds the streamed banks. Its water sits below the
// deepest vault. Keep the silhouette visible in every stunt orientation.
export function valley(materials) {
  const group = new T.Group(),
    rng = random(4295),
    positions = [],
    colors = [];
  const point = (a, r, y) => [Math.sin(a) * r, y, Math.cos(a) * r];
  for (let layer = 0; layer < 2; layer++) {
    const count = layer ? 83 : 64,
      r = layer ? 258 : 199,
      rings = [[], [], []];
    for (let i = 0; i < count; i++) {
      const a = (2 * Math.PI * i) / count,
        phase = layer * 1.8;
      const hill = 13 + 10 * Math.sin(3 * a + phase) + 5 * Math.cos(7 * a) + rng() * 8;
      rings[0].push(point(a, r - 14 - rng() * 13, -25));
      rings[1].push(point(a, r + 3, hill * 0.52));
      rings[2].push(point(a, r + 9 + rng() * 16, hill + (layer ? 15 + rng() * 24 : 0)));
    }
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % count;
      for (let k = 0; k < 2; k++) {
        const tint = layer
          ? ['#aaa9bc', '#b7b5c8', '#bec2d1', '#c7c2c8']
          : k
            ? ['#d9c79b', '#d5c39a', '#dfcda3']
            : ['#b6a8b1', '#c7b6b5', '#cbb7ae'];
        for (const tri of [
          [rings[k][i], rings[k + 1][i], rings[k][j]],
          [rings[k + 1][i], rings[k + 1][j], rings[k][j]],
        ]) {
          const c = new T.Color(tint[Math.floor(rng() * tint.length)]);
          positions.push(...tri.flat());
          for (let v = 0; v < 3; v++) colors.push(c.r, c.g, c.b);
        }
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const hills = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }));
  group.add(hills);
  const base = new T.Mesh(new T.PlaneGeometry(1450, 1450), materials.water);
  base.rotation.x = -Math.PI / 2;
  base.position.y = -23;
  group.add(base);
  return group;
}
