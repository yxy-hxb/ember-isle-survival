[![Ember Isle on make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Rank](https://make.fun/badge/best-survival-game-20261130-2200/yxy-hxb/ember-isle-survival/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Reward](https://make.fun/badge/best-survival-game-20261130-2200/yxy-hxb/ember-isle-survival/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

# Ember Isle — a top-down island survival game

Shipwrecked on a small island, with nothing but the clothes on your back. Gather
wood, stone and berries by day, fish the pond with a rod, pick medicinal herbs,
hunt the deer herd with a spear, build a campfire before dark — its light is
the only thing the wolves fear — craft an axe and a spear at a workbench, cook
meals at the fire, wear a fur cloak sewn from wolf pelts, and light the signal
fire on Day 3 to escape. A complete survival game in vanilla JS canvas 2D, all
art drawn in code, no network requests, no build step.

## How to play

Serve `game/` with any static server (`node serve.ts`, then open
http://localhost:8083) and click or press Enter to start.

| Input | Action |
| --- | --- |
| WASD / Arrow keys | Move |
| E or mouse click | Gather nearby wood / stone / berries / herbs — or fish at the pond with a rod |
| B, then 1–9, 0 | Build & craft menu (campfire, shelter, torch, workbench, axe, spear, spikes, signal fire, fishing rod, fur cloak) |
| Click the ground | Place the chosen building |
| Space | Swing torch / spear (drives wolves off, hunts deer) |
| C | Cook at a campfire: grill a fish, roast venison, or 2 berries into a meal |
| Q | Eat the best food you carry (roast venison, grilled fish, meal, berry) |
| H | Chew a medicinal herb raw (+18 health, no fire needed) |
| P / Esc | Pause |

## The survival loop

- **Day** (2 minutes): the sun is up and the island is safe. Chop trees for wood,
  crack rocks for stone, pick berries from bushes. Hunger drains slowly all day.
  A rich clearing around the landing spot means the first minute is already busy.
- **Hunting**: a herd of deer grazes the clearings — prey, not decoration.
  They bolt from you and from wolves alike, and bed down at night. Corner one
  and a spear thrust (or two torch hits) brings it down; its meat drops on the
  grass, and roasted at the campfire it becomes the finest meal on the isle
  (+65 hunger, +22 health). The herd is replaced as members are taken, so the
  wild keeps feeding you — if you are quick enough to catch it.
- **Fishing**: the pond is a resource, not decoration. Craft a fishing rod at the
  workbench (B, then 9), stand at the water's edge and press E — a caught fish
  grills at the campfire into a fine meal (+50 hunger, +15 health).
- **Herbs**: small green-cross plants grow scattered across the isle. Gather one
  with E and chew it raw with H for +18 health — medicine that needs no fire.
- **Wolf pelts**: a wolf that goes down usually leaves its pelt behind (an alpha
  always does). Walk over it to pick it up; two pelts at the workbench become a
  fur cloak, and every bite then hurts a third less.
- **Dusk**: the sky turns orange and the game warns you — get back to the fire.
- **Night**: it is dark except around your campfire and your torch. Wolves spawn
  and stalk you; they will not step into campfire light, but they will bite if
  they catch you in the open. From Night 2 an **alpha wolf** leads the pack —
  bigger, faster, red-eyed, and it bites harder. A torch swing drives them off,
  and spike traps hurt any wolf that steps on them. Fireflies drift through the
  dark, and birds cross the daytime sky — the isle is alive even when nothing
  hunts you.
- **Rain**: from Day 2, squalls roll in — fires burn lower, but every berry bush
  regrows and every herb plant grows back, so rain is a risk and a gift at once.
  From Day 3 some squalls turn into **thunderstorms**: heavier rain, and
  lightning that splits the sky and lights the whole isle for an instant.
- **Scoring**: every run is scored — days survived, wolves driven off, deer
  hunted, things built and cooked, quests finished — and the end screens award
  a rank from DRIFTWOOD to ISLE LEGEND.
- **Dawn**: survive the night and the day counter ticks up. Rest near a shelter
  to slowly heal. Starving drains health, so keep eating berries.
- **Quests**: a nine-step chain (gather → campfire → drive off a wolf →
  workbench + axe → spear → hunt a deer → cook a meal → fur cloak → signal
  fire) turns gathering into a plan, and each step shows its live progress and
  steadies you (+10 health). A gold arrow over the current target teaches the
  first minute by itself.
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
- Grilled fish: 1 fish at a campfire (C) — +50 hunger and +15 health. Catch
  the fish first: a rod at the pond (E by the water).
- Roast venison: 1 deer meat at a campfire (C) — +65 hunger and +22 health,
  the finest food on the isle. Hunt the deer first: a spear, a cornered deer.
- Fishing rod: 3 wood + 2 stone (at the workbench) — fish the pond.
- Fur cloak: 2 wolf pelts (at the workbench) — every wolf bite hurts a third less.
- Signal fire: 10 wood + 6 stone, Day 3+ — light it to escape the isle.

## Screenshots

Four real renders of the game (1280×720), in `screenshots/`: the dusk camp
under attack with the build & craft menu open and a deer bolting past (the
cover), a rainy day fishing at the pond with the deer herd grazing the bank,
night defence against the alpha and the pack under fireflies, and the rescue
ending with its score and rank. The `?shot=dusk|day|night|won` debug hook
stages each scene from live gameplay state for the camera (`?shot=title|over`
stage the title and game-over screens the same way). Open `?autotest=1` in a
browser for the scripted playtest — it prints 52 PASS lines into `#test-result`.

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
- `game/src/crafting.js` — recipes: workbench tools, rod and cloak, cooking, spike traps.
- `game/src/quests.js` — the nine-step quest chain, live progress, the escape goal.
- `game/src/wildlife.js` — the deer herd: grazing, bolting, bedding down,
  hunting, dropped venison, and how a deer is drawn.
- `game/src/forage.js` — fishing, medicinal herbs, wolf pelts and the fur cloak,
  plus ambient life: fireflies at night, birds by day.
- `game/src/weather.js` — rain squalls and thunderstorms: dimmed fires,
  regrowing berries, lightning flashes.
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
