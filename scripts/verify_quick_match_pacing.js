import assert from 'node:assert/strict';
import { makePassage } from '../shared/passageLibrary.js';
import { createSimulatedRacer } from '../server/botSimulator.js';
import { stepRaceBot } from '../server/botRaceAdapter.js';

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
const bot=createSimulatedRacer('quick',1,new Set());
Object.assign(bot,{mistakeCooldown:Infinity,boostCooldown:Infinity});
let last=0;
for(let i=1;i<=1200;i++) {
  const t=i*0.05, human={z:Math.min(t,30)*18,speed:t<30?18:0,wpm:t<30?60:0};
  stepRaceBot(bot,0.05,t,human,10000,true);
  assert.ok(bot.z>=last && !bot.finished); last=bot.z;
}
console.log('Quick Match passage mix and original bot controller integration passed.');
