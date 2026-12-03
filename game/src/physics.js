// Car physics and the AI drivers. Pure simulation, no DOM: the same step runs
// in the browser and in the Node test harness.
//
// A car is a point with a heading and a speed. Throttle accelerates, brake
// slows (and reverses at low speed), steering turns harder the faster the car
// goes up to a point, and the run-off past the asphalt drags the car down.
// Past the fence the car is bounced back onto the circuit — that is the
// track-edge collision. Cars also shove each other apart on contact.
import { CAR, RUNOFF, TRACK_HALF_WIDTH } from './config.js';
import { nearestSample, pointAhead } from './track.js';

/** Create a car on the grid: `slot` 0 is the front of the grid. */
export function createCar(spec, track, slot) {
  const start = track.points[0];
  const heading = track.headings[0];
  // Grid slots: two columns, staggered back from the start line.
  const row = Math.floor(slot / 2);
  const col = slot % 2;
  const back = 34 + row * 44;
  const lateral = col === 0 ? -24 : 24;
  const x = start.x - Math.cos(heading) * back - Math.sin(heading) * lateral;
  const y = start.y - Math.sin(heading) * back + Math.cos(heading) * lateral;
  return {
    name: spec.name,
    color: spec.color,
    dark: spec.dark,
    isPlayer: !!spec.isPlayer,
    skill: spec.skill ?? 1,
    offset: spec.offset ?? 0,
    x,
    y,
    angle: heading,
    speed: 0,
    sample: 0,
    offTrack: false,
    // Dust kicked up while off the asphalt, 0..1, for the renderer.
    dust: 0,
    /** True while the car is pressed against the fence. */
    atFence: false,
    // Wrong-way flag, set by the race when progress runs backwards.
    wrongWay: false,
    finished: false,
    finishMs: null,
    lap: 1,
    armed: false,
    lastSample: 0,
  };
}

/** Normalise an angle to (-PI, PI]. */
export function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d <= -Math.PI) d += 2 * Math.PI;
  return d;
}

/**
 * Advance one car one fixed step. `control` is {throttle 0..1, brake 0..1,
 * steer -1..1}. Returns nothing; the car is updated in place.
 */
export function stepCar(car, control, dt, track) {
  const near = nearestSample(track, car.x, car.y, car.sample);
  car.sample = near.index;
  const off = near.dist > TRACK_HALF_WIDTH;
  car.offTrack = off;
  car.dust = off && Math.abs(car.speed) > 60 ? Math.min(1, car.dust + dt * 4) : Math.max(0, car.dust - dt * 4);

  const top = off ? CAR.offTrackTopSpeed : CAR.topSpeed;
  if (control.throttle > 0) {
    car.speed += CAR.accel * control.throttle * dt * (car.speed < top ? 1 : 0.15);
  }
  if (control.brake > 0) {
    if (car.speed > 5) car.speed -= CAR.brake * control.brake * dt;
    else car.speed -= CAR.accel * 0.5 * control.brake * dt; // reverse
  }
  // Drag and rolling resistance, stronger off the asphalt: proportional to
  // speed, so the car can always pull away from a standstill — even on the
  // run-off — and settles at the surface's top speed.
  const dragRate = CAR.drag * (off ? 3.2 : 1);
  car.speed -= car.speed * dragRate * dt;
  if (car.speed > top) car.speed = Math.max(top, car.speed - CAR.brake * dt);
  if (car.speed < -CAR.reverseTopSpeed) car.speed = -CAR.reverseTopSpeed;

  // Steering: full lock only bites with speed, and fades near top speed.
  const speedFactor = Math.min(1, Math.abs(car.speed) / 110);
  const highSpeedFade = 1 - Math.min(0.35, Math.abs(car.speed) / 1600);
  const turn = control.steer * CAR.steerRate * speedFactor * highSpeedFade;
  car.angle += turn * dt * (car.speed < 0 ? -1 : 1);

  car.x += Math.cos(car.angle) * car.speed * dt;
  car.y += Math.sin(car.angle) * car.speed * dt;

  // Track-edge collision: the fence sits past the run-off. On impact the car
  // is deflected along the fence — the outward part of the velocity is
  // scrubbed and the car slides on. While it stays pressed to the fence only
  // the position is clamped, so repeated scrubbing can never pin it there.
  const after = nearestSample(track, car.x, car.y, car.sample);
  car.sample = after.index;
  const fence = TRACK_HALF_WIDTH + RUNOFF;
  if (after.dist > fence) {
    const p = track.points[after.index];
    // Unit vector from the centreline to the car: the fence's outward normal.
    const nx = (car.x - p.x) / after.dist;
    const ny = (car.y - p.y) / after.dist;
    car.x = p.x + nx * fence;
    car.y = p.y + ny * fence;
    if (!car.atFence) {
      const hx = Math.cos(car.angle);
      const hy = Math.sin(car.angle);
      const outward = hx * nx + hy * ny;
      if (outward > 0 && car.speed > 0) {
        // Fence tangent, facing the way the car was already going.
        let tx = -ny;
        let ty = nx;
        if (hx * tx + hy * ty < 0) {
          tx = -tx;
          ty = -ty;
        }
        const along = Math.abs(hx * tx + hy * ty);
        car.angle = Math.atan2(ty, tx);
        car.speed *= Math.max(0.4, along);
      }
    }
    car.atFence = true;
  } else {
    car.atFence = false;
  }
}

/** Push two overlapping cars apart and share a little speed between them. */
export function collideCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = 30;
  if (d === 0 || d >= min) return;
  const push = (min - d) / 2;
  const nx = dx / d;
  const ny = dy / d;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  const avg = (a.speed + b.speed) / 2;
  a.speed = avg * 0.92 + a.speed * 0.08;
  b.speed = avg * 0.92 + b.speed * 0.08;
}

/**
 * The autopilot: steer toward a point ahead on the racing line and brake for
 * corners. Used by the AI rivals and by the screenshot staging, so a staged
 * frame is a real game being played, not a pose.
 */
export function autopilotControl(car, track, dt) {
  void dt;
  const look = 95 + Math.abs(car.speed) * 0.22;
  const target = pointAhead(track, car.sample, look);
  // The racing line: the centreline shifted by this car's lateral offset.
  const tx = target.point.x - Math.sin(target.heading) * car.offset;
  const ty = target.point.y + Math.cos(target.heading) * car.offset;
  const want = Math.atan2(ty - car.y, tx - car.x);
  const diff = angleDiff(want, car.angle);
  const steer = Math.max(-1, Math.min(1, diff * 2.4));
  // Brake when the corner ahead is sharp and we are carrying too much speed.
  const corner = track.curvature[target.index];
  const safe = corner > 0.9 ? 190 : corner > 0.55 ? 270 : corner > 0.3 ? 330 : CAR.topSpeed;
  const throttle = car.speed < safe * car.skill ? 1 : 0;
  const brake = car.speed > safe * car.skill + 40 ? 1 : 0;
  return { throttle, brake, steer };
}
