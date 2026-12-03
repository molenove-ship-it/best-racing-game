// All drawing: a pre-rendered scenery layer (sand, sea, grass infield, trees,
// grandstands, the asphalt, curbs and the checkered start line) painted once
// from a seeded layout, then the cars, dust, HUD and screens each frame.
//
// The whole circuit fits the 1280x720 frame, so one screenshot shows the
// track, the cars, the lap counter, the speed and the finish line together.
import { CAR, FIELD, FONT, LAPS, PALETTE, TRACK_HALF_WIDTH } from './config.js';
import { createRandom } from './random.js';
import { formatTime, kmh, PHASE_COUNTDOWN, PHASE_FINISHED, PHASE_RACING, PHASE_TITLE, positionOf } from './race.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** Decorations placed once, from a fixed seed, so every run looks the same. */
function scatter(random, track, count, minDist) {
  const placed = [];
  let guard = 0;
  while (placed.length < count && guard < count * 40) {
    guard += 1;
    const x = 20 + random() * (FIELD.width - 40);
    const y = 110 + random() * (FIELD.height - 130);
    let ok = true;
    // Keep clear of the asphalt and the run-off.
    for (let i = 0; i < track.count; i += 12) {
      const dx = track.points[i].x - x;
      const dy = track.points[i].y - y;
      if (dx * dx + dy * dy < minDist * minDist) {
        ok = false;
        break;
      }
    }
    if (ok) placed.push({ x, y, s: 0.7 + random() * 0.7 });
  }
  return placed;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function paintScenery(ctx, track, random) {
  // Sand base with a soft speckle.
  ctx.fillStyle = PALETTE.sand;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.fillStyle = 'rgba(0,0,0,0.05)';
  for (let i = 0; i < 900; i += 1) {
    ctx.fillRect(random() * FIELD.width, random() * FIELD.height, 2, 2);
  }
  // The sea along the top edge, with a wavy shoreline.
  ctx.fillStyle = PALETTE.sea;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(FIELD.width, 0);
  ctx.lineTo(FIELD.width, 62);
  for (let x = FIELD.width; x >= 0; x -= 32) ctx.lineTo(x, 62 + Math.sin(x * 0.02) * 10);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  for (let r = 0; r < 3; r += 1) {
    ctx.beginPath();
    for (let x = 0; x <= FIELD.width; x += 16) ctx.lineTo(x, 18 + r * 16 + Math.sin(x * 0.03 + r) * 4);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText('S U N S E T   B A Y', 400, 50);
  // Grass infield: the inside of the loop polygon.
  ctx.beginPath();
  track.points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.fillStyle = PALETTE.grass;
  ctx.fill();
  // A few grass patches for texture.
  ctx.fillStyle = PALETTE.grassDark;
  for (let i = 0; i < 26; i += 1) {
    ctx.beginPath();
    ctx.arc(random() * FIELD.width, random() * FIELD.height, 14 + random() * 26, 0, Math.PI * 2);
    ctx.fill();
  }
  // Palm trees: inside the infield and around the outside, clear of the track.
  const palms = scatter(random, track, 26, TRACK_HALF_WIDTH + 34);
  for (const t of palms) {
    ctx.strokeStyle = '#8d6b4a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(t.x, t.y);
    ctx.lineTo(t.x + 4 * t.s, t.y - 12 * t.s);
    ctx.stroke();
    ctx.fillStyle = '#4e9b47';
    for (let f = 0; f < 5; f += 1) {
      const a = (f / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(t.x + 4 * t.s + Math.cos(a) * 8 * t.s, t.y - 12 * t.s + Math.sin(a) * 5 * t.s, 9 * t.s, 4 * t.s, a, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Grandstands beside the start straight, below the track, left of centre
  // so the controls hint stays clear at the bottom.
  ctx.fillStyle = '#5c5f66';
  roundRect(ctx, 90, 676, 320, 34, 4);
  ctx.fill();
  for (let r = 0; r < 3; r += 1) {
    ctx.fillStyle = ['#e8590c', '#f8f9fa', '#1971c2'][r];
    for (let s = 0; s < 24; s += 1) ctx.fillRect(96 + s * 13, 680 + r * 9, 9, 6);
  }
  // Tire stacks guarding the outside of the two tightest corners.
  const stacks = [
    { x: 1185, y: 300, n: 3 },
    { x: 185, y: 300, n: 3 },
    { x: 1180, y: 520, n: 2 },
  ];
  for (const st of stacks) {
    for (let i = 0; i < st.n; i += 1) {
      ctx.fillStyle = '#212529';
      ctx.beginPath();
      ctx.arc(st.x + i * 16, st.y, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#868e96';
      ctx.beginPath();
      ctx.arc(st.x + i * 16, st.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // The asphalt: one wide stroke of the centreline, then the edge lines.
  const trace = () => {
    ctx.beginPath();
    track.points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
  };
  trace();
  ctx.strokeStyle = PALETTE.asphalt;
  ctx.lineWidth = TRACK_HALF_WIDTH * 2;
  ctx.lineJoin = 'round';
  ctx.stroke();
  // Centre dashes.
  trace();
  ctx.strokeStyle = 'rgba(244,241,230,0.55)';
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 30]);
  ctx.stroke();
  ctx.setLineDash([]);
  // Solid edge lines.
  for (const side of [-1, 1]) {
    ctx.beginPath();
    track.points.forEach((p, i) => {
      const h = track.headings[i];
      const x = p.x + Math.sin(h) * side * (TRACK_HALF_WIDTH - 3);
      const y = p.y - Math.cos(h) * side * (TRACK_HALF_WIDTH - 3);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  // Red/white curbs on the outside of the sharp corners.
  for (let i = 0; i < track.count; i += 2) {
    if (track.curvature[i] < 0.55) continue;
    const p = track.points[i];
    const h = track.headings[i];
    // Outside of the corner: the side away from the turn.
    const ahead = track.headings[(i + 8) % track.count];
    let dh = ahead - h;
    while (dh > Math.PI) dh -= 2 * Math.PI;
    while (dh < -Math.PI) dh += 2 * Math.PI;
    const side = dh > 0 ? 1 : -1;
    const block = Math.floor(i / 3) % 2 === 0 ? PALETTE.curbRed : PALETTE.curbWhite;
    ctx.fillStyle = block;
    ctx.save();
    ctx.translate(p.x + Math.sin(h) * side * (TRACK_HALF_WIDTH + 2), p.y - Math.cos(h) * side * (TRACK_HALF_WIDTH + 2));
    ctx.rotate(h);
    ctx.fillRect(-2, -5, 5, 10);
    ctx.restore();
  }
  // Start/finish: a checkered band across the track at sample 0, with a gantry
  // and FINISH painted on the asphalt just before the line.
  const p0 = track.points[0];
  const h0 = track.headings[0];
  ctx.save();
  ctx.translate(p0.x, p0.y);
  ctx.rotate(h0);
  const cell = TRACK_HALF_WIDTH * 2 / 8;
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 8; c += 1) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111' : '#fff';
      ctx.fillRect(-21 + r * 14, -TRACK_HALF_WIDTH + c * cell, 14, cell);
    }
  }
  // FINISH, painted on the asphalt before the line so it reads in a still.
  ctx.fillStyle = '#fff';
  ctx.font = `bold 22px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FINISH', -72, 0);
  ctx.restore();
  // Gantry posts and a plain yellow banner over the line.
  ctx.save();
  ctx.translate(p0.x, p0.y);
  ctx.rotate(h0);
  ctx.fillStyle = '#343a40';
  ctx.fillRect(-4, -TRACK_HALF_WIDTH - 16, 8, 16);
  ctx.fillRect(-4, TRACK_HALF_WIDTH, 8, 16);
  ctx.fillStyle = '#f5c518';
  ctx.fillRect(-4, -TRACK_HALF_WIDTH - 16, 8, TRACK_HALF_WIDTH * 2 + 32);
  ctx.restore();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const W = FIELD.width;
  const H = FIELD.height;
  canvas.width = W;
  canvas.height = H;
  let scenery = null;
  let particles = [];

  function ensureScenery(race) {
    if (scenery) return;
    scenery = document.createElement('canvas');
    scenery.width = W;
    scenery.height = H;
    paintScenery(scenery.getContext('2d'), race.track, createRandom(20261202));
  }

  function drawCar(car) {
    ctx.save();
    ctx.translate(car.x, car.y);
    // Soft shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(2, 3, CAR.length / 2, CAR.width / 2, car.angle, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(car.angle);
    // Wheels.
    ctx.fillStyle = '#14161a';
    for (const [wx, wy] of [[-9, -9], [9, -9], [-9, 9], [9, 9]]) ctx.fillRect(wx - 3, wy - 2, 7, 4);
    // Body.
    ctx.fillStyle = car.color;
    roundRect(ctx, -CAR.length / 2, -CAR.width / 2, CAR.length, CAR.width, 5);
    ctx.fill();
    ctx.strokeStyle = car.dark;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Cabin + windshield.
    ctx.fillStyle = 'rgba(20,28,38,0.85)';
    roundRect(ctx, -6, -6, 12, 12, 3);
    ctx.fill();
    ctx.fillStyle = 'rgba(180,220,255,0.9)';
    ctx.fillRect(4, -5, 3, 10);
    // Rear spoiler.
    ctx.fillStyle = car.dark;
    ctx.fillRect(-CAR.length / 2 - 1, -CAR.width / 2 - 1, 3, CAR.width + 2);
    // Number on the roof.
    ctx.fillStyle = '#fff';
    ctx.font = `bold 9px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(car.isPlayer ? '1' : car.name === 'MARINA' ? '2' : car.name === 'KAI' ? '3' : '4', -1, 0);
    // Headlights.
    ctx.fillStyle = '#fff8c9';
    ctx.beginPath();
    ctx.arc(CAR.length / 2 - 1, -5, 2, 0, Math.PI * 2);
    ctx.arc(CAR.length / 2 - 1, 5, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    if (car.isPlayer) {
      // Marker so the player's car is findable at a glance.
      ctx.fillStyle = PALETTE.accent;
      ctx.beginPath();
      ctx.moveTo(car.x - 7, car.y - 26);
      ctx.lineTo(car.x + 7, car.y - 26);
      ctx.lineTo(car.x, car.y - 16);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#212529';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function drawHud(race, screen) {
    const p = race.player;
    const pos = positionOf(race, p);
    // Top-left: lap and position.
    panel(16, 14, 210, 92);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `bold 34px ${FONT}`;
    ctx.fillText(`LAP ${Math.min(race.lap, LAPS)}/${LAPS}`, 30, 52);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText(`POS  ${pos}/4`, 30, 84);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `15px ${FONT}`;
    if (race.lap === LAPS && race.phase === PHASE_RACING) ctx.fillText('FINAL LAP', 132, 84);
    // Top-centre: speed. A finished race shows 0: the cars have stopped.
    panel(500, 14, 280, 92);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 52px ${FONT}`;
    ctx.textAlign = 'center';
    const speedShown = race.phase === PHASE_FINISHED ? 0 : kmh(p);
    ctx.fillText(String(speedShown), 640, 66);
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillText('km/h', 700, 62);
    // Speed bar.
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    roundRect(ctx, 516, 84, 248, 8, 4);
    ctx.fill();
    ctx.fillStyle = speedShown > 180 ? '#e8590c' : PALETTE.accent;
    roundRect(ctx, 516, 84, 248 * Math.min(1, speedShown / 220), 8, 4);
    ctx.fill();
    // Top-right: timing. After the finish, the LAP row shows the last lap.
    panel(1054, 14, 210, 92);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 17px ${FONT}`;
    const lapShown = race.phase === PHASE_FINISHED
      ? (race.lapTimesMs[race.lapTimesMs.length - 1] ?? race.lapMs)
      : race.lapMs;
    ctx.fillText(`LAP   ${formatTime(lapShown)}`, 1068, 40);
    ctx.fillText(`TOTAL ${formatTime(race.raceMs)}`, 1068, 66);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `15px ${FONT}`;
    ctx.fillText(`BEST  ${formatTime(race.bestLapMs)}`, 1068, 90);
    // Wrong way warning.
    if (p.wrongWay) {
      ctx.fillStyle = '#e03131';
      ctx.font = `bold 34px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('WRONG WAY — TURN AROUND', 640, 150);
      ctx.textAlign = 'left';
    }
    // Transient centre message.
    if (race.message && race.messageMs > 0) {
      ctx.fillStyle = 'rgba(12,18,28,0.7)';
      const w = ctx.measureText(race.message).width + 48;
      ctx.font = `bold 26px ${FONT}`;
      const mw = ctx.measureText(race.message).width + 48;
      roundRect(ctx, 640 - mw / 2, 158, mw, 44, 10);
      ctx.fill();
      ctx.fillStyle = PALETTE.accent;
      ctx.textAlign = 'center';
      ctx.fillText(race.message, 640, 188);
      ctx.textAlign = 'left';
      void w;
    }
    // Controls hint, early in the race, on its own pill just under the HUD
    // so it reads over the sea and the track and never covers the finish line.
    if (race.phase === PHASE_RACING && race.raceMs < 12000) {
      const hint = '↑ / W accelerate    ↓ / S brake & reverse    ← → / A D steer    P pause    Click also works';
      ctx.font = `15px ${FONT}`;
      const hw = ctx.measureText(hint).width + 32;
      ctx.fillStyle = 'rgba(12,18,28,0.65)';
      roundRect(ctx, 640 - hw / 2, 116, hw, 30, 15);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.textAlign = 'center';
      ctx.fillText(hint, 640, 136);
      ctx.textAlign = 'left';
    }
    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(10,14,20,0.55)';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `bold 44px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', 640, 330);
      ctx.font = `20px ${FONT}`;
      ctx.fillText('Press P or click to keep racing', 640, 372);
      ctx.textAlign = 'left';
    }
  }

  function drawCountdown(race) {
    const n = Math.ceil(race.countdownMs / 1000);
    ctx.fillStyle = 'rgba(10,14,20,0.35)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = n === 0 ? '#51cf66' : PALETTE.accent;
    ctx.font = `bold 120px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(n <= 0 ? 'GO!' : String(n), 640, 400);
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('Get ready — first to 3 laps wins the coast', 640, 450);
    ctx.textAlign = 'left';
  }

  function drawTitle(race, bestMs) {
    ctx.fillStyle = 'rgba(10,16,26,0.45)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `bold 26px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('A  COASTAL  STREET  CIRCUIT', 640, 118);
    ctx.fillStyle = '#fff';
    ctx.font = `bold 64px ${FONT}`;
    ctx.fillText('SUNSET COAST', 640, 190);
    ctx.fillStyle = PALETTE.accent;
    ctx.fillText('GRAND PRIX', 640, 256);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `21px ${FONT}`;
    ctx.fillText('3 laps around the bay  ·  4 cars  ·  beat the clock, beat the field', 640, 300);
    panel(440, 330, 400, 118);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 19px ${FONT}`;
    ctx.fillText('↑ / W  accelerate      ↓ / S  brake', 640, 362);
    ctx.fillText('← → / A D  steer        P  pause', 640, 392);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `16px ${FONT}`;
    ctx.fillText('Off the asphalt you slow down — mind the fence', 640, 424);
    ctx.fillStyle = '#fff';
    ctx.font = `bold 26px ${FONT}`;
    // In a staged screenshot the blink is fixed on, so the same seed always
    // paints the same frame; in live play it blinks on wall-clock time.
    const blink = race.blink ?? Math.floor(Date.now() / 500) % 2 === 0;
    if (blink) ctx.fillText('PRESS SPACE OR CLICK TO START', 640, 500);
    if (bestMs !== null && bestMs > 0) {
      ctx.fillStyle = PALETTE.accent;
      ctx.font = `bold 19px ${FONT}`;
      ctx.fillText(`BEST TOTAL  ${formatTime(bestMs)}`, 640, 540);
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `15px ${FONT}`;
    ctx.fillText('An original game — no real drivers, teams or circuits', 640, 690);
    ctx.textAlign = 'left';
  }

  function drawFinish(race, bestMs) {
    ctx.fillStyle = 'rgba(10,16,26,0.55)';
    ctx.fillRect(0, 0, W, H);
    panel(380, 130, 520, 430);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `bold 40px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('RACE COMPLETE!', 640, 196);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 30px ${FONT}`;
    const ord = ['1st', '2nd', '3rd', '4th'][race.finishPosition - 1] ?? `${race.finishPosition}th`;
    ctx.fillText(`You finished ${ord} of 4`, 640, 246);
    ctx.font = `22px ${FONT}`;
    ctx.fillText(`TOTAL TIME   ${formatTime(race.raceMs)}`, 640, 296);
    ctx.fillText(`BEST LAP     ${formatTime(race.bestLapMs)}`, 640, 332);
    race.lapTimesMs.forEach((t, i) => {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `18px ${FONT}`;
      ctx.fillText(`Lap ${i + 1}   ${formatTime(t)}`, 640, 368 + i * 28);
    });
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `bold 21px ${FONT}`;
    const blink = race.blink ?? Math.floor(Date.now() / 500) % 2 === 0;
    if (blink) ctx.fillText('PRESS SPACE OR CLICK TO RACE AGAIN', 640, 500);
    if (bestMs !== null && bestMs > 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `16px ${FONT}`;
      ctx.fillText(`All-time best total  ${formatTime(bestMs)}`, 640, 532);
    }
    ctx.textAlign = 'left';
  }

  function draw(race, screen, bestMs) {
    ensureScenery(race);
    ctx.drawImage(scenery, 0, 0);
    // Dust behind off-track cars.
    for (const car of race.cars) {
      if (car.dust > 0) {
        particles.push({ x: car.x, y: car.y, life: 0.5, max: 0.5 });
      }
    }
    particles = particles.filter((pt) => (pt.life -= 1 / 60) > 0);
    for (const pt of particles) {
      ctx.fillStyle = `rgba(214, 190, 150, ${0.5 * (pt.life / pt.max)})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 9 * (1 - pt.life / pt.max) + 3, 0, Math.PI * 2);
      ctx.fill();
    }
    // Cars, slowest first so the leader paints on top.
    const order = [...race.cars].sort((a, b) => progressOfOrder(race, a) - progressOfOrder(race, b));
    for (const car of order) drawCar(car);
    if (screen === SCREEN_TITLE) drawTitle(race, bestMs);
    else if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
      drawHud(race, screen);
      if (race.phase === PHASE_COUNTDOWN) drawCountdown(race);
    } else if (screen === SCREEN_OVER) {
      drawHud(race, screen);
      drawFinish(race, bestMs);
    }
  }

  // Progress for paint order only (uses the race's own helper via closure-free import).
  function progressOfOrder(race, car) {
    const lap = car.isPlayer ? race.lap : (car.lap ?? 1);
    return (lap - 1) + car.sample / race.track.count;
  }

  return { draw };
}
