import { createRequire } from 'node:module';
import { spawn, fork } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, existsSync, renameSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import WebSocket from 'ws';
import { createServer } from 'vite';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const shots = [
  ['solo', 'alpine'], ['solo', 'forest'], ['solo', 'nightcity'], ['solo', 'snowworld'],
  ['endless', 'forest', 'meridian'], ['endless', 'alpine', 'ember'],
  ['endless', 'nightcity', 'neon'], ['endless', 'snowworld', 'whiteout'],
  ['test', 'forest'], ['quick', 'nightcity'], ['room', 'alpine'], ['quick', 'snowworld']
];
const fps = 60;
const output = new URL('../promo-clips/', import.meta.url);
mkdirSync(output, { recursive: true });
const browser = await chromium.launch({
  channel: 'chrome', headless: false, args: ['--window-size=1920,1080', '--force-device-scale-factor=1',
    '--enable-unsafe-swiftshader', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding']
});
process.env.TYPEBLITZ_API_ORIGIN = 'http://127.0.0.1:5322';
const vite = await createServer({server:{host:'127.0.0.1',port:5437,strictPort:false,hmr:false}});
await vite.listen();
const server = fork(new URL('./local-server.mjs', import.meta.url), {
  env: {...process.env, SESSION_SECRET: randomUUID(), SUPABASE_URL: '', SUPABASE_SECRET_KEY: '',
    SUPABASE_PUBLISHABLE_KEY: '', SUPABASE_ANON_KEY: '', SUPABASE_SERVICE_ROLE_KEY: ''}
});
async function tick(ms, map) {
  server.send({ms, map});
  return (await once(server, 'message'))[0];
}

async function openPage(map) {
  const page = await browser.newPage({viewport:{width:1920,height:1080}, deviceScaleFactor:1});
  page.on('pageerror', error => console.error(error.message));
  await page.addInitScript(() => {
    localStorage.setItem('ttd_guest_name', 'Blaze');
    localStorage.setItem('ttd_client_id', crypto.randomUUID());
  });
  await page.goto(vite.resolvedUrls.local[0] + '?map=' + map, {waitUntil:'domcontentloaded'});
  await page.waitForFunction(() => window.game?.network.connected && !document.querySelector('#boot-screen')?.offsetHeight);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(900);
  return page;
}

async function start(page, mode, map, story) {
  await page.evaluate(({mode,map,story}) => {
    const g = window.game;
    g.ui.hideAuth();
    g.ui.showRaceIntro = () => {};
    localStorage.setItem('ttd_race_map_rotation', JSON.stringify({last:map==='forest'?'alpine':'forest',remaining:[map]}));
    if (mode==='solo') {
      const pick = g._pickRandomMap.bind(g);
      g._pickRandomMap = allowSnow => {
        const random = Math.random;
        Math.random = () => map==='snowworld' ? 0 : 0.8;
        try { return pick(allowSnow); } finally { Math.random = random; }
      };

      g.startGame();
    } else if (mode==='endless') {
      g.storyClient = g.storyClient.forStory(story);
      g.startEndlessGame();
    } else if (mode==='test') g.startTypingTest(60);
    else if (mode==='room') g.enterRoomMatch('create');
    else g.enterQuickMatch();
  }, {mode,map,story});
  if (mode!=='quick' && mode!=='room') return;
  await delay(250);
  let peer;
  if (mode==='room') {
    const {code} = await tick(0);
    peer = new WebSocket('ws://127.0.0.1:5322/ws?clientId='+randomUUID());
    await once(peer, 'open');
    peer.send(JSON.stringify({type:'JOIN_QUEUE',roomAction:'join', roomCode:code,name:'Nova',carId:'race-car'}));
    await delay(300);
    await page.evaluate(() => game.network.startPrivateRoom());
    await delay(200);
  }
  await tick(1000);
  await page.waitForFunction(() => game.state==='COUNTDOWN');
  await delay(2100);
  await tick(3000);
  await page.waitForFunction(() => game.state==='PLAYING');
  return peer;
}

async function record(mode, map, story, name) {
  const page = await openPage(map);
  const online = mode==='room' || mode==='quick';
  if (online) await tick(0,map);
  const peer = await start(page,mode,map,story);
  if (map==='snowworld') await page.waitForFunction(() => game.snowRace.active || game.snowWorld.active);
  const cdp = await page.context().newCDPSession(page);
  // Step Three.js and the typing clock together so GPU/encoder delays never change gameplay speed.
  const initial = await page.evaluate(() => {
    const g = window.game;
    const now = performance.now();
    window.stepTime = now;
    performance.now = () => window.stepTime;
    g.timer.update(now);
    const loop = g._loop.bind(g);
    g._loop = () => {};
    window.step = (frame, fps) => {
      window.stepTime += 1000/fps;
      const typing = g.typingEngine;
      const goal = Math.floor(frame/fps*(g.mode==='TYPING_TEST'?8:10));
      if (typing.getCharIndex() < goal) {
        const key = typing.getCurrentSentence()[typing.getCharIndex()];
        if (key) window.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));
      }

      loop();
      return [typing.getCharIndex(),Math.round(g.car.getSpeedKmh()),g.state];
    };
    return {mode:g.mode,map:g.currentMapId,passage:g.typingEngine.getCurrentSentence(),size:[innerWidth,innerHeight]};
  });
  if (initial.map!==map || initial.size.join('x')!=='1920x1080') throw Error(JSON.stringify(initial));
  console.log(name,initial.mode,initial.map);
  const file = new URL(name+'.part.mp4', output);
  const encoder = spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),
    '-vcodec','mjpeg','-i','pipe:0','-c:v','libx264','-preset','veryfast','-crf','15','-pix_fmt','yuv420p',file.pathname.slice(1)],
    {stdio:['pipe','ignore','inherit']});
  const done = once(encoder,'exit');
  const startTime = Date.now();
  let status;
  for (let frame=0;frame<fps*9;frame++) {
    if (online && frame%3===0) {
      if (peer) peer.send(JSON.stringify({type:'PLAYER_STATE',typedText:initial.passage.slice(0,Math.floor(frame/fps*9.5))}));
      await tick(50);
    }
    status = await page.evaluate(([frame,fps]) => window.step(frame,fps),[frame,fps]);
    if (status[2]!=='PLAYING') throw Error(status.join(' '));

    const {data} = await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:94,fromSurface:true});
    if (!encoder.stdin.write(Buffer.from(data,'base64'))) await once(encoder.stdin,'drain');
    if (frame%120===119) console.log(name,frame+1,status.join(' '),Math.round((Date.now()-startTime)/1000)+'s');
  }
  encoder.stdin.end();
  if ((await done)[0]!==0 || status[0]<55 || (mode!=='test' && status[1]<40)) throw Error('Invalid clip '+name);
  renameSync(file,new URL(name+'.mp4', output));
  peer?.close();
  await page.close();
}

try {
  await once(server,'message');
  for (const shot of shots) {
    const name = shot.join('-');
    if (process.argv.length>2 && !process.argv.includes(name)) continue;
    if (!existsSync(new URL(name+'.mp4', output))) {
      const [mode, map, story] = shot;
      await record(mode, map, story, name);
    }
  }
} finally {
  await browser.close();
  server.kill();
  await vite.close();
}
