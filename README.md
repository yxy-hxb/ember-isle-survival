[![Ember Isle on make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Rank](https://make.fun/badge/best-survival-game-20261130-2200/yxy-hxb/ember-isle-survival/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Reward](https://make.fun/badge/best-survival-game-20261130-2200/yxy-hxb/ember-isle-survival/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

# Ember Isle — a top-down island survival game

Shipwrecked on a small island, with nothing but the clothes on your back. Gather
wood, stone and berries by day, fish the pond with a rod, pick medicinal herbs,
plant the seeds the bushes drop and grow a garden by your camp, hunt the deer
herd and the charging wild boars with a spear, befriend the stray dog with a
gift of meat — it follows you, barks the wolves off and digs up buried finds —
salvage your own shipwreck for its last timber,
build a campfire before dark — its light is the only thing the wolves fear —
craft an axe and a spear at a workbench, cook meals at the fire, wear a fur
cloak sewn from wolf pelts, chase crabs down the beach, shake coconuts from
the beach palms, set a fish trap in the pond shallows and let it fish while
you work, pry open the supply
crates the tide leaves at dawn, crack the message in a bottle and dig where
its map marks the X, survive the nights a blood moon rises, watch the aurora
dance on the clear ones, comb starfish and shells from the dawn sand, gather
the eggs the wild hens leave in the grass, take honey from the wild hive
in the west tree, pick the red mushrooms that ring the south grass,
soak in the hot spring that steams in the east grass,
stand in the standing stones' ring at night and take the moon's blessing,
watch dolphins circle the shore,
earn the isle's twenty-one achievements, watch
the isle turn to autumn on Day 4, and light
the signal fire on Day 3 to escape. A complete survival game
in vanilla JS canvas 2D, all art drawn in code, no network requests, no build step.

## How to play

Serve `game/` with any static server (`node serve.ts`, then open
http://localhost:8083) and click or press Enter to start.

| Input | Action |
| --- | --- |
| WASD / Arrow keys | Move |
| E or mouse click | Gather nearby wood / stone / berries / herbs — fish at the pond with a rod, catch a crab up close, shake a palm for a coconut, empty a fish trap, open a washed-up crate, comb a starfish or shell off the sand, take a hen's egg from the grass, take a honeycomb from the wild hive, pick a mushroom from the ring, or search your shipwreck |
| B, then 1–9, 0, T | Build & craft menu (campfire, shelter, torch, workbench, axe, spear, spikes, signal fire, fishing rod, fur cloak, fish trap) |
| Click the ground | Place the chosen building |
| Space | Swing torch / spear (drives wolves off, hunts deer and boars) |
| C | Cook at a campfire: grill a fish, roast venison or pork, grill a crab into a cake, or 2 berries into a meal |
| Q | Eat the best food you carry (golden fish, roast venison, roast pork, crab cake, grilled fish, meal, honey, mushroom, coconut, egg, berry) |
| H | Chew a medicinal herb raw (+18 health, no fire needed) |
| F | Feed the stray dog raw meat or pork — befriend it, and it guards you |
| G | Plant a berry seed — grow a berry bush of your own where you camp |
| P / Esc | Pause |

## The survival loop

- **Day** (2 minutes): the sun is up and the island is safe. Chop trees for wood,
  crack rocks for stone, pick berries from bushes. Hunger drains slowly all day.
  A rich clearing around the landing spot means the first minute is already busy.
  The day's first stretch still wears its **morning mist** — soft bands of it
  drifting over the grass while the isle wakes, gone before the sun is high.
- **The wreck**: south-west of the landing, half-buried in the grass, lie the
  broken planks and the barrel of the ship that brought you — the wreck of
  your own arrival. Search it (E) once: **+4 wood and +1 stone** of good
  timber and iron, the first morning's most honest work, and enough with the
  clearing's trees to raise your first campfire before dark. Afterwards it
  fades to splinters — a landmark, not a larder.
- **Hunting**: a herd of deer grazes the clearings — prey, not decoration.
  They bolt from you and from wolves alike, and bed down at night. Corner one
  and a spear thrust (or two torch hits) brings it down; its meat drops on the
  grass, and roasted at the campfire it becomes the finest cooked meal on the
  isle (+65 hunger, +22 health). The herd is replaced as members are taken, so
  the wild keeps feeding you — if you are quick enough to catch it.
- **Boars**: wild boars root through the woods — prey with a temper. A boar
  fears nothing: come too close, or strike it, and it lowers its head, paws
  the ground, and charges in a straight line that outruns you and hits harder
  than a wolf bite (the fur cloak does not soften it). Sidestep the rush,
  spear it twice, and its pork drops on the grass — roasted at the campfire
  it is nearly as fine as venison (+58 hunger, +18 health).
- **Crabs**: the beach is alive too. Crabs scuttle sideways along the sand
  ring all day, waving their claws — far too quick to spear, but corner one
  and press E up close and it is caught by hand. At night they bury
  themselves in the sand and cannot be caught. Grilled at the campfire, a
  crab becomes a crab cake (+55 hunger, +16 health).
- **Coconuts**: the beach ring is planted with palms, and every palm hangs
  with two coconuts. Stand under one and shake it (E) — a nut drops into
  your pack, food and drink in one shell: eaten with Q it restores +34
  hunger and +8 health, no fire, no cooking, no pond trip. The palms hang
  full again every dawn, so the beach is a pantry that refills itself —
  as long as you remember to shake it.
- **Beachcombing**: the palms are not the beach's only gift. Every dawn the
  tide combs the sand and leaves **starfish and shells** glinting in it —
  walk the shore, look down, and press E to comb them up. They are not food
  and they build nothing: they are the isle's curios, worth **+25 score a
  starfish and +15 a shell** the moment they are pocketed, they ride in
  their own two slots in your pack, they glint on your minimap, and five of
  them earn the Beachcomber badge. Seagulls circle the pond and the shores
  above it all, crying now and then over the water.
- **Hens & eggs**: the isle keeps a flock of its own. Three wild hens scratch
  the grass clearings for seeds and bugs, pecking as they go — hurry at one
  and she bursts away half-flying, far too quick and far too dignified to
  catch. But leave the hens in peace and every little while one lays an
  **egg** in the grass: walk slowly, look down, press E, and it is yours —
  eaten with Q for +22 hunger and +6 health, no fire, no cooking, no chase.
  Found food, the gentlest system on the isle; four eggs earn the Egg Hunter
  badge, and the hens cluck when you wander close. Out past the waterline,
  two **dolphins** circle the shore all day, porpoising — a fin, a leap, a
  splash — the sea's proof it is as alive as the land.
- **The wild hive**: west of the landing, one old tree carries a hive the
  isle grew itself — a striped gold teardrop under a low branch, three
  bees keeping a slow crown above it, and a drip of honey that swells and
  falls while the comb is heavy. Stand beneath it and press E: the comb
  is yours, eaten with Q for +40 hunger and +12 health — the sweetest
  found food on the isle, no fire, no cooking. The colony keeps the tree,
  though: an emptied hive hangs grey and quiet for about a minute while
  the bees refill it, its minimap dot gone dull until the gold comes
  back. Three combs earn the Beekeeper badge, and every comb is +18 score.
- **The mushroom ring**: south of the landing the grass keeps a secret
  the rain lets out — a fairy ring of red caps, white-flecked, standing
  in a moss-dark circle with pebbles on its rim. Walk into the ring and
  press E: a cap is yours, eaten raw with Q for +20 hunger and +20
  health — a healer's snack, modest food and real mending, no fire, no
  cooking, no chase. Three caps stand ready from the first morning; a
  picked cap pushes back up in well under a minute, and **three times
  faster while it rains** — the squall that dims your fire is the same
  one that wakes the ring. After dark the ripe caps glow a faint
  sea-green and shed the odd spore, the isle's smallest lamps. Five
  caps earn the Forager badge, and every cap is +14 score.
- **The hot spring**: east of the landing the ground breathes — warm
  water wells up into a ring of grey river boulders, milky turquoise,
  with slow ripple rings breathing out from the middle and three wisps
  of steam forever climbing off the surface. It asks nothing: no E, no
  fire, no chasing. Stand in the water and the warmth mends you at
  +2.4 health a second, steadier than resting at a shelter, while the
  spring counts your soaked seconds — five finish the quest step,
  twenty-five earn the Warm Bath badge, and every second is +2 score.
  After dark the water keeps a faint teal glow, the isle's warmest
  lamp. It is the one place where standing still is the strategy.
- **The standing stones**: north of the landing, older than any wreck
  on the beach, seven grey slabs ring a worn hilltop circle. By day
  they are only a ruin — the carvings on them mere scratches. At night
  the runes wake in cold silver, a pool of moonlight gathers inside
  the ring, and fine motes climb through it like slow snow rising.
  Stand in the circle while the runes glow and the moonlight gathers,
  second by counted second, a thin ring of light filling to show how
  close it is; at twelve seconds it lands all at once — a moon
  blessing: +20 health, +20 hunger, and +30 score. Three blessings
  earn the Moonwatcher badge. The spring asks stillness by day; the
  stones ask you to stand in the open at night, while the wolves are
  out — the boldest bargain on the isle.
- **Fishing**: the pond is a resource, not decoration. Craft a fishing rod at
  the workbench (B, then 9), stand at the water's edge and press E — a caught
  fish grills at the campfire into a fine meal (+50 hunger, +15 health). And
  one cast in a while hooks the pond's **golden fish**: eat it raw from the
  catch with Q for +80 hunger and +30 health, the richest meal on the isle.
  Or stop casting altogether: weave a **fish trap** (B, then T) and set it
  in the pond shallows, and it lands a fish every little while entirely on
  its own — up to two wait in its basket, a bubble over the trap counts
  them, and E beside it empties the catch into your pack. It fishes while
  you chop, hunt, or sleep through the rain; a trap set on dry grass, of
  course, catches nothing at all.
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
  and spike traps hurt any wolf that steps on them. Fireflies drift through
  the dark, shooting stars fall now and then, butterflies work the flowers
  by day and birds cross the daytime sky — and on a clear night, when no
  blood moon burns and no rain falls, the **aurora** dances over the isle:
  slow curtains of green and violet light, there for no reason but beauty —
  the isle is alive even when nothing hunts you. And every campfire breathes
  a slow column of **smoke** into the sky — a lived-in camp reads from
  across the isle, and the lit signal fire's smoke climbs thickest of all,
  the column a rescue ship actually sees.
- **Rain**: from Day 2, squalls roll in — fires burn lower, but every berry bush
  regrows and every herb plant grows back, so rain is a risk and a gift at once.
  From Day 3 some squalls turn into **thunderstorms**: heavier rain, and
  lightning that splits the sky and lights the whole isle for an instant.
  When a squall blows itself out, a **rainbow** stands over the isle for a
  while — the storm's apology.
- **Island events**: the isle has moods of its own. Most dawns the tide
  leaves a **supply crate** on the beach — driftwood, stone, and one gift
  from the sea (berries, a fish, or herbs); press E to pry it open. And
  from Day 3, some dusks raise a **blood moon**: the moon burns red, the
  pack comes two wolves stronger and faster, and every wolf that falls
  drops a second pelt, guaranteed — the most dangerous night on the isle
  is also the richest.
- **The bottle and the treasure**: half of dawns wash a **message in a
  bottle** up on the sand beside the crate. Pry it open (E) and the map
  inside marks a spot inland with a **gold X** — on the ground, on your
  minimap, and under the quest arrow. Walk there, dig (E), and the chest a
  castaway before you buried is yours: a wolf pelt, herbs and berries,
  and +80 score. One hunt at a time — and if the treasure quest is the one
  on your tracker, the tide is guaranteed to deliver its bottle.
- **Achievements**: twenty-one badges hang in a cabinet the end screens draw:
  Pathfinder and Master of the Isle for the quest chain, Wolfbane, Deer
  Hunter, Boar Slayer and Crab Catcher for the hunt, Beachcomber for the
  treasures the tide leaves in the sand, Coconut Cracker for
  the palms, Egg Hunter for the hens' leavings, Beekeeper for the hive's
  honey, Forager for the mushroom ring's caps, Warm Bath for the hot
  spring's long soak, Moonwatcher for the standing stones' blessings, Green Thumb for the
  garden, Best Friend for the dog, Golden Touch for the pond's rarest
  catch, Patient Fisher for letting a trap do the fishing, Salvager for the crates, Treasure Hunter for the dig, Blood Moon
  Survivor for standing at dawn after the red moon, and Autumn Witness
  for seeing the isle turn. Each unlocks with a toast and a little fanfare
  the moment the deed is done, and each is worth +25 score — a finished
  run shows not just how long you lasted, but what you did with the time.
- **The dog**: you are not the only castaway. A stray dog wanders the
  clearings, hungry and wary — it drifts back from a stranger, but a gift of
  raw meat or pork (hunt first, stand close, press F) wins it for good. From
  then on it trots at your heel in a red bandana, **barks any wolf that closes
  on the camp into fleeing**, digs up small buried finds (a stone, a stick, a
  lost berry) every so often, and beds down beside your fire at night. The dog
  cannot be hurt and nothing hunts it — it is the one friend the isle gives you.
- **The garden**: berry bushes now and then drop a **seed** when you gather.
  Plant it with G on grass away from the pond, and in under a minute a sprout
  stands up as a berry bush of your own — a garden growing beside your camp,
  drawn in stages from two leaves to the first red berries.
- **Autumn**: on Day 4 the isle turns. Every tree crown burns amber and rust,
  the grass goes to straw-gold, and the gold trees shed falling leaves that
  drift and sway to the ground. The longer you survive, the more the isle
  itself changes around you.
- **Scoring**: every run is scored — days survived, wolves driven off, deer
  and boars hunted, crabs caught, starfish and shells combed up, coconuts shaken down, eggs gathered, honey taken, mushrooms picked, seconds soaked in the spring, moon blessings taken at the stones, fish trapped,
  crates opened, treasure dug up, a dog befriended, seeds
  planted, golden fish caught, achievements unlocked, things
  built and cooked, quests finished — and the end screens award a rank from
  DRIFTWOOD to ISLE LEGEND.
- **Dawn**: survive the night and the day counter ticks up. Rest near a shelter
  to slowly heal. Starving drains health, so keep eating berries.
- **Quests**: a twenty-one-step chain (gather → campfire → drive off a wolf →
  workbench + axe → spear → hunt a deer → cook a meal → set a fish trap →
  catch a crab → crack a coconut → gather a hen's egg → take honey from the
  hive → pick a wild mushroom → bathe in the hot spring → take a moon blessing → hunt
  a boar → cook a
  meat feast → befriend the stray dog → dig up the buried treasure → fur cloak → signal fire) turns
  gathering into a plan, and each step shows its live progress and steadies
  you (+10 health). A gold arrow over the current target — tree, deer, boar,
  crab, coconut palm, a waiting egg or its hen, the hive tree, the mushroom ring, the hot spring, the standing stones, the stray dog itself, or the bottle and its X — teaches the first minute by itself.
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
  the finest cooked food on the isle. Hunt the deer first: a spear, a cornered deer.
- Roast pork: 1 boar pork at a campfire (C) — +58 hunger and +18 health.
  Hunt the boar first: dodge the charge, then two spear thrusts.
- Grilled crab cake: 1 crab at a campfire (C) — +55 hunger and +16 health.
  Catch the crab first: run it down on the beach and grab it by hand (E).
- Golden fish: a rare catch at the pond, eaten raw with Q — +80 hunger and
  +30 health, the richest meal on the isle. No cooking saves it or needs to.
- Fishing rod: 3 wood + 2 stone (at the workbench) — fish the pond.
- Fish trap: 5 wood + 2 stone (at the workbench) — set it in the pond
  shallows and it fishes while you work; E beside it collects the catch.
- Fur cloak: 2 wolf pelts (at the workbench) — every wolf bite hurts a third less.
- Signal fire: 10 wood + 6 stone, Day 3+ — light it to escape the isle.

## Screenshots

Four real renders of the game (1280×720), in `screenshots/`: the dusk camp
under attack with the build & craft menu open — all eleven builds now,
fish trap included — a deer bolting past, a boar
at the camp's edge with its head down winding up a charge, your tamed dog on
guard at your heel, your own sprouts growing by the camp, a supply crate
still unopened on the sand, the bottle that begins the treasure hunt beside
it, a starfish and a shell the tide combed into the sand next to them, a crab scuttling past and a beach palm heavy with coconuts at the
frame's edge (the cover), a
rainy day fishing at the pond with the dog trotting along, seagulls circling
over the water, your fish trap
working the shallows beside you — its catch of two already waiting in the
bubble over it — butterflies over
the flowers, the bottle's gold X glittering on the shore, a crab on the
pond's shore, the deer herd
grazing the bank and a boar rooting at the treeline, a hen scratching the
pond's bank with her egg in the grass beside her, a ring of red
mushrooms standing in the south grass, night defence against
the alpha and the pack under a risen blood moon — the moon itself burning
red — with the dog asleep by the fire under fireflies, and
the rescue ending — the isle in autumn gold on Day 4 — with its score, its
rank, and the sixteen achievement badges the run earned lined up beneath. The
`?shot=dusk|day|night|won` debug hook stages each scene from live gameplay
state for the camera (`?shot=title|over` stage the title and game-over
screens the same way). Open `?autotest=1` in a browser for the scripted
playtest — it prints 138 PASS lines into `#test-result`.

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
- `game/src/wolves.js` — wolf spawning, stalking, firelight fear, torch hits.
- `game/src/crafting.js` — recipes: workbench tools, rod and cloak, cooking, spike traps.
- `game/src/quests.js` — the twenty-one-step quest chain, live progress, the escape goal.
- `game/src/wildlife.js` — the deer herd (grazing, bolting, bedding down,
  hunting, dropped venison), the wild boars (rooting, the wind-up, the
  charge, dropped pork), and the beach crabs (sideways scuttling, the zigzag
  flee, burying at night, caught by hand), and how each is drawn.
- `game/src/forage.js` — fishing (and the golden fish), the fish traps that
  fish the shallows on their own, medicinal herbs,
  berry seeds and the garden you plant yourself, wolf pelts and the fur
  cloak, plus ambient life: fireflies at night, birds, seagulls, butterflies
  and dolphins by day.
- `game/src/hens.js` — the isle's own flock: wild hens scratching the
  grass (pecking, wandering, bursting away from trouble), the eggs they
  lay, and gathering one up.
- `game/src/bees.js` — the wild hive in the west tree: the comb that
  hangs heavy, the bees that refill it, taking the honey, and how the
  hive tree is drawn.
- `game/src/shrooms.js` — the mushroom ring south of the landing: the
  red caps that stand in the moss, the rain that wakes them three times
  faster, picking one, and how the ring glows after dark.
- `game/src/spring.js` — the hot spring east of the landing: the
  boulder-ringed pool, its steam and ripples, the mending a standing
  survivor soaks up, and the seconds it counts.
- `game/src/stones.js` — the standing stones north of the landing: the
  seven slabs, the runes that wake at night, the moonlight that
  gathers while a survivor stands in the ring, and the blessing it
  lands as.
- `game/src/beach.js` — beachcombing: the starfish and shells the tide
  leaves in the sand at dawn, combing them up, and how they glint.
- `game/src/achievements.js` — the twenty-one badges: what earns each one,
  the moment it unlocks, and the cabinet the end screens draw.
- `game/src/companion.js` — the stray dog: feeding it meat to befriend it,
  following, barking wolves off the camp, digging up finds, sleeping by
  the fire — and how it is drawn.
- `game/src/events.js` — the isle's own surprises: the blood moon (a bigger,
  faster pack, richer pelts), the supply crates the tide leaves at dawn,
  the message in a bottle and the buried treasure its map marks, and the
  rainbow that stands after a squall.
- `game/src/world.js` — island generation, resources, particles, firelight,
  and the seasons: the day count that turns the isle to autumn.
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
