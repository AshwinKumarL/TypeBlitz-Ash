import assert from 'node:assert/strict';
import { makePassage } from '../shared/passageLibrary.js';
import { createSimulatedRacer } from '../server/botSimulator.js';
import { stepSimulatedRacer } from '../server/botSimulator.js';
import { RACE_DISTANCE_M } from '../shared/raceDrive.js';

const easy = new Set();
for (let i=0;i<100;i++) {
  easy.add(makePassage({ difficulty:'easy', targetWords:1, random:()=>i/100 }));
}
for (const difficulty of ['easy','solo','balanced','medium','hard']) {
  let rest=makePassage({difficulty,targetWords:400,random:()=>0.5}), count=0;
  while(rest) {
    const sentence=[...easy].find(s=>rest===s || rest.startsWith(s+' '));
    assert.ok(sentence, 'All difficulty aliases use the easy pool');
    rest=rest.slice(sentence.length).trim(); count++;
  }
  assert.ok(count>=10);
}
// Rivals drive the full 2 km on their own, and faster when the leading human is faster.
function finishTime(wpm) {
  const bot = createSimulatedRacer('quick', 1, new Set());
  let last = 0, t = 0;
  while (!bot.finished && t < 240) {
    t += 0.05;
    stepSimulatedRacer(bot, 0.05, t, { wpm });
    assert.ok(bot.z >= last && bot.z <= RACE_DISTANCE_M);
    last = bot.z;
  }
  assert.ok(bot.finished, 'Rival reaches the line');
  return bot.finishTime;
}
assert.ok(finishTime(110) < finishTime(0));
console.log('Quick Match passage mix and rival pacing passed.');
