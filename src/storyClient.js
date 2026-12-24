import { STORY_VERSION, storySegment, validCheckpoint, upgradeCheckpoint } from '../shared/meridianStory.js';

export const freshCheckpoint = () => ({ version: STORY_VERSION, segment: 0, charIndex: 0, elapsedMs: 0, correctChars: 0, attempts: 0, wordsCompleted: 0 });
export class StoryClient {
  constructor(network) { this.network = network; this.revision = 0; this.pending = null; this.busy = false; this.blocked = false; this.readyKey = null; this.loading = null; this.resetting = false; this.flushPromise = null; }
  key() { return 'ttd_meridian_' + (this.network.user?.id || 'guest'); }
  local() {
    try { const local = JSON.parse(localStorage.getItem(this.key()) || 'null');
      if (local?.checkpoint) local.checkpoint = upgradeCheckpoint(local.checkpoint);
      return local; } catch { return null; }
  }
  async request(path, options = {}) {
    const response = await fetch(path, { ...options, headers: {
      'Content-Type': 'application/json', ...(this.network.token ? { Authorization: 'Bearer ' + this.network.token } : {})
    } });
    const data = await response.json();
    if (!response.ok) throw Object.assign(new Error(data.error || 'Story service unavailable.'), { status: response.status });
    return data;
  }
  async load() {
    const key = this.key();
    if (this.loading?.key === key) return this.loading.promise;
    const promise = this.loadForKey(key);
    this.loading = { key, promise };
    try { return await promise; } finally { if (this.loading?.promise === promise) this.loading = null; }
  }
  async loadForKey(key) {
    this.blocked = false;
    const local = this.local();
    if (!this.network.user) { this.readyKey = key; return { checkpoint: validCheckpoint(local?.checkpoint) ? local.checkpoint : freshCheckpoint() }; }
    const remote = await this.request('/api/story/progress');
    if (this.key() !== key) throw new Error('Account changed. Please try again.');
    this.revision = remote.progress?.revision || 0;
    this.readyKey = key;
    if (local?.pending && local.revision !== this.revision) {
      try { localStorage.setItem(this.key() + '_conflict_backup', JSON.stringify(local)); } catch {}
      window.dispatchEvent(new CustomEvent('story-sync-conflict'));
    }
    if (local?.pending && local.revision === this.revision && validCheckpoint(local.checkpoint)) {
      this.save(local.checkpoint);
      return { checkpoint: local.checkpoint };
    }
    const checkpoint = upgradeCheckpoint(remote.progress?.checkpoint);
    const resolved = validCheckpoint(checkpoint) ? checkpoint : freshCheckpoint();
    try { localStorage.setItem(key, JSON.stringify({ checkpoint: resolved, revision: this.revision, pending: false })); } catch {}
    return { checkpoint: resolved };
  }
  cachedCheckpoint() {
    if (this.network.user && this.readyKey !== this.key()) return null;
    const checkpoint = this.local()?.checkpoint;
    return validCheckpoint(checkpoint) ? checkpoint : (this.readyKey === this.key() || !this.network.user ? freshCheckpoint() : null);
  }
  async reset() {
    if (this.resetting) throw new Error('Reset already in progress.');
    const key = this.key();
    this.resetting = true;
    try {
      if (this.flushPromise) await this.flushPromise;
      if (this.loading?.key === key) await this.loading.promise.catch(() => {});
      if (this.key() !== key) throw new Error('Account changed. Please try again.');
      const checkpoint = freshCheckpoint();
      let revision = 0;
      if (this.network.user) {
        const remote = await this.request('/api/story/progress');
        revision = remote.progress?.revision || 0;
        if (this.key() !== key) throw new Error('Account changed. Please try again.');
        const result = await this.request('/api/story/progress', { method: 'PUT', body: JSON.stringify({ checkpoint, revision }) });
        revision = result.progress.revision;
      }
      if (this.key() !== key) throw new Error('Account changed. Please try again.');
      this.pending = null; this.revision = revision; this.blocked = false; this.readyKey = key;
      try { localStorage.setItem(key, JSON.stringify({ checkpoint, revision, pending: false })); localStorage.removeItem(key + '_conflict_backup'); } catch {}
    } finally { this.resetting = false; }
  }
  save(checkpoint) {
    if (this.resetting || !validCheckpoint(checkpoint)) return;
    const signedIn = Boolean(this.network.user);
    try { localStorage.setItem(this.key(), JSON.stringify({ checkpoint, revision: this.revision, pending: signedIn })); } catch {}
    if (!signedIn || this.blocked) return;
    this.pending = { ...checkpoint };
    if (!this.busy) this.flushPromise = this.flush();
  }
  async flush() {
    if (this.busy || this.blocked) return;
    this.busy = true;
    const key = this.key();
    try {
      while (this.pending && !this.blocked && !this.resetting && this.key() === key) {
        const checkpoint = this.pending;
        this.pending = null;
        try {
          const result = await this.request('/api/story/progress', {
            method: 'PUT', body: JSON.stringify({ checkpoint, revision: this.revision }), keepalive: true
          });
          if (this.key() !== key) return;
          this.revision = result.progress.revision;
          const local = this.local();
          if (local) {
            local.revision = this.revision;
            local.pending = Boolean(this.pending);
            try { localStorage.setItem(this.key(), JSON.stringify(local)); } catch {}
          }
        } catch (error) {
          if (this.key() !== key) return;
          if (error.status === 409) {
            this.blocked = true;
            try { localStorage.setItem(this.key() + '_conflict_backup', JSON.stringify(this.local())); } catch {}
            window.dispatchEvent(new CustomEvent('story-sync-conflict'));
          } else {
            this.pending ||= checkpoint;
            window.dispatchEvent(new CustomEvent('story-sync-offline'));
            break;
          }
        }
      }
    } finally { this.busy = false; }
  }
}

export function openStoryMenu(client, onStory) {
  const cached = client.cachedCheckpoint();
  if (cached) { onStory(cached); return; }
  const dialog = document.createElement('dialog');
  dialog.className = 'race-settings tb-story-dialog';
  dialog.innerHTML = `<form method="dialog">
    <header><h2>The Meridian Run</h2><button aria-label="Close">×</button></header>
    <p>A racing mystery across impossible roads. Your place is saved as you type.</p>
    <button type="button" data-story>Continue story</button>
    <p data-status role="status"></p>
  </form>`;
  const status = dialog.querySelector('[data-status]');
  const run = async (button, action) => {
    button.disabled = true; status.textContent = 'Loading…';
    try { await action(); } catch (e) { status.textContent = e.message || 'Connection unavailable. Please try again.'; }
    finally { button.disabled = false; }
  };
  dialog.querySelector('[data-story]').onclick = e => run(e.currentTarget, async () => {
    const { checkpoint } = await client.load();
    dialog.close(); onStory(checkpoint);
  });
  dialog.onclose = () => dialog.remove();
  document.body.appendChild(dialog); dialog.showModal();
  dialog.querySelector('[data-story]').click();
}
export { storySegment };
