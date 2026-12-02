// EMBERDRIFT — game/src/main.js
// One job: own the loop and the screens. It wires input + audio + world +
// render, runs the frame, and exposes the hooks the play-test and the
// screenshots use: ?shot=<name>&seed=N stages a scene, ?demo=1 plays itself.

import { VIEW } from './config.js';
import { PHASE, createWorld, startRun, update } from './world.js';
import { createInput, attachInput, autopilotInput } from './input.js';
import { createAudio, resumeAudio, sfx, toggleMute } from './audio.js';
import { render } from './render.js';
import { stageShot, autopilot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number.parseInt(params.get('seed') ?? '7', 10) || 7;
const demoMode = params.get('demo') === '1';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');

const audio = createAudio();
const input = createInput();

let world;
let lastShotAt = 0;
let lastDashAt = 0;
let lastWaveState = '';
let lastOverAt = 0;
let demoInput = null;

if (shotName) {
  // Staged screenshot: build the scene once, render one frame, signal ready.
  world = stageShot(shotName, seed);
  render(ctx, world);
  window.__shotReady = true;
  window.__world = world;
} else {
  world = createWorld(seed);
  if (demoMode) {
    startRun(world, seed);
    demoInput = autopilotInput();
    demoInput.fire = true;
  }
  attachInput(input, canvas, {
    onEnter: () => {
      resumeAudio(audio);
      if (world.phase === PHASE.TITLE || world.phase === PHASE.OVER) {
        sfx.click(audio);
        startRun(world, seed);
        lastWaveState = '';
      }
    },
    onPause: () => {
      if (world.phase === PHASE.PLAY) world.phase = PHASE.PAUSE;
      else if (world.phase === PHASE.PAUSE) world.phase = PHASE.PLAY;
    },
    onMute: () => {
      const muted = toggleMute(audio);
      document.getElementById('mute-state').textContent = muted ? 'MUTED — press M' : 'SOUND ON — press M';
    },
    onRestart: () => {
      if (world.phase === PHASE.PLAY || world.phase === PHASE.OVER) { startRun(world, seed); lastWaveState = ''; }
    },
  });

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const activeInput = demoMode ? demoInput : input;
    if (demoMode && world.phase === PHASE.PLAY) autopilot(world, demoInput);
    // Sound cues on the events the frame can see changing.
    if (world.phase === PHASE.PLAY) {
      if (world.stats.shots > lastShotAt) { lastShotAt = world.stats.shots; sfx.shoot(audio); }
      if (world.stats.dashes > 0 && world.player.dashTimer > 0 && world.time - lastDashAt > 0.3) {
        lastDashAt = world.time;
        sfx.dash(audio);
      }
      // Wave fanfare follows the wave state itself: banner = a new wave
      // opens, clear = the wave is beaten — not the wave number, which only
      // changes after the clear fanfare has already played.
      if (world.waveState !== lastWaveState) {
        lastWaveState = world.waveState;
        if (world.waveState === 'banner') sfx.waveStart(audio);
        if (world.waveState === 'clear') sfx.waveClear(audio);
      }
    }
    if (world.phase === PHASE.OVER && lastOverAt !== world.time) {
      lastOverAt = world.time;
      sfx.gameOver(audio);
    }
    update(world, activeInput, dt);
    // The dash flag is edge-triggered: clear it once the frame has read it.
    input.dash = false;
    if (demoInput) demoInput.dash = false;
    render(ctx, world);
    window.__world = world;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// Clicking the canvas also starts the run: mouse players should not need keys.
canvas.addEventListener('click', () => {
  resumeAudio(audio);
  if (world.phase === PHASE.TITLE || world.phase === PHASE.OVER) {
    sfx.click(audio);
    startRun(world, seed);
    lastWaveState = '';
  }
});
