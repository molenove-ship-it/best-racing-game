// The Sunset Coast circuit: a closed loop through control points, sampled into
// a dense centreline. Everything about laps, off-track checks, the AI racing
// line and the finish line reads off this centreline, so the track is one
// source of truth for the physics, the AI and the renderer.
//
// The loop runs clockwise on screen: a long start straight along the bottom,
// a fast right-hander, a climb up the right side, sweepers across the top,
// then a tight left hairpin and a twisty run back down the left side to the
// start/finish straight. The start line sits at sample 0, bottom centre.
import { TRACK_HALF_WIDTH } from './config.js';

/** Control points of the centreline, in playfield pixels. */
export const CONTROL_POINTS = [
  { x: 640, y: 648 },
  { x: 900, y: 652 },
  { x: 1085, y: 620 },
  { x: 1185, y: 520 },
  { x: 1195, y: 380 },
  { x: 1150, y: 300 },
  { x: 1120, y: 252 },
  { x: 975, y: 180 },
  { x: 815, y: 152 },
  { x: 700, y: 128 },
  { x: 640, y: 172 },
  { x: 465, y: 150 },
  { x: 300, y: 192 },
  { x: 178, y: 282 },
  { x: 118, y: 420 },
  { x: 205, y: 505 },
  { x: 158, y: 560 },
  { x: 300, y: 640 },
  { x: 460, y: 656 },
];

/** Centreline samples per control-point segment. */
const SAMPLES_PER_SEGMENT = 40;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

/** Build the sampled centreline: points, per-sample heading and cumulative length. */
export function buildTrack() {
  const pts = CONTROL_POINTS;
  const n = pts.length;
  const points = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s += 1) {
      points.push(catmullRom(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT));
    }
  }
  const count = points.length;
  const headings = new Float64Array(count);
  const cumLength = new Float64Array(count + 1);
  for (let i = 0; i < count; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % count];
    headings[i] = Math.atan2(b.y - a.y, b.x - a.x);
    cumLength[i + 1] = cumLength[i] + Math.hypot(b.x - a.x, b.y - a.y);
  }
  const totalLength = cumLength[count];
  // Curvature ahead: the heading change over the next ~120 px, for AI braking.
  // Samples sit ~6 px apart, so 20 samples ahead is about 120 px.
  const curvature = new Float64Array(count);
  const LOOK_SAMPLES = 20;
  for (let i = 0; i < count; i += 1) {
    const ahead = (i + LOOK_SAMPLES) % count;
    let dh = headings[ahead] - headings[i];
    while (dh > Math.PI) dh -= 2 * Math.PI;
    while (dh < -Math.PI) dh += 2 * Math.PI;
    curvature[i] = Math.abs(dh);
  }
  return { points, headings, cumLength, totalLength, count, curvature };
}

/**
 * Nearest centreline sample to (x, y), searching a window around `hint` so a
 * car that moves a little each step never scans the whole track. Returns the
 * sample index, the distance to the centreline and which side the point is on
 * (+1 left of the direction of travel, -1 right).
 */
export function nearestSample(track, x, y, hint) {
  const { points, count } = track;
  const window = 48;
  let best = hint;
  let bestD2 = Infinity;
  for (let k = -window; k <= window; k += 1) {
    const i = (((hint + k) % count) + count) % count;
    const dx = points[i].x - x;
    const dy = points[i].y - y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = i;
    }
  }
  const p = points[best];
  const h = track.headings[best];
  // Cross product of heading with (point - centreline): > 0 means left of travel.
  const side = Math.sign((x - p.x) * Math.sin(h) - (y - p.y) * Math.cos(h)) || 1;
  return { index: best, dist: Math.sqrt(bestD2), side };
}

/** Point on the centreline `distance` px ahead of sample `index` (wraps). */
export function pointAhead(track, index, distance) {
  const target = track.cumLength[index] + distance;
  const total = track.totalLength;
  const wrapped = ((target % total) + total) % total;
  // Binary search the cumulative lengths for the wrapped distance.
  let lo = 0;
  let hi = track.count;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (track.cumLength[mid] < wrapped) lo = mid + 1;
    else hi = mid;
  }
  const i = Math.max(0, lo - 1) % track.count;
  return { point: track.points[i], heading: track.headings[i], index: i };
}

/** True when the point is on asphalt (inside the track's half-width). */
export function onTrack(track, x, y, hint) {
  const near = nearestSample(track, x, y, hint);
  return { ...near, on: near.dist <= TRACK_HALF_WIDTH };
}
