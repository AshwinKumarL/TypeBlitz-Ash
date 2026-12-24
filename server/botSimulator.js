import { adaptiveBotTarget, racePositionForProgress } from '../shared/adaptiveBotPace.js';
import {
  CAR_SUMMARY_LIST,
  FINISH_LINE_Z,
  PAINT_PALETTE,
  RACER_ALIAS_POOL,
} from '../shared/raceConfig.js';

function randFloat(min, max) {
  return min + Math.random() * (max - min);
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

/**
 * Picks unique realistic player-style names that do not collide with human players in the room.
 */
export function pickRealisticAlias(usedNamesSet) {
  const available = RACER_ALIAS_POOL.filter(n => !usedNamesSet.has(n.toLowerCase()));
  if (available.length > 0) {
    const chosen = available[Math.floor(Math.random() * available.length)];
    usedNamesSet.add(chosen.toLowerCase());
    return chosen;
  }
  const fallback = `Racer_${Math.floor(100 + Math.random() * 899)}`;
  usedNamesSet.add(fallback.toLowerCase());
  return fallback;
}

/**
 * Creates a server-simulated racer for empty Quick Match seats.
 * Externally serialized identically to human players (no bot flags or labels).
 */
export function createSimulatedRacer(id, laneIndex, usedNamesSet) {
  const carDef = CAR_SUMMARY_LIST[Math.floor(Math.random() * CAR_SUMMARY_LIST.length)];
  const paint = PAINT_PALETTE[Math.floor(Math.random() * PAINT_PALETTE.length)];
  const name = pickRealisticAlias(usedNamesSet);

  // Varied skill tiers (~36-52 km/h base cruise, adapts competitively near lead human)
  const baseSpeed = randFloat(12.6, 15.2);
  const minFloorSpeed = baseSpeed * 0.78;

  return {
    id,
    laneIndex,
    name,
    carId: carDef.id,
    carName: carDef.name,
    paintHex: paint.hex,
    isSimulated: true, // internal server-only flag; never sent to clients
    z: 0,
    speed: 0,
    wpm: 0,
    accuracy: 98,
    baseSpeed,
    minFloorSpeed,
    targetSpeed: baseSpeed,
    acceleration: randFloat(8.2, 10.0),
    leadOffset: randFloat(-1.5, 1.5),
    variationAmp: randFloat(1.0, 1.8),
    variationFreq: randFloat(0.6, 1.1),
    variationPhase: randFloat(0, Math.PI * 2),
    isBoosting: false,
    boostTimeRemaining: 0,
    boostCooldown: randFloat(5.0, 13.0),
    isStumbling: false,
    stumbleTimeRemaining: 0,
    mistakeCooldown: randFloat(7.0, 17.0),
    finished: false,
    finishTime: null,
  };
}

/**
 * Estimate recent typing pace from server-validated character counts.
 * Sampling over half a second absorbs network packet bursts.
 */
export function updateHumanTypingPace(racer, dt) {
  const index = racer.charIndex || 0;
  racer.paceSampleSeconds = (racer.paceSampleSeconds || 0) + dt;
  racer.secondsSinceTyping = index > (racer.lastPaceIndex || 0)
    ? 0 : (racer.secondsSinceTyping || 0) + dt;
  racer.lastPaceIndex = index;
  if (racer.paceSampleSeconds >= 0.25) {
    const sample = clamp((index - (racer.paceSampleIndex || 0)) / racer.paceSampleSeconds, 0, 28);
    const alpha = 1 - Math.exp(-racer.paceSampleSeconds / 0.55);
    racer.typingPace = (racer.typingPace || 0) + alpha * (sample - (racer.typingPace || 0));
    racer.paceSampleIndex = index;
    racer.paceSampleSeconds = 0;
  }
  // Respond promptly to a player releasing the keyboard between samples.
  if (racer.secondsSinceTyping > 0.25) racer.typingPace = (racer.typingPace || 0) * Math.exp(-dt / 0.3);
  if (racer.secondsSinceTyping > 1.5) racer.typingPace = 0;
}

/**
 * Advance a bot using the leader's recent validated typing pace. Position and
 * finish are derived from passage characters, as they are for human racers.
 */
export function stepSimulatedRacer(racer, dt, elapsedSec, referenceHuman, passageLength) {
  if (!Number.isFinite(dt) || dt <= 0 || !Number.isSafeInteger(passageLength) || passageLength <= 0) return;
  if (racer.finished) { racer.speed = 0; racer.isBoosting = false; racer.isStumbling = false; return; }
  racer.typedProgress ??= racer.charIndex || 0;
  racer.typingRate ??= 0;
  racer.skillMultiplier ??= randFloat(0.88, 1.12);
  const wave = Math.sin(elapsedSec * (racer.variationFreq || 0.8) + (racer.variationPhase || 0));

  if (racer.isStumbling) {
    racer.stumbleTimeRemaining -= dt;
    if (racer.stumbleTimeRemaining <= 0) racer.isStumbling = false;
  } else {
    racer.mistakeCooldown = (racer.mistakeCooldown ?? 12) - dt;
    if (racer.mistakeCooldown <= 0 && elapsedSec > 3) {
      racer.isStumbling = true;
      racer.stumbleTimeRemaining = randFloat(1.3, 2.0);
      racer.mistakeCooldown = randFloat(10, 21);
      racer.isBoosting = false;
    }
  }
  if (racer.isBoosting) {
    racer.boostTimeRemaining -= dt;
    if (racer.boostTimeRemaining <= 0) {
      racer.isBoosting = false;
      racer.boostCooldown = randFloat(9, 18);
    }
  } else {
    racer.boostCooldown = (racer.boostCooldown ?? 12) - dt;
    if (!racer.isStumbling && racer.boostCooldown <= 0 && elapsedSec > 3) {
      racer.isBoosting = true;
      racer.boostTimeRemaining = randFloat(2, 3.2);
    }
  }

  const pace = Math.max(0, referenceHuman?.typingPace || 0);
  const humanChars = referenceHuman?.charIndex || 0;
  // A small, varying desired lead keeps opponents close without locking
  // them to the player. Catch-up is bounded by the human's current pace.
  let target = adaptiveBotTarget({ pace, leaderProgress: humanChars, botProgress: racer.typedProgress,
    leadOffset: racer.leadOffset || 0, wave, skillMultiplier: racer.skillMultiplier });
  if (racer.isStumbling) target *= 0.72;
  if (racer.isBoosting && !racer.isStumbling) target *= 1.18;
  target = Math.min(28, target);
  const rate = racer.typingRate;
  racer.typingRate = target > rate
    ? Math.min(target, rate + Math.max(1.5, rate * 1.5) * dt)
    : Math.max(target, rate - Math.max(2, rate * 2) * dt);
  racer.typedProgress = Math.min(passageLength, racer.typedProgress + racer.typingRate * dt);
  racer.charIndex = Math.floor(racer.typedProgress);
  racer.z = racePositionForProgress(racer.typedProgress, passageLength, FINISH_LINE_Z);
  racer.speed = Math.min(65, racer.typingRate * FINISH_LINE_Z / passageLength);
  racer.wpm = Math.round(racer.typingRate * 12);
  if (racer.charIndex >= passageLength) {
    racer.finished = true;
    racer.finishTime = elapsedSec;
    racer.speed = 0;
  }
}
