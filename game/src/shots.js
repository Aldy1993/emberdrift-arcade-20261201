// EMBERDRIFT — game/src/shots.js
// One job: stage the four screenshot scenes and drive the autopilot that
// plays the game for them. A scene is a deterministic setup from a seed:
// the same ?shot= + seed always stages the same frame, so a screenshot can
// be retaken exactly. Live play never uses these paths.

import { VIEW, HUD, SHOT_SCENES } from './config.js';
import { PHASE, createWorld, startRun, update, wavePlan } from './world.js';
import { makeRng, range, rangeInt } from './random.js';

/** Build the world for one staged shot. Returns the world, already running. */
export function stageShot(name, seed = 7) {
  const scene = SHOT_SCENES[name] ?? SHOT_SCENES.play;
  const world = createWorld(seed);
  if (name === 'title') {
    world.phase = PHASE.TITLE;
    world.time = 1.2; // steady blink phase, not the first frame
    seedBackdrop(world);
    return world;
  }
  if (name === 'over') {
    startRun(world, seed);
    world.score = scene.score;
    world.best = scene.score;
    world.wave = scene.wave;
    world.hulls = 0;
    world.phase = PHASE.OVER;
    world.player.alive = false;
    world.time = 1.0;
    seedBackdrop(world);
    return world;
  }
  // play / storm: start a real run, jump to the scene's wave, then let the
  // autopilot fly it for a few seconds so the frame is mid-action, not posed.
  startRun(world, seed);
  world.score = scene.score;
  world.best = Math.max(scene.score, 15000);
  world.hulls = scene.hulls;
  world.combo = scene.combo;
  world.comboTimer = 3.0;
  jumpToWave(world, scene.wave);
  const input = { up: false, down: false, left: false, right: false, fire: true, dash: false, mouseX: VIEW.width / 2, mouseY: 260, keys: new Set() };
  const seconds = name === 'storm' ? 4.0 : 2.5;
  const steps = Math.floor(seconds / (1 / 60));
  for (let i = 0; i < steps; i += 1) {
    autopilot(world, input);
    update(world, input, 1 / 60);
    if (world.phase !== PHASE.PLAY) break;
  }
  // Dress the frame: the autopilot clears most of the sky, so top the scene
  // back up with hostiles and embers in the central band, and park the skiff
  // where the action reads — a real mid-fight state, staged to be seen.
  dressScene(world, name);
  // Keep the combo meter visible in the staged frame.
  world.combo = scene.combo;
  world.comboTimer = 3.0;
  return world;
}

// Top up a staged play frame with visible action in the central band
// (y 140–560, clear of the HUD and the bottom hint line): fresh slag,
// embers, seekers for the storm shot, and a stream of bolts in flight.
function dressScene(world, name) {
  const rng = world.rng;
  const isStorm = name === 'storm';
  const wantRocks = isStorm ? 7 : 5;
  const wantSeekers = isStorm ? 2 : 0;
  const wantEmbers = 4;
  while (world.rocks.length < wantRocks) {
    const large = rng() < 0.4;
    world.rocks.push({
      id: 5000 + world.rocks.length,
      kind: large ? 'rock-large' : 'rock-small',
      x: range(rng, 180, VIEW.width - 180),
      y: range(rng, 150, 540),
      vx: range(rng, -60, 60),
      vy: range(rng, -40, 40),
      radius: large ? 30 : 15,
      hp: large ? 2 : 1,
      maxHp: large ? 2 : 1,
      rot: range(rng, 0, Math.PI * 2),
      spin: range(rng, -1.2, 1.2),
      large,
      verts: rockVerts(rng, large ? 30 : 15),
    });
    world.waveAlive += 1;
  }
  while (world.seekers.length < wantSeekers) {
    world.seekers.push({
      id: 6000 + world.seekers.length,
      kind: 'seeker',
      x: range(rng, 700, VIEW.width - 120),
      y: range(rng, 150, 380),
      angle: range(rng, 0, Math.PI * 2),
      radius: 14,
      hp: 1,
      speed: 130,
    });
    world.waveAlive += 1;
  }
  while (world.embers.length < wantEmbers) {
    const e = {
      x: range(rng, 140, VIEW.width - 140),
      y: range(rng, 160, 520),
      baseX: 0,
      phase: range(rng, 0, Math.PI * 2),
      vy: 34,
      radius: 11,
      life: 9,
      born: world.time,
    };
    e.baseX = e.x;
    world.embers.push(e);
  }
  // Park the skiff mid-screen, nose toward the nearest rock, with a short
  // stream of bolts already in flight at it.
  const p = world.player;
  p.x = isStorm ? 560 : 480;
  p.y = isStorm ? 560 : 520;
  p.vx = 0;
  p.vy = 0;
  let target = null;
  let targetD = Infinity;
  for (const r of world.rocks) {
    const d = Math.hypot(r.x - p.x, r.y - p.y);
    if (d < targetD) { targetD = d; target = r; }
  }
  if (target) {
    p.angle = Math.atan2(target.y - p.y, target.x - p.x);
    for (let i = 1; i <= 3; i += 1) {
      const t = i * 34;
      world.bolts.push({
        x: p.x + Math.cos(p.angle) * (22 + t),
        y: p.y + Math.sin(p.angle) * (22 + t),
        vx: Math.cos(p.angle) * 640,
        vy: Math.sin(p.angle) * 640,
        radius: 5,
        life: 1.1,
      });
    }
  }
  // One fresh score floater, so the frame shows the scoring feedback.
  world.floaters.push({ x: p.x + 60, y: p.y - 44, text: `+200 x${world.combo}`, life: 1.0, color: '#ffc93c' });
}

// The title and game-over screens sit over a living sky: stars, a few
// embers and drifting slag, so the backdrop is never an empty gradient.
function seedBackdrop(world) {
  const rng = makeRng(world.seed + 99);
  for (let i = 0; i < 4; i += 1) {
    world.embers.push({
      x: range(rng, 80, VIEW.width - 80),
      y: range(rng, HUD.height + 60, VIEW.height - 120),
      baseX: 0,
      phase: range(rng, 0, Math.PI * 2),
      vy: 34,
      radius: 11,
      life: 9,
      born: 0,
    });
    world.embers[i].baseX = world.embers[i].x;
  }
  for (let i = 0; i < 3; i += 1) {
    world.rocks.push({
      id: i,
      kind: 'rock-large',
      x: range(rng, 100, VIEW.width - 100),
      y: range(rng, 200, VIEW.height - 150),
      vx: range(rng, -30, 30),
      vy: range(rng, -20, 20),
      radius: 30,
      hp: 2,
      maxHp: 2,
      rot: range(rng, 0, Math.PI * 2),
      spin: range(rng, -1, 1),
      large: true,
      verts: rockVerts(rng, 30),
    });
  }
}

function rockVerts(rng, radius) {
  const verts = [];
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * Math.PI * 2;
    verts.push({ a, r: radius * range(rng, 0.72, 1.08) });
  }
  return verts;
}

// Skip straight to wave n: set the counters and spawn that wave's hostiles
// at once, so the staged frame shows the wave at full strength.
function jumpToWave(world, wave) {
  world.wave = wave;
  const plan = wavePlan(wave);
  world.waveState = 'fight';
  world.waveToSpawn = plan.total;
  world.waveSpawned = plan.total;
  world.pendingSeekers = 0;
  world.pendingSplitters = 0;
  world.pendingRocks = 0;
  const rng = makeRng(world.seed + wave * 31);
  const placed = [];
  for (let i = 0; i < plan.rocks; i += 1) {
    const large = rng() < 0.35;
    const p = { x: range(rng, 80, VIEW.width - 80), y: range(rng, HUD.height + 60, VIEW.height - 120) };
    const rock = {
      id: 1000 + i,
      kind: large ? 'rock-large' : 'rock-small',
      x: p.x, y: p.y,
      vx: range(rng, -90, 90), vy: range(rng, -70, 70),
      radius: large ? 30 : 15,
      hp: large ? 2 : 1, maxHp: large ? 2 : 1,
      rot: range(rng, 0, Math.PI * 2),
      spin: range(rng, -1.6, 1.6),
      large,
      verts: rockVerts(rng, large ? 30 : 15),
    };
    world.rocks.push(rock);
    placed.push(rock);
  }
  for (let i = 0; i < plan.seekers; i += 1) {
    world.seekers.push({
      id: 2000 + i,
      kind: 'seeker',
      x: range(rng, 100, VIEW.width - 100),
      y: range(rng, HUD.height + 80, 320),
      angle: range(rng, 0, Math.PI * 2),
      radius: 14,
      hp: 1,
      speed: 130,
    });
  }
  world.waveAlive = world.rocks.length + world.seekers.length;
  for (let i = 0; i < 5; i += 1) {
    const e = {
      x: range(rng, 100, VIEW.width - 100),
      y: range(rng, HUD.height + 80, VIEW.height - 160),
      baseX: 0,
      phase: range(rng, 0, Math.PI * 2),
      vy: 34,
      radius: 11,
      life: 9,
      born: 0,
    };
    e.baseX = e.x;
    world.embers.push(e);
  }
  void placed;
}

/** The autopilot: chase the nearest ember, keep off the nearest rock, fire
 * at the nearest hostile, dash when a rock is about to touch the skiff.
 * Good enough to survive a few waves and to stage lively screenshots. */
export function autopilot(world, input) {
  const p = world.player;
  if (!p.alive || world.phase !== PHASE.PLAY) return;
  // Nearest ember to chase.
  let ember = null;
  let emberD = Infinity;
  for (const e of world.embers) {
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d < emberD) { emberD = d; ember = e; }
  }
  // Nearest threat to flee.
  let threat = null;
  let threatD = Infinity;
  const threats = [...world.rocks, ...world.seekers];
  for (const t of threats) {
    const d = Math.hypot(t.x - p.x, t.y - p.y) - t.radius;
    if (d < threatD) { threatD = d; threat = t; }
  }
  // Steer: toward the ember, away from a close threat.
  let tx = p.x;
  let ty = p.y;
  if (ember) { tx = ember.x; ty = ember.y; }
  if (threat && threatD < 170) {
    const away = 220 - threatD;
    tx += ((p.x - threat.x) / Math.max(1, threatD)) * away;
    ty += ((p.y - threat.y) / Math.max(1, threatD)) * away;
  }
  const dx = tx - p.x;
  const dy = ty - p.y;
  input.up = dy < -14;
  input.down = dy > 14;
  input.left = dx < -14;
  input.right = dx > 14;
  // Aim at the nearest hostile, or at the ember when the sky is clear.
  let aim = threat;
  let aimD = threatD;
  if (!aim || aimD > 420) aim = ember;
  if (aim) {
    input.mouseX = aim.x;
    input.mouseY = aim.y;
  }
  input.fire = !!aim;
  // Dash when a rock is about to touch the skiff.
  input.dash = !!(threat && threatD < 64 && p.dashCooldown <= 0);
  void rangeInt;
}
