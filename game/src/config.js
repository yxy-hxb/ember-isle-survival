// Ember Isle — tuning constants. One place for every number that shapes the game,
// so difficulty can be read (and tweaked) without hunting through the logic.
export const CONFIG = {
  viewW: 1280,
  viewH: 720,
  worldW: 2200,
  worldH: 1500,
  playerSpeed: 245,
  playerRadius: 20,
  dayLengthSec: 120, // one full day+night cycle
  nightStart: 0.55, // fraction of the day clock when dusk begins
  nightEnd: 0.95, // fraction when dawn breaks
  hungerMax: 100,
  hungerDrainPerSec: 0.55, // a careful player eats about once a day
  berryFood: 26,
  mealFood: 45, // cooked meal: more hunger and heals, but costs 2 berries
  mealHeal: 12,
  grilledFood: 50, // grilled fish: a fine meal, costs 1 fish at a campfire
  grilledHeal: 15,
  roastFood: 65, // roast venison: the finest meal on the isle, 1 meat at a campfire
  roastHeal: 22,
  herbHeal: 18, // a medicinal herb, eaten raw with H
  healthMax: 100,
  starveDps: 2.2,
  shelterHealPerSec: 1.6,
  wolfBite: 9,
  alphaBite: 14,
  wolfBiteCooldownSec: 1.1,
  torchSwingRange: 78,
  spearSwingRange: 118, // a crafted spear reaches much further than a torch
  torchSwingArc: 1.9,
  spearSwingArc: 2.2,
  torchDamage: 34,
  spearDamage: 55,
  spikeDamage: 20, // a wolf that steps on a spike trap is hurt and flees
  torchLightRadius: 240,
  campfireLightRadius: 320,
  signalLightRadius: 380,
  campfireCost: { wood: 5, stone: 3 },
  shelterCost: { wood: 8 },
  torchCost: { wood: 2 },
  workbenchCost: { wood: 6, stone: 4 },
  axeCost: { wood: 3, stone: 2 }, // crafted at the workbench
  spearCost: { wood: 4, stone: 2 }, // crafted at the workbench
  spikeCost: { wood: 4 },
  signalCost: { wood: 10, stone: 6 }, // the escape: light it on day 3+
  rodCost: { wood: 3, stone: 2 }, // crafted at the workbench
  cloakCost: { pelts: 2 }, // crafted at the workbench, from wolf pelts
  mealCost: { berries: 2 }, // cooked at a campfire
  fishCatchCooldownSec: 1.2, // a cast takes a moment; the pond is not a buffet
  peltDropChance: 0.6, // a driven-off wolf usually leaves its pelt behind
  cloakBiteFactor: 0.65, // a fur cloak soaks up a third of every bite
  peltPickupRadius: 40,
  gatherRange: 96,
  gatherWoodPerTree: 3,
  gatherWoodPerTreeAxe: 6, // a stone axe doubles every chop
  gatherStonePerRock: 2,
  gatherStonePerRockAxe: 4,
  gatherBerriesPerBush: 3,
  wolfHealth: 68,
  alphaHealth: 150,
  deerHealth: 40, // two torch hits — or one clean spear thrust
  deerWanderSpeed: 42, // a grazing deer's amble
  deerFleeSpeed: 208, // fast — but the survivor (245) is faster
  deerFleeRadius: 150, // a deer bolts when a hunter or a wolf comes this close
  herdSize: 4, // the isle's deer herd, replaced as members are taken
  deerRespawnSec: 16, // a new deer wanders in a while after one is taken
  stormChance: 0.35, // from day 3, some rain squalls turn into thunderstorms
  wolfSpeed: 132,
  alphaSpeed: 158,
  wolfFearRadius: 190, // wolves will not enter campfire light
  maxWolves: 7,
  questHeal: 10, // finishing a quest steadies you: +10 health
};

// Cost label helpers used by the build menu and the HUD.
export function costText(cost) {
  return Object.entries(cost)
    .map(([k, v]) => `${v} ${k}`)
    .join(' + ');
}
export function canAfford(inv, cost) {
  return Object.entries(cost).every(([k, v]) => (inv[k] || 0) >= v);
}
export function payCost(inv, cost) {
  for (const [k, v] of Object.entries(cost)) inv[k] -= v;
}
