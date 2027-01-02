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

const SPRINT_M = 400;        // the last stretch, where rivals stop pacing themselves against the human
const SPRINT_SLOWEST = 0.7; // their sprint, as a share of the pace they learned
const SPRINT_FASTEST = 0.98;
const GENTLEST = 0.7;        // how far rivals hold back for the slowest players
const GENTLE_BELOW = 42;     // m/s the human has averaged at which rivals stop holding back

const between = (min, max) => min + Math.random() * (max - min);

export function createDriver() {
  return {
    speed: 0, longitudinalAcceleration: 0, brake: 0, distance: 0,
    skill: between(0.84, 1.05), baseWpm: between(24, 36), pace: 0,
    phase: between(0, Math.PI * 2), frequency: between(0.35, 0.8),
    mistakeIn: between(6, 16), boostIn: between(5, 13), boostLeft: 0, stumbleLeft: 0,
    tail: between(3, 12), sprint: between(SPRINT_SLOWEST, SPRINT_FASTEST),
  };
}

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

// Typing speed that would drive a car at this speed: raceSpeedForWpm the other way round.
const wpmForRaceSpeed = (speed) => 60 * (speed * 3.6 / 120) ** (1 / 1.12);

/**
 * The speed a rival wants while racing a human. It learns the human's usual pace and
 * tails them at it. That pace fades only slowly, so a human who stops is overtaken.
 * Ahead, the rival eases off but never waits. The last stretch is a sprint at its own pace.
 * The slower the human's race so far, typos included, the more the rival holds back.
 */
function chaseSpeed(driver, dt, elapsedSec, human) {
  const slowest = raceSpeedForWpm(driver.baseWpm * 0.45);
  driver.cruise ??= slowest;
  driver.topCruise ??= slowest; // they never settle below half of this, even if the human stops
  const sprinting = RACE_DISTANCE_M - driver.distance < SPRINT_M;
  const rhythm = 0.6 * Math.sin(elapsedSec * driver.frequency + driver.phase)
    + 0.4 * Math.sin(elapsedSec * driver.frequency * 2.3 + driver.phase * 1.7);
  if (human) {
    const average = human.z / Math.max(1, elapsedSec);
    driver.ease = GENTLEST + (1 - GENTLEST) * clamp((average - 10) / (GENTLE_BELOW - 10), 0, 1);
  }
  const ease = driver.ease ?? 1;
  let speed = driver.cruise * (1 + 0.07 * rhythm);
  if (sprinting) {
    speed *= driver.sprint * ease;
  } else if (human) {
    speed *= Math.sqrt(ease);
    const pace = Math.min(MAX_RACE_SPEED, human.speed);
    const seconds = pace > driver.cruise ? Math.min(5, 1 + elapsedSec * 0.2) : 30;
    driver.cruise += (Math.max(slowest, pace, driver.topCruise * 0.5) - driver.cruise) * (1 - Math.exp(-dt / seconds));
    driver.topCruise = Math.max(driver.topCruise, driver.cruise);
    const behindBy = human.z - driver.tail + 6 * rhythm - driver.distance;
    speed += clamp(behindBy * 0.35, -0.2 * driver.cruise, 0.35 * driver.cruise);
  }
  return Math.max(slowest * 0.85, speed);
}

/**
 * A computer rival races `reference` (the human's { z, speed }). Without one it types at a
 * share of `playerWpm`, never below its own base speed. Either way it has its own rhythm,
 * typos and bursts. Returns true on a new typo.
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
  const human = Number.isFinite(reference?.z) && Number.isFinite(reference.speed) ? reference : null;
  // Once it has raced someone it keeps that pace, even after they finish or leave.
  const chasing = human || driver.cruise;
  const target = (chasing ? chaseSpeed(driver, dt, elapsedSec, human) : raceSpeedForWpm(driver.pace))
    * (driver.boostLeft > 0 ? 1.12 : 1);
  driver.distance += stepDrive(driver, target, dt);
  if (chasing) driver.pace = wpmForRaceSpeed(driver.speed);
  return mistake;
}
