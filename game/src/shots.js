// The screenshot scenes behind ?shot=start|play|finish|end. Each one plays the
// real rules forward from a fresh race, steered by the same autopilot the AI
// rivals use, so every frame is what a real game looks like — and the same
// seed always gives the same frame. The staged race is fixed on, so the
// blinking prompts never depend on wall-clock time.
import { LAPS, STEP } from './config.js';
import { autopilotControl } from './physics.js';
import { PHASE_FINISHED, PHASE_RACING, PHASE_TITLE, startCountdown, stepRace } from './race.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const DEMO_SECONDS = 8;
const PLAY_SECONDS = 12;
const LIMIT_SECONDS = 600;

/** Drive the player with the autopilot for `seconds` of race time. */
function drive(race, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const c = autopilotControl(race.player, race.track, STEP);
    const input = { up: c.throttle > 0, down: c.brake > 0, left: c.steer < -0.3, right: c.steer > 0.3 };
    stepRace(race, input, STEP);
    if (race.phase === PHASE_FINISHED) break;
  }
}

/** Drive until `stop(race)` is true, or the time limit runs out. */
function driveUntil(race, stop) {
  const steps = Math.floor(LIMIT_SECONDS / STEP);
  for (let i = 0; i < steps; i += 1) {
    const c = autopilotControl(race.player, race.track, STEP);
    const input = { up: c.throttle > 0, down: c.brake > 0, left: c.steer < -0.3, right: c.steer > 0.3 };
    stepRace(race, input, STEP);
    if (stop(race) || race.phase === PHASE_FINISHED) break;
  }
}

/**
 * Set `race` to the named scene and return the screen to draw over it and the
 * best total time to show. Any other name stages the title.
 */
export function stageShot(name, race) {
  race.blink = true;
  if (name === 'play') {
    startCountdown(race);
    race.phase = PHASE_RACING;
    race.countdownMs = 0;
    drive(race, PLAY_SECONDS);
    return { screen: SCREEN_PLAY, best: null };
  }
  if (name === 'finish') {
    startCountdown(race);
    race.phase = PHASE_RACING;
    race.countdownMs = 0;
    // Stop on the final lap, just before the checkered line, so the shot
    // shows the car, the finish line, LAP 3/3 and FINAL LAP together.
    driveUntil(race, (r) => r.lap === LAPS && r.player.sample > r.track.count * 0.94);
    return { screen: SCREEN_PLAY, best: null };
  }
  if (name === 'end') {
    startCountdown(race);
    race.phase = PHASE_RACING;
    race.countdownMs = 0;
    driveUntil(race, (r) => r.phase === PHASE_FINISHED);
    return { screen: SCREEN_OVER, best: null };
  }
  // Title: let the rivals circulate behind the title card for a few seconds.
  for (let i = 0; i < DEMO_SECONDS / STEP; i += 1) stepRace(race, {}, STEP);
  race.phase = PHASE_TITLE;
  return { screen: SCREEN_TITLE, best: null };
}
