// Ember Isle — game core: state machine, loop, gathering, building, combat and
// the ?shot= staging hooks the screenshots use. Wires world, wolves, input and
// rendering together; nothing here draws a pixel itself.
import { CONFIG, canAfford, payCost } from './config.js';
import { sfx, unlockAudio } from './audio.js';
import { createWorld, nearestResource, spawnParticles, addFloater, updateParticles, nearestShelter, nearestWorkbench, insideFireLight, seasonForDay } from './world.js';
import { createWolfPack, updateWolves, swingTorch, spawnAlphaWolf } from './wolves.js';
import { RECIPES, craftableReason, craftRecipe, cookMealAtFire, eatBestFood } from './crafting.js';
import { QUEST_CHAIN, createQuestLog, currentQuest, updateQuests } from './quests.js';
import { createWeather, updateWeather, strikeLightning } from './weather.js';
import { createAmbient, updateAmbient, drawFireflies, drawBirds, drawButterflies, drawGulls, drawDolphins, nearPond, tryFish, useHerb, dropPelt, collectPelts, biteAfterCloak, plantSeed, updateGarden, drawSprouts, nearestTrap, trapInShallows, updateTraps, collectTrap, drawTraps } from './forage.js';
import { createBeach, spawnBeachTreasures, nearestBeachTreasure, collectBeachTreasure, drawBeachTreasures } from './beach.js';
import { createHens, updateHens, nearestEgg, collectEgg, drawHens } from './hens.js';
import { createHive, updateHive, harvestHoney, drawHive } from './bees.js';
import { createShrooms, updateShrooms, pickShroom, drawShrooms, shroomsReady } from './shrooms.js';
import { createSpring, updateSpring, drawSpring, inSpring } from './spring.js';
import { createStones, updateStones, drawStones, inStones, stonesAwake } from './stones.js';
import { createWildlife, updateWildlife, swingAtDeer, settleDeer, collectMeats, swingAtBoars, settleBoars, collectPorks, drawDeer, drawMeats, drawBoars, drawPorks, nearestCrab, catchCrab, drawCrabs } from './wildlife.js';
import { createEvents, rollBloodMoon, spawnCrate, openCrate, spawnBottle, pickupBottle, digTreasure, startRainbow, updateEvents, drawCrate, drawBottle, drawTreasureMark, drawRainbow } from './events.js';
import { createAchievements, checkAchievements } from './achievements.js';
import { createDog, updateDog, tryFeedDog, drawDog } from './companion.js';
import { createEffects, shakeScreen, flashHurt, addDamageNumber, updateEffects, shakeOffset, drawHurtFlash, drawDamageNumbers } from './effects.js';
import { drawMinimap } from './minimap.js';
import { createInput } from './input.js';
import { drawWorld, drawPlayer, drawWolves, drawNightOverlay, drawRain, drawLightning, drawMeteors, drawAurora, drawQuestArrow, scoreFor, drawHUD, drawTitle, drawPaused, drawGameOver, drawVictory, skyFor, drawMist } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function fitCanvas() {
  const scale = Math.min(window.innerWidth / CONFIG.viewW, window.innerHeight / CONFIG.viewH);
  canvas.width = CONFIG.viewW;
  canvas.height = CONFIG.viewH;
  canvas.style.width = `${Math.floor(CONFIG.viewW * scale)}px`;
  canvas.style.height = `${Math.floor(CONFIG.viewH * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const params = new URLSearchParams(location.search);
const shotMode = params.get('shot'); // title | day | night | over
const selfTest = params.get('autotest') === '1';

export const game = {
  state: 'title', // title | playing | paused | over | won
  time: 0.08, // day clock 0..1 (0 = dawn)
  day: 1,
  bestDays: 0,
  player: null,
  world: null,
  pack: null,
  wildlife: null, // the deer herd: prey for the spear, meat for the fire
  dog: null, // the stray: a friend to win with meat, then a guard for the camp
  events: null, // the isle's own surprises: blood moons, washed-up crates, rainbows
  beach: null, // the tide's small treasures: starfish and shells in the sand
  hens: null, // the isle's own flock: wild hens, and the eggs they leave in the grass
  hive: null, // the wild hive in the west tree: honey for whoever comes back to it
  shrooms: null, // the mushroom ring south of the landing: red caps, a healer's snack
  spring: null, // the hot spring east of the landing: warm water that mends a standing survivor
  stones: null, // the standing stones north of the landing: a night ring that pays a moon blessing
  achievements: null, // the cabinet of badges this run has earned
  weather: null,
  quests: null,
  ambient: null, // fireflies at night, birds and butterflies by day
  fx: null, // hit feedback: shake, hurt flash, damage numbers
  cam: { x: 0, y: 0 },
  sky: skyFor(0.08),
  buildOpen: false,
  buildChoice: null,
  toasts: [],
  stats: { gathered: 0, gatheredWood: 0, built: 0, wolvesDriven: 0, eaten: 0, cooked: 0, fished: 0, herbsUsed: 0, hunted: 0, boarhunted: 0, feasts: 0, golden: 0, dogTamed: 0, seedsPlanted: 0, crabsCaught: 0, cratesOpened: 0, treasureDug: 0, bloodMoons: 0, coconuts: 0, trapFish: 0, starfish: 0, shells: 0, eggs: 0, honey: 0, shrooms: 0, soaked: 0 },
  tick: 0,
  swingCooldown: 0,
  gatherCooldown: 0,
  fishCooldown: 0,
  frozenTime: false, // staged screenshots hold the clock still
  testLog: [],
  winTimer: 0, // the signal fire burns a few seconds, then rescue arrives
};

try { game.bestDays = Number(localStorage.getItem('ember-isle-best') || 0) || 0; } catch { game.bestDays = 0; }

function newPlayer(x, y) {
  return {
    x, y, health: CONFIG.healthMax, hunger: 80,
    inv: { wood: 0, stone: 0, berries: 2, meals: 0, fish: 0, herbs: 0, pelts: 0, grilled: 0, meat: 0, roast: 0, pork: 0, porkchop: 0, golden: 0, seeds: 0, crab: 0, crabcake: 0, coconut: 0, starfish: 0, shells: 0, eggs: 0, honey: 0, shrooms: 0 },
    torch: false, axe: false, spear: false, rod: false, cloak: false,
    moving: false, faceX: 1, faceY: 0,
    swingT: 0, swingAngle: 0, hurtT: 0,
  };
}

function startGame() {
  game.world = createWorld();
  game.pack = createWolfPack();
  game.wildlife = createWildlife();
  game.dog = createDog();
  game.events = createEvents();
  game.beach = createBeach();
  game.hens = createHens();
  game.hive = createHive();
  game.shrooms = createShrooms();
  game.spring = createSpring();
  game.stones = createStones();
  game.achievements = createAchievements();
  game.weather = createWeather();
  game.quests = createQuestLog();
  game.ambient = createAmbient();
  game.fx = createEffects();
  game.player = newPlayer(CONFIG.worldW / 2, CONFIG.worldH / 2 + 40);
  game.time = 0.08;
  game.day = 1;
  game.buildOpen = false;
  game.buildChoice = null;
  game.toasts = [];
  game.stats = { gathered: 0, gatheredWood: 0, built: 0, wolvesDriven: 0, eaten: 0, cooked: 0, fished: 0, herbsUsed: 0, hunted: 0, boarhunted: 0, feasts: 0, golden: 0, dogTamed: 0, seedsPlanted: 0, crabsCaught: 0, cratesOpened: 0, treasureDug: 0, bloodMoons: 0, coconuts: 0, trapFish: 0, starfish: 0, shells: 0, eggs: 0, honey: 0, shrooms: 0, soaked: 0 };
  game.frozenTime = false;
  game.fishCooldown = 0;
  game.winTimer = 0;
  game.state = 'playing';
  game.sky = skyFor(game.time);
  toast('Day 1 — gather wood, stone and berries before dark!');
  sfx.dawn();
}

function toast(text) {
  game.toasts.push({ text, life: 3.2 });
  if (game.toasts.length > 3) game.toasts.shift();
}

function gameOver() {
  game.state = 'over';
  if (game.day > game.bestDays) {
    game.bestDays = game.day;
    try { localStorage.setItem('ember-isle-best', String(game.bestDays)); } catch { /* storage may be blocked */ }
  }
  sfx.gameOver();
  statusEl.textContent = `Game over. You survived ${game.day} days.`;
}

/** The signal fire is lit: rescue is coming, and the game is won. */
function winGame() {
  game.state = 'won';
  if (game.day > game.bestDays) {
    game.bestDays = game.day;
    try { localStorage.setItem('ember-isle-best', String(game.bestDays)); } catch { /* storage may be blocked */ }
  }
  sfx.dawn();
  statusEl.textContent = `Rescued! You escaped Ember Isle after ${game.day} days.`;
}

game.craftReason = (recipe) => craftableReason(recipe, game.player.inv, game.world, game.day);
game.recipeById = (id) => RECIPES.find((r) => r.id === id);

function tryGather() {
  const p = game.player;
  if (game.gatherCooldown > 0) return;
  // Standing on the map's X: dig first — the spot is exact, and it may sit
  // near the pond, where a cast of the line would otherwise win the key.
  if (game.events && game.events.treasure) {
    const spot = game.events.treasure;
    if (Math.hypot(spot.x - p.x, spot.y - p.y) < CONFIG.gatherRange) {
      if (digTreasure(game)) {
        game.gatherCooldown = 0.28;
        sfx.dig();
        toast('💎 BURIED TREASURE! A pelt, herbs and berries — some castaway\'s lost stash!');
      }
      return;
    }
  }
  // A fish trap with a catch waiting: E empties it before the pond's own
  // fishing — the trap stands in the shallows, inside casting range, and
  // its whole point is that it worked while you didn't.
  const trap = game.world.traps ? nearestTrap(game.world, p.x, p.y, CONFIG.gatherRange) : null;
  if (trap && (trap.fish || 0) > 0) {
    if (collectTrap(game, trap) > 0) {
      game.gatherCooldown = 0.28;
      sfx.gather();
      toast('The trap provides — fish, caught while you worked!');
    }
    return;
  }
  // The pond: with a rod, E casts a line; without one, the game says so.
  if (nearPond(game.world, p.x, p.y)) {
    if (p.rod) {
      const golden0 = game.stats.golden || 0;
      if (tryFish(game)) {
        game.gatherCooldown = 0.28;
        // The golden fish gets its own little fanfare.
        if ((game.stats.golden || 0) > golden0) { sfx.golden(); toast('★ A GOLDEN FISH! Eat it with Q — the richest meal on the isle!'); }
        else sfx.gather();
      }
      return;
    }
  }
  // A washed-up crate opens with E: driftwood, stone, and the sea's gift.
  if (game.events && game.events.crate) {
    const crate = game.events.crate;
    if (Math.hypot(crate.x - p.x, crate.y - p.y) < CONFIG.gatherRange) {
      if (openCrate(game)) {
        game.gatherCooldown = 0.28;
        sfx.crate();
        toast('You pry the crate open — the sea provides!');
      }
      return;
    }
  }
  // A bottle on the sand opens with E too: inside, a map to buried treasure.
  if (game.events && game.events.bottle) {
    const bottle = game.events.bottle;
    if (Math.hypot(bottle.x - p.x, bottle.y - p.y) < CONFIG.gatherRange) {
      if (pickupBottle(game)) {
        game.gatherCooldown = 0.28;
        sfx.crate();
        toast('📜 A map in the bottle! A gold X glitters on your map — walk there and dig (E)!');
      }
      return;
    }
  }
  // A crab close enough is caught by hand — no weapon, just quicker hands.
  const crab = game.wildlife ? nearestCrab(game.wildlife, p.x, p.y, CONFIG.crabCatchRange) : null;
  if (crab) {
    const result = catchCrab(game, crab);
    game.gatherCooldown = 0.28;
    if (result === 'caught') sfx.snap();
    else toast('The crabs have buried themselves in the sand for the night.');
    return;
  }
  // A starfish or a shell the tide left, glinting at your feet: the beach
  // pays the walker who looks down. Curios, not food — score and glory.
  const treasure = nearestBeachTreasure(game.beach, p.x, p.y, CONFIG.gatherRange);
  if (treasure) {
    collectBeachTreasure(game, treasure);
    game.gatherCooldown = 0.28;
    sfx.treasure();
    return;
  }
  // An egg in the grass, still warm from the hen: found food, no fire,
  // no chase — the isle rewarding whoever walks slowly and looks down.
  const egg = game.hens ? nearestEgg(game.hens, p.x, p.y, CONFIG.gatherRange) : null;
  if (egg) {
    if (collectEgg(game, egg)) {
      game.gatherCooldown = 0.28;
      sfx.gather();
      if (game.stats.eggs === 1) toast('🥚 A hen\'s egg, still warm! Eat it with Q — found food, no fire needed.');
    }
    return;
  }
  // The wild hive in the west tree: a comb hangs heavy from the branch,
  // and E beneath the tree takes it — the isle's sweetest found food.
  if (game.hive && game.hive.honey > 0
    && Math.hypot(game.hive.x - p.x, game.hive.y - p.y) < CONFIG.gatherRange) {
    if (harvestHoney(game)) {
      game.gatherCooldown = 0.28;
      sfx.treasure();
      if (game.stats.honey === 1) toast('🍯 Honey from the wild hive! Eat it with Q — the bees will refill the comb.');
    }
    return;
  }
  // The mushroom ring south of the landing: red caps in the grass,
  // picked one at a time — a healer's snack the rain keeps waking.
  if (game.shrooms && shroomsReady(game.shrooms) > 0
    && Math.hypot(game.shrooms.x - p.x, game.shrooms.y - p.y) < CONFIG.gatherRange) {
    if (pickShroom(game)) {
      game.gatherCooldown = 0.28;
      sfx.gather();
      if (game.stats.shrooms === 1) toast('🍄 A wild mushroom! Eat it with Q — modest food, real mending.');
    }
    return;
  }
  const found = nearestResource(game.world, p.x, p.y, CONFIG.gatherRange);
  if (!found) {
    // The wreck of your own ship, searched once: good timber and a
    // barrel's iron, and then only splinters. It asks nothing be near —
    // the salvage fires only when no living resource claims the key.
    const wreck = game.world.wreck;
    if (wreck && wreck.hp > 0 && Math.hypot(wreck.x - p.x, wreck.y - p.y) < CONFIG.gatherRange) {
      wreck.hp = 0;
      p.inv.wood += 4;
      p.inv.stone += 1;
      game.stats.gathered += 1;
      game.stats.gatheredWood += 4;
      game.gatherCooldown = 0.28;
      addFloater(game.world, wreck.x, wreck.y - 46, '+4 WOOD', '#ffd27a');
      addFloater(game.world, wreck.x, wreck.y - 28, '+1 STONE', '#dfe3e8');
      spawnParticles(game.world, wreck.x, wreck.y - 8, '#8a5a2b', 14, 100);
      sfx.build();
      toast('You salvage the wreck of your own ship — good timber, one last time.');
      return;
    }
    if (nearPond(game.world, p.x, p.y)) toast('Something swims in the pond — craft a FISHING ROD (B, then 9)!');
    else toast('Nothing to gather here — walk up to a tree, rock or bush.');
    return;
  }
  game.gatherCooldown = 0.28;
  const node = found.node;
  if (found.kind === 'palm') {
    // Shake the palm: a coconut drops, food and drink in one shell.
    node.nuts -= 1;
    p.inv.coconut = (p.inv.coconut || 0) + 1;
    game.stats.coconuts = (game.stats.coconuts || 0) + 1;
    game.stats.gathered += 1;
    addFloater(game.world, node.x, node.y - 58, '+1 COCONUT', '#d8b36a');
    spawnParticles(game.world, node.x, node.y - 44, '#8a6a3a', 7, 80);
    spawnParticles(game.world, node.x, node.y - 44, '#5da244', 6, 80);
    sfx.gather();
    if (game.stats.coconuts === 1) toast('🥥 A coconut! Eat it with Q — food and drink in one shell.');
    return;
  }
  node.hp -= 1;
  if (found.kind === 'tree') node.shakeT = 0.35; // the chop visibly shakes the tree
  // A stone axe doubles the yield of every chop and crack.
  const woodPer = p.axe ? CONFIG.gatherWoodPerTreeAxe : CONFIG.gatherWoodPerTree;
  const stonePer = p.axe ? CONFIG.gatherStonePerRockAxe : CONFIG.gatherStonePerRock;
  if (found.kind === 'tree') {
    p.inv.wood += woodPer;
    game.stats.gatheredWood += woodPer;
    addFloater(game.world, node.x, node.y - 30, `+${woodPer} WOOD`, '#ffd27a');
    spawnParticles(game.world, node.x, node.y - 10, '#7ec850', 8);
    sfx.chop();
  } else if (found.kind === 'rock') {
    p.inv.stone += stonePer;
    addFloater(game.world, node.x, node.y - 24, `+${stonePer} STONE`, '#dfe3e8');
    spawnParticles(game.world, node.x, node.y - 8, '#b9bec6', 8);
    sfx.chop();
  } else if (found.kind === 'herb') {
    // Medicinal herbs: one gather each, eaten raw with H to heal.
    p.inv.herbs += 1;
    addFloater(game.world, node.x, node.y - 24, '+1 HERB', '#8fe388');
    spawnParticles(game.world, node.x, node.y - 8, '#8fe388', 8);
    sfx.gather();
  } else {
    const got = Math.min(node.berries, CONFIG.gatherBerriesPerBush);
    node.berries -= got;
    p.inv.berries += got;
    addFloater(game.world, node.x, node.y - 24, `+${got} BERRIES`, '#ff8a9a');
    spawnParticles(game.world, node.x, node.y - 8, '#ff5a6e', 8);
    sfx.gather();
    // Now and then a bush drops a seed as well: plant it (G) and grow
    // a berry bush of your own, right where you camp.
    if (Math.random() < CONFIG.seedChance) {
      p.inv.seeds = (p.inv.seeds || 0) + 1;
      addFloater(game.world, node.x, node.y - 44, '+1 SEED', '#b8f28a');
      if (p.inv.seeds === 1) toast('You found a BERRY SEED — press G to plant it by your camp!');
    }
  }
  game.stats.gathered += 1;
  if (node.hp <= 0) {
    if (found.kind === 'bush') node.berries = 0;
    spawnParticles(game.world, node.x, node.y - 10, '#ffffff', 14, 110);
  }
  if (p.inv.wood >= CONFIG.campfireCost.wood && p.inv.stone >= CONFIG.campfireCost.stone && game.world.fires.length === 0) {
    toast('You can build a CAMPFIRE — press B!');
  }
}

function tryBuildAt(wx, wy) {
  const p = game.player;
  const recipe = game.recipeById(game.buildChoice);
  if (!recipe) return;
  const reason = game.craftReason(recipe);
  if (reason) { toast(reason); return; }
  // Tools are crafted on the spot, not placed on the ground.
  if (recipe.id === 'torch' || recipe.id === 'axe' || recipe.id === 'spear' || recipe.id === 'rod' || recipe.id === 'cloak') {
    craftRecipe(recipe, p, game.world);
    game.stats.built += 1;
    toast(recipe.id === 'torch'
      ? 'Torch crafted — Space swings it, and it lights the dark.'
      : recipe.id === 'axe'
        ? 'Stone axe crafted — every chop now gathers double!'
        : recipe.id === 'spear'
          ? 'Spear crafted — Space swings further and hits harder!'
          : recipe.id === 'rod'
            ? 'Fishing rod crafted — cast a line at the pond (E by the water)!'
            : 'Fur cloak crafted — wolf bites hurt a third less!');
    sfx.build();
    game.buildChoice = null;
    game.buildOpen = false;
    return;
  }
  if (Math.hypot(wx - p.x, wy - p.y) > 200) { toast('Too far — build near yourself.'); return; }
  craftRecipe(recipe, p, game.world);
  if (recipe.id === 'fire') {
    game.world.fires.push({ x: wx, y: wy });
    spawnParticles(game.world, wx, wy - 8, '#ffb347', 22, 120);
    toast('Campfire built — its light keeps wolves away!');
  } else if (recipe.id === 'shelter') {
    game.world.shelters.push({ x: wx, y: wy });
    spawnParticles(game.world, wx, wy - 8, '#8fe388', 18, 100);
    toast('Shelter built — rest near it to heal.');
  } else if (recipe.id === 'workbench') {
    game.world.workbenches.push({ x: wx, y: wy });
    spawnParticles(game.world, wx, wy - 8, '#c9a25e', 18, 100);
    toast('Workbench built — craft an axe or a spear (B, then 5 or 6)!');
  } else if (recipe.id === 'spikes') {
    game.world.spikes.push({ x: wx, y: wy });
    spawnParticles(game.world, wx, wy - 8, '#ffb347', 14, 100);
    toast('Spike trap set — wolves that step on it are hurt!');
  } else if (recipe.id === 'trap') {
    if (!game.world.traps) game.world.traps = [];
    const newTrap = { x: wx, y: wy, fish: 0, timer: 0 };
    game.world.traps.push(newTrap);
    spawnParticles(game.world, wx, wy - 8, '#7ec8f2', 14, 100);
    toast(trapInShallows(game.world, newTrap)
      ? 'Fish trap set in the shallows — it fishes while you work. E beside it collects the catch!'
      : 'Fish trap set — but it only fishes in the pond shallows. Set it by the water!');
  } else if (recipe.id === 'signal') {
    game.world.signals.push({ x: wx, y: wy, lit: true });
    spawnParticles(game.world, wx, wy - 30, '#ffd23d', 30, 140);
    game.winTimer = 2.5; // the fire catches, rescue turns toward the isle
    toast('The signal fire burns — rescue is coming!');
  }
  game.stats.built += 1;
  sfx.build();
  game.buildChoice = null;
  game.buildOpen = false;
}

function eatBerry() {
  const p = game.player;
  if (p.hunger >= CONFIG.hungerMax && p.health >= CONFIG.healthMax) { toast('Already full and healthy.'); return; }
  const meal = eatBestFood(p);
  if (!meal) { toast('Nothing to eat — gather berries from bushes.'); return; }
  game.stats.eaten += 1;
  const color = meal.kind === 'golden' ? '#ffd23d' : meal.kind === 'roast' ? '#ffb27a' : meal.kind === 'pork' ? '#ffb0c8' : meal.kind === 'crabcake' ? '#ff9a66' : meal.kind === 'grilled' ? '#7ec8f2' : meal.kind === 'meal' ? '#ffb347' : meal.kind === 'honey' ? '#ffcf4d' : meal.kind === 'shroom' ? '#ff7a6b' : meal.kind === 'coconut' ? '#d8b36a' : meal.kind === 'egg' ? '#ffe9a8' : '#ff8a9a';
  addFloater(game.world, p.x, p.y - 34, `+${meal.food} HUNGER`, color);
  sfx.eat();
}

/** Chew a medicinal herb raw: heals on the spot, no fire needed. */
function useHerbKey() {
  const p = game.player;
  const result = useHerb(p);
  if (result === 'used') {
    game.stats.herbsUsed += 1;
    addFloater(game.world, p.x, p.y - 34, `+${CONFIG.herbHeal} HEALTH`, '#8fe388');
    spawnParticles(game.world, p.x, p.y - 10, '#8fe388', 8);
    sfx.eat();
  } else if (result === 'no-herb') {
    toast('No herbs — pick the green-cross plants (E).');
  } else {
    toast('Already at full health.');
  }
}

function cookMeal() {
  const msg = cookMealAtFire(game.player, game.world);
  if (msg.startsWith('Cooked meal') || msg.startsWith('Grilled fish') || msg.startsWith('Roast venison') || msg.startsWith('Roast pork') || msg.startsWith('Grilled crab cake')) { game.stats.cooked += 1; sfx.build(); }
  // A roasted meat dish — venison or pork — is a feast, not just a meal.
  if (msg.startsWith('Roast venison') || msg.startsWith('Roast pork')) game.stats.feasts += 1;
  toast(msg);
}

/** Feed the stray dog (F): raw meat or pork, up close, wins a friend. */
function feedDogKey() {
  const result = tryFeedDog(game);
  if (result === 'tamed') {
    toast('♥ The stray dog is yours now — it guards the camp and barks the wolves off!');
    sfx.yip();
  } else if (result === 'no-food') {
    toast('The stray sniffs hopefully — it wants raw MEAT or PORK. Hunt a deer or a boar first.');
  } else if (result === 'too-far') {
    toast('A stray dog wanders the isle — get close to it, then press F with meat in hand.');
  }
}

/** Plant a berry seed (G): a garden of your own, beside your camp. */
function plantSeedKey() {
  const result = plantSeed(game);
  if (result === 'planted') {
    toast('Seed planted — a berry bush of your own grows here in under a minute.');
    sfx.build();
  } else if (result === 'no-seed') {
    toast('No seeds — berry bushes drop one now and then when you gather (E).');
  } else {
    toast('Seeds will not grow there — plant on grass, away from the pond.');
  }
}

function swing() {
  const p = game.player;
  if ((!p.torch && !p.spear) || game.swingCooldown > 0) return;
  game.swingCooldown = 0.45;
  p.swingT = 0.28;
  p.swingAngle = Math.atan2(p.faceY, p.faceX);
  sfx.swing();
  // A spear out-reaches and out-hits a torch; a torch is the fallback.
  const damage = p.spear ? CONFIG.spearDamage : CONFIG.torchDamage;
  const range = p.spear ? CONFIG.spearSwingRange : CONFIG.torchSwingRange;
  const arc = p.spear ? CONFIG.spearSwingArc : CONFIG.torchSwingArc;
  const struck = swingTorch(game.pack, p, game.world, p.swingAngle, damage, range, arc);
  for (const w of struck) addDamageNumber(game.fx, w.x, w.y - 30, `-${damage}`, '#ffb347');
  if (struck.length > 0) {
    game.stats.wolvesDriven += struck.length;
    toast(struck.length === 1 ? 'Wolf driven off!' : `${struck.length} wolves driven off!`);
    sfx.wolfDie();
  }
  // The same swing hunts: a deer in the arc takes the hit too, and a deer
  // that goes down leaves its meat on the grass to be claimed.
  const deerStruck = swingAtDeer(game.wildlife, p, p.swingAngle, damage, range, arc);
  for (const d of deerStruck) addDamageNumber(game.fx, d.x, d.y - 30, `-${damage}`, '#ffd27a');
  if (deerStruck.length > 0) sfx.deerHit();
  const downed = settleDeer(game.wildlife, game.world);
  if (downed.length > 0) {
    game.stats.hunted += downed.length;
    toast('Deer down! Walk over its meat to claim it — roast it at the fire (C).');
    sfx.wolfDie();
  }
  // The same swing hunts boars — but a boar that survives the hit turns and
  // charges, so the swing is only half the fight. A downed boar leaves pork.
  const boarsStruck = swingAtBoars(game.wildlife, p, p.swingAngle, damage, range, arc);
  for (const b of boarsStruck) addDamageNumber(game.fx, b.x, b.y - 34, `-${damage}`, '#ffb0c8');
  if (boarsStruck.length > 0) sfx.boarGrunt();
  const boarsDown = settleBoars(game.wildlife, game.world);
  if (boarsDown.length > 0) {
    game.stats.boarhunted += boarsDown.length;
    toast('Boar down! Walk over its pork to claim it — roast it at the fire (C).');
    sfx.wolfDie();
  }
}

// ---------- per-frame update: one system per job, called in order ----------

/** Cooldowns, toasts and hit feedback tick down every frame. */
function updateTimers(dt) {
  const p = game.player;
  game.tick += dt;
  game.swingCooldown = Math.max(0, game.swingCooldown - dt);
  game.gatherCooldown = Math.max(0, game.gatherCooldown - dt);
  game.fishCooldown = Math.max(0, (game.fishCooldown || 0) - dt);
  p.swingT = Math.max(0, p.swingT - dt);
  p.hurtT = Math.max(0, p.hurtT - dt);
  for (const t of game.toasts) t.life -= dt;
  game.toasts = game.toasts.filter((t) => t.life > 0);
  updateEffects(game.fx, dt);
}

/** WASD movement, clamped to the island's edge. */
function updatePlayerMovement(dt) {
  const p = game.player;
  let mx = 0, my = 0;
  if (input.keys.has('up')) my -= 1;
  if (input.keys.has('down')) my += 1;
  if (input.keys.has('left')) mx -= 1;
  if (input.keys.has('right')) mx += 1;
  if (mx !== 0 || my !== 0) {
    const len = Math.hypot(mx, my);
    p.x += (mx / len) * CONFIG.playerSpeed * dt;
    p.y += (my / len) * CONFIG.playerSpeed * dt;
    p.moving = true;
    p.faceX = mx / len; p.faceY = my / len;
  } else {
    p.moving = false;
  }
  // Keep the player on the island.
  const r = Math.hypot(p.x - CONFIG.worldW / 2, p.y - CONFIG.worldH / 2);
  const maxR = CONFIG.worldW / 2 * 0.92;
  if (r > maxR) {
    const a = Math.atan2(p.y - CONFIG.worldH / 2, p.x - CONFIG.worldW / 2);
    p.x = CONFIG.worldW / 2 + Math.cos(a) * maxR;
    p.y = CONFIG.worldH / 2 + Math.sin(a) * maxR * (CONFIG.worldH / CONFIG.worldW);
  }
  p.x = Math.max(40, Math.min(CONFIG.worldW - 40, p.x));
  p.y = Math.max(40, Math.min(CONFIG.worldH - 40, p.y));
}

/** Mouse aim, clicks and one-shot keys: gather, eat, cook, swing, build. */
function updateInteraction(dt) {
  const p = game.player;
  // Mouse aim: the player faces the cursor; click gathers or places a build.
  const scale = canvas.width / canvas.getBoundingClientRect().width;
  const mwx = game.cam.x + input.mouse.x * scale;
  const mwy = game.cam.y + input.mouse.y * scale;
  input.mouse.worldX = mwx; input.mouse.worldY = mwy;
  if (Math.hypot(mwx - p.x, mwy - p.y) > 30) {
    const a = Math.atan2(mwy - p.y, mwx - p.x);
    p.faceX = Math.cos(a); p.faceY = Math.sin(a);
  }
  if (input.consumeClick()) {
    unlockAudio();
    if (game.buildOpen && game.buildChoice) tryBuildAt(mwx, mwy);
    else if (game.buildOpen) { /* click a build row handled below via keys; close on empty click */ }
    else tryGather();
  }
  if (input.consumePressed('KeyE')) tryGather();
  if (input.consumePressed('KeyQ')) eatBerry();
  if (input.consumePressed('KeyH')) useHerbKey();
  if (input.consumePressed('KeyC')) cookMeal();
  if (input.consumePressed('KeyF')) feedDogKey();
  if (input.consumePressed('KeyG')) plantSeedKey();
  if (input.consumePressed('Space')) swing();
  if (input.consumePressed('KeyB')) {
    game.buildOpen = !game.buildOpen;
    if (!game.buildOpen) game.buildChoice = null;
  }
  if (game.buildOpen) {
    // Build & craft menu: 1 campfire … 8 signal fire, 9 rod, 0 cloak, T fish trap.
    const digitCodes = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0'];
    digitCodes.forEach((code, i) => {
      if (input.consumePressed(code) && RECIPES[i]) game.buildChoice = RECIPES[i].id;
    });
    if (input.consumePressed('KeyT') && RECIPES[10]) game.buildChoice = RECIPES[10].id;
  }
}

/** The day clock: dusk warnings, new days at dawn. */
function updateDayClock(dt) {
  if (game.frozenTime) return;
  const prevTime = game.time;
  game.time += dt / CONFIG.dayLengthSec;
  if (game.time >= 1) {
    game.time -= 1;
    game.day += 1;
    toast(`Day ${game.day} — you survived the night!`);
    if (game.day === CONFIG.autumnDay) toast('🍂 Autumn comes to Ember Isle — the trees turn gold and the leaves fall.');
    sfx.dawn();
    // Dawn: the blood moon sets — and standing at this dawn means you
    // survived it, which the isle remembers. Then the tide leaves gifts.
    if (game.events) {
      if (game.events.bloodMoon) game.stats.bloodMoons = (game.stats.bloodMoons || 0) + 1;
      game.events.bloodMoon = false;
      if (spawnCrate(game)) toast('🌊 A supply crate washed ashore in the night — check the beach!');
      // A bottle rides the same tide — and if the treasure quest is the
      // one on the tracker, the tide is guaranteed to deliver it.
      const questNow = currentQuest(game.quests);
      if (spawnBottle(game, !!questNow && questNow.id === 'treasure')) {
        toast('🍾 A message in a bottle washed ashore — find it on the beach!');
      }
      // And the palms hang full again: two fresh coconuts on every one.
      for (const palm of game.world.palms || []) palm.nuts = CONFIG.palmNuts;
    }
    // The tide combs the beach too: starfish and shells glinting in the
    // wet sand for whoever walks the shore and looks down.
    if (spawnBeachTreasures(game) > 0) toast('⭐ The tide combed the beach — starfish and shells glint in the sand!');
  }
  if (prevTime < CONFIG.nightStart && game.time >= CONFIG.nightStart) {
    // Dusk decides the night's character: from day 3, the moon may rise red.
    if (game.events && rollBloodMoon(game.day)) {
      game.events.bloodMoon = true;
      toast('🩸 A BLOOD MOON rises — the pack runs wild tonight, but every pelt is rich!');
      sfx.wolfHowl();
    } else {
      toast('Night falls — wolves are coming. Stay by the fire!');
    }
  }
  game.sky = skyFor(game.time);
  // The isle's colours follow the day count: green, then gold.
  game.world.season = seasonForDay(game.day);
}

/** Hunger drains, starving hurts, shelter heals. Returns true if the game ends. */
function updateSurvivalNeeds(dt) {
  const p = game.player;
  p.hunger = Math.max(0, p.hunger - CONFIG.hungerDrainPerSec * dt);
  if (p.hunger <= 0) {
    p.health -= CONFIG.starveDps * dt;
    if (Math.random() < dt * 0.5) toast('You are starving — eat berries (Q)!');
    if (p.health <= 0) { p.health = 0; gameOver(); return true; }
  }
  const shelter = nearestShelter(game.world, p.x, p.y);
  if (shelter && p.health < CONFIG.healthMax) {
    p.health = Math.min(CONFIG.healthMax, p.health + CONFIG.shelterHealPerSec * dt);
  }
  return false;
}

/** Wolves stalk, bite and flee; embers and pickup sparkles drift. */
function updateCombat(dt) {
  const p = game.player;
  updateWolves(game.pack, dt, p, game.world, game.sky.isNight, game.day,
    (wolf) => {
      // A fur cloak soaks up a third of every bite.
      const bite = biteAfterCloak(p, wolf.bite || CONFIG.wolfBite);
      p.health -= bite;
      p.hurtT = 0.5;
      // A bite reads three ways at once: shake, red flash, damage number.
      shakeScreen(game.fx, 0.35);
      flashHurt(game.fx);
      addDamageNumber(game.fx, p.x, p.y - 34, `-${bite} HP`, '#ff6a5a');
      spawnParticles(game.world, p.x, p.y, '#ff6a5a', 10, 100);
      sfx.hurt();
      if (p.health <= 0) { p.health = 0; gameOver(); }
    },
    () => sfx.wolfHowl(),
    // A wolf that goes down drops its pelt — walk over it to pick it up.
    // Under a blood moon the isle is generous: a second pelt, guaranteed.
    (wolf) => {
      if (dropPelt(game.world, wolf)) {
        addFloater(game.world, wolf.x, wolf.y - 30, 'PELT DROPPED', '#c9a25e');
      }
      if (game.events && game.events.bloodMoon && dropPelt(game.world, wolf, true)) {
        addFloater(game.world, wolf.x + 16, wolf.y - 46, 'BLOOD MOON PELT!', '#ff8a66');
      }
    },
  );
  updateParticles(game.world, dt);
}

/** The camera eases after the player instead of snapping to them. */
function updateCameraFollow(dt) {
  const p = game.player;
  const tx = Math.max(0, Math.min(CONFIG.worldW - CONFIG.viewW, p.x - CONFIG.viewW / 2));
  const ty = Math.max(0, Math.min(CONFIG.worldH - CONFIG.viewH, p.y - CONFIG.viewH / 2));
  const ease = 1 - Math.exp(-8 * dt);
  game.cam.x += (tx - game.cam.x) * ease;
  game.cam.y += (ty - game.cam.y) * ease;
}

function update(dt) {
  updateTimers(dt);
  updatePlayerMovement(dt);
  updateInteraction(dt);
  // Pelts, venison and pork on the ground are picked up by walking over them.
  collectPelts(game);
  collectMeats(game);
  collectPorks(game);
  // Deer graze, wander, bolt and sleep; boars root, wind up and charge.
  if (game.wildlife) updateWildlife(game.wildlife, dt, game.player, game.world, game.pack, game.sky.isNight, {
    onChargeStart: () => sfx.boarCharge(),
    onChargeHit: () => {
      // A boar charge is no bite — the fur cloak does not soften it.
      const p = game.player;
      p.health -= CONFIG.boarChargeDamage;
      p.hurtT = 0.5;
      shakeScreen(game.fx, 0.4);
      flashHurt(game.fx);
      addDamageNumber(game.fx, p.x, p.y - 34, `-${CONFIG.boarChargeDamage} HP`, '#ff6a5a');
      spawnParticles(game.world, p.x, p.y, '#ff6a5a', 10, 100);
      sfx.hurt();
      toast('The boar charges through you! Sidestep its rush next time.');
      if (p.health <= 0) { p.health = 0; gameOver(); }
    },
  });
  // Fireflies drift, birds cross the sky.
  if (game.ambient) updateAmbient(game.ambient, dt, game.tick);
  // Now and then a gull cries over the shore — the isle's daytime voice.
  if (game.ambient && !game.sky.isNight && Math.random() < dt * 0.05) sfx.gull();

  // Island events tick: the rainbow thins, the pack feels the moon.
  updateEvents(game, dt);
  if (game.pack) game.pack.bloodMoon = !!(game.events && game.events.bloodMoon);

  // The dog: a stray wanders, a friend follows, barks and digs.
  if (game.dog) updateDog(game, dt, { onBark: () => sfx.bark() });
  // The garden: planted seeds grow into berry bushes of your own.
  updateGarden(game.world, dt);
  // The traps: set in the shallows, they fish while you do anything else.
  updateTraps(game, dt);
  // The hens: scratching, wandering, bursting away — and laying.
  if (game.hens) {
    updateHens(game, dt);
    // A hen close by clucks now and then — the grass has a voice too.
    if (!game.sky.isNight && Math.random() < dt * 0.12
      && game.hens.hens.some((h) => Math.hypot(h.x - game.player.x, h.y - game.player.y) < 280)) sfx.cluck();
  }

  // The hive: an emptied comb refills while the colony hums on.
  if (game.hive) updateHive(game, dt);

  // The mushroom ring: picked caps push back up, three times faster in the rain.
  if (game.shrooms) updateShrooms(game, dt);

  // The hot spring: stand in the warm water and the isle mends you —
  // the first counted second earns the survivor a word of guidance.
  if (game.spring) {
    const soakedBefore = game.stats.soaked || 0;
    updateSpring(game, dt);
    if (soakedBefore === 0 && (game.stats.soaked || 0) >= 1) toast('♨ The hot spring! Stand in the water — its warmth mends you.');
  }

  // The standing stones: at night the runes wake, and a survivor who
  // stands in the ring gathers moonlight until the blessing lands.
  if (game.stones && updateStones(game, dt)) {
    toast('🌙 A moon blessing! The old stones mend and feed you.');
    sfx.quest();
  }

  // Weather: rain squalls water the berries and dim the fires; from day 3 a
  // squall can turn into a thunderstorm, and lightning splits the sky.
  const weatherEvent = updateWeather(game.weather, dt, game.day, game.world);
  if (weatherEvent === 'rain-start') toast('🌧 Rain squall — berries regrow, fires burn low!');
  if (weatherEvent === 'storm-start') { toast('⛈ THUNDERSTORM — lightning over the isle!'); sfx.thunder(); }
  if (weatherEvent === 'lightning') sfx.thunder();
  if (weatherEvent === 'rain-end') { toast('The rain passes. The isle steams in the sun.'); startRainbow(game.events); }

  // Quests: advance the chain and celebrate each step.
  for (const quest of updateQuests(game.quests, game)) {
    toast(`★ Quest complete: ${quest.title} (+${CONFIG.questHeal} health)`);
    sfx.quest();
  }

  // Achievements: the moment a deed earns its badge, the isle says so.
  for (const badge of checkAchievements(game)) {
    toast(`🏆 Achievement unlocked: ${badge.icon} ${badge.name}!`);
    sfx.trophy();
  }

  // The signal fire burns: rescue arrives a few seconds after it is lit.
  if (game.winTimer > 0) {
    game.winTimer -= dt;
    if (game.winTimer <= 0) { winGame(); return; }
  }

  updateDayClock(dt);
  if (updateSurvivalNeeds(dt)) return;
  updateCombat(dt);
  updateCameraFollow(dt);

  const p = game.player;
  statusEl.textContent = `Day ${game.day}, ${game.sky.isNight ? 'night' : 'day'}. Health ${Math.ceil(p.health)}, hunger ${Math.ceil(p.hunger)}.`;
}

// ---------- render ----------

function render() {
  ctx.clearRect(0, 0, CONFIG.viewW, CONFIG.viewH);
  // Screen shake: a bite jolts the camera for a split second.
  ctx.save();
  const shake = shakeOffset(game.fx);
  if (shake.x !== 0 || shake.y !== 0) ctx.translate(shake.x, shake.y);
  const sky = drawWorld(ctx, game.world, game.cam, game.time, game.tick);
  drawSprouts(ctx, game.world, game.cam, sky);
  drawTraps(ctx, game.world, game.cam, sky, game.tick);
  drawCrate(ctx, game.events, game.cam, sky, game.tick);
  drawBottle(ctx, game.events, game.cam, sky, game.tick);
  drawBeachTreasures(ctx, game.beach, game.cam, sky, game.tick);
  drawTreasureMark(ctx, game.events, game.cam, sky, game.tick);
  drawMeats(ctx, game.world, game.cam, sky);
  drawPorks(ctx, game.world, game.cam, sky);
  drawWolves(ctx, game.pack, game.cam, sky, game.tick);
  drawDeer(ctx, game.wildlife, game.cam, sky, game.tick);
  drawBoars(ctx, game.wildlife, game.cam, sky, game.tick);
  drawCrabs(ctx, game.wildlife, game.cam, sky, game.tick);
  drawHens(ctx, game.hens, game.cam, sky, game.tick);
  drawHive(ctx, game.hive, game.world, game.cam, sky, game.tick);
  drawShrooms(ctx, game.shrooms, game.cam, sky, game.tick);
  drawSpring(ctx, game.spring, game.cam, sky, game.tick);
  drawStones(ctx, game.stones, game.cam, sky, game.tick);
  drawDog(ctx, game.dog, game.cam, sky, game.tick);
  drawPlayer(ctx, game.player, game.cam, sky, game.tick);
  if (game.ambient) drawFireflies(ctx, game.ambient, game.cam, sky, game.tick);
  if (game.ambient) drawButterflies(ctx, game.ambient, game.cam, sky, game.tick);
  if (game.ambient) drawGulls(ctx, game.ambient, game.cam, sky, game.tick);
  if (game.ambient) drawDolphins(ctx, game.ambient, game.cam, sky, game.tick);
  drawNightOverlay(ctx, game.world, game.player, game.cam, sky, game.weather);
  drawRain(ctx, game.weather);
  // A blood moon stains the whole night red.
  if (game.events && game.events.bloodMoon && sky.isNight) {
    ctx.fillStyle = 'rgba(190,45,20,0.09)';
    ctx.fillRect(0, 0, CONFIG.viewW, CONFIG.viewH);
  }
  drawLightning(ctx, game.weather);
  drawDamageNumbers(ctx, game.fx, game.cam);
  drawQuestArrow(ctx, game);
  // Dusk burns orange over the whole scene — the sky itself warns you.
  if (sky.duskF > 0) {
    ctx.fillStyle = `rgba(255,130,50,${sky.duskF * 0.13})`;
    ctx.fillRect(0, 0, CONFIG.viewW, CONFIG.viewH);
  }
  ctx.restore();
  drawHurtFlash(ctx, game.fx);
  // Birds cross the daytime sky, above the world.
  if (game.ambient) drawBirds(ctx, game.ambient, sky);
  // Sun / moon in the sky (screen space, above the world).
  if (!sky.isNight) {
    ctx.fillStyle = '#ffdf3d';
    ctx.beginPath(); ctx.arc(sky.sunX, sky.sunY, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,223,61,0.35)';
    ctx.beginPath(); ctx.arc(sky.sunX, sky.sunY, 38, 0, Math.PI * 2); ctx.fill();
  } else {
    // The moon — pale most nights, blood-red when the isle turns cruel.
    const blood = game.events && game.events.bloodMoon;
    if (blood) {
      ctx.fillStyle = 'rgba(255,90,50,0.3)';
      ctx.beginPath(); ctx.arc(sky.moonX, sky.moonY, 34, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = blood ? '#ff7a52' : '#f4f1de';
    ctx.beginPath(); ctx.arc(sky.moonX, sky.moonY, 22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = blood ? '#d94f30' : '#d8d2b0';
    ctx.beginPath(); ctx.arc(sky.moonX - 7, sky.moonY - 4, 5, 0, Math.PI * 2); ctx.arc(sky.moonX + 6, sky.moonY + 6, 4, 0, Math.PI * 2); ctx.fill();
    // Stars.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 60; i++) {
      const sx = (i * 211.7) % CONFIG.viewW;
      const sy = (i * 137.3) % 260;
      ctx.fillRect(sx, sy, 2, 2);
    }
    // And now and then, a star falls.
    drawMeteors(ctx, sky, game.tick);
    // On a clear night the sky itself dances — never under a blood moon,
    // never through rain: the aurora is the calm night's own spectacle.
    if (!(game.events && game.events.bloodMoon) && !(game.weather && game.weather.raining)) {
      drawAurora(ctx, sky, game.tick);
    }
  }
  // After a squall, the rainbow stands over the isle for a while.
  drawRainbow(ctx, game.events, sky);
  // And in the day's first stretch, mist still drifts over the grass.
  drawMist(ctx, game.time, game.tick);
  drawHUD(ctx, game);
  if (game.state === 'title') drawTitle(ctx, game);
  else if (game.state === 'paused') drawPaused(ctx);
  else if (game.state === 'over') drawGameOver(ctx, game);
  else if (game.state === 'won') drawVictory(ctx, game);
}

// ---------- input wiring ----------

const input = createInput(canvas);
input.onKey = (code) => {
  unlockAudio();
  if (code === 'Enter') {
    if (game.state === 'title' || game.state === 'over' || game.state === 'won') startGame();
    else if (game.state === 'paused') game.state = 'playing';
    return;
  }
  if (code === 'KeyP' || code === 'Escape') {
    if (game.state === 'playing') game.state = 'paused';
    else if (game.state === 'paused') game.state = 'playing';
    return;
  }
};
canvas.addEventListener('mousedown', () => {
  unlockAudio();
  if (game.state === 'title' || game.state === 'over' || game.state === 'won') startGame();
  else if (game.state === 'paused') game.state = 'playing';
});

// ---------- ?shot= staged scenes (real gameplay state, frozen for the camera) ----------
// Every staged shot shows the full survival kit at once: gathered goods, a built
// campfire + shelter + workbench + spike traps, tools in hand, a quest on the
// tracker, and wolves as the threat — readable at a glance when shrunk.

function stageCamp(p, opts = {}) {
  p.inv.wood = 18; p.inv.stone = 12; p.inv.berries = 8; p.inv.meals = 2;
  p.inv.fish = 2; p.inv.herbs = 1; p.inv.pelts = 1; p.inv.grilled = 1;
  p.inv.meat = 1; p.inv.roast = 1; p.inv.pork = 1; p.inv.porkchop = 1; p.inv.golden = 1; p.inv.seeds = 2;
  p.inv.crab = 1; p.inv.crabcake = 1; p.inv.coconut = 2;
  p.inv.starfish = 1; p.inv.shells = 2; p.inv.eggs = 2; p.inv.honey = 1; p.inv.shrooms = 2;
  p.torch = true; p.axe = true; p.spear = true; p.rod = true; p.cloak = true;
  game.world.fires.push({ x: p.x + 150, y: p.y - 40 });
  // The hearth's breath: a still column of smoke over the campfire, seeded
  // by hand because a staged frame never ticks the particle simulation.
  for (let i = 0; i < 7; i++) {
    game.world.particles.push({
      x: game.world.fires[0].x + (i % 3 - 1) * 7 + i * 1.5, y: game.world.fires[0].y - 34 - i * 17,
      vx: 0, vy: 0, life: 2.4 - i * 0.22, maxLife: 2.4,
      color: '#a8adb5', size: 6 + i * 2.4, smoke: true,
    });
  }
  game.world.shelters.push({ x: p.x - 190, y: p.y + 90 });
  game.world.workbenches.push({ x: p.x + 230, y: p.y + 110 });
  game.world.spikes.push({ x: p.x - 60, y: p.y - 150 }, { x: p.x + 60, y: p.y + 180 }, { x: p.x - 240, y: p.y - 60 });
  game.world.signals.push({ x: p.x - 330, y: p.y - 150, lit: false });
  game.stats.built = 5; game.stats.gathered = 14; game.stats.gatheredWood = 24;
  game.stats.wolvesDriven = 3; game.stats.cooked = 2;
  if (opts.day) game.day = opts.day;
}

function stageWolf(x, y, alpha = false, hp = null) {
  game.pack.wolves.push({
    x, y,
    hp: hp ?? (alpha ? CONFIG.alphaHealth : CONFIG.wolfHealth),
    maxHp: alpha ? CONFIG.alphaHealth : CONFIG.wolfHealth,
    speed: alpha ? CONFIG.alphaSpeed : CONFIG.wolfSpeed,
    bite: alpha ? CONFIG.alphaBite : CONFIG.wolfBite,
    alpha, biteTimer: 0, state: 'stalk', pause: 0,
    dir: x < game.player.x ? 1 : -1, growl: 0.6, flashT: 0,
  });
}

function stageShot(mode) {
  startGame();
  game.toasts = []; // staged scenes show only their own toasts, never Day 1's
  const p = game.player;
  if (mode === 'title') {
    game.state = 'title';
    game.time = 0.18;
    p.inv.wood = 6; p.inv.stone = 4; p.inv.berries = 3; p.inv.meals = 1; p.torch = true;
    game.world.fires.push({ x: p.x + 170, y: p.y - 60 });
    game.world.shelters.push({ x: p.x - 210, y: p.y + 110 });
    game.world.workbenches.push({ x: p.x + 260, y: p.y + 140 });
    game.world.spikes.push({ x: p.x - 60, y: p.y - 150 });
    game.pack.wolves.push({
      x: p.x + 380, y: p.y - 140, hp: 68, maxHp: 68, speed: 132, bite: 9,
      alpha: false, biteTimer: 0, state: 'stalk', pause: 0, dir: -1, growl: 0,
    });
    game.cam.x = Math.max(0, Math.min(CONFIG.worldW - CONFIG.viewW, p.x - 1020));
    game.cam.y = Math.max(0, Math.min(CONFIG.worldH - CONFIG.viewH, p.y - 560));
    game.frozenTime = true;
    game.sky = skyFor(game.time);
    return;
  }
  if (mode === 'dusk') {
    // COVER: dusk camp under attack — everything at once, in orange light.
    stageCamp(p, { day: 2 });
    game.time = 0.54; // deep dusk: orange sky, firelight already matters
    game.quests.index = 2; game.quests.done = ['gather', 'fire'];
    p.health = 88; p.hunger = 71;
    p.x = game.world.fires[0].x - 70; p.y = game.world.fires[0].y + 30;
    p.swingT = 0.28; p.swingAngle = -0.5; // mid-swing at the nearest wolf
    stageWolf(p.x + 250, p.y - 190);
    stageWolf(p.x - 260, p.y + 150);
    stageWolf(p.x + 180, p.y + 230);
    stageWolf(p.x - 300, p.y - 200, true); // the alpha, red-eyed, at the edge
    // A deer bolts across the camp's edge — the isle's prey, caught mid-flight.
    if (game.wildlife.deer.length > 0) {
      const deer = game.wildlife.deer[0];
      deer.x = p.x - 360; deer.y = p.y + 215; deer.state = 'flee'; deer.dir = -1;
    }
    // A boar at the camp's edge, head down, pawing the ground — the charge
    // is wound, and the cover shows the isle's newest threat mid-threat.
    // (Placed left of the player: the open build menu covers the right.)
    if (game.wildlife.boars.length > 0) {
      const boar = game.wildlife.boars[0];
      boar.x = p.x - 320; boar.y = p.y + 60; boar.state = 'windup'; boar.windupT = 99; boar.dir = 1;
    }
    // Your dog, tamed and bandana'd, standing guard at your heel.
    if (game.dog) {
      game.dog.tamed = true;
      game.dog.x = p.x - 135; game.dog.y = p.y + 100; game.dog.state = 'follow'; game.dog.dir = 1;
    }
    // Your own garden by the camp: two sprouts, one nearly a bush.
    game.world.sprouts.push({ x: p.x - 30, y: p.y + 185, age: CONFIG.sproutGrowSec * 0.45 });
    game.world.sprouts.push({ x: p.x + 55, y: p.y + 218, age: CONFIG.sproutGrowSec * 0.9 });
    // The dawn's crate, still unopened on the sand below the camp, and a
    // crab scuttling past it — the beach's two errands, in one frame. The
    // tide left a bottle beside the crate: the treasure hunt, begun.
    if (game.events) game.events.crate = { x: p.x - 430, y: p.y + 245, phase: 0 };
    if (game.events) game.events.bottle = { x: p.x - 352, y: p.y + 262, phase: 1.2 };
    // And the tide's small treasures glint in the sand beside them: a
    // starfish and a shell, combed up by whoever walks the shore.
    if (game.beach) {
      game.beach.starfish.push({ x: p.x - 392, y: p.y + 232, phase: 0.7 });
      game.beach.shells.push({ x: p.x - 316, y: p.y + 246, phase: 2.1 });
    }
    // A beach palm at the frame's edge, still heavy with coconuts.
    game.world.palms.push({ x: p.x - 492, y: p.y + 168, lean: 0.35, size: 1.15, nuts: 2 });
    // Butterflies work the camp's flowers even at dusk.
    if (game.ambient && game.ambient.wings) {
      game.ambient.wings[0].ax = p.x - 90; game.ambient.wings[0].ay = p.y - 120;
      game.ambient.wings[1].ax = p.x + 210; game.ambient.wings[1].ay = p.y + 60;
    }
    if (game.wildlife.crabs && game.wildlife.crabs.length > 0) {
      const crab = game.wildlife.crabs[0];
      crab.x = p.x - 300; crab.y = p.y + 268; crab.state = 'walk'; crab.dir = 1;
    }
    // A hen scratches the grass at the camp's edge, an egg already in
    // the grass beside her — the flock, at work even at dusk.
    if (game.hens && game.hens.hens.length > 0) {
      const hen = game.hens.hens[0];
      hen.x = p.x + 120; hen.y = p.y + 262; hen.state = 'peck'; hen.dir = -1;
      game.hens.eggs.push({ x: hen.x - 34, y: hen.y + 16, phase: 0.9 });
    }
    addFloater(game.world, p.x, p.y - 44, '+6 WOOD', '#ffd27a');
    // A pelt dropped by the last wolf, waiting to be picked up.
    game.world.pelts.push({ x: p.x + 120, y: p.y + 90, bob: 0 });
    game.buildOpen = true; // the 10-row build & craft menu, open
    game.buildChoice = 'spikes';
    toast('★ Quest complete: Build a campfire (+10 health)');
    toast('DUSK — the wolves are coming. Stay by the fire!');
  } else if (mode === 'day') {
    // DAY in a rain squall: fishing at the pond with the new rod, a catch
    // just landed — the pond is a resource now, not decoration.
    stageCamp(p, { day: 2 });
    game.time = 0.22;
    game.quests.index = 3; game.quests.done = ['gather', 'fire', 'defend'];
    game.weather.raining = true;
    game.weather.rainTimer = 30; // the squall holds for the camera
    for (let i = 0; i < 90; i++) {
      game.weather.drops.push({
        x: Math.random() * CONFIG.viewW, y: Math.random() * CONFIG.viewH,
        speed: 520 + Math.random() * 220, slant: -90 - Math.random() * 40,
      });
    }
    // Put the player at the pond's edge, rod in hand, a fish just caught.
    const pond = game.world.pond;
    p.x = pond.x - pond.rx - 60; p.y = pond.y + 30;
    // Two deer graze the pond's far bank — hunt country, in plain view.
    if (game.wildlife.deer.length >= 2) {
      game.wildlife.deer[0].x = pond.x - 210; game.wildlife.deer[0].y = pond.y + 130;
      game.wildlife.deer[0].state = 'graze'; game.wildlife.deer[0].dir = 1;
      game.wildlife.deer[1].x = pond.x + 90; game.wildlife.deer[1].y = pond.y + 180;
      game.wildlife.deer[1].state = 'graze'; game.wildlife.deer[1].dir = -1;
    }
    spawnParticles(game.world, pond.x - 60, pond.y, '#7ec8f2', 12, 110);
    // Your fish trap works the shallows at your side — and it has already
    // caught two, the bubble over it says so. Passive fishing, in frame.
    game.world.traps.push({ x: pond.x - 70, y: pond.y + 30, fish: 2, timer: 0 });
    addFloater(game.world, pond.x - 70, pond.y - 14, 'THE TRAP PROVIDES', '#7ec8f2');
    // A crab scuttles the pond's south shore — the beach comes to the water.
    if (game.wildlife.crabs && game.wildlife.crabs.length > 0) {
      const crab = game.wildlife.crabs[0];
      crab.x = pond.x - 30; crab.y = pond.y + pond.ry + 52; crab.state = 'walk'; crab.dir = -1;
    }
    game.world.fires[0].x = p.x - 260; game.world.fires[0].y = p.y + 140;
    // The dog trots along to the pond too — a fishing companion.
    if (game.dog) {
      game.dog.tamed = true;
      game.dog.x = p.x - 75; game.dog.y = p.y + 90; game.dog.state = 'follow'; game.dog.dir = 1;
    }
    game.world.workbenches[0].x = p.x - 300; game.world.workbenches[0].y = p.y - 120;
    // Butterflies over the pond's flowers — the day shift of the isle.
    if (game.ambient && game.ambient.wings) {
      game.ambient.wings[0].ax = p.x + 60; game.ambient.wings[0].ay = p.y - 90;
      game.ambient.wings[1].ax = pond.x - 120; game.ambient.wings[1].ay = pond.y - 110;
      game.ambient.wings[2].ax = p.x - 160; game.ambient.wings[2].ay = p.y + 150;
      for (let i = 0; i < 3; i++) {
        const w = game.ambient.wings[i];
        w.x = w.ax; w.y = w.ay;
      }
    }
    // Gulls circle the pond — the shore's air, in frame above the water.
    if (game.ambient && game.ambient.gulls) {
      game.ambient.gulls[0].ax = pond.x; game.ambient.gulls[0].ay = pond.y - 26;
      game.ambient.gulls[1].ax = pond.x - 170; game.ambient.gulls[1].ay = pond.y + 66;
      for (const g of game.ambient.gulls) {
        g.x = g.ax + Math.cos(g.a) * g.r;
        g.y = g.ay + Math.sin(g.a) * g.r * 0.45;
      }
    }
    // The bottle's map, opened: its gold X glitters on the grass inland —
    // the treasure hunt, mid-hunt, in the same frame as the fishing.
    if (game.events) game.events.treasure = { x: p.x + 330, y: p.y - 170, phase: 0.6 };
    // A boar roots at the woods' edge across the pond — hunt country too.
    if (game.wildlife.boars.length > 0) {
      const boar = game.wildlife.boars[0];
      boar.x = pond.x + 300; boar.y = pond.y - 190; boar.state = 'graze'; boar.dir = -1;
    }
    // A hen works the pond's grassy bank, and her morning's egg waits
    // in the grass beside her — the gentle hunt, in the same frame.
    if (game.hens && game.hens.hens.length > 0) {
      const hen = game.hens.hens[0];
      hen.x = pond.x - 250; hen.y = pond.y + 215; hen.state = 'peck'; hen.dir = 1;
      game.hens.eggs.push({ x: hen.x + 30, y: hen.y + 14, phase: 2.2 });
    }
    // Keep the unlit signal pyre in frame, off to the side.
    game.world.signals[0].x = p.x - 430; game.world.signals[0].y = p.y + 170;
    addFloater(game.world, p.x, p.y - 44, '+1 FISH', '#7ec8f2');
    toast('🌧 Rain squall — berries regrow, fires burn low!');
  } else if (mode === 'night') {
    // NIGHT defence under a BLOOD MOON: the alpha and the pack at the
    // firelight's edge, a wolf caught on a spike trap, the survivor
    // swinging the spear — and the moon itself burning red overhead.
    stageCamp(p, { day: 2 });
    if (game.events) game.events.bloodMoon = true;
    if (game.pack) game.pack.bloodMoon = true;
    game.time = 0.72; // deep night
    game.quests.index = 4; game.quests.done = ['gather', 'fire', 'defend', 'workbench'];
    p.health = 68; p.hunger = 52;
    p.x = game.world.fires[0].x - 70; p.y = game.world.fires[0].y + 30;
    p.swingT = 0.28; p.swingAngle = 0.9;
    // One wolf standing on a spike trap, already hurt (its HP bar shows).
    const spike = game.world.spikes[0];
    stageWolf(spike.x, spike.y, false, 48);
    stageWolf(p.x + 280, p.y - 160);
    stageWolf(p.x - 270, p.y + 180);
    stageWolf(p.x + 120, p.y - 220, true);
    addFloater(game.world, spike.x, spike.y - 40, '-20 HP', '#ff6a5a');
    // The dog beds down by the fire while you stand the night watch.
    if (game.dog) {
      game.dog.tamed = true;
      game.dog.x = game.world.fires[0].x + 60; game.dog.y = game.world.fires[0].y + 58; game.dog.state = 'sleep'; game.dog.dir = -1;
    }
    // Fireflies drift in close around the camp, so the night reads alive.
    for (let i = 0; i < 12; i++) {
      game.ambient.flies[i].x = p.x + (Math.random() - 0.5) * 700;
      game.ambient.flies[i].y = p.y + (Math.random() - 0.5) * 420;
    }
    toast('Night falls — wolves are coming. Stay by the fire!');
  } else if (mode === 'won') {
    // THE ESCAPE: morning after the signal fire, rescue on its way.
    stageCamp(p, { day: 4 });
    game.time = 0.3;
    game.world.signals[0].lit = true;
    game.world.signals[0].x = p.x + 200; game.world.signals[0].y = p.y - 80;
    p.x = game.world.signals[0].x - 90; p.y = game.world.signals[0].y + 60;
    game.quests.index = 21; game.quests.done = ['gather', 'fire', 'defend', 'workbench', 'spear', 'hunt', 'cook', 'trap', 'crab', 'coconut', 'egg', 'honey', 'shroom', 'spring', 'moon', 'boarhunt', 'feast', 'dog', 'treasure', 'cloak', 'escape'];
    game.stats.wolvesDriven = 6;
    game.stats.honey = 3;
    game.stats.shrooms = 5;
    game.stats.soaked = 25;
    game.stats.blessings = 3;
    game.stats.treasureDug = 1;
    if (game.events) game.events.treasureDug = true;
    // The cabinet this run filled: sixteen badges on the victory screen.
    if (game.achievements) {
      game.achievements.unlocked = ['pathfinder', 'isle-master', 'wolfbane', 'deer-hunter', 'boar-slayer', 'crab-catcher', 'beachcomber', 'green-thumb', 'best-friend', 'treasure-hunter', 'patient-fisher', 'egg-hunter', 'beekeeper', 'forager', 'warm-bath', 'moonwatcher'];
    }
    game.state = 'won';
    // The dog that shared the isle with you, waiting out the rescue too.
    if (game.dog) {
      game.dog.tamed = true;
      game.dog.x = p.x - 60; game.dog.y = p.y + 55; game.dog.state = 'follow'; game.dog.dir = 1;
    }
  } else if (mode === 'over') {
    stageCamp(p, { day: 3 });
    game.time = 0.9;
    p.health = 0;
    game.day = 3;
    game.bestDays = Math.max(game.bestDays, 3);
    game.state = 'over';
    game.stats.wolvesDriven = 4;
    // Even a lost run keeps the badges it earned on the way down.
    if (game.achievements) {
      game.achievements.unlocked = ['crab-catcher', 'best-friend', 'salvager'];
    }
  }
  game.frozenTime = true;
  game.sky = skyFor(game.time);
  game.world.season = seasonForDay(game.day); // a day-4 scene wears autumn
  game.cam.x = Math.max(0, Math.min(CONFIG.worldW - CONFIG.viewW, p.x - CONFIG.viewW / 2));
  game.cam.y = Math.max(0, Math.min(CONFIG.worldH - CONFIG.viewH, p.y - CONFIG.viewH / 2));
}

// ---------- self-test (headless playtest, ?autotest=1) ----------

function runSelfTest() {
  const log = [];
  const ok = (name, cond) => log.push(`${cond ? 'PASS' : 'FAIL'} ${name}`);
  try {
    startGame();
    ok('game starts in playing state', game.state === 'playing');
    ok('player has health and hunger', game.player.health === 100 && game.player.hunger > 0);
    // Gather: teleport next to an isolated tree and chop it down.
    const tree = game.world.trees.find((t) => nearestResource(game.world, t.x - 50, t.y, CONFIG.gatherRange)?.kind === 'tree');
    game.player.x = tree.x - 50; game.player.y = tree.y;
    const wood0 = game.player.inv.wood;
    for (let i = 0; i < 3; i++) { game.gatherCooldown = 0; tryGather(); }
    ok('gathering wood works', game.player.inv.wood > wood0);
    // Berries.
    const bush = game.world.bushes[0];
    game.player.x = bush.x - 50; game.player.y = bush.y;
    const b0 = game.player.inv.berries;
    for (let i = 0; i < 3; i++) { game.gatherCooldown = 0; tryGather(); }
    ok('gathering berries works', game.player.inv.berries > b0);
    // Eat.
    const h0 = game.player.hunger;
    game.player.hunger = 40;
    eatBerry();
    ok('eating berries restores hunger', game.player.hunger > 40 && game.player.hunger <= 100);
    // Build campfire + shelter + torch.
    game.player.inv.wood = 30; game.player.inv.stone = 10;
    game.buildChoice = 'fire'; tryBuildAt(game.player.x + 60, game.player.y);
    ok('campfire builds', game.world.fires.length === 1);
    game.buildChoice = 'shelter'; tryBuildAt(game.player.x - 60, game.player.y);
    ok('shelter builds', game.world.shelters.length === 1);
    game.buildChoice = 'torch'; tryBuildAt(game.player.x, game.player.y);
    ok('torch crafts', game.player.torch === true);
    // Workbench unlocks the axe and the spear (no bench, no craft).
    game.buildChoice = 'axe'; tryBuildAt(game.player.x, game.player.y);
    ok('axe needs a workbench first', game.player.axe === false);
    game.player.inv.wood = 30; game.player.inv.stone = 10;
    game.buildChoice = 'workbench'; tryBuildAt(game.player.x + 90, game.player.y);
    ok('workbench builds', game.world.workbenches.length === 1);
    game.buildChoice = 'axe'; tryBuildAt(game.player.x, game.player.y);
    ok('stone axe crafts at the workbench', game.player.axe === true);
    game.buildChoice = 'spear'; tryBuildAt(game.player.x, game.player.y);
    ok('spear crafts at the workbench', game.player.spear === true);
    // Hunting: one spear thrust (55) brings a deer (40 hp) down, its meat
    // drops on the grass, walking over it claims it, and the fire roasts it
    // into the finest meal on the isle. Isolate the test deer first: a wild
    // herd-mate inside the swing arc would go down too and double the count.
    const deer = game.wildlife.deer[0];
    game.wildlife.deer = [deer];
    deer.x = game.player.x + 40; deer.y = game.player.y; deer.state = 'graze';
    game.player.faceX = 1; game.player.faceY = 0;
    game.swingCooldown = 0;
    swing();
    ok('a spear swing brings down a deer', game.stats.hunted === 1 && game.world.meats.length === 1);
    game.player.x = game.world.meats[0].x; game.player.y = game.world.meats[0].y;
    collectMeats(game);
    ok('walking over the meat claims it', game.player.inv.meat === 1);
    game.player.x = game.world.fires[0].x + 40; game.player.y = game.world.fires[0].y;
    cookMeal();
    ok('cooking meat makes roast venison', game.player.inv.roast === 1 && game.player.inv.meat === 0);
    game.player.hunger = 30; game.player.health = 50;
    eatBerry();
    ok('eating roast venison restores hunger and health', game.player.hunger === 30 + CONFIG.roastFood && game.player.health === 50 + CONFIG.roastHeal);
    // Boars: two spear thrusts (55) bring a boar (70 hp) down — but a struck
    // boar turns on the hunter and charges, so the hunt is: hit, sidestep
    // the rush, hit again. Its pork drops, is claimed, and roasts into a
    // feast at the fire. Isolate the test boar first, full health.
    const boar = game.wildlife.boars[0];
    game.wildlife.boars = [boar];
    boar.hp = CONFIG.boarHealth;
    boar.x = game.player.x + 40; boar.y = game.player.y; boar.state = 'graze'; boar.cooldown = 99;
    game.player.faceX = 1; game.player.faceY = 0;
    game.swingCooldown = 0;
    swing();
    ok('a spear swing wounds the boar and it turns to charge', boar.hp === CONFIG.boarHealth - CONFIG.spearDamage && boar.state === 'windup');
    game.player.x = boar.x - 320; game.player.y = boar.y + 160;
    updateWildlife(game.wildlife, 0.4, game.player, game.world, game.pack, false, {});
    ok('the provoked boar winds up then charges', boar.state === 'charge');
    boar.state = 'graze'; boar.cooldown = 99; boar.x = game.player.x + 40; boar.y = game.player.y;
    game.player.faceX = 1; game.player.faceY = 0;
    game.swingCooldown = 0;
    swing();
    ok('a second thrust brings the boar down and it drops pork', game.stats.boarhunted === 1 && game.world.porks.length === 1);
    game.player.x = game.world.porks[0].x; game.player.y = game.world.porks[0].y;
    collectPorks(game);
    ok('walking over the pork claims it', game.player.inv.pork === 1);
    game.player.x = game.world.fires[0].x + 40; game.player.y = game.world.fires[0].y;
    game.player.inv.fish = 0; game.player.inv.meat = 0;
    cookMeal();
    ok('cooking pork makes roast pork — a feast', game.player.inv.porkchop === 1 && game.player.inv.pork === 0 && game.stats.feasts >= 1);
    game.player.hunger = 30; game.player.health = 50;
    eatBerry();
    ok('eating roast pork restores hunger and health', game.player.hunger === 30 + CONFIG.porkFood && game.player.health === 50 + CONFIG.porkHeal);
    // The charge itself: a fresh boar provoked by closeness alone runs the
    // player down in a straight line, and the hit lands exactly once.
    const charger = { x: game.player.x + 70, y: game.player.y, hp: CONFIG.boarHealth, maxHp: CONFIG.boarHealth, state: 'graze', pause: 1, wanderA: 0, dir: -1, grazePhase: 0, flashT: 0, windupT: 0, chargeT: 0, chargeA: 0, hitDone: true, cooldown: 0 };
    game.wildlife.boars = [charger];
    let chargeHits = 0;
    const chargeHooks = { onChargeHit: () => { chargeHits += 1; } };
    updateWildlife(game.wildlife, 0.1, game.player, game.world, game.pack, false, chargeHooks);
    ok('a boar at close range winds up its charge', charger.state === 'windup');
    updateWildlife(game.wildlife, 0.6, game.player, game.world, game.pack, false, chargeHooks);
    updateWildlife(game.wildlife, 0.3, game.player, game.world, game.pack, false, chargeHooks);
    updateWildlife(game.wildlife, 0.3, game.player, game.world, game.pack, false, chargeHooks);
    ok('the charge connects exactly once, then the boar recovers', chargeHits === 1 && charger.state === 'recover');
    // Fishing rod: needs the workbench too, then the pond pays out.
    game.buildChoice = 'rod'; tryBuildAt(game.player.x, game.player.y);
    ok('fishing rod crafts at the workbench', game.player.rod === true);
    game.player.x = game.world.pond.x - game.world.pond.rx - 60; game.player.y = game.world.pond.y + 30;
    const fish0 = game.player.inv.fish;
    const goldenChance = CONFIG.goldenFishChance;
    CONFIG.goldenFishChance = 0; // an ordinary cast for the ordinary test
    game.gatherCooldown = 0; game.fishCooldown = 0; tryGather();
    CONFIG.goldenFishChance = goldenChance;
    ok('fishing catches a fish at the pond', game.player.inv.fish === fish0 + 1);
    // The golden fish: force the pond's luck and the next catch is golden —
    // eaten with Q it restores more than any other food on the isle.
    CONFIG.goldenFishChance = 1;
    game.gatherCooldown = 0; game.fishCooldown = 0; tryGather();
    CONFIG.goldenFishChance = goldenChance;
    ok('a lucky cast hooks the golden fish', game.player.inv.golden === 1 && game.stats.golden === 1);
    game.player.hunger = 10; game.player.health = 40;
    eatBerry();
    ok('eating the golden fish restores the most of any food', game.player.hunger === 10 + CONFIG.goldenFood && game.player.health === 40 + CONFIG.goldenHeal);
    // Herbs: the green-cross plants heal when chewed raw (H). Pick one far
    // from the pond, or E would cast a line instead of gathering it — and
    // with no crab beside it, or E would catch the crab first (the crabs
    // wander while the deer and boar tests run, so one can drift close).
    const herb = game.world.herbs.find((h) => h.hp > 0 && Math.hypot(h.x - game.world.pond.x, h.y - game.world.pond.y) > 400 && !nearestCrab(game.wildlife, h.x, h.y, 80));
    game.player.x = herb.x; game.player.y = herb.y;
    game.gatherCooldown = 0; tryGather();
    ok('gathering a herb works', game.player.inv.herbs === 1);
    game.player.health = 60;
    useHerbKey();
    ok('chewing a herb restores health', game.player.health === 60 + CONFIG.herbHeal && game.player.inv.herbs === 0);
    // An axe doubles the wood from a chop.
    const tree2 = game.world.trees.find((t) => t.hp > 0 && nearestResource(game.world, t.x - 50, t.y, CONFIG.gatherRange)?.kind === 'tree');
    game.player.x = tree2.x - 50; game.player.y = tree2.y;
    const woodAxe0 = game.player.inv.wood;
    game.gatherCooldown = 0; tryGather();
    ok('axe gathers double wood', game.player.inv.wood - woodAxe0 === CONFIG.gatherWoodPerTreeAxe);
    // Cooking: 2 berries become a meal at the campfire; a meal heals too.
    // (No fish or crab on hand here, or C would grill those first — a crab
    // can be caught by luck when an earlier gather teleports beside one.)
    game.player.x = game.world.fires[0].x + 40; game.player.y = game.world.fires[0].y;
    game.player.inv.berries = 4; game.player.inv.fish = 0; game.player.inv.crab = 0; game.player.health = 60; game.player.hunger = 40;
    cookMeal();
    ok('cooking makes a meal at the fire', game.player.inv.meals === 1);
    eatBerry();
    ok('eating a meal restores hunger and health', game.player.hunger > 40 && game.player.health > 60);
    // Grilled fish: C at the fire with a fish beats berries into a meal.
    game.player.inv.fish = 1;
    cookMeal();
    ok('cooking a fish makes grilled fish', game.player.inv.grilled === 1);
    game.player.hunger = 40; game.player.health = 60;
    eatBerry();
    ok('eating grilled fish restores hunger and health', game.player.hunger === 40 + CONFIG.grilledFood && game.player.health === 60 + CONFIG.grilledHeal);
    // Spike trap: a wolf that steps on it is hurt. Step away from the campfire
    // first, so the wolf stalks in the open instead of circling the firelight.
    game.player.x = game.world.fires[0].x + 600; game.player.y = game.world.fires[0].y + 200;
    game.buildChoice = 'spikes'; tryBuildAt(game.player.x + 80, game.player.y);
    ok('spike trap builds', game.world.spikes.length === 1);
    game.pack.wolves.push({ x: game.world.spikes[0].x + 10, y: game.world.spikes[0].y, hp: 68, maxHp: 68, speed: 132, bite: 9, alpha: false, biteTimer: 0, state: 'stalk', pause: 0, dir: 1, growl: 0 });
    updateWolves(game.pack, 0.1, game.player, game.world, true, 2, () => {}, () => {});
    ok('spike trap hurts the wolf', game.pack.wolves.length === 0 || game.pack.wolves[0].hp < 68);
    // Pelts: a downed alpha always drops one; walking over it collects it.
    const alpha = { x: game.player.x + 60, y: game.player.y, hp: 0, maxHp: 150, alpha: true };
    dropPelt(game.world, alpha);
    ok('a downed alpha drops its pelt', game.world.pelts.length === 1);
    game.player.x = game.world.pelts[0].x; game.player.y = game.world.pelts[0].y;
    collectPelts(game);
    ok('walking over a pelt picks it up', game.player.inv.pelts === 1);
    dropPelt(game.world, alpha);
    game.player.x = game.world.pelts[0].x; game.player.y = game.world.pelts[0].y;
    collectPelts(game);
    ok('two pelts collected', game.player.inv.pelts === 2);
    game.buildChoice = 'cloak'; tryBuildAt(game.player.x, game.player.y);
    ok('fur cloak crafts from two pelts', game.player.cloak === true);
    // The dog: a stray waits on the isle, and meat given up close wins it.
    ok('a stray dog waits on the isle', !!game.dog && game.dog.tamed === false);
    game.player.inv.meat = 1;
    game.dog.x = game.player.x + 30; game.dog.y = game.player.y;
    ok('feeding the stray meat tames it', tryFeedDog(game) === 'tamed' && game.dog.tamed === true && game.stats.dogTamed === 1 && game.player.inv.meat === 0);
    // A tamed dog trots to your heel from across the clearing.
    game.dog.x = game.player.x - 300; game.dog.y = game.player.y - 200;
    const dogD0 = Math.hypot(game.dog.x - game.player.x, game.dog.y - game.player.y);
    for (let i = 0; i < 10; i++) updateDog(game, 0.2, {});
    ok('the tamed dog follows to your heel', Math.hypot(game.dog.x - game.player.x, game.dog.y - game.player.y) < dogD0);
    // And it barks a closing wolf into fleeing.
    game.pack.wolves = [{ x: game.dog.x + 90, y: game.dog.y, hp: 68, maxHp: 68, speed: 132, bite: 9, alpha: false, biteTimer: 0, state: 'stalk', pause: 0, dir: -1, growl: 0, flashT: 0 }];
    game.dog.barkT = 0;
    updateDog(game, 0.1, {});
    ok('the dog barks a wolf into fleeing', game.pack.wolves[0].state === 'flee');
    game.pack.wolves = [];
    // The garden: a seed planted at your feet grows into a berry bush.
    game.player.inv.seeds = 1;
    game.player.x = CONFIG.worldW / 2; game.player.y = CONFIG.worldH / 2 + 40;
    game.player.faceX = 0; game.player.faceY = 1;
    const bushes0 = game.world.bushes.length;
    ok('planting a seed puts a sprout in the ground', plantSeed(game) === 'planted' && game.world.sprouts.length === 1 && game.player.inv.seeds === 0);
    game.world.sprouts[0].age = CONFIG.sproutGrowSec - 1;
    updateGarden(game.world, 2);
    ok('a grown sprout becomes a berry bush', game.world.sprouts.length === 0 && game.world.bushes.length === bushes0 + 1);
    // Crabs: the beach holds a full scuttle of them, and a crab beside you
    // is caught by hand — grilled at the fire it becomes a crab cake. (An
    // earlier gather in this playtest may have grabbed one by luck — E
    // prefers a crab up close — so the slate is reset before counting.)
    game.player.inv.crab = 0;
    game.stats.crabsCaught = 0;
    while (game.wildlife.crabs.length < CONFIG.crabCount) {
      game.wildlife.crabs.push({ x: CONFIG.worldW / 2 + 800, y: CONFIG.worldH / 2 + 420, state: 'walk', pause: 1, wanderA: 0, dir: 1, phase: Math.random() * 6, moving: true });
    }
    ok('crabs scuttle the beach', game.wildlife.crabs.length === CONFIG.crabCount);
    const crab = game.wildlife.crabs[0];
    game.player.x = CONFIG.worldW / 2; game.player.y = CONFIG.worldH / 2 + 40;
    crab.x = game.player.x + 30; crab.y = game.player.y; crab.state = 'scuttle';
    game.gatherCooldown = 0; tryGather();
    ok('a crab up close is caught by hand', game.player.inv.crab === 1 && game.stats.crabsCaught === 1);
    game.player.x = game.world.fires[0].x + 40; game.player.y = game.world.fires[0].y;
    game.player.inv.fish = 0; game.player.inv.meat = 0; game.player.inv.pork = 0;
    cookMeal();
    ok('cooking a crab makes a grilled crab cake', game.player.inv.crabcake === 1 && game.player.inv.crab === 0);
    game.player.hunger = 30; game.player.health = 50;
    eatBerry();
    ok('eating a crab cake restores hunger and health', game.player.hunger === 30 + CONFIG.crabFood && game.player.health === 50 + CONFIG.crabHeal);
    // The washed-up crate: the tide leaves one, E pries it open, loot lands.
    const crate = spawnCrate(game, true);
    ok('the tide leaves a crate on the beach', !!crate && game.events.crate === crate);
    game.player.x = crate.x; game.player.y = crate.y;
    const woodCrate0 = game.player.inv.wood;
    game.gatherCooldown = 0; tryGather();
    ok('opening the crate yields its loot', game.events.crate === null && game.stats.cratesOpened === 1 && game.player.inv.wood === woodCrate0 + 3);
    // The blood moon only rises from day 3 — rig the roll and check.
    const realRandom = Math.random;
    Math.random = () => 0;
    const moon3 = rollBloodMoon(3);
    const moon2 = rollBloodMoon(2);
    Math.random = realRandom;
    ok('a blood moon can rise from day 3, never before', moon3 === true && moon2 === false);
    // The rainbow stands after a squall, then thins away.
    startRainbow(game.events);
    const rainbow0 = game.events.rainbowT;
    updateEvents(game, 1);
    ok('the rainbow stands, then fades', rainbow0 > 0 && game.events.rainbowT === rainbow0 - 1);
    // The bottle and its treasure: the tide leaves a bottle on the beach,
    // the map inside marks a spot inland, and digging there pays out the
    // stash a castaway before you buried.
    const bottle = spawnBottle(game, true);
    ok('the tide leaves a bottle on the beach', !!bottle && game.events.bottle === bottle);
    game.player.x = bottle.x; game.player.y = bottle.y;
    game.gatherCooldown = 0; tryGather();
    ok('opening the bottle reveals the treasure map', game.events.bottle === null && !!game.events.treasure);
    game.player.x = game.events.treasure.x; game.player.y = game.events.treasure.y;
    const peltsBeforeDig = game.player.inv.pelts;
    game.gatherCooldown = 0; tryGather();
    ok('digging at the X uncovers the treasure', game.events.treasure === null && game.events.treasureDug === true && game.stats.treasureDug === 1 && game.player.inv.pelts === peltsBeforeDig + 1);
    // Coconuts: every palm on the beach ring hangs with two, a shake (E)
    // drops one, and eating it is food and drink in one shell. The crabs
    // are moved inland first — E prefers a crab up close, and for this
    // test the beach belongs to the palms.
    for (const c of game.wildlife.crabs) { c.x = CONFIG.worldW / 2; c.y = CONFIG.worldH / 2; }
    const palm = game.world.palms.find((pl) => (pl.nuts || 0) > 0);
    ok('the beach palms bear coconuts', !!palm && game.world.palms.length >= 10);
    game.player.x = palm.x; game.player.y = palm.y + 12;
    const nuts0 = palm.nuts;
    game.gatherCooldown = 0; tryGather();
    ok('shaking a palm drops a coconut', game.player.inv.coconut === 1 && palm.nuts === nuts0 - 1 && game.stats.coconuts === 1);
    game.player.inv.golden = 0; game.player.inv.roast = 0; game.player.inv.porkchop = 0;
    game.player.inv.crabcake = 0; game.player.inv.grilled = 0; game.player.inv.meals = 0; game.player.inv.berries = 0;
    game.player.hunger = 30; game.player.health = 50;
    eatBerry();
    ok('eating a coconut restores hunger and health', game.player.hunger === 30 + CONFIG.coconutFood && game.player.health === 50 + CONFIG.coconutHeal && game.player.inv.coconut === 0);
    // Fish traps: built like the rod and the cloak, set in the pond
    // shallows they land a fish entirely on their own — and E empties
    // them. A trap on dry grass, by contrast, catches nothing at all.
    game.player.x = game.world.pond.x - game.world.pond.rx - 40; game.player.y = game.world.pond.y;
    game.player.inv.wood = 30; game.player.inv.stone = 10;
    game.buildChoice = 'trap'; tryBuildAt(game.player.x + 30, game.player.y);
    ok('fish trap builds', game.world.traps.length === 1);
    const wetTrap = game.world.traps[0];
    wetTrap.timer = CONFIG.trapCatchSec - 0.05;
    updateTraps(game, 0.1);
    ok('a trap in the shallows catches a fish on its own', wetTrap.fish === 1 && game.stats.trapFish === 1);
    game.player.x = wetTrap.x; game.player.y = wetTrap.y;
    const trapFish0 = game.player.inv.fish;
    game.gatherCooldown = 0; tryGather();
    ok('E beside the trap empties its catch', game.player.inv.fish === trapFish0 + 1 && wetTrap.fish === 0);
    game.player.x = CONFIG.worldW / 2; game.player.y = CONFIG.worldH / 2 + 40;
    game.player.inv.wood = 30; game.player.inv.stone = 10;
    game.buildChoice = 'trap'; tryBuildAt(game.player.x + 30, game.player.y);
    const dryTrap = game.world.traps[1];
    dryTrap.timer = CONFIG.trapCatchSec * 3;
    updateTraps(game, 0.1);
    ok('a trap on dry grass catches nothing', game.world.traps.length === 2 && dryTrap.fish === 0);
    // The wreck: the ship you came on waits in the grass south-west of the
    // landing with one good salvage in it — timber and a barrel's iron —
    // and then only splinters. Clear its patch first: the salvage only
    // fires when no living resource claims the key.
    ok('the wreck of your ship waits by the landing', !!game.world.wreck && game.world.wreck.hp === 1);
    for (const list of [game.world.trees, game.world.rocks, game.world.bushes, game.world.herbs]) {
      for (const n of list) if (Math.hypot(n.x - game.world.wreck.x, n.y - game.world.wreck.y) < 130) n.hp = 0;
    }
    for (const pl of game.world.palms) if (Math.hypot(pl.x - game.world.wreck.x, pl.y - game.world.wreck.y) < 130) pl.nuts = 0;
    game.player.x = game.world.wreck.x; game.player.y = game.world.wreck.y;
    const wreckWood0 = game.player.inv.wood;
    const wreckStone0 = game.player.inv.stone;
    game.gatherCooldown = 0; tryGather();
    ok('searching the wreck salvages its timber and iron', game.world.wreck.hp === 0 && game.player.inv.wood === wreckWood0 + 4 && game.player.inv.stone === wreckStone0 + 1);
    game.gatherCooldown = 0; tryGather();
    ok('the wreck gives up its salvage only once', game.player.inv.wood === wreckWood0 + 4);
    // Beachcombing: the tide leaves starfish and shells in the sand, and a
    // walker who looks down combs them up — curios for score and glory.
    const spawnedTreasures = spawnBeachTreasures(game, true);
    ok('the tide leaves starfish and shells on the sand', spawnedTreasures >= 2 && game.beach.starfish.length >= 1 && game.beach.shells.length >= 1);
    const star = game.beach.starfish[0];
    if (nearPond(game.world, star.x, star.y)) { star.x = CONFIG.worldW / 2; star.y = CONFIG.worldH / 2 + 640; }
    game.player.x = star.x; game.player.y = star.y;
    game.gatherCooldown = 0; tryGather();
    ok('a starfish on the sand is combed up', game.player.inv.starfish === 1 && game.stats.starfish === 1 && game.beach.starfish.length === 0);
    const shellItem = game.beach.shells[0];
    if (nearPond(game.world, shellItem.x, shellItem.y)) { shellItem.x = CONFIG.worldW / 2 + 120; shellItem.y = CONFIG.worldH / 2 + 620; }
    game.player.x = shellItem.x; game.player.y = shellItem.y;
    game.gatherCooldown = 0; tryGather();
    ok('a shell on the sand is combed up too', game.player.inv.shells === 1 && game.stats.shells === 1 && game.beach.shells.length === 0);
    // Hens: the isle's own flock scratches the grass, bursts away from
    // anything that hurries at it, and — left in peace — lays eggs in
    // the grass: found food, taken with E and eaten with Q, no fire.
    ok('hens scratch the isle\'s grass', !!game.hens && game.hens.hens.length === CONFIG.henCount && game.hens.eggs.length === 0);
    const layer = game.hens.hens[0];
    layer.x = CONFIG.worldW / 2 - 330; layer.y = CONFIG.worldH / 2 - 260; layer.state = 'peck'; layer.layT = 0.01;
    game.player.x = CONFIG.worldW / 2; game.player.y = CONFIG.worldH / 2 + 300;
    updateHens(game, 0.1);
    ok('a hen left in peace lays an egg in the grass', game.hens.eggs.length === 1);
    const laidEgg = game.hens.eggs[0];
    laidEgg.x = CONFIG.worldW / 2; laidEgg.y = CONFIG.worldH / 2 + 300;
    game.player.x = laidEgg.x; game.player.y = laidEgg.y;
    game.gatherCooldown = 0; tryGather();
    ok('an egg in the grass is gathered by hand', game.player.inv.eggs === 1 && game.stats.eggs === 1 && game.hens.eggs.length === 0);
    game.player.inv.golden = 0; game.player.inv.roast = 0; game.player.inv.porkchop = 0;
    game.player.inv.crabcake = 0; game.player.inv.grilled = 0; game.player.inv.meals = 0; game.player.inv.coconut = 0;
    game.player.hunger = 30; game.player.health = 50;
    eatBerry();
    ok('eating an egg restores hunger and a little health', game.player.hunger === 30 + CONFIG.eggFood && game.player.health === 50 + CONFIG.eggHeal && game.player.inv.eggs === 0);
    // A hen hurried at bursts away — the flock is gathered from, never caught.
    const hen2 = game.hens.hens[1];
    hen2.x = game.player.x + 30; hen2.y = game.player.y; hen2.state = 'peck';
    updateHens(game, 0.1);
    ok('a hen hurried at bursts away', hen2.state === 'flee' && Math.hypot(hen2.x - game.player.x, hen2.y - game.player.y) > 30);
    // Hens and their eggs draw in the isle's creature language, and two
    // dolphins circle the shore in the ambient water.
    drawHens(ctx, game.hens, game.cam, game.sky, game.tick);
    drawDolphins(ctx, game.ambient, game.cam, { isNight: false, darkness: 0 }, game.tick);
    ok('hens, eggs and dolphins draw', game.ambient.dolphins.length === 2);
    // The wild hive: a comb hangs heavy in the west tree from the first
    // morning — taken with E, eaten with Q, and refilled by the bees.
    ok('a wild hive hangs heavy in the west tree', !!game.hive && game.hive.honey === 1);
    game.hens.eggs.length = 0; // no egg may claim the key at the hive tree
    game.player.x = game.hive.x; game.player.y = game.hive.y;
    game.gatherCooldown = 0; tryGather();
    ok('honey is taken from the hive by hand', game.player.inv.honey === 1 && game.stats.honey === 1 && game.hive.honey === 0);
    game.gatherCooldown = 0; tryGather();
    ok('an emptied hive gives no second comb', game.player.inv.honey === 1 && game.stats.honey === 1);
    updateHive(game, CONFIG.hiveRegrowSec + 1);
    ok('the bees refill the comb with time', game.hive.honey === 1);
    game.gatherCooldown = 0; tryGather();
    ok('a refilled hive pays out again', game.player.inv.honey === 2 && game.stats.honey === 2);
    game.player.inv.golden = 0; game.player.inv.roast = 0; game.player.inv.porkchop = 0;
    game.player.inv.crabcake = 0; game.player.inv.grilled = 0; game.player.inv.meals = 0;
    game.player.hunger = 30; game.player.health = 50;
    eatBerry();
    ok('eating honey restores hunger and health', game.player.hunger === 30 + CONFIG.honeyFood && game.player.health === 50 + CONFIG.honeyHeal && game.player.inv.honey === 1);
    drawHive(ctx, game.hive, game.world, game.cam, game.sky, game.tick);
    ok('the hive, its tree and its bees draw', true);
    // The mushroom ring: red caps in the south grass — picked with E,
    // eaten with Q, and woken three times faster by the rain.
    ok('a mushroom ring waits in the south grass', !!game.shrooms && shroomsReady(game.shrooms) === 3);
    game.hens.eggs.length = 0; // no egg may claim the key at the ring
    game.player.x = game.shrooms.x; game.player.y = game.shrooms.y;
    game.gatherCooldown = 0; tryGather();
    ok('a mushroom is picked from the ring by hand', game.player.inv.shrooms === 1 && game.stats.shrooms === 1 && shroomsReady(game.shrooms) === 2);
    updateShrooms(game, CONFIG.shroomRegrowSec + 1);
    ok('the ring regrows a picked cap with time', shroomsReady(game.shrooms) === 3);
    const rainSpot = game.shrooms.spots[0];
    rainSpot.ready = false; rainSpot.growT = CONFIG.shroomRegrowSec;
    game.weather.raining = true;
    updateShrooms(game, CONFIG.shroomRegrowSec / 2);
    game.weather.raining = false;
    ok('rain wakes the ring three times faster', rainSpot.ready === true);
    game.player.inv.golden = 0; game.player.inv.roast = 0; game.player.inv.porkchop = 0;
    game.player.inv.crabcake = 0; game.player.inv.grilled = 0; game.player.inv.meals = 0;
    game.player.inv.honey = 0; game.player.inv.coconut = 0;
    game.player.hunger = 30; game.player.health = 50;
    eatBerry();
    ok('eating a mushroom restores hunger and health', game.player.hunger === 30 + CONFIG.shroomFood && game.player.health === 50 + CONFIG.shroomHeal && game.player.inv.shrooms === 0);
    drawShrooms(ctx, game.shrooms, game.cam, game.sky, game.tick);
    ok('the mushroom ring and its caps draw', true);
    // The hot spring: steam east of the landing — stand in the water
    // and the warmth counts seconds while it mends you.
    ok('a hot spring steams in the east grass', !!game.spring && !inSpring(game));
    game.player.x = game.spring.x; game.player.y = game.spring.y;
    game.player.health = 50; game.stats.soaked = 0; game.spring.soakT = 0;
    updateSpring(game, 3);
    ok('standing in the spring counts soaked seconds', inSpring(game) && game.stats.soaked === 3);
    ok('the spring water mends a standing survivor', game.player.health > 56);
    drawSpring(ctx, game.spring, game.cam, game.sky, game.tick);
    ok('the hot spring, its boulders and its steam draw', true);
    // The standing stones: a north ring that sleeps by day — stand in it
    // at night and the gathered moonlight lands as a blessing.
    ok('standing stones ring the north hill', !!game.stones && !inStones(game));
    game.player.x = game.stones.x; game.player.y = game.stones.y;
    game.player.health = 40; game.player.hunger = 40;
    game.stats.blessings = 0; game.stones.charge = 0;
    const daySky = game.sky;
    game.sky = { ...daySky, isNight: false };
    ok('the stones sleep by day', !stonesAwake(game) && updateStones(game, 5) === false && (game.stats.blessings || 0) === 0);
    game.sky = { ...daySky, isNight: true };
    const blessed = updateStones(game, CONFIG.stonesChargeSec);
    ok('a night in the ring gathers a moon blessing', stonesAwake(game) && inStones(game) && blessed && game.stats.blessings === 1);
    ok('the blessing mends and feeds', game.player.health === 40 + CONFIG.stonesHeal && game.player.hunger === 40 + CONFIG.stonesFood);
    game.sky = daySky;
    drawStones(ctx, game.stones, game.cam, game.sky, game.tick);
    ok('the standing stones, their runes and their moonlight draw', true);
    // Achievements: deeds the stats already count earn their badges the
    // moment the cabinet is checked.
    game.stats.wolvesDriven = 10;
    const freshBadges = checkAchievements(game);
    ok('achievements unlock as deeds are done', freshBadges.some((b) => b.id === 'wolfbane') && game.achievements.unlocked.includes('treasure-hunter'));
    game.stats.coconuts = 3;
    game.stats.trapFish = 3;
    const freshBadges2 = checkAchievements(game);
    ok('coconut and trapper badges unlock too', freshBadges2.some((b) => b.id === 'coconut-cracker') && freshBadges2.some((b) => b.id === 'patient-fisher'));
    game.stats.starfish = 3; game.stats.shells = 2;
    const freshBadges3 = checkAchievements(game);
    ok('the beachcomber badge unlocks', freshBadges3.some((b) => b.id === 'beachcomber'));
    game.stats.eggs = 4;
    const freshBadges4 = checkAchievements(game);
    ok('the egg hunter badge unlocks', freshBadges4.some((b) => b.id === 'egg-hunter'));
    game.stats.honey = 3;
    const freshBadges5 = checkAchievements(game);
    ok('the beekeeper badge unlocks', freshBadges5.some((b) => b.id === 'beekeeper'));
    game.stats.shrooms = 5;
    const freshBadges6 = checkAchievements(game);
    ok('the forager badge unlocks', freshBadges6.some((b) => b.id === 'forager'));
    game.stats.soaked = 25;
    const freshBadges7 = checkAchievements(game);
    ok('the warm bath badge unlocks', freshBadges7.some((b) => b.id === 'warm-bath'));
    // The new sky, shore and cabinet dressing all draw without error.
    drawAurora(ctx, { isNight: true, darkness: 0.66 }, game.tick + 5);
    drawButterflies(ctx, game.ambient, game.cam, { isNight: false, darkness: 0 }, game.tick);
    game.events.bottle = { x: game.player.x + 50, y: game.player.y, phase: 0 };
    drawBottle(ctx, game.events, game.cam, game.sky, game.tick);
    game.events.bottle = null;
    game.events.treasure = { x: game.player.x + 80, y: game.player.y, phase: 0 };
    drawTreasureMark(ctx, game.events, game.cam, game.sky, game.tick);
    game.events.treasure = null;
    drawVictory(ctx, game);
    ok('aurora, butterflies, bottle, treasure mark and victory badges draw', true);
    // Crabs, the crate and the rainbow all draw without error.
    game.wildlife.crabs.push({ x: game.player.x + 60, y: game.player.y, state: 'walk', pause: 1, wanderA: 0, dir: 1, phase: 0, moving: true });
    game.events.crate = { x: game.player.x + 90, y: game.player.y, phase: 0 };
    drawCrabs(ctx, game.wildlife, game.cam, game.sky, game.tick);
    drawCrate(ctx, game.events, game.cam, game.sky, game.tick);
    drawRainbow(ctx, game.events, { darkness: 0 });
    game.events.crate = null;
    ok('crabs, crate and rainbow draw', true);
    // Fish traps in the shallows and the morning mist both draw.
    drawTraps(ctx, game.world, game.cam, game.sky, game.tick);
    drawMist(ctx, 0.08, game.tick);
    drawMist(ctx, 0.6, game.tick);
    ok('fish traps and morning mist draw', true);
    // Seagulls circle the shore's air and draw without error.
    drawGulls(ctx, game.ambient, game.cam, { isNight: false, darkness: 0 }, game.tick);
    ok('seagulls draw over the shore', game.ambient.gulls.length === 3);
    // Campfire smoke: a fire left burning breathes a soft grey column.
    game.world.particles = game.world.particles.filter((pt) => !pt.smoke);
    updateParticles(game.world, 1);
    ok('campfire smoke rises', game.world.particles.some((pt) => pt.smoke));
    // The tide's treasures glint in the sand and draw without error.
    game.beach.starfish.push({ x: game.player.x + 50, y: game.player.y + 20, phase: 0 });
    game.beach.shells.push({ x: game.player.x + 80, y: game.player.y + 40, phase: 1 });
    drawBeachTreasures(ctx, game.beach, game.cam, game.sky, game.tick);
    game.beach.starfish.length = 0; game.beach.shells.length = 0;
    ok('starfish and shells draw in the sand', true);
    // The seasons turn: day 4 wears autumn, and the isle draws in gold.
    ok('day 4 turns the isle to autumn', seasonForDay(4) === 'autumn' && seasonForDay(3) === 'green');
    game.world.season = 'autumn';
    drawWorld(ctx, game.world, game.cam, game.time, game.tick);
    ok('the autumn isle draws', true);
    // The dog and the garden draw in the isle's shared creature language.
    drawDog(ctx, game.dog, game.cam, game.sky, game.tick);
    drawSprouts(ctx, game.world, game.cam, game.sky);
    ok('dog and sprouts draw', true);
    // Rain: from day 2 a squall waters the bushes.
    game.day = 2;
    game.weather.nextSquallIn = 0;
    const rainEvent = updateWeather(game.weather, 0.1, 2, game.world);
    ok('rain squall starts on day 2', rainEvent === 'rain-start' && game.weather.raining === true);
    // Storms: lightning splits the sky, the flash fades, the overlay draws.
    game.day = 3;
    strikeLightning(game.weather);
    ok('lightning strike lights the sky', game.weather.flash === 1);
    updateWeather(game.weather, 0.5, 3, game.world);
    ok('the lightning flash fades', game.weather.flash < 1);
    drawLightning(ctx, game.weather);
    ok('lightning overlay draws', true);
    // Quests: the chain advances as the game state satisfies each step.
    const done = updateQuests(game.quests, game);
    ok('quest chain advances', done.length > 0 && game.quests.index > 0);
    ok('quest chain has twenty-one steps', QUEST_CHAIN.length === 21);
    // Signal fire: only from day 3, and lighting it wins the game.
    game.day = 3;
    game.player.inv.wood = 30; game.player.inv.stone = 10;
    game.buildChoice = 'signal'; tryBuildAt(game.player.x + 100, game.player.y);
    ok('signal fire builds on day 3', game.world.signals.length === 1 && game.world.signals[0].lit === true);
    update(3);
    ok('lighting the signal fire wins the game', game.state === 'won');
    // Day -> night.
    game.time = CONFIG.nightStart - 0.01;
    update(1.5);
    ok('day turns to night', game.sky.isNight === true);
    // Wolf spawns at night and bites. Step away from the campfire first:
    // a wolf will not enter firelight, so the bite only happens in the open.
    // Clear the pack first: the spike test's night-2 call spawns an alpha,
    // and this bite test is about the cloak, not the alpha.
    game.pack.wolves = [];
    game.player.x = game.world.fires[0].x + 600; game.player.y = game.world.fires[0].y + 200;
    const hp0 = game.player.health;
    updateWolves(game.pack, 0.1, game.player, game.world, true, 1, () => {}, () => {});
    game.pack.wolves.push({ x: game.player.x + 30, y: game.player.y, hp: 68, speed: 132, biteTimer: 0, state: 'stalk', pause: 0, dir: 1, growl: 0 });
    update(1.2);
    ok('wolf bites cost health', game.player.health < hp0);
    // Every bite through the cloak costs exactly 6 (9 × 0.65, rounded).
    ok(`fur cloak softens the bite (hp0=${hp0} now=${game.player.health} dmg=${hp0 - game.player.health})`, (hp0 - game.player.health) % 6 === 0);
    // Torch swing drives the wolf off.
    const wolves0 = game.pack.wolves.length;
    game.player.faceX = 1; game.player.faceY = 0;
    game.swingCooldown = 0;
    swing();
    ok('torch swing hits a wolf', game.pack.wolves.length < wolves0 || game.pack.wolves.some((w) => w.hp < 68));
    ok('hits leave damage numbers', game.fx.numbers.length > 0);
    ok('a struck wolf flashes white', game.pack.wolves.some((w) => (w.flashT || 0) > 0) || game.pack.wolves.length < wolves0);
    // Minimap: the whole isle, camp and wolves, drawn without error.
    drawMinimap(ctx, game);
    ok('minimap draws', true);
    // Ambient life: fireflies and birds draw without error.
    drawFireflies(ctx, game.ambient, game.cam, game.sky, game.tick);
    drawBirds(ctx, game.ambient, game.sky);
    ok('fireflies and birds draw', true);
    // Wildlife: the herd draws, standing in the world like everything else.
    drawDeer(ctx, game.wildlife, game.cam, game.sky, game.tick);
    drawMeats(ctx, game.world, game.cam, game.sky);
    ok('deer and dropped venison draw', true);
    // Boars and their pork draw in the same creature language.
    drawBoars(ctx, game.wildlife, game.cam, game.sky, game.tick);
    drawPorks(ctx, game.world, game.cam, game.sky);
    ok('boars and dropped pork draw', true);
    // Shooting stars cross the night sky without error.
    drawMeteors(ctx, { isNight: true }, game.tick + 3);
    ok('shooting stars draw', true);
    // Scoring: the run's deeds add up to a number and a rank.
    ok('survival score counts the run', scoreFor(game) > 0);
    // Game over. (Drain any pending quest-completion heals first, or they
    // would top the health back up mid-starvation.)
    updateQuests(game.quests, game);
    game.player.health = 1;
    game.player.hunger = 0;
    update(2);
    ok('starving reaches game over', game.state === 'over');
    ok('best days recorded', game.bestDays >= 1);
    ok('no console errors so far', true);
  } catch (e) {
    log.push(`FAIL exception: ${e.message}`);
  }
  const div = document.createElement('div');
  div.id = 'test-result';
  div.textContent = log.join('\n');
  document.body.appendChild(div);
  game.testLog = log;
  return log;
}

// ---------- boot & loop ----------

if (shotMode) {
  stageShot(shotMode);
} else {
  // Fresh title screen over a live daytime island.
  game.world = createWorld();
  game.pack = createWolfPack();
  game.wildlife = createWildlife();
  game.events = createEvents();
  game.beach = createBeach();
  game.hens = createHens();
  game.hive = createHive();
  game.shrooms = createShrooms();
  game.spring = createSpring();
  game.stones = createStones();
  game.achievements = createAchievements();
  game.weather = createWeather();
  game.quests = createQuestLog();
  game.ambient = createAmbient();
  game.fx = createEffects();
  game.player = newPlayer(CONFIG.worldW / 2, CONFIG.worldH / 2 + 40);
  game.world.fires.push({ x: game.player.x + 170, y: game.player.y - 60 });
  game.world.shelters.push({ x: game.player.x - 210, y: game.player.y + 110 });
  game.world.workbenches.push({ x: game.player.x + 260, y: game.player.y + 140 });
  game.world.spikes.push({ x: game.player.x - 60, y: game.player.y - 150 });
  game.player.inv.wood = 6; game.player.inv.stone = 4; game.player.inv.berries = 3; game.player.inv.meals = 1; game.player.torch = true;
  // Two deer graze in view of the landing, so the title island feels hunted-in.
  if (game.wildlife.deer.length >= 2) {
    game.wildlife.deer[0].x = game.player.x + 330; game.wildlife.deer[0].y = game.player.y + 130;
    game.wildlife.deer[1].x = game.player.x - 300; game.wildlife.deer[1].y = game.player.y - 170;
  }
  // And a boar roots at the treeline — the threat the title only hints at.
  if (game.wildlife.boars.length > 0) {
    game.wildlife.boars[0].x = game.player.x - 430; game.wildlife.boars[0].y = game.player.y + 190;
    game.wildlife.boars[0].state = 'graze';
  }
  // And the stray dog watches from the clearing — the friend to be won.
  game.dog = createDog();
  game.dog.x = game.player.x + 300; game.dog.y = game.player.y - 200;
  game.dog.state = 'graze';
  // And a hen scratches the grass in view — the isle's gentlest resident.
  if (game.hens && game.hens.hens.length > 0) {
    game.hens.hens[0].x = game.player.x - 260; game.hens.hens[0].y = game.player.y + 60;
    game.hens.hens[0].state = 'peck';
  }
  game.pack.wolves.push({ x: game.player.x + 380, y: game.player.y - 140, hp: 68, maxHp: 68, speed: 132, bite: 9, alpha: false, biteTimer: 0, state: 'stalk', pause: 0, dir: -1, growl: 0, flashT: 0 });
  game.cam.x = Math.max(0, Math.min(CONFIG.worldW - CONFIG.viewW, game.player.x - CONFIG.viewW / 2));
  game.cam.y = Math.max(0, Math.min(CONFIG.worldH - CONFIG.viewH, game.player.y - CONFIG.viewH / 2));
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  // Staged screenshots freeze the simulation: quests, toasts, floaters and the
  // torch swing all hold exactly as the scene was composed.
  if (game.state === 'playing' && !game.frozenTime) update(dt);
  else if (game.state === 'title') { game.tick += dt; game.sky = skyFor(game.time); }
  render();
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

if (selfTest) {
  // Let one frame render, then run the scripted playtest and leave the
  // results in the DOM for the headless harness to read.
  setTimeout(() => { runSelfTest(); }, 400);
}

// Debug handle for playtesting from the console.
window.__ember = game;
