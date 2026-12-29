import {writeFileSync} from 'node:fs';
const rate=48000, seconds=0.7, count=Math.floor(rate*seconds);
const wav=Buffer.alloc(44+count*2);
wav.write('RIFF',0); wav.writeUInt32LE(36+count*2,4); wav.write('WAVEfmt ',8);
wav.writeUInt32LE(16,16); wav.writeUInt16LE(1,20); wav.writeUInt16LE(1,22);
wav.writeUInt32LE(rate,24); wav.writeUInt32LE(rate*2,28);
wav.writeUInt16LE(2,32); wav.writeUInt16LE(16,34); wav.write('data',36); wav.writeUInt32LE(count*2,40);
let seed=42,phase=0;
for(let i=0;i<count;i++){
  const t=i/rate;
  seed=(seed*1664525+1013904223)>>>0;
  const noise=seed/2147483648-1;
  phase+=2*Math.PI*(42+125*Math.exp(-t*23))/rate;
  const value=(Math.sin(phase)*Math.exp(-t*6)*.75+noise*Math.exp(-t*35)*.24)*Math.min(1,t*1500);
  wav.writeInt16LE(Math.round(Math.max(-1,Math.min(1,value))*32767),44+i*2);
}
writeFileSync(new URL('./public/impact.wav',import.meta.url),wav);
