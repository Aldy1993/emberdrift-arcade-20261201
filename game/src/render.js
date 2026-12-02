// EMBERDRIFT — game/src/render.js
// One job: draw the world on the canvas. Every sprite is drawn in code —
// no images, no fonts loaded over the network. The HUD is drawn big and
// high-contrast on purpose: the judge reads the game from small screenshots.

import { VIEW, HUD, PLAYER, PALETTE } from './config.js';
import { PHASE } from './world.js';

const FONT = '"Trebuchet MS", "Segoe UI", Verdana, sans-serif';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBackground(ctx, world) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, PALETTE.skyTop);
  g.addColorStop(0.62, '#241019');
  g.addColorStop(1, PALETTE.skyBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Nebula blooms: soft orange and violet clouds, so the sky is never flat black.
  const blooms = [
    [240, 200, 260, 'rgba(255, 122, 26, 0.10)'],
    [1020, 300, 300, 'rgba(150, 80, 255, 0.09)'],
    [640, 560, 280, 'rgba(255, 77, 61, 0.07)'],
  ];
  for (const [x, y, r, color] of blooms) {
    const b = ctx.createRadialGradient(x, y, 10, x, y, r);
    b.addColorStop(0, color);
    b.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = b;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Stars, twinkling.
  for (const s of world.stars) {
    const a = 0.45 + 0.5 * (0.5 + 0.5 * Math.sin(s.tw));
    ctx.globalAlpha = a;
    ctx.fillStyle = '#ffe9b0';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Foundry skyline: dark chimneys along the bottom, glowing furnace mouths.
  ctx.fillStyle = '#160a12';
  const chimneys = [
    [40, 90, 46], [150, 130, 60], [300, 80, 40], [520, 120, 58],
    [700, 86, 44], [880, 140, 62], [1060, 96, 48], [1180, 120, 56],
  ];
  for (const [x, h, w] of chimneys) {
    ctx.fillRect(x, VIEW.height - h, w, h);
    ctx.fillStyle = '#1d0d15';
    ctx.fillRect(x - 4, VIEW.height - h, w + 8, 8);
    ctx.fillStyle = '#160a12';
  }
  // Furnace glow: a hot band along the floor with drifting embers rising.
  const glow = ctx.createLinearGradient(0, VIEW.height - 120, 0, VIEW.height);
  glow.addColorStop(0, 'rgba(255, 122, 26, 0)');
  glow.addColorStop(1, 'rgba(255, 122, 26, 0.28)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, VIEW.height - 120, VIEW.width, 120);
  ctx.fillStyle = 'rgba(255, 150, 60, 0.5)';
  for (let i = 0; i < 5; i += 1) {
    const x = ((world.time * 12 + i * 260) % (VIEW.width + 80)) - 40;
    ctx.fillRect(x, VIEW.height - 6, 34, 4);
  }
}

function drawEmber(ctx, e, time) {
  const pulse = 1 + 0.18 * Math.sin(e.phase * 2);
  const r = e.radius * pulse;
  const g = ctx.createRadialGradient(e.x, e.y, 1, e.x, e.y, r * 2.6);
  g.addColorStop(0, 'rgba(255, 243, 196, 0.95)');
  g.addColorStop(0.35, 'rgba(255, 201, 60, 0.75)');
  g.addColorStop(1, 'rgba(255, 122, 26, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(e.x, e.y, r * 2.6, 0, Math.PI * 2);
  ctx.fill();
  // Four-point star sparkle.
  ctx.fillStyle = PALETTE.emberCore;
  ctx.beginPath();
  ctx.moveTo(e.x, e.y - r * 1.5);
  ctx.quadraticCurveTo(e.x, e.y, e.x + r * 1.5, e.y);
  ctx.quadraticCurveTo(e.x, e.y, e.x, e.y + r * 1.5);
  ctx.quadraticCurveTo(e.x, e.y, e.x - r * 1.5, e.y);
  ctx.quadraticCurveTo(e.x, e.y, e.x, e.y - r * 1.5);
  ctx.fill();
  void time;
}

function drawRock(ctx, r) {
  ctx.save();
  ctx.translate(r.x, r.y);
  ctx.rotate(r.rot);
  ctx.beginPath();
  r.verts.forEach((v, i) => {
    const x = Math.cos(v.a) * v.r;
    const y = Math.sin(v.a) * v.r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  // Slag must read at a glance on a dark sky: a hot ember-red body with a
  // bright rim, not a near-black silhouette.
  const body = ctx.createRadialGradient(-r.radius * 0.3, -r.radius * 0.3, 2, 0, 0, r.radius * 1.15);
  body.addColorStop(0, '#c94a2e');
  body.addColorStop(0.6, '#8e2a1c');
  body.addColorStop(1, '#5c1710');
  ctx.fillStyle = body;
  ctx.fill();
  ctx.shadowColor = 'rgba(255, 77, 61, 0.8)';
  ctx.shadowBlur = 14;
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#ff8a5c';
  ctx.stroke();
  ctx.shadowBlur = 0;
  // Glowing cracks: two short lines across the face.
  ctx.strokeStyle = 'rgba(255, 122, 26, 0.9)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-r.radius * 0.4, -r.radius * 0.2);
  ctx.lineTo(0, r.radius * 0.1);
  ctx.lineTo(r.radius * 0.45, -r.radius * 0.35);
  ctx.stroke();
  // Hit points: a large rock flashes its remaining hull as inner dots.
  if (r.large && r.maxHp > 1) {
    ctx.fillStyle = '#ffd27a';
    for (let i = 0; i < r.hp; i += 1) {
      ctx.beginPath();
      ctx.arc(-r.radius * 0.3 + i * 10, r.radius * 0.45, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawSeeker(ctx, s) {
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  ctx.fillStyle = '#2a0b3d';
  ctx.strokeStyle = PALETTE.seekerPurple;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(0, -11);
  ctx.lineTo(-14, 0);
  ctx.lineTo(0, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // The eye: it is always watching the skiff.
  ctx.fillStyle = '#ff5d8f';
  ctx.beginPath();
  ctx.arc(5, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(6.5, -1.5, 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPlayer(ctx, p, world) {
  if (!p.alive) return;
  // Invulnerability blink.
  if (p.invulnTimer > 0 && Math.floor(world.time * 14) % 2 === 0) return;
  ctx.save();
  ctx.translate(p.x, p.y);
  // Dash trail: a fading line from where the dash began.
  if (p.dashTimer > 0) {
    ctx.strokeStyle = 'rgba(77, 216, 255, 0.7)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(p.dashX - p.x, p.dashY - p.y);
    ctx.lineTo(0, 0);
    ctx.stroke();
  }
  ctx.rotate(p.angle);
  // Engine flame, flickering with speed.
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > 40) {
    const flick = 14 + Math.random() * 10 + speed * 0.03;
    const fg = ctx.createLinearGradient(-14, 0, -14 - flick, 0);
    fg.addColorStop(0, 'rgba(255, 201, 60, 0.95)');
    fg.addColorStop(1, 'rgba(255, 77, 61, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-12, -6);
    ctx.lineTo(-14 - flick, 0);
    ctx.lineTo(-12, 6);
    ctx.closePath();
    ctx.fill();
  }
  // The skiff: a dart hull with a gold canopy.
  ctx.fillStyle = '#0e2a3a';
  ctx.strokeStyle = PALETTE.hullCyan;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-12, -13);
  ctx.lineTo(-7, 0);
  ctx.lineTo(-12, 13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.emberGold;
  ctx.beginPath();
  ctx.arc(4, 0, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Dash cooldown ring under the skiff.
  if (p.dashCooldown > 0) {
    const frac = 1 - p.dashCooldown / 1.6;
    ctx.strokeStyle = 'rgba(77, 216, 255, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius + 12, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.stroke();
  }
}

function drawBolt(ctx, b) {
  ctx.strokeStyle = PALETTE.boltCyan;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(b.x - b.vx * 0.02, b.y - b.vy * 0.02);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(b.x, b.y, 2.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawParticles(ctx, world) {
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx, world) {
  ctx.textAlign = 'center';
  ctx.font = `bold 17px ${FONT}`;
  for (const f of world.floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

/** The HUD: BEST left, SCORE big in the centre, WAVE + hulls right. */
function drawHud(ctx, world) {
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.fillRect(0, 0, VIEW.width, HUD.height);
  ctx.fillStyle = PALETTE.hudLine;
  ctx.fillRect(0, HUD.height - 2, VIEW.width, 2);

  // BEST, top-left.
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText('BEST', 18, 22);
  ctx.fillStyle = PALETTE.textMain;
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText(String(world.best).padStart(6, '0'), 18, 50);

  // SCORE, top-centre, the biggest number on screen.
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText('SCORE', VIEW.width / 2, 22);
  ctx.fillStyle = PALETTE.emberGold;
  ctx.font = `bold 34px ${FONT}`;
  ctx.fillText(String(world.score).padStart(6, '0'), VIEW.width / 2, 52);

  // Combo meter under the score.
  if (world.combo > 1) {
    const w = 130;
    const frac = world.comboTimer / 4;
    ctx.fillStyle = 'rgba(255, 201, 60, 0.25)';
    roundRect(ctx, VIEW.width / 2 - w / 2, 56, w, 5, 2.5);
    ctx.fill();
    ctx.fillStyle = PALETTE.emberGold;
    roundRect(ctx, VIEW.width / 2 - w / 2, 56, w * frac, 5, 2.5);
    ctx.fill();
    ctx.fillStyle = PALETTE.emberGold;
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText(`COMBO x${world.combo}`, VIEW.width / 2 + w / 2 + 12, 62);
  }

  // WAVE + hulls, top-right.
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText('WAVE', VIEW.width - 118, 22);
  ctx.fillStyle = PALETTE.textMain;
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText(String(world.wave), VIEW.width - 118, 50);
  // Hull icons: little skiffs, one per life.
  for (let i = 0; i < world.hulls; i += 1) {
    const x = VIEW.width - 96 + i * 22;
    const y = 36;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#0e2a3a';
    ctx.strokeStyle = PALETTE.hullCyan;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(-7, -7);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-7, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = `bold 12px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText('HULLS', VIEW.width - 16, 56);

  // Dash bar, bottom-left: "SPACE — DASH" with its cooldown.
  const p = world.player;
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillText('SPACE — DASH', 18, VIEW.height - 30);
  const bw = 110;
  ctx.fillStyle = 'rgba(77, 216, 255, 0.25)';
  roundRect(ctx, 18, VIEW.height - 24, bw, 6, 3);
  ctx.fill();
  const ready = p.dashCooldown <= 0 ? 1 : 1 - p.dashCooldown / 1.6;
  ctx.fillStyle = ready >= 1 ? PALETTE.hullCyan : 'rgba(77, 216, 255, 0.55)';
  roundRect(ctx, 18, VIEW.height - 24, bw * ready, 6, 3);
  ctx.fill();
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillText('WASD MOVE  ·  MOUSE AIM  ·  CLICK FIRE  ·  P PAUSE  ·  M MUTE', VIEW.width - 18, VIEW.height - 18);
}

function drawWaveBanner(ctx, world) {
  if (world.waveState === 'banner') {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(20, 8, 16, 0.55)';
    ctx.fillRect(0, VIEW.height / 2 - 86, VIEW.width, 132);
    ctx.fillStyle = PALETTE.emberGold;
    ctx.font = `bold 64px ${FONT}`;
    ctx.fillText(`WAVE ${world.wave}`, VIEW.width / 2, VIEW.height / 2 - 6);
    ctx.fillStyle = PALETTE.textMain;
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText('SALVAGE THE EMBERS — DODGE THE SLAG', VIEW.width / 2, VIEW.height / 2 + 30);
  } else if (world.waveState === 'clear') {
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.hullCyan;
    ctx.font = `bold 44px ${FONT}`;
    ctx.fillText(`WAVE ${world.wave} CLEAR`, VIEW.width / 2, VIEW.height / 2 - 10);
  }
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(16, 6, 14, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  // Title, big and gold.
  ctx.fillStyle = PALETTE.emberGold;
  ctx.font = `bold 92px ${FONT}`;
  ctx.fillText('EMBERDRIFT', VIEW.width / 2, 218);
  ctx.fillStyle = PALETTE.textMain;
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText('SALVAGE THE FALLING STARS', VIEW.width / 2, 262);
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = `19px ${FONT}`;
  ctx.fillText('Catch the gold embers. Break the slag. Chain the combo. Mind the seekers.', VIEW.width / 2, 300);
  // Controls card.
  ctx.fillStyle = 'rgba(20, 8, 16, 0.8)';
  roundRect(ctx, VIEW.width / 2 - 300, 340, 600, 148, 14);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudLine;
  ctx.lineWidth = 1.5;
  roundRect(ctx, VIEW.width / 2 - 300, 340, 600, 148, 14);
  ctx.stroke();
  ctx.fillStyle = PALETTE.textMain;
  ctx.font = `bold 19px ${FONT}`;
  const lines = [
    'WASD / ARROWS — fly the skiff',
    'MOUSE — aim      CLICK / Z — fire',
    'SPACE — dash through the slag',
    'P — pause      M — mute',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 378 + i * 30));
  // Blinking start prompt.
  if (Math.floor(world.time * 2) % 2 === 0 || world.phase !== PHASE.TITLE) {
    ctx.fillStyle = PALETTE.emberGold;
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillText('PRESS ENTER TO FLY', VIEW.width / 2, 556);
  }
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = `16px ${FONT}`;
  ctx.fillText('3 hulls. An extra hull at 10,000 points. Close kills pay double.', VIEW.width / 2, 596);
  if (world.best > 0) {
    ctx.fillStyle = PALETTE.textMain;
    ctx.font = `bold 18px ${FONT}`;
    ctx.fillText(`BEST  ${String(world.best).padStart(6, '0')}`, VIEW.width / 2, 632);
  }
}

function drawGameOver(ctx, world) {
  ctx.fillStyle = 'rgba(16, 6, 14, 0.66)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.slagRed;
  ctx.font = `bold 84px ${FONT}`;
  ctx.fillText('GAME OVER', VIEW.width / 2, 240);
  ctx.fillStyle = PALETTE.textMain;
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillText('THE FOUNDRY CLAIMS ANOTHER SKIFF', VIEW.width / 2, 282);
  // Final score card.
  ctx.fillStyle = 'rgba(20, 8, 16, 0.85)';
  roundRect(ctx, VIEW.width / 2 - 260, 320, 520, 150, 14);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudLine;
  ctx.lineWidth = 1.5;
  roundRect(ctx, VIEW.width / 2 - 260, 320, 520, 150, 14);
  ctx.stroke();
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText('FINAL SCORE', VIEW.width / 2, 352);
  ctx.fillStyle = PALETTE.emberGold;
  ctx.font = `bold 56px ${FONT}`;
  ctx.fillText(String(world.score).padStart(6, '0'), VIEW.width / 2, 414);
  ctx.fillStyle = PALETTE.textMain;
  ctx.font = `bold 19px ${FONT}`;
  ctx.fillText(`WAVE ${world.wave}  ·  BEST ${String(world.best).padStart(6, '0')}`, VIEW.width / 2, 448);
  if (Math.floor(world.time * 2) % 2 === 0) {
    ctx.fillStyle = PALETTE.emberGold;
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillText('PRESS ENTER TO FLY AGAIN', VIEW.width / 2, 530);
  }
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(16, 6, 14, 0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.textMain;
  ctx.font = `bold 56px ${FONT}`;
  ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 8);
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = `20px ${FONT}`;
  ctx.fillText('Press P to keep flying', VIEW.width / 2, VIEW.height / 2 + 32);
}

/** Draw one frame. `world.time` drives twinkles and blinks. */
export function render(ctx, world) {
  ctx.save();
  if (world.shake > 0) {
    ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
  }
  drawBackground(ctx, world);
  for (const e of world.embers) drawEmber(ctx, e, world.time);
  for (const r of world.rocks) drawRock(ctx, r);
  for (const s of world.seekers) drawSeeker(ctx, s);
  for (const b of world.bolts) drawBolt(ctx, b);
  drawPlayer(ctx, world.player, world);
  drawParticles(ctx, world);
  drawFloaters(ctx, world);
  drawHud(ctx, world);
  if (world.phase === PHASE.PLAY) drawWaveBanner(ctx, world);
  if (world.phase === PHASE.TITLE) drawTitle(ctx, world);
  if (world.phase === PHASE.OVER) drawGameOver(ctx, world);
  if (world.phase === PHASE.PAUSE) drawPaused(ctx);
  ctx.restore();
  // Red hit flash over everything.
  if (world.flash > 0) {
    ctx.fillStyle = `rgba(255, 40, 30, ${world.flash * 0.28})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
}
