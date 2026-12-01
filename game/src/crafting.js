// Ember Isle — crafting. Gathering alone will not save you: wood and stone become
// tools at a workbench, berries become a cooked meal at a campfire, and every
// craft is a trade — spend one resource to save another. One file, one job:
// the recipes, what they need, and what they give back.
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
];

/** Can this recipe be crafted right now? Returns a reason when it cannot. */
export function craftableReason(recipe, inv, world, day) {
  if (recipe.needs === 'workbench' && world.workbenches.length === 0) return 'Needs a WORKBENCH first (build one with B).';
  if (recipe.needs === 'day3' && day < 3) return 'The signal fire can only be lit from Day 3.';
  if (recipe.id === 'torch' && inv.torch) return 'You already carry a torch.';
  if (recipe.id === 'axe' && inv.axe) return 'You already carry an axe.';
  if (recipe.id === 'spear' && inv.spear) return 'You already carry a spear.';
  if (!canAfford(inv, recipe.cost)) return `Needs ${Object.entries(recipe.cost).map(([k, v]) => `${v} ${k}`).join(' + ')}.`;
  return null;
}

/** Apply a craft the player can afford. Returns the recipe id, or null. */
export function craftRecipe(recipe, player, world) {
  payCost(player.inv, recipe.cost);
  if (recipe.id === 'torch') player.torch = true;
  if (recipe.id === 'axe') player.axe = true;
  if (recipe.id === 'spear') player.spear = true;
  return recipe.id;
}

/** Is the player close enough to a campfire to cook? */
export function nearCampfire(world, x, y) {
  for (const f of world.fires) {
    if (Math.hypot(f.x - x, f.y - y) < 150) return f;
  }
  return null;
}

/** Cook 2 berries into 1 meal at a campfire. Returns a message for the toast. */
export function cookMealAtFire(player, world) {
  if (!nearCampfire(world, player.x, player.y)) return 'Cooking needs a campfire — stand by the flames (C).';
  if (!canAfford(player.inv, CONFIG.mealCost)) return 'A cooked meal needs 2 berries.';
  payCost(player.inv, CONFIG.mealCost);
  player.inv.meals += 1;
  return 'Cooked meal ready — press Q to eat it (+45 hunger, +12 health).';
}

/** Eat the best food you carry: a cooked meal first, else a raw berry. */
export function eatBestFood(player) {
  if (player.inv.meals > 0) {
    player.inv.meals -= 1;
    player.hunger = Math.min(CONFIG.hungerMax, player.hunger + CONFIG.mealFood);
    player.health = Math.min(CONFIG.healthMax, player.health + CONFIG.mealHeal);
    return { kind: 'meal', food: CONFIG.mealFood };
  }
  if (player.inv.berries > 0) {
    player.inv.berries -= 1;
    player.hunger = Math.min(CONFIG.hungerMax, player.hunger + CONFIG.berryFood);
    return { kind: 'berry', food: CONFIG.berryFood };
  }
  return null;
}
