// EMBERDRIFT — game/src/world.js
// One job: the game state and its rules. No drawing, no sound, no input here —
// update() takes the input state and the elapsed seconds, and mutates the
// world. render.js reads this state; main.js owns the loop and the screens.

import { VIEW, HUD, PLAYER, SCORE, WAVES, ROCK, SEEKER, EMBER } from './config.js';
import { makeRng, range, rangeInt, edgePoint } from './random.js';

export const PHASE = {
  TITLE: 'title',
  PLAY: 'play',
  PAUSE: 'pause',
  OVER: 'over',
};

/** A fresh world. `seed` drives every spawn, so a seed replays the same game. */
export function createWorld(seed = 7) {
  const rng = makeRng(seed);
  return {
    rng,
    seed,
    phase: PHASE.TITLE,
    time: 0, // s since the run started (play time only)
    score: 0,
    best: 0,
    wave: 1,
    hulls: PLAYER.startHulls,
    combo: 0,
    comboTimer: 0, // s left on the current streak
    extraHullGiven: false,
    waveState: 'banner', // 'banner' | 'fight' | 'clear'
    waveTimer: WAVES.waveBannerTime,
    waveSpawned: 0, // rocks/drones spawned this wave
    waveToSpawn: 0,
    waveAlive: 0, // hostile entities left (spawned + alive)
    player: freshPlayer(),
    bolts: [],
    rocks: [],
    seekers: [],
    embers: [],
    particles: [],
    floaters: [], // floating score popups: {x, y, text, life, color}
    stars: makeStars(rng),
    shake: 0, // screen-shake magnitude, decays
    flash: 0, // red hit flash, decays
    nearMissed: new Set(), // rock ids already paid a near-miss this pass
    stats: { shots: 0, hits: 0, embers: 0, rocksBroken: 0, dashes: 0, nearMisses: 0 },
  };
}

function freshPlayer() {
  return {
    x: VIEW.width / 2,
    y: VIEW.height - 140,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2, // nose points at the mouse
    fireTimer: 0,
    dashTimer: 0,
    dashCooldown: 0,
    invulnTimer: 0,
    dashX: 0,
    dashY: 0, // dash trail start, for the render
    alive: true,
  };
}

function makeStars(rng) {
  const stars = [];
  for (let i = 0; i < 110; i += 1) {
    stars.push({
      x: rng() * VIEW.width,
      y: rng() * VIEW.height,
      r: 0.6 + rng() * 1.7,
      tw: rng() * Math.PI * 2, // twinkle phase
      speed: 6 + rng() * 22, // slow downward drift
    });
  }
  return stars;
}

/** Start a run: reset the world, keep the best score, open wave 1. */
export function startRun(world, seed = 7) {
  const best = world.best;
  const fresh = createWorld(seed);
  fresh.best = best;
  Object.assign(world, fresh);
  world.phase = PHASE.PLAY;
  beginWave(world);
}

/** How many hostiles wave n fields, and of which kinds. */
export function wavePlan(wave) {
  const rocks = WAVES.baseRocks + WAVES.rocksPerWave * (wave - 1);
  const seekers = wave >= WAVES.seekerFromWave
    ? 1 + Math.floor((wave - WAVES.seekerFromWave) / 2) * WAVES.seekersPerWave
    : 0;
  const splitters = wave >= WAVES.splitterFromWave
    ? 1 + Math.floor((wave - WAVES.splitterFromWave) / 2) * WAVES.splittersPerWave
    : 0;
  return { rocks, seekers, splitters, total: rocks + seekers + splitters };
}

function beginWave(world) {
  const plan = wavePlan(world.wave);
  world.waveToSpawn = plan.total;
  world.waveSpawned = 0;
  world.waveAlive = 0;
  world.waveState = 'banner';
  world.waveTimer = WAVES.waveBannerTime;
  world.pendingSeekers = plan.seekers;
  world.pendingSplitters = plan.splitters;
  world.pendingRocks = plan.rocks;
}

function spawnRock(world, large, at) {
  const rng = world.rng;
  const speed = Math.min(
    range(rng, WAVES.rockSpeedMin, WAVES.rockSpeedMax) + WAVES.rockSpeedPerWave * (world.wave - 1),
    WAVES.rockSpeedCap,
  );
  const p = at ?? edgePoint(rng, VIEW.width, VIEW.height, 60);
  // Drift roughly toward the middle so rocks cross the screen, not away.
  const cx = VIEW.width / 2 + range(rng, -260, 260);
  const cy = VIEW.height / 2 + range(rng, -160, 160);
  const ang = Math.atan2(cy - p.y, cx - p.x) + range(rng, -0.5, 0.5);
  const rock = {
    id: world.time + Math.random(),
    kind: large ? 'rock-large' : 'rock-small',
    x: p.x,
    y: p.y,
    vx: Math.cos(ang) * speed,
    vy: Math.sin(ang) * speed,
    radius: large ? ROCK.largeRadius : ROCK.smallRadius,
    hp: large ? ROCK.largeHp : ROCK.smallHp,
    maxHp: large ? ROCK.largeHp : ROCK.smallHp,
    rot: range(rng, 0, Math.PI * 2),
    spin: range(rng, -ROCK.spinMax, ROCK.spinMax),
    large,
    verts: rockVerts(rng, large ? ROCK.largeRadius : ROCK.smallRadius),
  };
  world.rocks.push(rock);
  world.waveAlive += 1;
  return rock;
}

// A jagged polygon per rock, so no two slag rocks share a silhouette.
function rockVerts(rng, radius) {
  const verts = [];
  const n = 9;
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    const r = radius * range(rng, 0.72, 1.08);
    verts.push({ a, r });
  }
  return verts;
}

function spawnSeeker(world) {
  const rng = world.rng;
  const p = edgePoint(rng, VIEW.width, VIEW.height, 50);
  world.seekers.push({
    id: world.time + Math.random(),
    kind: 'seeker',
    x: p.x,
    y: p.y,
    angle: Math.atan2(VIEW.height / 2 - p.y, VIEW.width / 2 - p.x),
    radius: SEEKER.radius,
    hp: SEEKER.hp,
    speed: SEEKER.speed + SEEKER.speedPerWave * (world.wave - 1),
  });
  world.waveAlive += 1;
}

function spawnEmber(world, at) {
  const rng = world.rng;
  const p = at ?? {
    x: range(rng, 60, VIEW.width - 60),
    y: range(rng, HUD.height + 30, VIEW.height * 0.4),
  };
  world.embers.push({
    x: p.x,
    y: p.y,
    baseX: p.x,
    phase: range(rng, 0, Math.PI * 2),
    vy: EMBER.driftSpeed,
    radius: EMBER.radius,
    life: EMBER.life,
    born: world.time,
  });
}

function burst(world, x, y, color, n, speed) {
  for (let i = 0; i < n; i += 1) {
    const a = world.rng() * Math.PI * 2;
    const s = range(world.rng, speed * 0.3, speed);
    world.particles.push({
      x, y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: range(world.rng, 0.35, 0.8),
      maxLife: 0.8,
      radius: range(world.rng, 1.5, 3.5),
      color,
    });
  }
}

function floater(world, x, y, text, color) {
  world.floaters.push({ x, y, text, life: 1.1, color });
}

function addScore(world, base, x, y, label) {
  const mult = 1 + world.combo * 0.25; // combo x0..x5 pays x1.0..x2.25 on kills
  const pts = Math.round(base * mult);
  world.score += pts;
  floater(world, x, y, `+${pts}${label ? ` ${label}` : ''}`, '#ffc93c');
  if (world.score >= PLAYER.extraHullAt && !world.extraHullGiven) {
    world.extraHullGiven = true;
    if (world.hulls < PLAYER.maxHulls) {
      world.hulls += 1;
      floater(world, world.player.x, world.player.y - 40, '+1 HULL', '#4dd8ff');
    }
  }
  if (world.score > world.best) world.best = world.score;
}

function collectEmber(world, ember) {
  world.combo = Math.min(world.combo + 1, SCORE.comboMax);
  world.comboTimer = SCORE.comboWindow;
  world.stats.embers += 1;
  const pts = SCORE.emberBase + SCORE.comboStep * (world.combo - 1);
  world.score += pts;
  floater(world, ember.x, ember.y - 14, `+${pts}${world.combo > 1 ? ` x${world.combo}` : ''}`, '#ffc93c');
  burst(world, ember.x, ember.y, '#ffc93c', 10, 120);
  if (world.score > world.best) world.best = world.score;
  if (world.score >= PLAYER.extraHullAt && !world.extraHullGiven) {
    world.extraHullGiven = true;
    if (world.hulls < PLAYER.maxHulls) {
      world.hulls += 1;
      floater(world, world.player.x, world.player.y - 40, '+1 HULL', '#4dd8ff');
    }
  }
}

function breakRock(world, rock, byDash) {
  world.stats.rocksBroken += 1;
  const p = world.player;
  const d = Math.hypot(rock.x - p.x, rock.y - p.y);
  const close = d < SCORE.closeKillRange;
  burst(world, rock.x, rock.y, close ? '#ffd27a' : '#ff6a4d', rock.large ? 22 : 12, 260);
  addScore(world, rock.large ? SCORE.rockLarge : SCORE.rockSmall, rock.x, rock.y, close ? 'CLOSE!' : '');
  if (close) {
    world.score += SCORE.closeKillBonus;
    floater(world, rock.x, rock.y + 18, `+${SCORE.closeKillBonus} CLOSE CALL`, '#ffd27a');
  }
  if (rock.large && world.wave >= WAVES.splitterFromWave && world.rng() < 0.5) {
    // A large rock shattered late in the run splits into two small ones.
    for (let i = 0; i < 2; i += 1) {
      const small = spawnRock(world, false, { x: rock.x, y: rock.y });
      small.vx = range(world.rng, -140, 140);
      small.vy = range(world.rng, -140, 140);
      world.waveAlive -= 1; // spawnRock counted it; the split is a replacement
      world.waveAlive += 1;
    }
    world.waveAlive -= 0; // (kept explicit: splits keep the wave alive)
  }
  world.waveAlive -= 1;
  void byDash;
}

function hitPlayer(world) {
  const p = world.player;
  if (p.invulnTimer > 0 || p.dashTimer > 0) return;
  world.hulls -= 1;
  world.combo = 0;
  world.comboTimer = 0;
  world.shake = 14;
  world.flash = 0.7;
  burst(world, p.x, p.y, '#ff4d3d', 26, 320);
  if (world.hulls <= 0) {
    world.phase = PHASE.OVER;
    burst(world, p.x, p.y, '#ffc93c', 60, 420);
    p.alive = false;
  } else {
    p.invulnTimer = PLAYER.invulnTime;
  }
}

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** One simulation step. `input` is the frame's keyboard/mouse state. */
export function update(world, input, dt) {
  if (world.phase !== PHASE.PLAY) return;
  world.time += dt;
  const p = world.player;

  // Background stars always drift, even between waves.
  for (const s of world.stars) {
    s.y += s.speed * dt;
    if (s.y > VIEW.height) { s.y = -2; s.x = world.rng() * VIEW.width; }
    s.tw += dt * 2;
  }
  world.shake = Math.max(0, world.shake - dt * 30);
  world.flash = Math.max(0, world.flash - dt * 1.4);

  // Combo streak decays.
  if (world.comboTimer > 0) {
    world.comboTimer -= dt;
    if (world.comboTimer <= 0) world.combo = 0;
  }

  // ---- wave flow ----
  if (world.waveState === 'banner') {
    world.waveTimer -= dt;
    if (world.waveTimer <= 0) {
      world.waveState = 'fight';
      // Spawn the wave in a trickle, not all at once.
      world.spawnTimer = 0;
    }
  } else if (world.waveState === 'fight') {
    world.spawnTimer = (world.spawnTimer ?? 0) + dt;
    const trickle = 0.45; // s between spawns
    if (world.waveSpawned < world.waveToSpawn && world.spawnTimer >= trickle) {
      world.spawnTimer = 0;
      world.waveSpawned += 1;
      if (world.pendingSeekers > 0) {
        world.pendingSeekers -= 1;
        spawnSeeker(world);
      } else if (world.pendingSplitters > 0) {
        world.pendingSplitters -= 1;
        spawnRock(world, true);
      } else if (world.pendingRocks > 0) {
        world.pendingRocks -= 1;
        spawnRock(world, world.rng() < 0.35);
      }
    }
    // Embers keep drifting in while the fight runs.
    world.emberTimer = (world.emberTimer ?? 0) + dt;
    const rate = WAVES.emberRate + WAVES.emberRatePerWave * (world.wave - 1);
    if (world.emberTimer > 1 / rate && world.embers.length < WAVES.maxEmbers) {
      world.emberTimer = 0;
      spawnEmber(world);
    }
    if (world.waveSpawned >= world.waveToSpawn && world.waveAlive <= 0) {
      world.waveState = 'clear';
      world.waveTimer = 1.4;
      const bonus = SCORE.waveClear * world.wave;
      world.score += bonus;
      floater(world, VIEW.width / 2, VIEW.height / 2 - 40, `WAVE ${world.wave} CLEAR  +${bonus}`, '#4dd8ff');
    }
  } else if (world.waveState === 'clear') {
    world.waveTimer -= dt;
    if (world.waveTimer <= 0) {
      world.wave += 1;
      beginWave(world);
    }
  }

  // ---- player ----
  if (p.alive) {
    const ax = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const ay = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    const len = Math.hypot(ax, ay) || 1;
    p.vx += (ax / len) * PLAYER.accel * dt;
    p.vy += (ay / len) * PLAYER.accel * dt;
    const damp = Math.exp(-PLAYER.drag * dt);
    p.vx *= damp;
    p.vy *= damp;
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > PLAYER.maxSpeed) {
      p.vx = (p.vx / sp) * PLAYER.maxSpeed;
      p.vy = (p.vy / sp) * PLAYER.maxSpeed;
    }
    p.angle = Math.atan2(input.mouseY - p.y, input.mouseX - p.x);

    if (input.dash && p.dashCooldown <= 0 && p.dashTimer <= 0) {
      p.dashTimer = PLAYER.dashTime;
      p.dashCooldown = PLAYER.dashCooldown;
      p.dashX = p.x;
      p.dashY = p.y;
      world.stats.dashes += 1;
      const dx = Math.cos(p.angle);
      const dy = Math.sin(p.angle);
      p.vx = dx * PLAYER.dashSpeed;
      p.vy = dy * PLAYER.dashSpeed;
    }
    p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    p.dashTimer = Math.max(0, p.dashTimer - dt);
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);

    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.x = Math.max(PLAYER.radius, Math.min(VIEW.width - PLAYER.radius, p.x));
    p.y = Math.max(HUD.height + PLAYER.radius, Math.min(VIEW.height - PLAYER.radius, p.y));

    // Fire toward the mouse.
    p.fireTimer -= dt;
    if (input.fire && p.fireTimer <= 0) {
      p.fireTimer = PLAYER.fireCooldown;
      world.stats.shots += 1;
      const a = p.angle;
      world.bolts.push({
        x: p.x + Math.cos(a) * (PLAYER.radius + 6),
        y: p.y + Math.sin(a) * (PLAYER.radius + 6),
        vx: Math.cos(a) * PLAYER.boltSpeed + p.vx * 0.4,
        vy: Math.sin(a) * PLAYER.boltSpeed + p.vy * 0.4,
        radius: PLAYER.boltRadius,
        life: 1.1,
      });
    }
  }

  // ---- bolts ----
  for (let i = world.bolts.length - 1; i >= 0; i -= 1) {
    const b = world.bolts[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0 || b.x < -20 || b.x > VIEW.width + 20 || b.y < -20 || b.y > VIEW.height + 20) {
      world.bolts.splice(i, 1);
    }
  }

  // ---- rocks ----
  for (let i = world.rocks.length - 1; i >= 0; i -= 1) {
    const r = world.rocks[i];
    // Slag is drawn to the skiff's heat: a gentle homing pull, so a pilot
    // who never shoots and never moves is eventually run down instead of
    // stalling the wave forever. Capped, so dodging stays possible.
    if (p.alive) {
      const dx = p.x - r.x;
      const dy = p.y - r.y;
      const d = Math.hypot(dx, dy) || 1;
      const pull = 14; // px/s^2 toward the skiff
      r.vx += (dx / d) * pull * dt;
      r.vy += (dy / d) * pull * dt;
      const sp = Math.hypot(r.vx, r.vy);
      if (sp > WAVES.rockSpeedCap) {
        r.vx = (r.vx / sp) * WAVES.rockSpeedCap;
        r.vy = (r.vy / sp) * WAVES.rockSpeedCap;
      }
    }
    r.x += r.vx * dt;
    r.y += r.vy * dt;
    r.rot += r.spin * dt;
    // Wrap around the edges: slag never leaves the foundry sky.
    if (r.x < -70) r.x = VIEW.width + 60;
    if (r.x > VIEW.width + 70) r.x = -60;
    if (r.y < -70) r.y = VIEW.height + 60;
    if (r.y > VIEW.height + 70) r.y = -60;

    // Dash destroys rocks it passes through.
    if (p.alive && p.dashTimer > 0 && dist(r, p) < r.radius + PLAYER.dashRadius) {
      world.rocks.splice(i, 1);
      breakRock(world, r, true);
      continue;
    }
    // Near-miss: a rock threads past the skiff without touching it.
    if (p.alive && !world.nearMissed.has(r.id)) {
      const d = dist(r, p);
      if (d < r.radius + SCORE.nearMissRange && d > r.radius + PLAYER.radius) {
        world.nearMissed.add(r.id);
        world.stats.nearMisses += 1;
        world.score += SCORE.nearMiss;
        floater(world, p.x, p.y - 34, `+${SCORE.nearMiss} NEAR MISS`, '#9beaff');
      }
    }
    // Collision with the skiff.
    if (p.alive && dist(r, p) < r.radius + PLAYER.radius - 4) {
      world.rocks.splice(i, 1);
      breakRock(world, r, false);
      hitPlayer(world);
      if (world.phase !== PHASE.PLAY) return;
    }
  }

  // ---- seekers ----
  for (let i = world.seekers.length - 1; i >= 0; i -= 1) {
    const s = world.seekers[i];
    const want = Math.atan2(p.y - s.y, p.x - s.x);
    let diff = want - s.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    s.angle += Math.max(-SEEKER.turnRate * dt, Math.min(SEEKER.turnRate * dt, diff));
    s.x += Math.cos(s.angle) * s.speed * dt;
    s.y += Math.sin(s.angle) * s.speed * dt;
    if (p.alive && p.dashTimer > 0 && dist(s, p) < s.radius + PLAYER.dashRadius) {
      world.seekers.splice(i, 1);
      world.waveAlive -= 1;
      burst(world, s.x, s.y, '#c77dff', 16, 240);
      addScore(world, SCORE.seeker, s.x, s.y, '');
      continue;
    }
    if (p.alive && dist(s, p) < s.radius + PLAYER.radius - 4) {
      world.seekers.splice(i, 1);
      world.waveAlive -= 1;
      burst(world, s.x, s.y, '#c77dff', 16, 240);
      hitPlayer(world);
      if (world.phase !== PHASE.PLAY) return;
    }
  }

  // ---- bolt hits ----
  for (let i = world.bolts.length - 1; i >= 0; i -= 1) {
    const b = world.bolts[i];
    let spent = false;
    for (let j = world.rocks.length - 1; j >= 0; j -= 1) {
      const r = world.rocks[j];
      if (dist(b, r) < b.radius + r.radius) {
        spent = true;
        world.stats.hits += 1;
        r.hp -= PLAYER.boltDamage;
        burst(world, b.x, b.y, '#9beaff', 5, 140);
        if (r.hp <= 0) {
          world.rocks.splice(j, 1);
          breakRock(world, r, false);
        }
        break;
      }
    }
    if (!spent) {
      for (let j = world.seekers.length - 1; j >= 0; j -= 1) {
        const s = world.seekers[j];
        if (dist(b, s) < b.radius + s.radius) {
          spent = true;
          world.stats.hits += 1;
          world.seekers.splice(j, 1);
          world.waveAlive -= 1;
          burst(world, s.x, s.y, '#c77dff', 16, 240);
          addScore(world, SCORE.seeker, s.x, s.y, '');
          break;
        }
      }
    }
    if (spent) world.bolts.splice(i, 1);
  }

  // ---- embers ----
  for (let i = world.embers.length - 1; i >= 0; i -= 1) {
    const e = world.embers[i];
    e.life -= dt;
    e.phase += dt * 2;
    e.y += e.vy * dt;
    e.x = e.baseX + Math.sin(e.phase) * EMBER.sway * 0.4;
    // Magnet: embers near the skiff drift toward it.
    if (p.alive) {
      const d = dist(e, p);
      if (d < EMBER.magnetRange) {
        e.x += ((p.x - e.x) / d) * 130 * dt;
        e.y += ((p.y - e.y) / d) * 130 * dt;
      }
      if (d < e.radius + PLAYER.radius + 6) {
        world.embers.splice(i, 1);
        collectEmber(world, e);
        continue;
      }
    }
    if (e.life <= 0 || e.y > VIEW.height + 20) world.embers.splice(i, 1);
  }

  // ---- particles & floaters ----
  for (let i = world.particles.length - 1; i >= 0; i -= 1) {
    const pt = world.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= 0.98;
    pt.vy *= 0.98;
    pt.life -= dt;
    if (pt.life <= 0) world.particles.splice(i, 1);
  }
  for (let i = world.floaters.length - 1; i >= 0; i -= 1) {
    const f = world.floaters[i];
    f.y -= 34 * dt;
    f.life -= dt;
    if (f.life <= 0) world.floaters.splice(i, 1);
  }
}
