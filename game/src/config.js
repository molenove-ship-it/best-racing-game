// Sunset Coast Grand Prix — tuning numbers and palette in one place.
// The playfield is a fixed 1280x720 logical area and the whole circuit fits
// in it, so the track, the cars, the lap counter, the speed and the finish
// line are all readable in a single screenshot.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** A race is this many laps of the circuit. */
export const LAPS = 3;

/** The circuit's asphalt half-width, in pixels. */
export const TRACK_HALF_WIDTH = 46;
/** Run-off between the asphalt edge and the fence, in pixels. */
export const RUNOFF = 70;

export const CAR = {
  length: 30,
  width: 16,
  /** px/s^2 of throttle. */
  accel: 340,
  /** px/s^2 of braking. */
  brake: 720,
  /** Drag as a fraction of speed lost per second (stronger off the asphalt). */
  drag: 0.35,
  /** Top speed on asphalt, px/s (about 180 km/h on the HUD). */
  topSpeed: 360,
  /** Top speed on the run-off, px/s. */
  offTrackTopSpeed: 140,
  /** Top speed in reverse, px/s. */
  reverseTopSpeed: 150,
  /** Steering, radians per second at full lock and full grip. */
  steerRate: 3.3,
};

/** px/s shown as 1 km/h on the speed readout. */
export const KMH_PER_PX_S = 0.5;

/** How many sectors a lap is split into for the checkpoint rule. */
export const SECTORS = 8;

export const RIVALS = [
  { name: 'MARINA', color: '#2f9e44', dark: '#1e6b2e', offset: -26, skill: 0.9 },
  { name: 'KAI', color: '#1971c2', dark: '#0f4c81', offset: 0, skill: 0.94 },
  { name: 'SOFIA', color: '#e8590c', dark: '#a53f08', offset: 26, skill: 0.87 },
];

export const PLAYER = { name: 'YOU', color: '#f5c518', dark: '#b8910a' };

export const PALETTE = {
  sand: '#e8c98f',
  sandDark: '#d9b878',
  sea: '#3d9db8',
  seaDeep: '#2b7d99',
  grass: '#7fb069',
  grassDark: '#6a9a57',
  asphalt: '#3a3f47',
  asphaltEdge: '#f4f1e6',
  curbRed: '#d64545',
  curbWhite: '#f4f1e6',
  line: '#f4f1e6',
  panel: 'rgba(12, 18, 28, 0.78)',
  panelEdge: 'rgba(255, 255, 255, 0.25)',
  text: '#f8f9fa',
  muted: '#adb5bd',
  accent: '#f5c518',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best total time is kept between visits (this browser only). */
export const BEST_KEY = 'sunset-coast-grand-prix.best-ms';
