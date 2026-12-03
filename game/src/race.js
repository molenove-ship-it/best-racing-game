// The race itself: countdown, laps, checkpoints, timing and positions.
// Pure simulation, no DOM — the browser loop and the Node test both step it.
//
// Lap rule: the circuit is split into 8 sectors. A lap counts only when the
// car crosses the start/finish line having visited every sector in order, so
// cutting across the infield can never steal a lap. Positions come from total
// progress: laps completed plus distance along the current lap.
import { CAR, LAPS, PLAYER, RIVALS, SECTORS, STEP } from './config.js';
import { buildTrack, nearestSample } from './track.js';
import { angleDiff, autopilotControl, collideCars, createCar, stepCar } from './physics.js';

export const PHASE_TITLE = 'title';
export const PHASE_COUNTDOWN = 'countdown';
export const PHASE_RACING = 'racing';
export const PHASE_FINISHED = 'finished';

/** Fresh race state. `seed` only feeds decoration; the race itself is fixed. */
export function createRace() {
  const track = buildTrack();
  const player = createCar({ ...PLAYER, isPlayer: true }, track, 0);
  const rivals = RIVALS.map((spec, i) => createCar(spec, track, i + 1));
  const cars = [player, ...rivals];
  return {
    track,
    cars,
    player,
    phase: PHASE_TITLE,
    countdownMs: 0,
    /** ms since the green light (race clock). */
    raceMs: 0,
    /** ms since the current lap started. */
    lapMs: 0,
    lap: 1,
    lapTimesMs: [],
    bestLapMs: null,
    /** False until the field first crosses the line after the green light:
     * that crossing arms lap timing; only later crossings count laps. */
    armed: false,
    /** Sectors visited this lap, as a bit mask. */
    sectors: 0,
    lastSample: 0,
    wrongWayMs: 0,
    /** ms the race has been running in total (for the demo on the title screen). */
    demoMs: 0,
    message: null,
    messageMs: 0,
    /** 1-based finishing position, once the player finishes. */
    finishPosition: null,
  };
}

/** Put every car back on the grid and reset the clocks. */
export function resetRace(race) {
  const fresh = createRace();
  // Keep the same track object (identical), replace the rest.
  Object.assign(race, fresh, { track: race.track });
  race.cars = [createCar({ ...PLAYER, isPlayer: true }, race.track, 0),
    ...RIVALS.map((spec, i) => createCar(spec, race.track, i + 1))];
  race.player = race.cars[0];
}

/** Start the countdown: 3, 2, 1, GO. Cars are held until the green light. */
export function startCountdown(race) {
  resetRace(race);
  race.phase = PHASE_COUNTDOWN;
  race.countdownMs = 3000;
  race.message = null;
}

function sectorOf(sample, track) {
  return Math.floor((sample / track.count) * SECTORS) % SECTORS;
}

/** A car crossed the start/finish line; count the lap if all sectors were hit. */
function crossStartLine(race, car) {
  if (!car.isPlayer) return;
  // The first crossing, seconds after the green light, only arms the timing:
  // the cars start on the grid behind the line, so it is not a lap.
  if (!race.armed) {
    race.armed = true;
    race.lapMs = 0;
    race.sectors = 0;
    return;
  }
  const allSectors = (1 << SECTORS) - 1;
  if (race.sectors === allSectors) {
    const lapTime = race.lapMs;
    race.lapTimesMs.push(lapTime);
    if (race.bestLapMs === null || lapTime < race.bestLapMs) race.bestLapMs = lapTime;
    race.lapMs = 0;
    race.sectors = 0;
    if (race.lap >= LAPS) {
      // Count the completed lap before placing the finish, or every rival
      // still on the final lap would read as ahead of the winner.
      race.lap += 1;
      finishRace(race);
    } else {
      race.lap += 1;
      race.message = race.lap === LAPS ? 'FINAL LAP!' : `LAP ${race.lap}`;
      race.messageMs = 2000;
    }
  } else {
    // Crossed the line without the sectors: the lap does not count, and the
    // sectors reset so the driver must run a full clean lap from here.
    race.sectors = 0;
    race.message = 'LAP NOT COUNTED — RUN THE FULL CIRCUIT';
    race.messageMs = 2500;
  }
}

function finishRace(race) {
  race.phase = PHASE_FINISHED;
  race.player.finished = true;
  race.player.finishMs = race.raceMs;
  race.finishPosition = positionOf(race, race.player);
  race.message = 'RACE COMPLETE!';
  race.messageMs = 60000;
}

/** Total progress of a car, in laps plus metres along the lap, for positions. */
export function progressOf(race, car) {
  const lap = car.isPlayer ? race.lap : (car.lap ?? 1);
  const along = car.sample / race.track.count;
  return (lap - 1) + along;
}

/** 1-based position of a car among the field. */
export function positionOf(race, car) {
  const mine = progressOf(race, car);
  let pos = 1;
  for (const other of race.cars) {
    if (other !== car && progressOf(race, other) > mine) pos += 1;
  }
  return pos;
}

/**
 * Step the race one fixed step. `input` is {up, down, left, right} for the
 * player; the rivals always drive themselves. Returns an event mask for the
 * sound effects: bit 1 = countdown beep, bit 2 = go, bit 4 = lap, bit 8 = finish.
 */
export function stepRace(race, input, dt = STEP) {
  let events = 0;
  const prevCount = Math.ceil(race.countdownMs / 1000);

  if (race.phase === PHASE_TITLE) {
    // Demo laps behind the title screen: the rivals circulate on autopilot.
    race.demoMs += dt * 1000;
    for (const car of race.cars) {
      if (car.isPlayer) continue;
      stepCar(car, autopilotControl(car, race.track, dt), dt, race.track);
    }
    for (let i = 0; i < race.cars.length; i += 1) {
      for (let j = i + 1; j < race.cars.length; j += 1) collideCars(race.cars[i], race.cars[j]);
    }
    return 0;
  }

  if (race.phase === PHASE_COUNTDOWN) {
    race.countdownMs -= dt * 1000;
    const nowCount = Math.ceil(Math.max(0, race.countdownMs) / 1000);
    if (nowCount < prevCount && nowCount > 0) events |= 1;
    if (race.countdownMs <= 0) {
      race.phase = PHASE_RACING;
      race.countdownMs = 0;
      events |= 2;
    }
    return events;
  }

  if (race.phase !== PHASE_RACING && race.phase !== PHASE_FINISHED) return 0;

  race.raceMs += dt * 1000;
  if (race.phase === PHASE_RACING) race.lapMs += dt * 1000;
  if (race.messageMs > 0) race.messageMs -= dt * 1000;

  // Player.
  const p = race.player;
  if (race.phase === PHASE_RACING) {
    const control = {
      throttle: input.up ? 1 : 0,
      brake: input.down ? 1 : 0,
      steer: (input.left ? -1 : 0) + (input.right ? 1 : 0),
    };
    stepCar(p, control, dt, race.track);
  }
  // Rivals.
  for (const car of race.cars) {
    if (car.isPlayer) continue;
    stepCar(car, autopilotControl(car, race.track, dt), dt, race.track);
  }
  for (let i = 0; i < race.cars.length; i += 1) {
    for (let j = i + 1; j < race.cars.length; j += 1) collideCars(race.cars[i], race.cars[j]);
  }

  // Lap and sector tracking: every car is watched for crossing the line, so
  // the rivals' positions stay honest after lap one as well.
  const near = nearestSample(race.track, p.x, p.y, p.sample);
  const prevSample = race.lastSample;
  race.lastSample = near.index;
  for (const car of race.cars) {
    const cNear = nearestSample(race.track, car.x, car.y, car.sample);
    const cPrev = car.lastSample ?? cNear.index;
    car.lastSample = cNear.index;
    const fwd = cPrev > race.track.count * 0.75 && cNear.index < race.track.count * 0.25;
    const back = cPrev < race.track.count * 0.25 && cNear.index > race.track.count * 0.75;
    if (!fwd && !back) continue;
    if (car.isPlayer) {
      if (fwd && race.phase === PHASE_RACING) {
        crossStartLine(race, p);
        if (race.phase === PHASE_RACING) events |= 4;
        else events |= 8;
      } else if (back) {
        // Drove over the line backwards: nothing counts, sectors reset.
        race.sectors = 0;
      }
    } else if (fwd) {
      // Rivals arm on their first crossing too, then count laps like the player.
      if (!car.armed) car.armed = true;
      else car.lap = (car.lap ?? 1) + 1;
    }
  }
  if (race.phase === PHASE_RACING) {
    race.sectors |= 1 << sectorOf(near.index, race.track);
    // Wrong way: progress running backwards for over a second.
    const delta = near.index - prevSample;
    const wrapped = delta > race.track.count / 2 ? delta - race.track.count : delta < -race.track.count / 2 ? delta + race.track.count : delta;
    if (wrapped < -2 && Math.abs(p.speed) > 40) {
      race.wrongWayMs += dt * 1000;
      p.wrongWay = race.wrongWayMs > 1000;
    } else {
      race.wrongWayMs = 0;
      p.wrongWay = false;
    }
  }
  void angleDiff;
  void CAR;
  return events;
}

/** Format milliseconds as M:SS.mmm for the timing readouts. */
export function formatTime(ms) {
  if (ms === null || ms === undefined) return '--:--.---';
  const total = Math.max(0, Math.floor(ms));
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const mm = total % 1000;
  return `${m}:${String(s).padStart(2, '0')}.${String(mm).padStart(3, '0')}`;
}

/** Speed in km/h for the HUD readout. */
export function kmh(car) {
  return Math.round(Math.abs(car.speed) * 0.5);
}
