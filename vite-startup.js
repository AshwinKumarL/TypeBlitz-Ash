// Inlines the startup screen into index.html so it paints before the game bundle.
import fs from 'node:fs';

const read = file => fs.readFileSync(new URL(file, import.meta.url), 'utf8');

export function startupMarkup() {
  const logo = read('./src/startup/logo.svg')
    .replace('<svg ', '<svg class="tb-logo" aria-hidden="true" focusable="false" ')
    .replace('<g class="sb-emblem"', '<defs><clipPath id="tb-under-clip"><rect x="680" y="230" width="560" height="80"/></clipPath></defs><g class="sb-emblem"')
    .replace('<g class="sb-under"', '<g class="sb-under" clip-path="url(#tb-under-clip)"');
  return `<div id="boot-screen" role="status" aria-label="Loading TypeBlitz">
    <canvas aria-hidden="true"></canvas>
    <div class="tb-chrome" aria-hidden="true">
      ${logo}
      <div class="tb-bar"><i></i></div>
      <div class="tb-type"><div class="tb-track"><span class="tb-done"></span><span class="tb-cur">T</span><span class="tb-rest">ype to drive.</span></div></div>
    </div>
    <button id="boot-retry" type="button" hidden onclick="location.reload()">Retry loading</button>
  </div>`;
}

export function startupScript({ inlineAssets = false, dev = false, extra = '' } = {}) {
  const scenes = read('./src/startup/scenes.json').trim();
  let config = dev ? 'window.__TB_STARTUP={dev:true,base:"/"};' : 'window.__TB_STARTUP={base:"/"};';
  if (inlineAssets) {
    const data = {};
    for (const id of Object.keys(JSON.parse(scenes))) {
      for (const layer of ['plate', 'arch', 'car']) {
        data[`${id}-${layer}`] = 'data:image/webp;base64,'
          + fs.readFileSync(new URL(`./public/startup/${id}-${layer}.webp`, import.meta.url)).toString('base64');
      }
    }
    config += `(function(a){window.__TB_STARTUP.assets=function(i,l){return a[i+'-'+l]}})(${JSON.stringify(data)});`;
  }
  const main = read('./src/startup/startup.js').replace('/*__TB_SCENES__*/ null', () => scenes);
  return `window.bootStarted=performance.now();\n${config}${extra}\n${read('./src/startup/shuffle.js')}\n${main}`;
}

export function startupPlugin({ inlineAssets = false } = {}) {
  let dev = false;
  return {
    name: 'typeblitz-startup',
    configResolved(config) { dev = config.command === 'serve' && !config.isPreview; },
    handleHotUpdate({ file, server }) {
      if (file.includes('/src/startup/')) server.ws.send({ type: 'full-reload' });
    },
    transformIndexHtml: {
      order: 'pre',
      handler: html => html.replace('<!-- tb-startup -->', () =>
        `<style>${read('./src/startup/startup.css')}</style>\n  ${startupMarkup()}\n  <script>${startupScript({ inlineAssets, dev })}</script>`),
    },
  };
}
