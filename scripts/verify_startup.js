import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../src/startup/shuffle.js';
import { startupMarkup, startupScript } from '../vite-startup.js';

const { IDS, KEY, select } = globalThis.TBStartupShuffle;
const store = (initial) => {
  const data = new Map(initial === undefined ? [] : [[KEY, initial]]);
  return { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), data };
};

assert.equal(IDS.length, 7);
// Every cycle of seven shows all seven, and cycles never repeat across the boundary.
for (let run = 0; run < 500; run++) {
  const s = store(), seen = [];
  for (let i = 0; i < 28; i++) seen.push(select(s));
  for (let c = 0; c < 4; c++) assert.equal(new Set(seen.slice(c * 7, c * 7 + 7)).size, 7);
  for (let i = 1; i < seen.length; i++) assert.notEqual(seen[i], seen[i - 1]);
  assert.deepEqual([...s.data.keys()], [KEY]);
}
// Missing, corrupt and tampered state.
for (const bad of [undefined, '{', 'null', '42', '{"queue":["mars"],"last":null}', '{"queue":["ember","ember"],"last":null}', '{"queue":[],"last":"x"}']) {
  assert.ok(IDS.includes(select(store(bad))), String(bad));
}
// Blocked storage falls back to random.
const blocked = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
assert.ok(IDS.includes(select(blocked)));
assert.ok(IDS.includes(select(null)));

// Assets, markup and inlined script stay consistent.
let total = 0;
for (const id of IDS) {
  let scene = 0;
  for (const layer of ['plate', 'arch', 'car']) scene += fs.statSync(`public/startup/${id}-${layer}.webp`).size;
  assert.ok(scene <= 500_000, `${id} is ${scene} bytes`);
  total += scene;
}
const markup = startupMarkup();
assert.ok(!/%|loading…/i.test(markup.replace(/<svg[\s\S]*<\/svg>/, '')));
assert.ok(!/id="typing-box"/.test(markup));
const script = startupScript();
new Function(script);
assert.ok(!script.includes('__TB_SCENES__'));
assert.ok(!script.includes('data:image/webp'));
assert.ok(!script.includes('dev:true'));
console.log(`Startup checks passed: shuffle, storage fallbacks, ${(total / 1024).toFixed(0)} KB of artwork.`);
