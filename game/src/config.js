// EMBERDRIFT — game/src/config.js
// One job: every tunable number of the game in one place, so balance lives here
// and nowhere else. Nothing in this file touches the DOM or the canvas.

export const VIEW = { width: 1280, height: 720 };

// The playfield is the whole screen; the HUD bar sits on top of it.
export const HUD = { height: 64, topMargin: 8 };

// Player: the salvage skiff.
export const PLAYER = {
  radius: 16,
  accel: 2600, // px/s^2 while a move key is held
  maxSpeed: 340, // px/s
  drag: 2.6, // velocity damping per second
  fireCooldown: 0.16, // s between bolts
  boltSpeed: 640,
  boltRadius: 5,
  boltDamage: 1,
  dashSpeed: 900, // px/s during a dash
  dashTime: 0.16, // s of invulnerability + destruction
  dashCooldown: 1.6, // s before the next dash
  dashRadius: 34, // rocks inside this ring die on dash contact
  invulnTime: 2.0, // s of grace after taking a hit
  startHulls: 3,
  maxHulls: 5,
  extraHullAt: 10000, // score milestone that earns one hull
};

// Scoring: the risk pays. Embers are worth more the longer the streak runs,
// and a rock broken at point-blank range pays double.
export const SCORE = {
  emberBase: 100,
  comboStep: 25, // +25 per combo level, up to comboMax
  comboMax: 5, // multiplier caps at x5
  comboWindow: 4.0, // s to keep the streak alive between pickups
  rockSmall: 50,
  rockLarge: 100,
  seeker: 150,
  closeKillBonus: 100, // rock broken within closeKillRange of the skiff
  closeKillRange: 90, // px
  nearMiss: 25, // rock passes within nearMissRange without hitting
  nearMissRange: 52, // px
  waveClear: 250, // flat bonus per wave cleared, times the wave number
};

// Waves: each wave spawns more and faster slag, and new enemy kinds join.
export const WAVES = {
  baseRocks: 4, // wave 1 starts with 4 rocks, +2 per wave
  rocksPerWave: 2,
  rockSpeedMin: 55,
  rockSpeedMax: 120,
  rockSpeedPerWave: 7, // +px/s per wave, capped below
  rockSpeedCap: 240,
  seekerFromWave: 3, // seeker drones join from wave 3
  seekersPerWave: 1, // +1 seeker every 2 waves after that
  splitterFromWave: 5, // splitter rocks join from wave 5
  splittersPerWave: 1,
  emberRate: 0.9, // embers spawned per second, rising slowly
  emberRatePerWave: 0.06,
  maxEmbers: 7,
  waveBannerTime: 1.6, // s the WAVE N banner stays up
};

// Enemy shapes.
export const ROCK = {
  largeRadius: 30,
  smallRadius: 15,
  largeHp: 2,
  smallHp: 1,
  spinMax: 1.6, // rad/s
};

export const SEEKER = {
  radius: 14,
  hp: 1,
  speed: 130,
  speedPerWave: 6,
  turnRate: 2.4, // rad/s steering toward the skiff
};

export const EMBER = {
  radius: 11,
  driftSpeed: 34, // px/s downward drift
  sway: 26, // px sideways sway amplitude
  life: 9, // s before an ember fades out
  magnetRange: 150, // px: embers inside this ring drift toward the skiff
};

// Foundry palette: ember gold on furnace dark, slag red for danger.
export const PALETTE = {
  skyTop: '#1a0b1e',
  skyBottom: '#2b0f16',
  furnaceGlow: '#ff7a1a',
  emberGold: '#ffc93c',
  emberCore: '#fff3c4',
  slagRed: '#ff4d3d',
  slagDark: '#7a1f1a',
  seekerPurple: '#c77dff',
  hullCyan: '#4dd8ff',
  boltCyan: '#9beaff',
  textMain: '#fff6e0',
  textDim: '#d8a86a',
  hudPanel: 'rgba(20, 8, 16, 0.72)',
  hudLine: 'rgba(255, 201, 60, 0.35)',
};

// Staged screenshot scenes (see shots.js): which wave, score and hulls each
// shot stages, so the four screenshots are reproducible from a seed.
export const SHOT_SCENES = {
  title: { wave: 1, score: 0, hulls: 3, combo: 0 },
  play: { wave: 2, score: 2450, hulls: 3, combo: 3 },
  storm: { wave: 5, score: 11850, hulls: 2, combo: 4 },
  over: { wave: 4, score: 7320, hulls: 0, combo: 0 },
};
