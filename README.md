[![Ember Isle on make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Rank](https://make.fun/badge/best-survival-game-20261130-2200/yxy-hxb/ember-isle-survival/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Reward](https://make.fun/badge/best-survival-game-20261130-2200/yxy-hxb/ember-isle-survival/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

# Ember Isle — a top-down island survival game

Shipwrecked on a small island, with nothing but the clothes on your back. Gather
wood, stone and berries by day, build a campfire before dark — its light is the
only thing the wolves fear — raise a shelter to heal, and survive as many days as
you can. A complete survival game in vanilla JS canvas 2D, all art drawn in code,
no network requests, no build step.

## How to play

Serve `game/` with any static server (`node serve.ts`, then open
http://localhost:8083) and click or press Enter to start.

| Input | Action |
| --- | --- |
| WASD / Arrow keys | Move |
| E or mouse click | Gather nearby wood / stone / berries |
| B, then 1 / 2 / 3 | Build menu: campfire, shelter, torch |
| Click the ground | Place the chosen building |
| Space | Swing the torch (drives wolves off) |
| Q | Eat a berry (restores hunger) |
| P / Esc | Pause |

## The survival loop

- **Day** (2 minutes): the sun is up and the island is safe. Chop trees for wood,
  crack rocks for stone, pick berries from bushes. Hunger drains slowly all day.
- **Dusk**: the sky turns orange and the game warns you — get back to the fire.
- **Night**: it is dark except around your campfire and your torch. Wolves spawn
  and stalk you; they will not step into campfire light, but they will bite if
  they catch you in the open. A torch swing drives them off.
- **Dawn**: survive the night and the day counter ticks up. Rest near a shelter
  to slowly heal. Starving drains health, so keep eating berries.

## Costs

- Campfire: 5 wood + 3 stone — light, warmth, wolf repellent.
- Shelter: 8 wood — rest nearby to heal.
- Torch: 2 wood — a moving light and your only weapon.

## Screenshots

Four real renders of the game (1280×720), in `screenshots/`: the title screen,
daytime gathering, night by the campfire with wolves closing in (the cover), and
the game-over screen. The `?shot=title|day|night|over` debug hook stages each
scene from live gameplay state for the camera.

## Structure

- `game/index.html` — the page, canvas only.
- `game/src/main.js` — state machine, loop, gathering, building, combat, staging.
- `game/src/config.js` — every tuning number in one place.
- `game/src/world.js` — island generation, resources, particles, firelight.
- `game/src/wolves.js` — wolf spawning, stalking, firelight fear, torch hits.
- `game/src/render.js` — all drawing: island, characters, night overlay, HUD.
- `game/src/input.js` — keyboard and mouse.
- `game/src/audio.js` — guarded WebAudio bleeps (never breaks the game).
- `main.ts` — hands the entry in: copies `game/` and `screenshots/` to the
  output dir and writes `dossier.json` with the vendored make.fun library.
- `serve.ts` — tiny static preview server on port 8083.
- `vendor/makefun-game.ts` — the kit's library, copied unchanged.

## License

MIT — see `LICENSE`.
