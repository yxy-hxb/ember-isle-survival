// Ember Isle — crafting. Gathering alone will not save you: wood and stone
// become tools at a workbench, berries become a cooked meal at a campfire,
// a caught fish becomes grilled fish, a hunted deer becomes roast venison,
// a hunted boar becomes roast pork, a caught crab becomes a grilled crab
// cake, and two wolf pelts become a fur cloak that soaks up bites. Every
// craft is a trade: spend one resource to save another.
// One file, one job: the recipes, what they need, and what they give back.
import { CONFIG, canAfford, payCost } from './config.js';

/** Every craftable recipe, in the order the build menu shows them. */
export const RECIPES = [
  { id: 'fire', name: 'CAMPFIRE', desc: 'Light + scares wolves', cost: CONFIG.campfireCost, needs: null },
  { id: 'shelter', name: 'SHELTER', desc: 'Rest nearby to heal', cost: CONFIG.shelterCost, needs: null },
  { id: 'torch', name: 'TORCH', desc: 'Light + weapon (Space)', cost: CONFIG.torchCost, needs: null },
  { id: 'workbench', name: 'WORKBENCH', desc: 'Unlocks axe + spear', cost: CONFIG.workbenchCost, needs: null },
  { id: 'axe', name: 'STONE AXE', desc: 'Chop 2x wood, 2x stone', cost: CONFIG.axeCost, needs: 'workbench' },
  { id: 'spear', name: 'SPEAR', desc: 'Long reach, heavy hits', cost: CONFIG.spearCost, needs: 'workbench' },
  { id: 'spikes', name: 'SPIKE TRAP', desc: 'Hurts wolves that step on it', cost: CONFIG.spikeCost, needs: null },
  { id: 'signal', name: 'SIGNAL FIRE', desc: 'Light it on Day 3+ to escape', cost: CONFIG.signalCost, needs: 'day3' },
  { id: 'rod', name: 'FISHING ROD', desc: 'Fish the pond (E by the water)', cost: CONFIG.rodCost, needs: 'workbench' },
  { id: 'cloak', name: 'FUR CLOAK', desc: 'Wolf pelts — bites hurt less', cost: CONFIG.cloakCost, needs: 'workbench' },
  { id: 'trap', name: 'FISH TRAP', desc: 'Set in the pond shallows — it fishes while you work', cost: CONFIG.trapCost, needs: 'workbench' },
];

/** Can this recipe be crafted right now? Returns a reason when it cannot. */
export function craftableReason(recipe, inv, world, day) {
  if (recipe.needs === 'workbench' && world.workbenches.length === 0) return 'Needs a WORKBENCH first (build one with B).';
  if (recipe.needs === 'day3' && day < 3) return 'The signal fire can only be lit from Day 3.';
  if (recipe.id === 'torch' && inv.torch) return 'You already carry a torch.';
  if (recipe.id === 'axe' && inv.axe) return 'You already carry an axe.';
  if (recipe.id === 'spear' && inv.spear) return 'You already carry a spear.';
  if (recipe.id === 'rod' && inv.rod) return 'You already carry a fishing rod.';
  if (recipe.id === 'cloak' && inv.cloak) return 'You already wear a fur cloak.';
  if (recipe.id === 'trap' && (world.traps || []).length >= 3) return 'Three fish traps is plenty — the pond has given enough rope.';
  if (!canAfford(inv, recipe.cost)) return `Needs ${Object.entries(recipe.cost).map(([k, v]) => `${v} ${k}`).join(' + ')}.`;
  return null;
}

/** Apply a craft the player can afford. Returns the recipe id, or null. */
export function craftRecipe(recipe, player, world) {
  payCost(player.inv, recipe.cost);
  if (recipe.id === 'torch') player.torch = true;
  if (recipe.id === 'axe') player.axe = true;
  if (recipe.id === 'spear') player.spear = true;
  if (recipe.id === 'rod') player.rod = true;
  if (recipe.id === 'cloak') player.cloak = true;
  return recipe.id;
}

/** Is the player close enough to a campfire to cook? */
export function nearCampfire(world, x, y) {
  for (const f of world.fires) {
    if (Math.hypot(f.x - x, f.y - y) < 150) return f;
  }
  return null;
}

/** Cook at a campfire: a fish grills first, then venison roasts, then pork,
 *  then a crab grills into a cake, else berries become a meal. */
export function cookMealAtFire(player, world) {
  if (!nearCampfire(world, player.x, player.y)) return 'Cooking needs a campfire — stand by the flames (C).';
  if ((player.inv.fish || 0) > 0) {
    player.inv.fish -= 1;
    player.inv.grilled = (player.inv.grilled || 0) + 1;
    return 'Grilled fish ready — press Q to eat it (+50 hunger, +15 health).';
  }
  if ((player.inv.meat || 0) > 0) {
    player.inv.meat -= 1;
    player.inv.roast = (player.inv.roast || 0) + 1;
    return 'Roast venison ready — press Q to eat it (+65 hunger, +22 health).';
  }
  if ((player.inv.pork || 0) > 0) {
    player.inv.pork -= 1;
    player.inv.porkchop = (player.inv.porkchop || 0) + 1;
    return 'Roast pork ready — press Q to eat it (+58 hunger, +18 health).';
  }
  if ((player.inv.crab || 0) > 0) {
    player.inv.crab -= 1;
    player.inv.crabcake = (player.inv.crabcake || 0) + 1;
    return 'Grilled crab cake ready — press Q to eat it (+55 hunger, +16 health).';
  }
  if (!canAfford(player.inv, CONFIG.mealCost)) return 'A cooked meal needs 2 berries — or grill a fish (C) if you caught one.';
  payCost(player.inv, CONFIG.mealCost);
  player.inv.meals += 1;
  return 'Cooked meal ready — press Q to eat it (+45 hunger, +12 health).';
}

/** Eat the best food you carry: the golden fish first — the richest catch on
 *  the isle — then roast venison, roast pork, a crab cake, grilled fish,
 *  a meal, a honeycomb, a mushroom, a coconut, a hen's egg, a berry. */
export function eatBestFood(player) {
  if ((player.inv.golden || 0) > 0) {
    player.inv.golden -= 1;
    player.hunger = Math.min(CONFIG.hungerMax, player.hunger + CONFIG.goldenFood);
    player.health = Math.min(CONFIG.healthMax, player.health + CONFIG.goldenHeal);
    return { kind: 'golden', food: CONFIG.goldenFood };
  }
  if ((player.inv.roast || 0) > 0) {
    player.inv.roast -= 1;
    player.hunger = Math.min(CONFIG.hungerMax, player.hunger + CONFIG.roastFood);
    player.health = Math.min(CONFIG.healthMax, player.health + CONFIG.roastHeal);
    return { kind: 'roast', food: CONFIG.roastFood };
  }
  if ((player.inv.porkchop || 0) > 0) {
    player.inv.porkchop -= 1;
    player.hunger = Math.min(CONFIG.hungerMax, player.hunger + CONFIG.porkFood);
    player.health = Math.min(CONFIG.healthMax, player.health + CONFIG.porkHeal);
    return { kind: 'pork', food: CONFIG.porkFood };
  }
  if ((player.inv.crabcake || 0) > 0) {
    player.inv.crabcake -= 1;
    player.hunger = Math.min(CONFIG.hungerMax, player.hunger + CONFIG.crabFood);
    player.health = Math.min(CONFIG.healthMax, player.health + CONFIG.crabHeal);
    return { kind: 'crabcake', food: CONFIG.crabFood };
  }
  if ((player.inv.grilled || 0) > 0) {
    player.inv.grilled -= 1;
    player.hunger = Math.min(CONFIG.hungerMax, player.hunger + CONFIG.grilledFood);
    player.health = Math.min(CONFIG.healthMax, player.health + CONFIG.grilledHeal);
    return { kind: 'grilled', food: CONFIG.grilledFood };
  }
  if (player.inv.meals > 0) {
    player.inv.meals -= 1;
    player.hunger = Math.min(CONFIG.hungerMax, player.hunger + CONFIG.mealFood);
    player.health = Math.min(CONFIG.healthMax, player.health + CONFIG.mealHeal);
    return { kind: 'meal', food: CONFIG.mealFood };
  }
  if ((player.inv.honey || 0) > 0) {
    player.inv.honey -= 1;
    player.hunger = Math.min(CONFIG.hungerMax, player.hunger + CONFIG.honeyFood);
    player.health = Math.min(CONFIG.healthMax, player.health + CONFIG.honeyHeal);
    return { kind: 'honey', food: CONFIG.honeyFood };
  }
  if ((player.inv.shrooms || 0) > 0) {
    player.inv.shrooms -= 1;
    player.hunger = Math.min(CONFIG.hungerMax, player.hunger + CONFIG.shroomFood);
    player.health = Math.min(CONFIG.healthMax, player.health + CONFIG.shroomHeal);
    return { kind: 'shroom', food: CONFIG.shroomFood };
  }
  if ((player.inv.coconut || 0) > 0) {
    player.inv.coconut -= 1;
    player.hunger = Math.min(CONFIG.hungerMax, player.hunger + CONFIG.coconutFood);
    player.health = Math.min(CONFIG.healthMax, player.health + CONFIG.coconutHeal);
    return { kind: 'coconut', food: CONFIG.coconutFood };
  }
  if ((player.inv.eggs || 0) > 0) {
    player.inv.eggs -= 1;
    player.hunger = Math.min(CONFIG.hungerMax, player.hunger + CONFIG.eggFood);
    player.health = Math.min(CONFIG.healthMax, player.health + CONFIG.eggHeal);
    return { kind: 'egg', food: CONFIG.eggFood };
  }
  if (player.inv.berries > 0) {
    player.inv.berries -= 1;
    player.hunger = Math.min(CONFIG.hungerMax, player.hunger + CONFIG.berryFood);
    return { kind: 'berry', food: CONFIG.berryFood };
  }
  return null;
}
