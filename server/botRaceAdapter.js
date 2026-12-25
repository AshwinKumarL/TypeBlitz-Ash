import { stepSimulatedRacer } from './botSimulator.js';
import { FINISH_LINE_Z } from '../shared/raceConfig.js';
import { QUICK_METERS_PER_CHAR } from '../shared/adaptiveBotPace.js';

// Convert the simulated road position to the passage protocol.
export function stepRaceBot(bot, dt, elapsedSec, human, passageLength, timed) {
  if (!human || !Number.isSafeInteger(passageLength) || passageLength <= 0 || bot.finished) return;
  stepSimulatedRacer(bot, dt, elapsedSec, human);
  const metersPerChar = timed ? QUICK_METERS_PER_CHAR : FINISH_LINE_Z / passageLength;
  if (!timed && bot.z >= FINISH_LINE_Z) {
    bot.z = bot.motionZ = FINISH_LINE_Z;
    bot.finished = true;
    bot.finishTime = elapsedSec;
  }
  bot.charIndex = Math.min(passageLength, Math.floor(bot.z / metersPerChar));
  bot.typedProgress = Math.min(passageLength, bot.z / metersPerChar);
}
