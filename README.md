# Real Fake Ad Games

Games from mobile ads that never existed — now real, and standing as machines in a neon arcade you walk
around in first person. Open `index.html` in a browser to play (no build step, works offline).

- **In the arcade:** WASD to walk, mouse to look, Shift to run, **E** (or click) to use a machine, Esc for the menu.
  On touch screens the left thumb walks and the right thumb looks.
- **In menus and games:** mouse/touch, or arrow keys/WASD + Enter, Esc to go back/pause.
  In Ore Rush: drag anywhere (virtual joystick) or WASD/arrows to drive.
- **Status:** the arcade hall, title screen and menus are done. Playable: **Game 1 — Ore Rush** (3D arcade-idle mining)
  **Game 2 — Number Tower** (125 number-puzzle towers) and **Game 3 — Pick One!** (50 rescue-choice levels),
  plus a bonus machine, **Snack Bandit** (original maze chase, 5 rooms).
  Games 4–5 are placeholders.
- **Debug:** `index.html?debug` exposes the arcade as `ARC` and the running game as `ORE` (Ore Rush), `NT` (Number Tower),
  `PK` (Pick One!) or `BANDIT` (Snack Bandit) in the console.
- **Adding a machine:** see "The Arcade" in PLAN.md.
- **Number Tower levels** are generated and checked by `node tools/gen-tower-levels.js`.
- See [PLAN.md](PLAN.md) for the full build plan.

Third-party: [three.js](https://threejs.org) r159 (MIT), vendored in `js/vendor/`.
