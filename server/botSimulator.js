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
  if (racer.finished) {
    racer.speed = Math.max(0, racer.speed - 7.0 * dt);
    racer.isBoosting = false;
    racer.isStumbling = false;
    racer.z += racer.speed * dt;
    return;
  }

  const wave = Math.sin(elapsedSec * racer.variationFreq + racer.variationPhase) * racer.variationAmp;

  // 1. Occasional typing mistake stumble
  if (racer.isStumbling) {
    racer.stumbleTimeRemaining -= dt;
    if (racer.stumbleTimeRemaining <= 0) {
      racer.isStumbling = false;
      racer.stumbleTimeRemaining = 0;
    }
  } else {
    racer.mistakeCooldown -= dt;
    if (racer.mistakeCooldown <= 0 && elapsedSec > 3.0) {
      racer.isStumbling = true;
      racer.stumbleTimeRemaining = randFloat(1.3, 2.0);
      racer.mistakeCooldown = randFloat(10.0, 21.0);
      racer.speed = Math.max(racer.minFloorSpeed * 0.65, racer.speed - randFloat(3.8, 5.0));
      if (racer.isBoosting) {
        racer.isBoosting = false;
        racer.boostTimeRemaining = 0;
      }
    }
  }

  // 2. Autonomous Nitro Boost
  if (racer.isBoosting) {
    racer.boostTimeRemaining -= dt;
    if (racer.boostTimeRemaining <= 0) {
      racer.isBoosting = false;
      racer.boostCooldown = randFloat(9.0, 18.0);
    }
  } else {
    racer.boostCooldown -= dt;
    if (!racer.isStumbling && racer.boostCooldown <= 0 && elapsedSec > 3.0) {
      racer.isBoosting = true;
      racer.boostTimeRemaining = randFloat(2.0, 3.2);
    }
  }

  // 3. Adaptive Target Speed with Honest Floor
  const refSpeed = referenceHuman ? referenceHuman.speed : 0;
  const refZ = referenceHuman ? referenceHuman.z : 0;
  const refWpm = referenceHuman ? referenceHuman.wpm : 0;

  if (refSpeed > 1.0) {
    const gapZ = racer.z - refZ;
    const errorZ = gapZ - (racer.leadOffset + wave);
    let adaptiveSpeed = refSpeed;

    if (errorZ > 0) {
      const braking = clamp(errorZ * 1.4, 0, refSpeed * 0.35);
      adaptiveSpeed = Math.max(racer.minFloorSpeed, refSpeed - braking);
    } else {
      const catchup = clamp(-errorZ * 1.9, 0, 9.0);
      adaptiveSpeed = Math.max(racer.minFloorSpeed, refSpeed + catchup);
    }

    if (refZ > FINISH_LINE_Z - 160) {
      if (refWpm > 35 || refSpeed > 18.0) {
        adaptiveSpeed = Math.max(racer.minFloorSpeed, adaptiveSpeed * 0.84);
      } else {
        adaptiveSpeed = Math.max(racer.baseSpeed, adaptiveSpeed);
      }
    }
    racer.targetSpeed = adaptiveSpeed;
  } else {
    racer.targetSpeed = racer.baseSpeed;
  }

  if (racer.isStumbling) {
    racer.targetSpeed = Math.max(racer.minFloorSpeed * 0.70, racer.targetSpeed * 0.72);
  }
  if (racer.isBoosting && !racer.isStumbling) {
    const inFinishStretch = refZ > FINISH_LINE_Z - 160 && (refWpm > 35 || refSpeed > 18.0);
    racer.targetSpeed += inFinishStretch ? 2.0 : 6.2;
  }

  if (racer.speed < racer.targetSpeed) {
    racer.speed = Math.min(racer.targetSpeed, racer.speed + racer.acceleration * dt);
  } else if (racer.speed > racer.targetSpeed) {
    racer.speed = Math.max(racer.targetSpeed, racer.speed - 8.0 * dt);
  }

  racer.z += racer.speed * dt;
  // Derive realistic WPM readout from current speed (~3.6 km/h per 0.78 WPM approx)
  racer.wpm = Math.max(0, Math.round((racer.speed * 3.6) * 0.76));

  if (!racer.finished && racer.z >= FINISH_LINE_Z) {
    racer.finished = true;
    racer.finishTime = elapsedSec;
  }
}
