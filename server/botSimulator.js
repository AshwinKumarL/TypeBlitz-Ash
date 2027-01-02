import { createDriver, stepDriver, RACE_DISTANCE_M } from '../shared/raceDrive.js';
import {
  CAR_SUMMARY_LIST,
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
    skillMultiplier: randFloat(0.82, 1.03),
    leadOffset: randFloat(-3.0, 3.0),
    variationAmp: randFloat(1.0, 2.2),
    variationFreq: randFloat(0.55, 1.25),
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
 * Advance a rival along the 2 km road, pacing itself against the leading human.
 */
export function stepSimulatedRacer(racer, dt, elapsedSec, referenceHuman) {
  if (!Number.isFinite(dt) || dt <= 0) return;
  if (racer.finished) { racer.speed = 0; racer.isBoosting = false; racer.isStumbling = false; return; }
  const driver = racer.driver ??= { ...createDriver(), distance: racer.z || 0, speed: racer.speed || 0 };
  driver.mistakeIn = racer.mistakeCooldown ?? driver.mistakeIn;
  stepDriver(driver, dt, elapsedSec, elapsedSec > 3 ? referenceHuman?.wpm : 0, referenceHuman);
  racer.mistakeCooldown = driver.mistakeIn;
  racer.typedProgress = (racer.typedProgress || 0) + driver.pace * 5 / 60 * dt;
  racer.charIndex = Math.floor(racer.typedProgress);
  racer.z = racer.motionZ = Math.min(RACE_DISTANCE_M, driver.distance);
  racer.speed = driver.speed;
  racer.isBoosting = driver.boostLeft > 0;
  racer.isStumbling = driver.stumbleLeft > 0;
  racer.wpm = elapsedSec > 0 ? Math.round((racer.charIndex / 5) / (elapsedSec / 60)) : 0;
  if (driver.distance >= RACE_DISTANCE_M) {
    racer.finished = true;
    racer.finishTime = elapsedSec;
    racer.speed = 0;
  }
}
