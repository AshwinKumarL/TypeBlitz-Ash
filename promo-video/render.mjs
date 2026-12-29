import {execFileSync} from 'node:child_process';
import {existsSync, mkdirSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

process.chdir(fileURLToPath(new URL('.',import.meta.url)));
mkdirSync('cuts',{recursive:true});
// Five modes, four tracks and four stories, cut on the bundled track's 150 BPM beat.
const timeline = [
  ['solo-nightcity',6.3,'prompt'],
  ['solo-alpine',0.8,'alpine'],
  ['solo-forest',2.4,'forest'],
  ['solo-nightcity',2.2,'night'],
  ['solo-snowworld',2.8,'snow'],
  ['quick-nightcity',0.8,'quick'],
  ['room-alpine',0.6,'room'],
  ['quick-snowworld',2.6,'winter'],
  ['test-forest',1.5,'test'],
  ['endless-forest-meridian',3.6,'meridian'],
  ['endless-alpine-ember',2.9,'ember'],
  ['endless-nightcity-neon',3.2,'neon'],
  ['endless-snowworld-whiteout',3.7,'whiteout'],
  ['solo-forest',6.2,null,1.65],
  ['room-alpine',5.7,null,1.45],
  ['quick-nightcity',5.7,null,1.6],
  ['solo-alpine',5.5,null,1.6],
  ['solo-snowworld',6.4,null,1.45],
  ['endless-nightcity-neon',5.8,'cta']
];
const run = args => execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y',...args],{stdio:'inherit'});
const cuts = [];
let duration = 0;
for (const [i,[clip,offset,graphic,zoom]] of timeline.entries()) {
  const file = 'cuts/'+String(i).padStart(2,'0')+'.mp4';
  const source = '../promo-clips/'+clip+'.mp4';
  const length = graphic==='cta'?3.2:2.4;
  duration += length;
  cuts.push(file);
  if (!existsSync(source) || (process.argv.includes('--resume') && existsSync(file))) continue;
  const input = ['-ss',String(offset),'-t',String(length),'-i',source];
  if (graphic) input.push('-i',graphic+'.png');
  const filters = [];
  if (graphic==='prompt') {
    input.push('-loop','1','-framerate','60','-t','2.4','-i','phone.png');
    filters.push(
      "[0:v]transpose=clock,drawbox=c=0x061221@0.52:t=fill:enable='lt(t,2)'[base]",
      "[2:v]format=rgba,rotate='-PI/2*min(1,max(0,(t-0.22)/0.85))':c=none[turn]",
      "[base][turn]overlay=x=380:y='640-36*min(1,t*4)':enable='lt(t,2)'[phone]",
      "[phone][1:v]overlay=x=60:y='910+80*max(0,1-t*5)':enable='lt(t,2)'[out]"
    );
  } else if (graphic==='cta') {
    filters.push(
      "[0:v]drawbox=c=0x020e20@0.74:t=fill[base]",
      "[base][1:v]overlay=x=210:y='245+90*max(0,1-t*4)',transpose=clock[out]"
    );
  } else if (graphic==='test') {
    filters.push(
      "[0:v]crop=1440:810:240:76,scale=1920:1080:flags=lanczos[base]",
      "[base][1:v]overlay=x='170-90*pow(max(0,1-t*5),2)':y=898:enable='lt(t,2.15)',transpose=clock[out]"
    );
  } else if (graphic) {
    filters.push(
      "[0:v][1:v]overlay=x='260-90*pow(max(0,1-t*5),2)':y=55:enable='lt(t,2.15)',transpose=clock[out]"
    );
  } else {
    const width = Math.round(1920/zoom/2)*2;
    const height = Math.round(1080/zoom/2)*2;
    filters.push(`[0:v]crop=${width}:${height}:(iw-ow)/2:(ih-oh)*0.78,scale=1920:1080:flags=lanczos,transpose=clock[out]`);
  }
  console.log('Cut',i+1,clip);
  run(['-filter_complex_threads','4',...input,'-filter_complex',filters.join(';'),'-map','[out]',
    '-frames:v',String(Math.round(length*60)),'-an','-c:v','h264_nvenc','-preset','p5','-rc','vbr','-cq','17',
    '-b:v','0','-pix_fmt','yuv420p','-r','60','-video_track_timescale','60000',file]);
}
if (cuts.some(file=>!existsSync(file))) {
  console.log('Waiting for remaining footage');
  process.exit(0);
}
writeFileSync('cuts/list.txt',cuts.map(file=>"file '"+file.slice(5)+"'").join('\n'));
run(['-f','concat','-safe','0','-i','cuts/list.txt','-ss','11.30','-i','../public/music/track2.mp3',
  '-map','0:v','-map','1:a','-t',duration.toFixed(2),'-c:v','copy','-c:a','aac','-b:a','192k','-ar','48000',
  '-af',`afade=t=in:d=0.08,afade=t=out:st=${duration-1.2}:d=1.2`,'-movflags','+faststart','reel-showcase.mp4']);
