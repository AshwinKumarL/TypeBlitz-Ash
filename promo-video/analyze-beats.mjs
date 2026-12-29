import {execFileSync} from 'node:child_process';
import {writeFileSync, existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const source = existsSync('music.mp3') ? 'music.mp3' : 'public/music/track2.mp3';
const pcm = execFileSync('ffmpeg',['-v','error','-i',source,'-t','90','-ac','1','-ar','11025','-f','s16le','-'],{maxBuffer:8e6});
const hop = 110;
const energies = [];
let low = 0;
for (let offset=0; offset+hop*2<=pcm.length; offset+=hop*2) {
  let energy = 0;
  for (let i=0;i<hop;i++) {
    low += 0.08*(pcm.readInt16LE(offset+i*2)-low);
    energy += low*low;
  }
  energies.push(Math.sqrt(energy/hop));
}
const onset = energies.map((value,i)=>Math.max(0,value-(energies[i-2]||0)));
const rate = 11025/hop;
const candidates = [];
for (let bpm=80;bpm<=180;bpm+=0.1) {
  const lag = Math.round(rate*60/bpm);
  let score = 0;
  for (let i=lag;i<onset.length;i++) score += onset[i]*onset[i-lag];
  candidates.push({bpm:Math.round(bpm*10)/10,score});
}
const lagScores = new Map();
for (const candidate of candidates) {
  const lag = Math.round(rate*60/candidate.bpm);
  lagScores.set(lag,candidate.score);
}
const lag = [...lagScores].sort((a,b)=>b[1]-a[1])[0][0];
const bpm = Math.round(rate*60/lag);
const period = rate*60/bpm;
let bestPhase = 0, bestScore = -Infinity;
for (let phase=0;phase<period;phase++) {
  let score=0;
  for (let i=phase;i<onset.length;i+=period) score+=onset[Math.round(i)]||0;
  if(score>bestScore){bestScore=score;bestPhase=phase;}
}
const result = {source,bpm,beatOffset:Math.round(bestPhase/rate*1000)/1000};
writeFileSync('promo-video/beats.json',JSON.stringify(result,null,2));
console.log(result);
