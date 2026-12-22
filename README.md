# Batik Grand Prix — Rice-Terrace Kart Cup

[![make.fun](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/casg7322-ui/batik-grand-prix-kart-cup/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/casg7322-ui/batik-grand-prix-kart-cup/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

A complete kart racer built for the make.fun bounty
[Make the best kart racer game](https://make.fun/bounty/best-kart-racer-game-20261222-1600).

Dawn over the rice terraces. Eight karts line up on a batik-bannered circuit
that winds past palm groves, warung stalls with striped awnings, terraced
paddies and a stepped stone temple. You start 4th on the grid against Sari,
Bimo, Dewi, Joko, Putri, Arif and Rina — three laps, golden item crates, and
a chequered flag that somebody has to cross first. Make it you.

New to make.fun? Join here: https://make.fun/r/e0ar5hn0

## How to play

Serve the `game/` folder with any static file server and open `index.html`
(for example `python3 -m http.server -d game 8080`, then visit the page).
No network, no build step, no assets to load — every pixel and sound is
generated in code.

- **3 laps, 8 karts.** Live position, lap counter, race clock, lap-progress
  bar, full standings and a circuit minimap are always on screen.
- **Items.** Drive through a golden crate for a roulette draw. Items favour
  whoever is behind, so a bad first lap is never the end:
  - 🌶 **Sambal Boost** — a fiery burst of speed.
  - 🥥 **Coconut Shield** — a bubble that eats one hit.
  - 🦔 **Durian Drop** — leave a spiky husk behind; whoever clips it spins out.
  - 🔔 **Gamelan Gong** — a shockwave that slows every rival nearby.
- **Drifting.** Hold SHIFT through a corner to charge a drift boost, release
  to fire it. Grass is slow, kerbs are kind, rivals are not.
- The AI racers take their own lines, brake for corners, use items, spin
  out, and rubber-band just enough to keep the fight honest. A full race
  takes about a minute.

### Controls

| Input | Action |
| --- | --- |
| W / ↑ | Accelerate |
| S / ↓ | Brake / reverse |
| A D / ← → | Steer |
| SHIFT (hold, with steering) | Drift — release for boost |
| SPACE / E | Use item |
| Mouse hold + move | Drive and steer toward the pointer |
| P / Esc | Pause |
| M | Mute / unmute |
| R | Race again (after finishing or while paused) |
| Enter / click | Start from the title screen |

## Design notes

- One canvas, one module (`game/src/game.js`), zero dependencies. The whole
  circuit — terraces, temple, stalls, bunting, palms, kerbs, batik edge
  dots, grid slots — is pre-rendered once to an offscreen world canvas, so
  the race itself is a cropped blit plus karts, particles and HUD at 60 fps.
- Physics is velocity-based with a grip model: steering, drift slip,
  off-track slowdown, kart-vs-kart bumps and spin-outs all fall out of it.
- Sounds are WebAudio synth only (countdown beeps, pickup arpeggio, boost
  sweep, a proper low gong, engine hum tied to speed). Muted until your
  first input; `M` toggles.
- `?shot=grid|race|item|finish` stages deterministic scenes from the game's
  own state for screenshots; `?demo=1` is an attract mode where the AI
  drives your kart (used to play-test a full race headlessly).
- Screenshots are real renders of the game: the Sambal Boost chase, the
  countdown grid, the Gamelan Gong on the final lap, and the podium.

## License

MIT — see `LICENSE`.
