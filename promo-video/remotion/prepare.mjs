import {mkdirSync,copyFileSync,readdirSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
mkdirSync('public/clips',{recursive:true});
for(const name of readdirSync('../../promo-clips').filter(name=>name.endsWith('.mp4')))
  copyFileSync('../../promo-clips/'+name,'public/clips/'+name);
copyFileSync(existsSync('../../music.mp3')?'../../music.mp3':'../../public/music/track2.mp3','public/music.mp3');
copyFileSync('../../src/assets/typeblitz-mark.svg','public/mark.svg');
execFileSync(process.execPath,['impacts.mjs']);
