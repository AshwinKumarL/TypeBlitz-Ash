const covers = {
  castle: 'castle',
  meridian: 'meridian', nightcity: 'nightcity', forest: 'forest',
  ember: 'ember', whiteout: 'whiteout', snowworld: 'whiteout', alpine: 'alpine',
};
const names = {
  castle: 'Castle Run',
  meridian: 'The Meridian Run', nightcity: 'Night City',
  ember: 'Ember Circuit', whiteout: 'Whiteout Express', snowworld: 'Snow World',
  alpine: 'Alpine Pass', forest: 'Redwood Forest',
};

export class RaceLoading {
  show(map) {
    if (!this.el) {
      this.el = document.createElement('section');
      this.el.className = 'race-loading';
      this.el.setAttribute('role', 'status');
      this.el.innerHTML = `<div class="race-loading-panel">
        <small>TYPEBLITZ CIRCUIT PREPARATION</small><h2></h2>
        <p class="race-loading-message"></p><div class="race-loading-track"><i></i></div>
        <button hidden>Return home</button></div>`;
      const style = document.createElement('style');
      style.textContent = `
        .race-loading{position:fixed;inset:0;z-index:100000;display:grid;align-items:end;
          background-color:#101a25;background-size:cover;background-position:center;color:#eef6ff}
        .race-loading[hidden]{display:none}
        .race-loading-panel{width:min(620px,85vw);margin:0 0 7vh 6vw;padding:22px 0}
        .race-loading small{letter-spacing:.2em;color:#9de4ef;font-weight:700}
        .race-loading h2{font:italic 800 clamp(32px,5vw,68px) system-ui;margin:8px 0}
        .race-loading p{color:#c9dbe9;margin:12px 0}
        .race-loading-track{height:6px;background:#ffffff30;overflow:hidden;border-radius:5px}
        .race-loading-track i{display:block;height:100%;background:#6fe1ed;transition:width .2s}
        .race-loading button{margin-top:18px;padding:10px 18px;cursor:pointer}
      `;
      document.head.append(style);
      document.body.append(this.el);
    }
    this.el.hidden = false;
    this.shownAt = performance.now();
    const cover = covers[map] || 'forest';
    this.el.style.backgroundImage = `linear-gradient(0deg,#09121ff5,#09121f28 85%),url('${import.meta.env.BASE_URL}loading-scenes/${cover}.webp')`;
    this.el.querySelector('h2').textContent = names[map] || names.forest;
    this.el.querySelector('button').hidden = true;
    this.progress(0, 'Preparing the environment');
  }
  progress(value, message = 'Loading the route') {
    if (!this.el) return;
    this.el.querySelector('p').textContent = `${message} · ${value}%`;
    this.el.querySelector('i').style.width = value + '%';
  }
  async track(promise, message) {
    let value = 15;
    const timer = setInterval(() => {
      value += (90 - value) * .12;
      this.progress(Math.floor(value), message);
    }, 220);
    try { return await promise; }
    finally { clearInterval(timer); }
  }
  async ready(message = 'Ready') {
    this.progress(100, message);
    const remaining = Math.max(0, 2500 - (performance.now() - this.shownAt));
    if (remaining) await new Promise(resolve => setTimeout(resolve, remaining));
  }
  hide() { if (this.el) this.el.hidden = true; }
  fail(onReturn) {
    this.progress(0, 'The environment could not load');
    const button = this.el.querySelector('button');
    button.hidden = false;
    button.onclick = () => { this.hide(); onReturn(); };
  }
}
