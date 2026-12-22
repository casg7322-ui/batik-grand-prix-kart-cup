# Batik Grand Prix: Archipelago Cup — 4 Tracks • 12 Karts • 8 Items • Cup + Time Trial

[![make.fun](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/casg7322-ui/batik-grand-prix-archipelago-cup/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/casg7322-ui/batik-grand-prix-archipelago-cup/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

A complete kart-racing championship in the browser: batik-dotted menus, four
Indonesian-archipelago circuits, twelve named racers, eight original items, and
three ways to play. Static files, no build step, no network, zero assets —
every kart, palm, lava crack and dock lamp is drawn with canvas paths at runtime.

New to make.fun? Start here: https://make.fun/r/e0ar5hn0

## The scope

- **4 tracks** — Sawa Terrace Circuit (rice terraces at dawn), Ashfall Volcano
  Circuit (ash + lava cracks), Moonlit Harbour Circuit (dock lights and boats),
  Bamboo Forest Circuit (bamboo groves). Each has its own layout, width, ground,
  kerbs and scenery; 3 laps each.
- **12 karts / racers** — Sari, Bimo, Dewi, Joko, Putri, Arif, Rina, Bagus,
  Laras, Dimas, Ayu and Raka, each with distinct colours, number, and
  Speed / Acceleration / Handling stats that genuinely trade off. You pick yours;
  the other 11 race you with waypoint AI, corner braking, item use and mild
  rubber-banding.
- **8 items** — Sambal Boost, Coconut Shield, Durian Husk (spiky trap),
  Garuda Dart (homing), Wayang Swap (trade places with the rival ahead),
  Batik Magnet (pulls item crates to you), Volcano Smoke (blinding slow cloud),
  Golden Starfruit (invincible, bumps spin rivals). Gold crates on track,
  position-weighted draws: leaders get defence, trailers get comebacks.
- **3 modes** — **Archipelago Cup**: all 4 circuits in order, points
  15-12-10-8-6-5-4-3-2-1-1-1, standings after every race, podium + trophy for
  the champion. **Quick Race**: one circuit, 12 karts. **Time Trial**: solo,
  with a translucent ghost of your best lap to chase and best/last lap timing.
- **3 difficulties** — Rookie / Pro / Legend change AI pace and item aggression.
- Full race furniture: countdown grid start, live position + lap counter, race
  clock, minimap with all 12 dots, live standings with gaps, item slot plus the
  8-item roster, speedometer, drift-charge/boost meter, race-progress ribbon,
  off-track slowdown, kart-vs-kart bumps, spin-outs, particles, screen shake,
  pause/restart, and a tiny WebAudio synth (M mutes).

## Controls

| Input | Action |
|---|---|
| W A S D / arrows | drive / steer / brake-reverse |
| SHIFT (hold in a corner) | drift — release for a boost |
| SPACE / E / click item slot | use item |
| Hold mouse | steer toward pointer + accelerate |
| Click / Enter | menu choices, start, next race |
| 1–4, ←/→, M, D (menu) | track, kart, mode, difficulty |
| P / Esc, R, Q | pause, restart, quit to menu |

## Run it

Serve the folder statically and open the game, e.g. `python3 -m http.server`
then visit `/game/`. Screenshot scenes are built in and deterministic:
`game/index.html?shot=cover|race|standings|trophy` stages each frame by
simulating real races with the AI driving every kart (`shots.json` lists them);
`?demo=1` is an attract mode. `window.BATIK_CUP()` exposes read-only state.

## Verify it

- `node tools/sim.mjs` — plays every circuit to the finish headlessly (AI on all
  12 karts), runs the full 4-race Cup points table, checks the Time Trial ghost
  records and replays, and fires all 8 items.
- `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` — copies `game/` and
  `screenshots/` into `out/` and writes `out/dossier.json` via the vendored
  make.fun library. Writes go to the output directory only, from any cwd, and
  repeated runs are byte-identical.

## Layout

- `game/index.html`, `game/src/game.js` — the whole game (~1,150 lines: data,
  deterministic simulation core, canvas renderer, menu/standings/trophy, input,
  audio). The simulation core is DOM-free, so Node can race it headlessly.
- `screenshots/` — 4 real renders of the game's own code (cover/menu, race HUD,
  cup standings, champion podium).
- `main.ts` + `vendor/makefun-game.ts` — the make.fun hand-in program and the
  kit's dossier library, unchanged.
- `tools/sim.mjs` — headless verification. `shots.json` — screenshot scenes.

MIT licensed. Original names, art and items throughout.
