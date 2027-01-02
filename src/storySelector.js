import { STORY_CATALOG } from '../shared/storyCatalog.js';

const icons = {
  compass: '<circle cx="12" cy="12" r="9"/><path d="m15.8 8.2-2.4 5.2-5.2 2.4 2.4-5.2z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2"/>',
  bolt: '<path d="m13 2-9 12h7l-1 8 10-13h-7z"/>',
  snow: '<path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 3 3-3m-6 16 3-3 3 3"/>'
};

function storyTile(story, action) {
  const tile = document.createElement('button');
  tile.type = 'button'; tile.className = 'tb-story-tile';
  tile.style.setProperty('--story-color', story.color);
  tile.style.setProperty('--story-art', 'url("' + import.meta.env.BASE_URL + 'story-covers/' + story.id + '.webp")');
  tile.innerHTML = `<span class="tb-story-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${icons[story.icon]}</svg></span>
    <span class="tb-story-copy"><small>${story.genre}</small><strong>${story.title}</strong><span>${story.description}</span><b>${action} <span aria-hidden="true">→</span></b></span>`;
  return tile;
}

function createSelector(title, intro, kicker = 'ENDLESS COLLECTION') {
  const dialog = document.createElement('dialog');
  dialog.className = 'tb-story-selector';
  dialog.setAttribute('aria-label', title);
  dialog.innerHTML = `<header><div><span class="tb-story-kicker">${kicker}</span><h2>${title}</h2></div>
    <button type="button" class="tb-story-close" aria-label="Close story selection">×</button></header>
    <p class="tb-story-intro">${intro}</p>
    <div class="tb-story-grid"></div><p class="tb-story-status" role="status"></p>`;
  const close = dialog.querySelector('.tb-story-close');
  close.onclick = () => dialog.close();
  dialog.onclose = () => dialog.remove();
  return { dialog, close, grid: dialog.querySelector('.tb-story-grid'), status: dialog.querySelector('.tb-story-status') };
}

export function openStorySelector(client, onStory) {
  const { dialog, grid, status } = createSelector('Choose your story', 'Choose a route. Each story keeps its own checkpoint.');
  for (const story of STORY_CATALOG) {
    const storyClient = client.forStory(story.id);
    const tile = storyTile(story, 'Play story');
    tile.onclick = async () => {
      const buttons = [...grid.querySelectorAll('button')];
      buttons.forEach(button => button.disabled = true);
      status.textContent = 'Opening ' + story.title + '…';
      try {
        const checkpoint = storyClient.cachedCheckpoint() || (await storyClient.load()).checkpoint;
        if (!dialog.open) return;
        dialog.close(); onStory(checkpoint, storyClient);
      } catch (error) {
        status.textContent = error.message || 'Could not open this story. Please try again.';
      } finally { buttons.forEach(button => button.disabled = false); }
    };
    grid.appendChild(tile);
  }
  document.body.appendChild(dialog); dialog.showModal();
}

export function openStoryResetSelector(onReset) {
  const { dialog, close, grid, status } = createSelector('Reset an Endless story',
    'Select the story whose progress you want to reset.', 'STORY SETTINGS');
  const confirm = document.createElement('section');
  confirm.className = 'tb-story-confirm';
  confirm.hidden = true;
  confirm.innerHTML = `<h3></h3><p></p><div><button type="button" class="tb-reset-cancel">Back to stories</button>
    <button type="button" class="tb-reset-confirm">Confirm reset</button></div>`;
  grid.after(confirm);
  const title = confirm.querySelector('h3'), prompt = confirm.querySelector('p');
  const cancel = confirm.querySelector('.tb-reset-cancel'), accept = confirm.querySelector('.tb-reset-confirm');
  let selected = null, busy = false, lastTile = null;
  for (const story of STORY_CATALOG) {
    const tile = storyTile(story, 'Select to reset');
    tile.onclick = () => {
      selected = story; lastTile = tile;
      title.textContent = 'Reset ' + story.title + '?';
      prompt.textContent = 'This returns only this story to the beginning. Signed-in progress will reset on all devices. This cannot be undone.';
      grid.hidden = true; confirm.hidden = false; status.textContent = ''; cancel.focus();
    };
    grid.appendChild(tile);
  }
  cancel.onclick = () => {
    if (busy) return;
    selected = null; confirm.hidden = true; grid.hidden = false; status.textContent = ''; lastTile?.focus();
  };
  accept.onclick = async () => {
    if (!selected || busy) return;
    busy = true; accept.disabled = true; cancel.disabled = true; close.disabled = true;
    status.textContent = 'Resetting story…';
    try {
      await onReset(selected.id);
      dialog.close();
    } catch (error) {
      status.textContent = error.status === 409 ? 'Progress changed on another device. Please try again.'
        : 'Could not reset the story. Check your connection and try again.';
    } finally {
      busy = false; accept.disabled = false; cancel.disabled = false; close.disabled = false;
    }
  };
  dialog.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
  document.body.appendChild(dialog); dialog.showModal();
}
