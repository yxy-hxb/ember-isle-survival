// Ember Isle — tuning constants. One place for every number that shapes the game,
// so difficulty can be read (and tweaked) without hunting through the logic.
export const CONFIG = {
  viewW: 1280,
  viewH: 720,
  worldW: 2200,
  worldH: 1500,
  playerSpeed: 235,
  playerRadius: 20,
  dayLengthSec: 120, // one full day+night cycle
  nightStart: 0.55, // fraction of the day clock when dusk begins
  nightEnd: 0.95, // fraction when dawn breaks
  hungerMax: 100,
  hungerDrainPerSec: 0.55, // a careful player eats about once a day
  berryFood: 26,
  healthMax: 100,
  starveDps: 2.2,
  shelterHealPerSec: 1.6,
  wolfBite: 9,
  wolfBiteCooldownSec: 1.1,
  torchSwingRange: 78,
  torchSwingArc: 1.9,
  torchDamage: 34,
  torchLightRadius: 210,
  campfireLightRadius: 260,
  campfireCost: { wood: 5, stone: 3 },
  shelterCost: { wood: 8 },
  torchCost: { wood: 2 },
  gatherRange: 92,
  gatherWoodPerTree: 3,
  gatherStonePerRock: 2,
  gatherBerriesPerBush: 3,
  wolfHealth: 68,
  wolfSpeed: 132,
  wolfFearRadius: 190, // wolves will not enter campfire light
  maxWolves: 5,
  dayScorePerDay: 100,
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
