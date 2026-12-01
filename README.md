[![Ember Isle on make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Rank](https://make.fun/badge/best-survival-game-20261130-2200/yxy-hxb/ember-isle-survival/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Reward](https://make.fun/badge/best-survival-game-20261130-2200/yxy-hxb/ember-isle-survival/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

# Ember Isle — a top-down island survival game

Shipwrecked on a small island, with nothing but the clothes on your back. Gather
wood, stone and berries by day, build a campfire before dark — its light is the
only thing the wolves fear — craft an axe and a spear at a workbench, cook meals
at the fire, set spike traps for the pack, and light the signal fire on Day 3 to
escape. A complete survival game in vanilla JS canvas 2D, all art drawn in code,
no network requests, no build step.

## How to play

Serve `game/` with any static server (`node serve.ts`, then open
http://localhost:8083) and click or press Enter to start.

| Input | Action |
| --- | --- |
| WASD / Arrow keys | Move |
| E or mouse click | Gather nearby wood / stone / berries |
| B, then 1–8 | Build & craft menu (campfire, shelter, torch, workbench, axe, spear, spikes, signal fire) |
| Click the ground | Place the chosen building |
| Space | Swing torch / spear (drives wolves off) |
| C | Cook 2 berries into a meal at a campfire |
| Q | Eat the best food you carry (meal, else berry) |
| P / Esc | Pause |

## The survival loop

- **Day** (2 minutes): the sun is up and the island is safe. Chop trees for wood,
  crack rocks for stone, pick berries from bushes. Hunger drains slowly all day.
  A rich clearing around the landing spot means the first minute is already busy.
- **Dusk**: the sky turns orange and the game warns you — get back to the fire.
- **Night**: it is dark except around your campfire and your torch. Wolves spawn
  and stalk you; they will not step into campfire light, but they will bite if
  they catch you in the open. From Night 2 an **alpha wolf** leads the pack —
  bigger, faster, red-eyed, and it bites harder. A torch swing drives them off,
  and spike traps hurt any wolf that steps on them.
- **Rain**: from Day 2, squalls roll in — fires burn lower, but every berry bush
  regrows, so rain is a risk and a gift at once.
- **Dawn**: survive the night and the day counter ticks up. Rest near a shelter
  to slowly heal. Starving drains health, so keep eating berries.
- **Quests**: a five-step chain (gather → campfire → drive off a wolf → workbench
  + axe → signal fire) turns gathering into a plan, and each step steadies you.
- **Escape**: build the signal fire on Day 3 or later and light it — rescue is
  coming, and the game is won.

## Crafting — spend one resource to save another

- Campfire: 5 wood + 3 stone — light, warmth, wolf repellent.
- Shelter: 8 wood — rest nearby to heal.
- Torch: 2 wood — a moving light and your only weapon.
- Workbench: 6 wood + 4 stone — unlocks the axe and the spear.
- Stone axe: 3 wood + 2 stone (at the workbench) — every chop gathers double.
- Spear: 4 wood + 2 stone (at the workbench) — longer reach, heavier hits.
- Spike trap: 4 wood — hurts wolves that step on it.
- Cooked meal: 2 berries at a campfire (C) — +45 hunger and +12 health, where
  a raw berry only gives +26 hunger. Berries or health: your call.
- Signal fire: 10 wood + 6 stone, Day 3+ — light it to escape the isle.

## Screenshots

Four real renders of the game (1280×720), in `screenshots/`: the dusk camp
under attack with the build & craft menu open (the cover), a rainy day gathering
by the pond, night defence against the alpha and the pack, and the rescue
ending. The `?shot=dusk|day|night|won` debug hook stages each scene from live
gameplay state for the camera (`?shot=title|over` stage the title and game-over
screens the same way). Open `?autotest=1` in a browser for the scripted
playtest — it prints 30 PASS lines into `#test-result`.

## Structure

- `game/index.html` — the page, canvas only.
- `game/src/main.js` — state machine, loop, gathering, building, combat, staging.
  Its update is split into one system per job: timers, movement, interaction,
  day clock, survival needs, combat, camera follow.
- `game/src/render.js` — all drawing, in passes: ocean, island, decorations,
  structures, creatures, lighting, interface. Creatures share one drawing
  language (shadow, body, glowing eyes, health bar, hit flash).
- `game/src/minimap.js` — the live minimap: island, pond, camp, you, wolves.
- `game/src/effects.js` — hit feedback: screen shake, hurt flash, damage numbers.
- `game/src/config.js` — every tuning number in one place.
- `game/src/world.js` — island generation, resources, particles, firelight.
- `game/src/wolves.js` — wolf spawning, stalking, firelight fear, torch hits.
- `game/src/crafting.js` — recipes: workbench tools, cooking, spike traps.
- `game/src/quests.js` — the five-step quest chain and the escape goal.
- `game/src/weather.js` — rain squalls: dimmed fires, regrowing berries.
- `game/src/input.js` — keyboard and mouse.
- `game/src/audio.js` — guarded WebAudio bleeps (never breaks the game).
- `main.ts` — hands the entry in: copies `game/` and `screenshots/` to the
  output dir and writes `dossier.json` with the vendored make.fun library.
  `node main.ts --verify` preflights the entry first (scripts, imports,
  screenshots) and exits 1 listing what is broken.
- `serve.ts` — tiny static preview server on port 8083.
- `vendor/makefun-game.ts` — the kit's library, copied unchanged.

## License

MIT — see `LICENSE`.
