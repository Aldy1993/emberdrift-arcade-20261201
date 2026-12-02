[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/Aldy1993/emberdrift-arcade-20261201/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/Aldy1993/emberdrift-arcade-20261201/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

# EMBERDRIFT — Salvage the Falling Stars

**EMBERDRIFT** is an original single-screen neon arcade game. Pilot a salvage skiff through a burning foundry sky: catch the gold star-embers drifting down, break the slag rocks tumbling after them, and chain the combo — because in the foundry, risk pays.

One rule, learned in ten seconds: **collect gold, dodge red, dash through danger.** The depth is in the scoring: every ember in a row raises the combo multiplier (up to x5), a rock broken at point-blank range pays double ("CLOSE CALL"), and a rock that threads past the skiff pays a near-miss bonus. Seeker drones join from wave 3, splitter rocks from wave 5, and every wave cleared pays a bonus — plus an extra hull at 10,000 points.

## Run it

```sh
node serve.ts
# open http://127.0.0.1:8080 in desktop Chrome
```

Or open `game/index.html` from any static server. No network request, no assets: everything is code — all art drawn on canvas, all sounds synthesised live with WebAudio.

- `WASD` / arrows — fly the skiff
- Mouse — aim, click (or `Z`) — fire
- `Space` — dash through the slag (brief invulnerability, destroys what it passes through)
- `P` — pause, `M` — mute, `R` — restart, `Enter` — start / fly again

## The loop

- **Embers** drift down and sway; catch them for 100 points times the combo. A magnet ring pulls near embers toward the skiff.
- **Slag rocks** tumble across the sky and wrap around the edges. Small rocks take 1 bolt, large rocks 2 — and late in the run a large rock can split into two small ones.
- **Seekers** (wave 3+) steer toward the skiff. **Splitters** (wave 5+) are large rocks that break apart.
- **3 hulls.** A hit costs one hull, breaks the combo, and grants brief invulnerability. Lose all three and the foundry claims the skiff — the game-over screen shows the final score, the wave reached, and the best score.

## Layout

- `game/index.html` — page, canvas, footer
- `game/src/config.js` — every tunable number (balance lives here)
- `game/src/random.js` — seeded RNG (deterministic replays)
- `game/src/world.js` — game state and rules: waves, collisions, scoring
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — synthesised sound effects
- `game/src/render.js` — all canvas drawing, including the HUD
- `game/src/shots.js` — staged screenshot scenes + autopilot
- `game/src/main.js` — the loop and the screens
- `main.ts` — hand-in program: hash-verified mirror of `game/` + `screenshots/`, writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `shots.json` — the four screenshot scenes (seed 7)

## Screenshots

The four staged shots under `screenshots/` are real renders of the game's own code, taken in headless Chrome (`?shot=title|play|storm|over&seed=7`): the title screen, wave 2 in full flight, the wave-5 storm with seekers and splitters, and game over with the final score.

---

<sub>Entered on [make.fun](https://make.fun/?ref=2zfbgsbw&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
