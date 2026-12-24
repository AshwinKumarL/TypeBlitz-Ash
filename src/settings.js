import { getStory } from '../shared/storyCatalog.js';
import { openStoryResetSelector } from './storySelector.js';

export function readSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem('ttd_preferences') || '{}');
    return { position: saved.position === 'bottom' ? 'bottom' : 'middle',
      music: Number.isFinite(saved.music) ? Math.max(0, Math.min(1, saved.music)) : 0.34 };
  } catch { return { position: 'middle', music: 0.34 }; }
}
export function saveSettings(settings) {
  try { localStorage.setItem('ttd_preferences', JSON.stringify(settings)); } catch {}
}
export function buildSettingsDialog({ onChange, onGuestName, onAccount, onResetStory }) {
  const dialog = document.createElement('dialog');
  dialog.className = 'race-settings';
  dialog.innerHTML = `<form method="dialog">
    <header><h2>Settings</h2><button value="close" aria-label="Close settings">✕</button></header>
    <label>Typing text position<select name="position"><option value="middle">Middle</option><option value="bottom">Bottom</option></select></label>
    <label>Music volume <output></output><input name="music" type="range" min="0" max="100" step="1"></label>
    <label>Guest name<input name="guest" maxlength="18" autocomplete="nickname"></label>
    <button type="button" name="rename">Save guest name</button>
    <button type="button" name="account">Sign in / Create account</button>
    <button type="button" name="resetStory">Reset Endless story</button>
    <p role="status"></p>
  </form>`;
  document.body.append(dialog);
  const form = dialog.querySelector('form');
  const status = dialog.querySelector('[role=status]');
  let settings = readSettings();
  const apply = () => {
    settings = { position: form.elements.position.value, music: Number(form.elements.music.value) / 100 };
    dialog.querySelector('output').textContent = Math.round(settings.music * 100) + '%';
    saveSettings(settings);
    onChange(settings);
  };
  form.elements.position.addEventListener('change', apply);
  form.elements.music.addEventListener('input', apply);
  form.elements.rename.addEventListener('click', () => {
    const name = form.elements.guest.value.trim();
    if (!name) { status.textContent = 'Enter a guest name.'; return; }
    onGuestName(name);
    status.textContent = 'Guest name saved.';
  });
  form.elements.account.addEventListener('click', () => { dialog.close(); onAccount(); });
  form.elements.resetStory.addEventListener('click', () => {
    status.textContent = '';
    openStoryResetSelector(async id => {
      await onResetStory(id);
      status.textContent = getStory(id).title + ' reset.';
    });
  });
  return { open(name, signedIn) {
    settings = readSettings();
    form.elements.position.value = settings.position;
    form.elements.music.value = Math.round(settings.music * 100);
    form.elements.guest.value = name || 'Guest';
    form.elements.guest.disabled = signedIn;
    form.elements.rename.hidden = signedIn;
    form.elements.account.hidden = signedIn;
    status.textContent = signedIn ? 'Signed in as ' + name : '';
    dialog.querySelector('output').textContent = Math.round(settings.music * 100) + '%';
    dialog.showModal();
  }};
}
