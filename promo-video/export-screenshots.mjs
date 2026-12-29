import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
mkdirSync('gameplay-screenshots', { recursive: true });
for (const clip of readdirSync('promo-clips').filter(name => name.endsWith('.mp4'))) {
  const name = clip.slice(0, -4);
  for (const [index, time] of [1.2, 3.2, 5.2, 7.2].entries()) {
    const output = `gameplay-screenshots/${name}-${index + 1}.jpg`;
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-ss', String(time),
      '-i', 'promo-clips/' + clip, '-frames:v', '1', '-q:v', '2', output]);
    console.log(output);
  }
}
