/**
 * How a car drives in a distance race. Used by the player's car, the solo rivals
 * and the server's Quick Match rivals, so everyone obeys the same physics.
 */
export const RACE_DISTANCE_M = 2000;
export const MAX_RACE_SPEED = 72; // m/s, about 260 km/h

const ACCELERATION = 13; // m/s² at most
const COAST = 1.5;       // m/s² of gentle slowing, plus a little air drag
const BRAKE = 9;         // m/s² while braking for a typo
const JERK = 30;         // how quickly acceleration itself may change

// Speed rises slightly faster than typing speed, so a quicker or cleaner typist
// needs fewer words to cover the same 2 km. 60 WPM is 120 km/h.
export function raceSpeedForWpm(wpm) {
  if (!(wpm > 0)) return 0;
  return Math.min(MAX_RACE_SPEED, 2 * wpm * (wpm / 60) ** 0.12 / 3.6);
}

/** Advance `state` ({ speed, ... }) towards `target` m/s and return the metres covered. */
export function stepDrive(state, target, dt) {
  if (!Number.isFinite(dt) || dt <= 0) return 0;
  target = Math.max(0, Number.isFinite(target) ? target : 0);
  const speed = Math.max(0, state.speed || 0);
  let next;
  if (state.brake > 0) {
    const cut = Math.min(state.brake, BRAKE * dt, speed);
    next = speed - cut;
    state.brake = next > 0 ? state.brake - cut : 0;
    state.longitudinalAcceleration = 0;
  } else {
    const gap = target - speed;
    const desired = gap > 0
      ? Math.min(ACCELERATION, gap * 1.5)
      : -Math.min(COAST + speed * 0.05, -gap * 1.5);
    const previous = state.longitudinalAcceleration || 0;
    let acceleration = previous + Math.max(-JERK * dt, Math.min(JERK * dt, desired - previous));
    next = Math.max(0, speed + acceleration * dt);
    if ((target - speed) * (target - next) <= 0) {
      next = target;
      acceleration = 0;
    }
    state.longitudinalAcceleration = acceleration;
  }
  if (target === 0 && next < 0.3) next = 0;
  state.speed = next;
  return (speed + next) * 0.5 * dt;
}

/** A typo brakes the car over about half a second; repeated typos never stop it dead. */
export function brakeForMistake(state) {
  const speed = Math.max(0, state.speed || 0);
  state.brake = Math.min((state.brake || 0) + speed * 0.14 + 1.5, speed * 0.4);
  state.longitudinalAcceleration = 0;
}

const between = (min, max) => min + Math.random() * (max - min);

export function createDriver() {
  return {
    speed: 0, longitudinalAcceleration: 0, brake: 0, distance: 0,
    skill: between(0.84, 1.05), baseWpm: between(24, 36), pace: 0,
    phase: between(0, Math.PI * 2), frequency: between(0.35, 0.8),
    mistakeIn: between(6, 16), boostIn: between(5, 13), boostLeft: 0, stumbleLeft: 0,
  };
}

/**
 * A computer rival types at a share of the player's average speed (never below its
 * own base speed), with its own rhythm, typos and bursts. Returns true on a new typo.
 */
export function stepDriver(driver, dt, elapsedSec, playerWpm = 0, reference = null) {
  if (!Number.isFinite(dt) || dt <= 0) return false;
  const goal = Math.max(driver.baseWpm, Math.min(130, playerWpm || 0) * driver.skill)
    * (1 + 0.08 * Math.sin(elapsedSec * driver.frequency + driver.phase));
  driver.pace = driver.pace || driver.baseWpm;
  driver.pace += (goal - driver.pace) * (1 - Math.exp(-dt / 3));

  let mistake = false;
  driver.stumbleLeft = Math.max(0, driver.stumbleLeft - dt);
  driver.mistakeIn -= dt;
  if (driver.mistakeIn <= 0 && elapsedSec > 3) {
    mistake = true;
    driver.mistakeIn = between(6, 16);
    driver.stumbleLeft = 1;
    driver.boostLeft = 0;
    brakeForMistake(driver);
  }
  if (driver.boostLeft > 0) {
    driver.boostLeft = Math.max(0, driver.boostLeft - dt);
  } else {
    driver.boostIn -= dt;
    if (driver.boostIn <= 0 && elapsedSec > 3 && !driver.stumbleLeft) {
      driver.boostLeft = between(2, 3);
      driver.boostIn = between(9, 18);
    }
  }
  const target = raceSpeedForWpm(driver.pace) * (driver.boostLeft > 0 ? 1.12 : 1);
  if (Number.isFinite(reference?.z) && Number.isFinite(reference.speed)) {
    // Vary the desired lead by a few metres so rivals can trade places.
    const rhythm = Math.sin(elapsedSec * driver.frequency + driver.phase);
    const lead = 1.8 * rhythm + (driver.boostLeft > 0 ? 0.9 : 0) - (driver.stumbleLeft > 0 ? 0.9 : 0);
    const movingLead = lead * Math.min(1, Math.max(0, reference.speed) / 5);
    const gap = reference.z - reference.speed * dt + movingLead - driver.distance;
    const desired = Math.max(0, Math.min(MAX_RACE_SPEED + 8, reference.speed + Math.max(-10, Math.min(10, gap * 2.0))));
    const oldSpeed = driver.speed;
    const change = (desired - oldSpeed) * (1 - Math.exp(-6 * dt));
    driver.speed = Math.max(0, oldSpeed + Math.max(-14 * dt, Math.min(19 * dt, change)));
    driver.distance += (oldSpeed + driver.speed) * 0.5 * dt;
    driver.brake = 0;
  } else {
    driver.distance += stepDrive(driver, target, dt);
  }
  return mistake;
}
