import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));
mkdirSync('director-cuts', { recursive: true });
copyFileSync('C:/Windows/Fonts/bahnschrift.ttf', 'director-cuts/display.ttf');
const shots = [
  ['solo-nightcity',6,'TYPEBLITZ','TYPE TO DRIVE',2.4],
  ['quick-nightcity',2,'01 / QUICK MATCH','NIGHT CITY',2.4],
  ['solo-alpine',2.5,'02 / SOLO PRACTICE','ALPINE PASS',2.4],
  ['solo-forest',3,'03 / SOLO PRACTICE','REDWOOD FOREST',2.4],
  ['quick-snowworld',3,'04 / QUICK MATCH','SNOW WORLD',2.4],
  ['room-alpine',2,'05 / ROOM MATCH','ALPINE PASS',2.4],
  ['test-forest',2,'06 / SPEED & ACCURACY','TYPING TEST',2.4],
  ['endless-forest-meridian',3,'07 / ENDLESS','THE MERIDIAN RUN',2.4],
  ['endless-alpine-ember',3,'08 / ENDLESS','EMBER CIRCUIT',2.4],
  ['endless-nightcity-neon',3,'09 / ENDLESS','NEON DRIFT PROTOCOL',2.4],
  ['endless-snowworld-whiteout',3,'10 / ENDLESS','WHITEOUT EXPRESS',2.4],
  ['solo-forest',5,'','',1.2],
  ['room-alpine',5,'','',1.2],
  ['quick-nightcity',5,'','',1.2],
  ['solo-snowworld',5,'','',1.2],
  ['solo-alpine',5,'','',1.2],
  ['endless-nightcity-neon',5,'','',1.2],
  ['solo-nightcity',5,'PLAY TYPEBLITZ','typeblitz-9c61.onrender.com',3.6]
];
const run = args => execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y',...args],{stdio:'inherit'});
const labels = (text, size, x, y, color, enable) =>
  `drawtext=fontfile=director-cuts/display.ttf:text='${text}':fontsize=${size}:fontcolor=${color}:x=${x}:y=${y}:enable='${enable}'`;
const files = [];
for (const [index,[clip,start,kicker,title,baseDuration]] of shots.entries()) {
  const duration = index===0 || index===shots.length-1 ? baseDuration : 3;
  const output = 'director-cuts/'+String(index).padStart(2,'0')+'.mp4';
  files.push(output);
  const opening = index===0;
  const end = index===shots.length-1;
  const montage = !title;
  const accent = ['0x40FFE0','0xFFAA44','0x5AC8FF','0xDA8AFF'][index%4];
  const zoom = montage ? 1.16 : 1;
  const width = Math.round(1920/zoom/2)*2;
  const height = Math.round(1080/zoom/2)*2;
  const filters = [
    `crop=${width}:${height}:(iw-ow)/2:(ih-oh)/2`,
    'scale=1920:1080:flags=lanczos',
    'setsar=1'
  ];
  if (opening) {
    filters.push('transpose=clock',"drawbox=c=0x071323@0.55:t=fill:enable='lt(t,2)'");
    filters.push(labels('ROTATE YOUR PHONE',88,'(w-tw)/2',"850+55*exp(-8*t)",'0x40FFE0','lt(t,2)'));
    filters.push(labels('TYPEBLITZ  /  3D TYPING RACER',35,'(w-tw)/2',1010,'white','lt(t,2)'));
    filters.push("drawbox=x=110:y=1150:w='min(860,100+760*t)':h=5:color=0x40FFE0:t=fill:enable='lt(t,2)'");
  } else if (end) {
    filters.push('drawbox=c=0x061324@0.84:t=fill');
    filters.push("drawbox=x=100:y=160:w='min(1680,200+1800*t)':h=5:color=0x40FFE0:t=fill");
    filters.push(labels('TypeBlitz',150,'(w-tw)/2',"330+75*exp(-7*t)",'white','1'));
    filters.push(labels('PLAY NOW',54,'(w-tw)/2',555,'0x40FFE0','1'));
    filters.push(labels(title,64,'(w-tw)/2',665,'white','1'));
    filters.push('transpose=clock');
  } else {
    if (!montage) {
      filters.push("drawbox=x=42:y=36:w=920:h=144:color=0x071426@0.86:t=fill:enable='lt(t,2.15)'");
      filters.push(`drawbox=x=42:y=36:w=7:h=144:color=${accent}:t=fill:enable='lt(t,2.15)'`);
      filters.push(labels(kicker,29,"72-25*exp(-12*t)",49,accent,'lt(t,2.7)'));
      filters.push(labels(title,57,"72-25*exp(-12*t)",91,'white','lt(t,2.7)'));
    }
    filters.push(`drawbox=x=0:y=0:w=1920:h=6:color=${accent}:t=fill:enable='lt(t,0.09)'`);
    filters.push('transpose=clock');
  }
  console.log('Rendering',index+1,clip);
  run(['-ss',String(start),'-t',String(duration),'-i','../promo-clips/'+clip+'.mp4',
    '-vf',filters.join(','),'-filter_threads','4','-frames:v',String(Math.round(duration*60)),
    '-an','-c:v','h264_nvenc','-preset','p5','-rc','vbr','-cq','17','-b:v','0',
    '-pix_fmt','yuv420p','-r','60','-video_track_timescale','60000',output]);
}
const duration = shots.length*3;
writeFileSync('director-cuts/list.txt',files.map(file=>"file '"+file.split('/')[1]+"'").join('\n'));
run(['-f','concat','-safe','0','-i','director-cuts/list.txt','-ss','11.3','-i','../public/music/track2.mp3',
  '-map','0:v','-map','1:a','-t',String(duration),'-c:v','copy','-c:a','aac','-b:a','192k',
  '-af',`afade=t=in:d=0.08,afade=t=out:st=${duration-1}:d=1`,'-movflags','+faststart','reel-cinematic.mp4']);
