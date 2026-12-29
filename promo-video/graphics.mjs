import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({channel:'chrome',headless:true});
const page = await browser.newPage();
const asset = name => 'data:image/svg+xml;base64,'+readFileSync(new URL('../src/assets/typeblitz-'+name+'.svg',import.meta.url)).toString('base64');

async function graphic(name,width,height,content) {
  await page.setViewportSize({width,height});
  await page.setContent(`<style>
  *{box-sizing:border-box}body{margin:0;color:white;font-family:Arial,sans-serif;font-weight:900;overflow:hidden}
  .title{display:inline-flex;flex-direction:column;background:linear-gradient(120deg,#091524f5,#0b2237ea);
    border-left:8px solid #45f9e4;transform:skew(-10deg);padding:16px 35px 17px 28px;margin:6px 22px;
    box-shadow:0 6px 14px #0003;white-space:nowrap}
  .mode{font-size:25px;letter-spacing:3px;color:#45f9e4;text-transform:uppercase;margin-bottom:4px}
  .map{font-size:46px;letter-spacing:-1px;font-style:italic;line-height:1.08}
  .center{display:flex;align-items:center;justify-content:center;flex-direction:column;height:100%;text-align:center}
  .phone{border:10px solid white;width:120px;height:220px;border-radius:26px;display:grid;place-items:center;
    background:#112337;position:relative;box-shadow:0 0 30px #42fbdf55}
  .phone:after{content:'';width:47px;height:8px;border-radius:10px;position:absolute;top:7px;background:white}
  .phone img{width:77px}
  .prompt{font-size:76px;line-height:1;letter-spacing:-3px;text-shadow:0 4px 20px #001524}
  .prompt b{color:#4affe5}
  .cta{display:inline-block;border:2px solid #55f6e6;color:#57ffe9;background:#071323ad;
    padding:24px 48px;font-size:48px;letter-spacing:0.5px;transform:skew(-9deg)}
  .play{font-size:39px;letter-spacing:9px;margin:58px 0 26px;font-style:italic}
  </style>${content}`);
  await page.screenshot({path:new URL(name+'.png',import.meta.url).pathname.slice(1),omitBackground:true});
}

const titles = {
  alpine:['Solo Practice','Alpine Pass'], forest:['Solo Practice','Redwood Forest'],
  night:['Solo Practice','Night City'], snow:['Solo Practice','Snow World'],
  quick:['Quick Match','Night City'], room:['Room Match','Alpine Pass'], winter:['Quick Match','Snow World'],
  meridian:['Endless','The Meridian Run'], ember:['Endless','Ember Circuit'],
  neon:['Endless','Neon Drift Protocol'], whiteout:['Endless','Whiteout Express'],
  test:['Typing Test','60 Seconds']
};
try {
  for (const [id,[mode,map]] of Object.entries(titles)) {
    await graphic(id,680,150,`<div class="title"><div class="mode">${mode}</div><div class="map">${map}</div></div>`);
  }
  await graphic('phone',320,320,`<div class="center"><div class="phone"><img src="${asset('mark')}"></div></div>`);
  await graphic('prompt',960,176,'<div class="center prompt"><span>Rotate Your <b>Phone</b></span></div>');
  await graphic('cta',1500,590,`<div class="center"><img width="920" src="${asset('wordmark')}"><div class="play">PLAY NOW</div><div class="cta">typeblitz-9c61.onrender.com</div></div>`);
} finally {
  await browser.close();
}
