import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const run = args => execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y',...args],{stdio:'inherit'});
// Animate the phone independently of the footage so the gesture stays legible.
run(['-i','director-cuts/00.mp4','-loop','1','-framerate','60','-i','phone.png',
  '-filter_complex_threads','4','-filter_complex',
  "[1:v]format=rgba,rotate='-PI/2*min(1,max(0,(t-0.15)/0.95))':c=none[phone];[0:v][phone]overlay=x=380:y=520:enable='lt(t,2)'[out]",
  '-map','[out]','-frames:v','144','-an','-c:v','h264_nvenc','-preset','p5','-rc','vbr',
  '-cq','17','-b:v','0','-pix_fmt','yuv420p','-r','60','-video_track_timescale','60000','director-cuts/intro.mp4']);
const list = readFileSync('director-cuts/list.txt','utf8').replace("file '00.mp4'","file 'intro.mp4'");
writeFileSync('director-cuts/final-list.txt',list);
run(['-f','concat','-safe','0','-i','director-cuts/final-list.txt','-ss','11.3','-i','../public/music/track2.mp3',
  '-map','0:v','-map','1:a','-t','54','-c:v','copy','-c:a','aac','-b:a','192k',
  '-af','afade=t=in:d=0.08,afade=t=out:st=53:d=1','-movflags','+faststart','reel-cinematic-final.mp4']);
