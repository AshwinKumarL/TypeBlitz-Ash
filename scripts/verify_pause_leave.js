import assert from 'node:assert/strict';
import { UIController } from '../src/ui.js';
import { Game } from '../src/game.js';

const leaveButton = { style: {}, textContent: '' };
const ui = {
  pauseLeaveBtn: leaveButton,
  pauseRestartBtn: { style: {}, textContent: '' },
  pauseLiveNoticeEl: { style: {} },
  pauseOverlay: { style: {} },
};
UIController.prototype.showPause.call(ui);
assert.equal(leaveButton.style.display, 'inline-block', 'solo pause should show a leave button');
assert.equal(leaveButton.textContent, 'LEAVE RACE');

const game = Object.create(Game.prototype);
game.ui = ui;
game.mode = 'SOLO';

let returnedHome = false;
let leftOnlineMatch = false;
game.returnToHome = () => { returnedHome = true; };
game.leaveOnlineMatch = () => { leftOnlineMatch = true; };
game._setupUIHooks();
game.ui.onLeaveMatch();
assert.equal(returnedHome, true, 'leaving solo practice should return home');
assert.equal(leftOnlineMatch, false, 'leaving solo practice should not run online cleanup');

game.mode = 'ONLINE';
game.ui.onLeaveMatch();
assert.equal(leftOnlineMatch, true, 'online leave should keep its existing behavior');

console.log('✅ PASSED: Solo pause exposes LEAVE RACE and returns home; online leave remains unchanged');
