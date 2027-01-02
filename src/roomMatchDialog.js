export function openRoomMatchDialog(onChoose) {
  const dialog = document.createElement('dialog');
  dialog.className = 'race-settings tb-room-dialog';
  dialog.innerHTML = `
    <form>
      <header><h2>Room Match</h2><button type="button" data-close aria-label="Close">×</button></header>
      <p>Create a private race for up to four friends, or enter a room code to join.</p>
      <button type="button" data-create>Create room</button>
      <label>Room code
        <input name="code" placeholder="Enter room code" maxlength="10" autocomplete="off" autocapitalize="characters" spellcheck="false" required pattern="[A-Za-z2-9]{10}">
      </label>
      <button type="submit">Join room</button>
    </form>`;
  const close = () => dialog.close();
  dialog.querySelector('[data-close]').addEventListener('click', close);
  dialog.querySelector('[data-create]').addEventListener('click', () => {
    close();
    onChoose('create', '');
  });
  dialog.querySelector('form').addEventListener('submit', event => {
    event.preventDefault();
    const code = dialog.querySelector('input').value.trim().toUpperCase();
    close();
    onChoose('join', code);
  });
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  document.body.appendChild(dialog);
  dialog.showModal();
}
