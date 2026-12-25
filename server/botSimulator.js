import { stepHumanChase } from '../shared/adaptiveBotPace.js';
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
 * Steps a simulated racer forward by dt seconds.
 */
export function stepSimulatedRacer(racer, dt, elapsedSec, referenceHuman) {
  if (!Number.isFinite(dt) || dt <= 0 || !referenceHuman) return;
  const wave = Math.sin(elapsedSec * racer.variationFreq + racer.variationPhase) * racer.variationAmp;
  if (racer.isStumbling) {
    racer.stumbleTimeRemaining -= dt;
    if (racer.stumbleTimeRemaining <= 0) racer.isStumbling = false;
  } else if ((racer.mistakeCooldown -= dt) <= 0 && elapsedSec > 3) {
    racer.isStumbling = true;
    racer.stumbleTimeRemaining = randFloat(1.3, 2);
    racer.mistakeCooldown = randFloat(10, 21);
    racer.isBoosting = false;
  }
  if (racer.isBoosting) {
    racer.boostTimeRemaining -= dt;
    if (racer.boostTimeRemaining <= 0) {
      racer.isBoosting = false;
      racer.boostCooldown = randFloat(9, 18);
    }
  } else if (!racer.isStumbling && (racer.boostCooldown -= dt) <= 0 && elapsedSec > 3 && referenceHuman.speed > 1) {
    racer.isBoosting = true;
    racer.boostTimeRemaining = randFloat(2, 3.2);
  }
  racer.motionZ = racer.z;
  stepHumanChase(racer, {
    humanZ: referenceHuman.z, humanSpeed: referenceHuman.speed,
    wave, boost: racer.isBoosting, stumble: racer.isStumbling
  }, dt);
  racer.z = racer.motionZ;
  racer.wpm = Math.max(0, Math.round(racer.speed * 3.6 * 0.76));
}
