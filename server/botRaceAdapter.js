import { stepSimulatedRacer } from './botSimulator.js';
import { FINISH_LINE_Z } from '../shared/raceConfig.js';
import { QUICK_METERS_PER_CHAR } from '../shared/adaptiveBotPace.js';

// Keep the develop bot controller in character units and translate its output
// to the timed or finite race coordinate system.
export function stepRaceBot(bot, dt, elapsedSec, human, passageLength, timed) {
  if (!human || !Number.isSafeInteger(passageLength) || passageLength <= 0 || bot.finished) return;
  stepSimulatedRacer(bot, dt, elapsedSec, human, passageLength);
  const scale = timed ? QUICK_METERS_PER_CHAR : FINISH_LINE_Z / passageLength;
  bot.z = bot.motionZ = (bot.typedProgress || 0) * scale;
  bot.speed = (bot.typingRate || 0) * scale;
  if (timed) { bot.finished = false; bot.finishTime = null; }
}
