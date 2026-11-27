// Dawnpost Isles — shared configuration: world layout, palette, tuning.
// Every other module reads its constants from here so the world stays consistent.

// Deterministic seed so staged screenshots and the world layout never change.
export const SEED = 20261127;

// mulberry32 — tiny seeded PRNG used for terrain jitter and prop placement.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const lerp = (a, b, t) => a + (b - a) * t;
// Frame-rate independent exponential smoothing.
export const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
export const DEG = Math.PI / 180;
// Heading convention: degrees, 0 = north (-Z), 90 = east (+X), clockwise.
export const headingToVec = (hdgDeg, out) => {
  const r = hdgDeg * DEG;
  out.set(Math.sin(r), 0, -Math.cos(r));
  return out;
};
export const vecToHeading = (x, z) => ((Math.atan2(x, -z) / DEG) % 360 + 360) % 360;

// ---- World layout (metres, Y up, sea level y = 0) ----
export const WORLD = {
  terrainSize: 8200,      // terrain plane spans this many metres
  seaSize: 24000,
  seaFloor: -16,
};

// Island bumps: centre, radius of the cone, peak height above the sea floor.
export const ISLANDS = [
  { name: 'Fajar Island', x: 0, z: 500, r: 1250, peak: 165 },
  { name: 'Karang Village', x: -1650, z: -950, r: 400, peak: 78 },
  { name: 'Teluk Village', x: 1550, z: -1450, r: 440, peak: 92 },
  { name: 'Pasir Village', x: 1950, z: 950, r: 360, peak: 66 },
  { name: 'Beacon Rock', x: 950, z: -350, r: 110, peak: 34 },
];

// The volcano sits on Fajar Island, offset from its centre.
export const VOLCANO = { x: -380, z: 180, r: 520, height: 470, craterR: 130, craterDepth: 120 };

// Home runway: a flattened strip on Fajar Island, running north–south.
export const RUNWAY = { x: 330, z: 830, halfLen: 360, halfWid: 26, alt: 14 };

// The lighthouse stands on Beacon Rock; the home dock is the water beside it.
export const LIGHTHOUSE = { x: 950, z: -350 };
export const HOME_ZONE = { x: 1180, z: -160, r: 150 }; // leg-3 water landing circle

// Village drop zones for leg 1 (one per village island).
export const DROP_ZONES = [
  { name: 'Karang Village', x: -1650, z: -950, r: 60 },
  { name: 'Teluk Village', x: 1550, z: -1450, r: 60 },
  { name: 'Pasir Village', x: 1950, z: 950, r: 60 },
];

// Where the seaplane floats at the start: the channel south of Fajar Island.
export const START = { x: 330, y: 1.6, z: 1980, heading: 0 };

// ---- Flight tuning ----
export const PLANE = {
  maxThrust: 16,          // m/s^2 at full throttle
  dragK: 0.0016,          // quadratic drag coefficient
  parasiteDrag: 0.12,     // constant m/s^2 drag floor
  stallSpeed: 25,         // m/s, flaps up
  stallSpeedFlaps: 18,    // m/s, full flaps
  liftOffSpeed: 24,
  maxSpeedSoft: 98,
  pitchRate: 42,          // deg/s at full stick
  rollRate: 85,           // deg/s at full stick
  turnPerRoll: 1.05,      // heading deg gained per roll deg per second (scaled)
  fuelCapacity: 100,
  fuelBurn: 0.105,        // per second at idle-ish cruise base
  fuelBurnThrottle: 0.30, // extra per second at full throttle
  waterDrag: 2.4,
  floatHeight: 1.6,       // fuselage origin height above the floats' bottom
};

export const MS_TO_KT = 1.94384;
export const M_TO_FT = 3.28084;

// ---- Palette ----
export const COLORS = {
  sky: 0xf2c185,
  fog: 0xf3ab7c,
  sea: 0x146b7a,
  seaDeep: 0x0d4f5e,
  sand: 0xe6cf9e,
  grass: 0x63a854,
  grassDry: 0x93b45e,
  rock: 0x8a7a68,
  crater: 0x5c4a3f,
  runway: 0x3c4147,
  white: 0xf7f4ec,
  teal: 0x0f7d8c,
  coral: 0xff6f4d,
  gold: 0xffc44d,
  wood: 0x8a6844,
  roof: 0xc4502f,
  dark: 0x22303a,
};
