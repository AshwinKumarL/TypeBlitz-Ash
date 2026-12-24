import assert from 'node:assert/strict';
import { layoutNameplates } from '../src/nameplateLayout.js';

const overlaps = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
const plates = [
  { id: 'a', x: 100, bounds: { left: 70, right: 130, top: 150, bottom: 205 }, labelWidth: 90, labelHeight: 22 },
  { id: 'b', x: 110, bounds: { left: 85, right: 135, top: 200, bottom: 245 }, labelWidth: 90, labelHeight: 22 },
  { id: 'edge', x: 8, bounds: { left: 0, right: 30, top: 100, bottom: 140 }, labelWidth: 70, labelHeight: 22 }
];
const positions = layoutNameplates(plates, 300, 300);
for (const rect of positions.values()) {
  assert.ok(rect.left >= 6 && rect.right <= 294 && rect.top >= 6);
  assert.ok(plates.every(p => !overlaps(rect, p.bounds)), 'Labels must clear every car');
}
const rects = [...positions.values()];
for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
  assert.ok(!overlaps(rects[i], rects[j]), 'Labels must not overlap');
}
assert.equal(layoutNameplates([{ ...plates[0], bounds: { ...plates[0].bounds, top: 10 } }], 300, 300).size, 0);
console.log('Nameplate layout checks passed.');
