// EMBERDRIFT — game/src/input.js
// One job: read the keyboard and mouse into one plain state object that
// world.update() consumes. No game logic lives here.

import { VIEW } from './config.js';

/** The frame's input state. `attach` wires the DOM listeners once. */
export function createInput() {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    fire: false, // mouse held (or Z held)
    dash: false, // edge-triggered: consumed by main.js each frame
    mouseX: VIEW.width / 2,
    mouseY: VIEW.height / 2 - 120,
    keys: new Set(),
  };
}

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};

export function attachInput(input, canvas, hooks) {
  const down = (e) => {
    const dir = KEYMAP[e.code];
    if (dir) {
      input[dir] = true;
      e.preventDefault();
    }
    if (e.code === 'KeyZ') input.fire = true;
    if (e.code === 'Space') {
      input.dash = true; // main.js clears it after the frame reads it
      e.preventDefault();
    }
    if (e.code === 'Enter' && hooks.onEnter) hooks.onEnter();
    if (e.code === 'KeyP' && hooks.onPause) hooks.onPause();
    if (e.code === 'KeyM' && hooks.onMute) hooks.onMute();
    if (e.code === 'KeyR' && hooks.onRestart) hooks.onRestart();
    input.keys.add(e.code);
  };
  const up = (e) => {
    const dir = KEYMAP[e.code];
    if (dir) input[dir] = false;
    if (e.code === 'KeyZ') input.fire = false;
    input.keys.delete(e.code);
  };
  const move = (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - rect.left) / rect.width) * VIEW.width;
    input.mouseY = ((e.clientY - rect.top) / rect.height) * VIEW.height;
  };
  const mouseDown = (e) => {
    if (e.button === 0) input.fire = true;
    move(e);
  };
  const mouseUp = (e) => {
    if (e.button === 0) input.fire = false;
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  canvas.addEventListener('mousemove', move);
  canvas.addEventListener('mousedown', mouseDown);
  window.addEventListener('mouseup', mouseUp);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

/** Synthetic input for the autopilot (shots + play-tests): a plain object
 * with the same shape as createInput(), driven by shots.js. */
export function autopilotInput() {
  return {
    up: false, down: false, left: false, right: false,
    fire: false, dash: false,
    mouseX: VIEW.width / 2, mouseY: VIEW.height / 2,
    keys: new Set(),
  };
}
