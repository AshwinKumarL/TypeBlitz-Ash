import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { FrostbornEndless } from '../src/frostbornEndless.js';
import { ShuffledMeridian } from '../src/meridianEndless.js';
import { planRace } from '../src/frostbornRacePlan.js';

const read = async (base, name) => JSON.parse(await readFile(new URL(name, base), 'utf8'));
for (const theme of ['frostborn', 'meridian', 'ember', 'neon', 'forest']) {
  const base = new URL(`../public/models/${theme}/endless/`, import.meta.url);
  const manifest = await read(base, 'manifest.json');
  const metas = await Promise.all(manifest.sections.map(s => read(base, s.json)));
  const prototype = theme === 'frostborn' ? FrostbornEndless.prototype : ShuffledMeridian.prototype;
  const world = Object.create(prototype);
  Object.assign(world, { manifest, path: [], defs: metas.map(meta => ({ meta, progress: new Map() })) });
  const starts = new Set();
  for (let seed = 0; seed < 50; seed++) {
    world.reset(seed);
    world._planTo(12000);
    starts.add(world.path[0].def.meta.id);
    for (let i = 1; i < world.path.length; i++)
      assert.notEqual(world.path[i-1].def.meta.type, world.path[i].def.meta.type, theme);
    const order = world.path.map(e => e.def.meta.id);
    world.reset(seed);
    world._planTo(12000);
    assert.deepEqual(world.path.map(e => e.def.meta.id), order);
  }
  assert.ok(starts.size > 1, `${theme} should vary its first section`);
  if (theme === 'frostborn') {
    const race = new URL('../public/models/frostborn/race/', import.meta.url);
    const [start, finish, connector] = await Promise.all(
      ['frostborn_start_grid','frostborn_finish_park','frostborn_connector'].map(id => read(race, id+'.json')));
    for (let seed = 0; seed < 50; seed++) {
      const plan = planRace(seed, 1750, { manifest, sections: metas, start, finish, connector });
      for (let i = 1; i < plan.pieces.length; i++)
        assert.notEqual(plan.pieces[i-1].id, plan.pieces[i].id, 'snow race');
    }
  }
}
console.log('Shuffled routes: 50 seeds per world, no adjacent types, deterministic replay.');
