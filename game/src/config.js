// Amber Kestrel — a mail-plane ring run over a river valley.
// Shared numbers: the flight model, the course and the stages all read from here.

export const STEP = 1 / 60;
export const BEST_KEY = 'amber-kestrel-best-v1';

// The aeroplane: a little high-wing mail plane. Speeds are metres per second,
// altitudes metres above the valley floor datum, distances metres.
export const PLANE = {
  minSpeed: 22,          // below this the wing stalls and the nose drops
  maxSpeed: 92,
  cruiseSpeed: 54,
  throttleRate: 0.55,    // throttle lever travel per second
  accel: 16,             // engine pull at full throttle, m/s^2 before drag
  drag: 0.0038,          // quadratic drag coefficient
  climbRate: 26,         // max vertical speed at full pitch, m/s
  pitchRate: 1.9,        // how fast pitch follows the stick
  rollRate: 3.4,         // how fast bank follows the stick
  maxBank: 1.05,         // radians, about 60 degrees
  turnRate: 0.62,        // heading change per second at full bank
  ceiling: 620,
  startAlt: 210,
  startSpeed: 52,
};

export const WORLD = {
  size: 9000,            // the valley is a square this many metres across, wrapping softly
  ringSpacing: 950,      // rough distance between successive rings
  viewDistance: 4200,    // how far the renderer looks
};

// Each stage is a sortie: fly the rings in order, then put her down on the strip.
// Later sorties: more rings, tighter rings, stronger crosswind, less fuel, lower light.
export const STAGES = [
  { name: 'First Post', rings: 6, ringRadius: 46, fuel: 100, wind: 0, dusk: 0.0, timeBonus: 900 },
  { name: 'River Bend', rings: 8, ringRadius: 40, fuel: 100, wind: 2.5, dusk: 0.18, timeBonus: 1100 },
  { name: 'Hill Farms', rings: 9, ringRadius: 35, fuel: 98, wind: 4, dusk: 0.36, timeBonus: 1300 },
  { name: 'Ember Hour', rings: 10, ringRadius: 31, fuel: 96, wind: 5.5, dusk: 0.58, timeBonus: 1500 },
  { name: 'Last Light', rings: 12, ringRadius: 27, fuel: 94, wind: 7, dusk: 0.8, timeBonus: 1800 },
];

export const SCORE = {
  ringBase: 250,
  ringCentre: 350,       // extra for threading the middle
  landingBase: 600,
  landingGentle: 500,    // extra for a soft, slow touchdown
  fuelLeft: 6,           // per percent of fuel remaining at touchdown
  hullLeft: 4,           // per point of hull remaining at touchdown
};

export const PALETTE = {
  skyTop: '#2e6fb8',
  skyMid: '#7db8dd',
  skyLow: '#f6d9a8',
  sun: '#fff3c4',
  hillFar: '#5d7f9e',
  hillNear: '#4a6b57',
  fieldA: '#7fa653',
  fieldB: '#a8b95e',
  fieldC: '#c9b96a',
  fieldD: '#6b9455',
  river: '#3f8fb5',
  road: '#8d8578',
  ink: '#17242e',
  cream: '#fdf6e3',
  amber: '#f2a33c',
  ember: '#e4572e',
  teal: '#1d7a6f',
  panel: '#22303a',
  panelEdge: '#101a21',
  gaugeFace: '#f7efda',
  gaugeGlow: '#ffd98a',
};
