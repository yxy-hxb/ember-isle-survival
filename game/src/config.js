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
  trapCost: { wood: 5, stone: 2 }, // built at the pond: it fishes while you work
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
  boarHealth: 70, // tougher than a deer: two spear thrusts, three torch hits
  boarCount: 3, // wild boars rooting in the woods, replaced as they are taken
  boarWanderSpeed: 36, // a boar's rooting amble through the trees
  boarAggroRadius: 95, // come this close and the boar lowers its head
  boarWindupSec: 0.5, // it paws the ground this long before it charges
  boarChargeSpeed: 265, // a charge outruns the survivor (245) — sidestep it
  boarChargeSec: 0.55, // a charge covers about 145px, then the boar recovers
  boarChargeDamage: 12, // a charge hits harder than a wolf bite (9)
  boarChargeCooldownSec: 2.6, // a boar needs a breather before charging again
  boarRespawnSec: 22, // a new boar wanders in a while after one is taken
  porkFood: 58, // roast pork: between grilled fish (50) and roast venison (65)
  porkHeal: 18, // roast pork heals between grilled fish (15) and venison (22)
  goldenFishChance: 0.12, // one cast in eight or so hooks the pond's golden fish
  goldenFood: 80, // the golden fish: the richest meal on the isle
  goldenHeal: 30, // and the strongest heal — a catch worth framing
  palmNuts: 2, // every beach palm carries two coconuts, renewed each dawn
  coconutFood: 34, // a coconut: food and drink in one shell
  coconutHeal: 8, // its milk steadies you a little, too
  trapCatchSec: 40, // a set fish trap lands a fish this often, left alone
  trapMaxFish: 2, // and holds at most two before it must be emptied (E)
  trapShallows: 1.35, // a trap fishes only inside this pond-ellipse factor
  beachTreasureMax: 3, // the sand holds at most three starfish and three shells at once
  starfishChance: 0.85, // most dawns leave a starfish; a second rides a kinder tide
  shellChance: 0.85, // shells wash up on the same tide
  crabCount: 5, // red crabs scuttling the sand ring, replaced as they are caught
  crabCatchRange: 72, // close enough to grab: press E and the crab is yours
  crabFleeRadius: 105, // a crab sidesteps away from anything this close
  crabFleeSpeed: 178, // a bursting crab is quick — but the survivor is quicker
  crabRespawnSec: 10, // a new crab scuttles in a while after one is caught
  crabFood: 55, // a grilled crab cake: between grilled fish (50) and pork (58)
  crabHeal: 16, // and it heals between grilled fish (15) and roast pork (18)
  henCount: 3, // wild hens scratching the grass, replaced by no one — they are the isle's own
  henWanderSpeed: 26, // a hen's scratching amble across the grass
  henFleeRadius: 80, // come this close and the hen bursts away, wings half-open
  henFleeSpeed: 138, // a burst of hen is quick — but she tires and settles again
  eggLaySec: 55, // a contented hen lays about an egg a minute
  eggMax: 4, // the grass holds at most four unclaimed eggs at once
  eggFood: 22, // an egg: a small meal, no fire, no cooking — found food
  eggHeal: 6, // and it steadies you a little, like all fresh food does
  honeyFood: 40, // a honeycomb: the sweetest found food — richer than a coconut, short of a cooked meal
  honeyHeal: 12, // and it heals like a meal does; the hive asks patience, not fire
  hiveRegrowSec: 55, // an emptied hive is heavy with comb again in under a minute
  shroomFood: 20, // a wild mushroom: a healer's snack — modest food, real mending
  shroomHeal: 20, // picked from the ring and eaten raw with Q, no fire, no cooking
  shroomRegrowSec: 40, // a picked cap pushes back up in well under a minute
  shroomSpots: 5, // the fairy ring south of the landing holds five caps at once
  springHealPerSec: 2.4, // the hot spring's warmth: steadier than a shelter's rest, if you stand in it
  springRadius: 50, // stand this close to the pool's heart and you are in the water
  springQuestSec: 5, // a first real soak: five counted seconds in the spring
  springBadgeSec: 25, // the Warm Bath badge asks twenty-five counted seconds, all told
  stonesRadius: 58, // stand this close to the ring's heart and you are inside the stones
  stonesChargeSec: 12, // twelve counted night-seconds in the ring gather one moon blessing
  stonesHeal: 20, // a blessing mends like a good meal and a warm fire together
  stonesFood: 20, // and it feeds, too — moonlight is the isle's strangest supper
  stonesBadgeCount: 3, // the Moonwatcher badge asks three blessings, three brave nights
  bloodMoonChance: 0.35, // from day 3, some nights the moon rises red
  bloodMoonWolfBonus: 2, // a blood moon's pack holds two extra wolves
  crateChance: 0.6, // most dawns, the tide leaves a supply crate on the beach
  bottleChance: 0.5, // half of dawns, a message in a bottle washes ashore too
  dogFeedRadius: 120, // stand this close to the stray dog and press F to feed it
  dogBarkRadius: 210, // a tamed dog barks any wolf this close into fleeing
  dogBarkScareSec: 1.4, // a barked-at wolf runs for this long
  seedChance: 0.3, // a gathered bush now and then drops a plantable seed too
  sproutGrowSec: 50, // a planted seed grows into a berry bush in under a minute
  autumnDay: 4, // from this day the isle turns: gold trees, falling leaves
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
