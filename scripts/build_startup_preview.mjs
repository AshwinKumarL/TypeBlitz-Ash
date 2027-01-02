// Builds a self-contained preview of the startup screen with stand-in destinations.
//   node scripts/build_startup_preview.mjs <home.webp> <garage.webp> <out.html>
import fs from 'node:fs';
import { startupMarkup, startupScript } from '../vite-startup.js';

const [home, garage, out] = process.argv.slice(2);
const uri = f => 'data:image/webp;base64,' + fs.readFileSync(f).toString('base64');
const css = fs.readFileSync(new URL('../src/startup/startup.css', import.meta.url), 'utf8');
const ids = ['alpine', 'forest', 'nightcity', 'meridian', 'whiteout', 'castle', 'ember'];

const extra = `
var P=new URLSearchParams(location.hash.slice(1));
var cfg=window.__TB_STARTUP;
cfg.scene=P.get('scene')||undefined;
cfg.manual=P.has('t');
if(P.get('reduced')==='1')cfg.reducedMotion=true;
if(P.get('art')==='fail')cfg.assets=function(){return 'data:,'};
if(P.get('art')==='slow'){var real=cfg.assets,Img=window.Image;window.Image=function(){var i=new Img(),d=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');Object.defineProperty(i,'src',{set:function(v){setTimeout(function(){d.set.call(i,v)},3000)}});return i};}
cfg.onDone=function(t){var s=document.getElementById('pv-status');if(s)s.textContent=TBStartup.scene+' · ready '+Math.round(TBStartup.readyAt)+' ms · removed '+Math.round(t)+' ms';document.getElementById('pv-input').focus();};
`;

const page = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>TypeBlitz startup preview</title>
<style>
html,body{margin:0;height:100%;overflow:hidden;background:#14171c;color:#f4f4f5;font:13px/1.4 system-ui,sans-serif}
#dest{position:fixed;inset:0;background:center top/cover no-repeat}
#pv-panel{position:fixed;right:10px;top:10px;z-index:10000;background:rgba(10,14,22,.9);border:1px solid #3a4658;border-radius:10px;padding:10px 12px;display:grid;gap:6px;width:230px}
#pv-panel label{display:flex;justify-content:space-between;gap:8px;align-items:center}
#pv-panel select,#pv-panel button,#pv-input{font:inherit;background:#1c2432;color:#fff;border:1px solid #47566c;border-radius:6px;padding:3px 6px}
#pv-panel input[type=range]{width:100%}
#pv-panel.min>*:not(#pv-toggle){display:none}
#pv-panel.min{width:auto;padding:4px}
@media (max-width:600px){#pv-panel{top:auto;bottom:8px}}
${css}
</style></head><body>
<div id="dest"></div>
<div id="pv-panel">
  <button id="pv-toggle" type="button">Controls</button>
  <label>Scene <select id="pv-scene"><option value="">shuffle</option>${ids.map(i => `<option>${i}</option>`).join('')}</select></label>
  <label>App ready <select id="pv-ready"><option value="600">0.6 s (warm)</option><option value="1600">1.6 s</option><option value="2400">2.4 s</option><option value="5000">5 s</option><option value="never">never</option></select></label>
  <label>Destination <select id="pv-dest"><option value="home">Home</option><option value="garage">Garage</option></select></label>
  <label>Artwork <select id="pv-art"><option value="">normal</option><option value="slow">3 s late</option><option value="fail">fails</option></select></label>
  <label>Reduced motion <input id="pv-reduced" type="checkbox"></label>
  <button id="pv-replay" type="button">Replay</button>
  <label>Scrub <span id="pv-time">off</span></label>
  <input id="pv-scrub" type="range" min="0" max="2000" step="10" value="0" aria-label="Scrub timeline">
  <div id="pv-status">playing…</div>
  <input id="pv-input" placeholder="type here after the reveal" aria-label="Input test">
  <small>Destination is a screenshot stand-in, not the live app.</small>
</div>
${startupMarkup()}
<script>${startupScript({ inlineAssets: true, extra })}</script>
<script>
(function(){
  var P=new URLSearchParams(location.hash.slice(1)),$=function(i){return document.getElementById(i)};
  var shots={home:'${uri(home)}',garage:'${uri(garage)}'};
  $('dest').style.backgroundImage='url('+shots[P.get('dest')||'home']+')';
  ['scene','ready','dest','art'].forEach(function(k){if(P.get(k))$('pv-'+k).value=P.get(k)});
  $('pv-reduced').checked=P.get('reduced')==='1';
  if(P.get('clean')==='1')$('pv-panel').remove();
  function go(t){var q=new URLSearchParams();['scene','ready','dest','art'].forEach(function(k){if($('pv-'+k).value)q.set(k,$('pv-'+k).value)});if($('pv-reduced').checked)q.set('reduced','1');if(t!=null)q.set('t',t);location.hash=q;location.reload()}
  var ready=P.get('ready')||'600';
  if(P.has('t')){
    var t=+P.get('t'),draw=function(){if(!TBStartup.artReady())return setTimeout(draw,20);TBStartup.seek(t,ready==='never'?null:+ready);window.pvDrawn=true};draw();
  }else if(ready!=='never'){setTimeout(function(){window.bootReady()},Math.max(0,+ready-(performance.now()-window.bootStarted)))}
  if(!$('pv-panel'))return;
  if(innerWidth<600)$('pv-panel').classList.add('min');
  $('pv-toggle').onclick=function(){$('pv-panel').classList.toggle('min')};
  $('pv-replay').onclick=function(){go(null)};
  ['scene','ready','dest','art','reduced'].forEach(function(k){$('pv-'+k).onchange=function(){go(null)}});
  if(P.has('t')){$('pv-scrub').value=P.get('t');$('pv-time').textContent=P.get('t')+' ms';$('pv-status').textContent='scrubbing';}
  $('pv-scrub').oninput=function(){
    if(!P.has('t'))return;TBStartup.seek(+this.value,ready==='never'?null:+ready);$('pv-time').textContent=this.value+' ms';};
  $('pv-scrub').onchange=function(){if(!P.has('t'))go(this.value)};
})();
</script>
</body></html>`;
fs.writeFileSync(out, page);
console.log(out, (fs.statSync(out).size / 1e6).toFixed(2), 'MB');
