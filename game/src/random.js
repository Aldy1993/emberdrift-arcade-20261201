// EMBERDRIFT — game/src/random.js
// One job: a small seeded RNG, so staged screenshots and autopilot runs are
// reproducible from a seed and two runs with the same seed play the same way.

/** mulberry32: a tiny deterministic PRNG. `seed` is any 32-bit integer. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Float in [min, max). */
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

/** Integer in [min, max]. */
export function rangeInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** Pick one element of an array. */
export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

/** A point just outside one edge of the view, for spawning drifters. */
export function edgePoint(rng, width, height, margin) {
  const side = Math.floor(rng() * 4);
  if (side === 0) return { x: range(rng, 0, width), y: -margin }; // top
  if (side === 1) return { x: width + margin, y: range(rng, 0, height) }; // right
  if (side === 2) return { x: range(rng, 0, width), y: height + margin }; // bottom
  return { x: -margin, y: range(rng, 0, height) }; // left
}
