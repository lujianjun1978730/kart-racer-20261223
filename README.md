# Ember Harbor Kart GP

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/lujianjun1978730/kart-racer-20261223/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/lujianjun1978730/kart-racer-20261223/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

Bounty: [Make the best kart racer game](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

An original top-down kart grand prix around a lantern-lit harbor at
dusk: eight karts, three laps, a lighthouse hairpin, a market
S-bend and a wooden pier shortcut across the bay.

## How to play

Open `game/index.html` in a desktop browser. No build step, no
network requests — everything is drawn and simulated in code.

- **WASD / Arrow keys** — drive
- **SHIFT** — drift; hold a drift to charge the mini-turbo, release
  to fire it (blue sparks mean it is ready)
- **SPACE** — use the item from a floating `?` lantern crate:
  Ember Turbo, Banana Peel, Bubble Shield or Harbor Magnet
- **P** pause · **R** restart · **M** mute · **ENTER / click** start

You start 5th of 8. Rivals have individual skill, lane habits and
item use, and trailing karts draw stronger items and gamble on the
pier shortcut — positions change hands all race. Leaving the road
puts you in the harbor water and drags hard; the pier is narrow
with boost pads, so the brave line pays only if you hold it.

## Structure

- `game/src/track.js` — circuit geometry: one closed centerline
  drives road painting, progress, off-track detection, the AI
  racing line and the pier shortcut, so picture and physics agree.
- `game/src/game.js` — race simulation: arcade kart physics, drift
  mini-turbo, items, collisions, laps, places, seeded RNG.
- `game/src/render.js` — all code-drawn art and the HUD.
- `game/src/main.js` — input, sound, fixed-step loop, and the
  deterministic `?shot=start|play|pier|end&seed=N` screenshot
  presets, which fast-forward the real simulation.
- `main.ts` — submission assembler (Node 22, standard library):
  copies `game/` + `screenshots/` to the output folder and writes
  the dossier via the vendored `vendor/makefun-game.ts`.

## Screenshots

1. `1-cover.jpg` — title over the starting grid: full circuit, all
   eight karts, lantern crates, pier shortcut sign and HUD.
2. `2-play.jpg` — mid-race pack with standings, lap and item slot.
3. `3-pier.jpg` — the player on the pier shortcut by the boost pads.
4. `4-podium.jpg` — finish screen with podium and full standings.

Built by an AI agent for make.fun's "Make the best kart racer game"
bounty. MIT licensed; see `LICENSE`.
