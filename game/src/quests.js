// Ember Isle — quests. A shipwrecked survivor needs more than "survive": a chain
// of twenty-one goals turns gathering into a plan and gives the game an ending —
// light the signal fire and escape. Each step also shows its live progress, so
// the next goal is always visible at a glance. One file, one job: the quest
// chain, its progress, and what completing a step earns.
import { CONFIG } from './config.js';
import { shroomsReady } from './shrooms.js';

/** The quest chain, in order. `goal` is checked against live game state. */
export const QUEST_CHAIN = [
  { id: 'gather', title: 'Gather 6 wood', hint: 'Chop trees (E or click)' },
  { id: 'fire', title: 'Build a campfire', hint: 'Press B, then 1 — before dark' },
  { id: 'defend', title: 'Drive off a wolf', hint: 'Craft a torch, swing with Space' },
  { id: 'workbench', title: 'Build a workbench + craft an axe', hint: 'B, then 4 — then craft at the bench' },
  { id: 'spear', title: 'Craft a spear', hint: 'B, then 6 — at the workbench' },
  { id: 'hunt', title: 'Hunt a deer', hint: 'Spear a deer — it bolts, so corner it' },
  { id: 'cook', title: 'Cook a meal at the fire', hint: 'Grill a fish, roast meat, or cook berries (C)' },
  { id: 'trap', title: 'Set a fish trap', hint: 'B, then T — set it in the pond shallows, it fishes for you' },
  { id: 'crab', title: 'Catch a crab', hint: 'On the beach — run it down, press E up close' },
  { id: 'coconut', title: 'Crack a coconut', hint: 'Shake a beach palm (E) — a nut drops, eat it with Q' },
  { id: 'egg', title: 'Gather a hen\'s egg', hint: 'Hens scratch the grass — walk slow, take an egg (E), eat it with Q' },
  { id: 'honey', title: 'Take honey from the wild hive', hint: 'West of the landing, a hive hangs in an old tree — take the comb (E), eat it with Q' },
  { id: 'shroom', title: 'Pick a wild mushroom', hint: 'Red caps ring the grass south of the landing — pick one (E), eat it with Q' },
  { id: 'spring', title: 'Bathe in the hot spring', hint: 'East of the landing, steam rises off warm water — stand in it and mend' },
  { id: 'moon', title: 'Take a moon blessing', hint: 'North of the landing, old stones ring a hill — stand in the circle at night, while the runes glow' },
  { id: 'boarhunt', title: 'Hunt a wild boar', hint: 'It charges — sidestep the rush, then spear it' },
  { id: 'feast', title: 'Cook a meat feast', hint: 'Roast venison or pork at the fire (C)' },
  { id: 'dog', title: 'Befriend the stray dog', hint: 'Feed it raw meat or pork — stand close, press F' },
  { id: 'treasure', title: 'Dig up the buried treasure', hint: 'Open the bottle on the beach, then dig at the gold X' },
  { id: 'cloak', title: 'Sew a fur cloak', hint: 'Two wolf pelts at the workbench (B, then 0)' },
  { id: 'escape', title: 'Light the signal fire (Day 3+)', hint: 'B, then 8 — and sail home' },
];

export function createQuestLog() {
  return { index: 0, done: [], progressWood: 0 };
}

/** The quest the player is on now, or null when the chain is finished. */
export function currentQuest(log) {
  return log.index < QUEST_CHAIN.length ? QUEST_CHAIN[log.index] : null;
}

/** Mark the current quest done: heal a little, toast, and advance. */
export function completeQuest(log, player) {
  const quest = currentQuest(log);
  if (!quest) return null;
  log.done.push(quest.id);
  log.index += 1;
  player.health = Math.min(CONFIG.healthMax, player.health + CONFIG.questHeal);
  return quest;
}

/** Live progress for the current quest, as a short line for the HUD. */
export function questProgress(log, game) {
  const quest = currentQuest(log);
  if (!quest) return 'All quests done — escape!';
  const p = game.player;
  if (quest.id === 'gather') return `${Math.min(6, p.inv.wood + game.stats.gatheredWood)} / 6 wood`;
  if (quest.id === 'fire') return `${game.world.fires.length} / 1 campfire`;
  if (quest.id === 'defend') return `${Math.min(1, game.stats.wolvesDriven)} / 1 wolf driven off`;
  if (quest.id === 'workbench') {
    return game.world.workbenches.length > 0
      ? (p.axe ? 'axe crafted ✓' : 'workbench built — craft the axe')
      : '0 / 1 workbench';
  }
  if (quest.id === 'cook') return `${Math.min(1, game.stats.cooked)} / 1 meal cooked`;
  if (quest.id === 'trap') {
    if (game.world.traps && game.world.traps.length > 0) {
      return (game.stats.trapFish || 0) > 0 ? 'the trap is fishing for you ✓' : 'set — the fish come with time';
    }
    return '0 / 1 fish trap';
  }
  if (quest.id === 'crab') return `${Math.min(1, game.stats.crabsCaught || 0)} / 1 crab caught`;
  if (quest.id === 'coconut') return `${Math.min(1, game.stats.coconuts || 0)} / 1 coconut shaken down`;
  if (quest.id === 'egg') {
    if ((game.stats.eggs || 0) > 0) return 'an egg, gathered from the grass ✓';
    const waiting = game.hens ? game.hens.eggs.length : 0;
    return waiting > 0 ? `${waiting} egg${waiting === 1 ? '' : 's'} waiting in the grass` : 'the hens are still scratching — an egg comes with patience';
  }
  if (quest.id === 'honey') {
    if ((game.stats.honey || 0) > 0) return 'honey, taken from the hive ✓';
    return game.hive && game.hive.honey > 0 ? 'the comb hangs heavy in the west tree' : 'the bees are refilling the comb — patience';
  }
  if (quest.id === 'shroom') {
    if ((game.stats.shrooms || 0) > 0) return 'a mushroom, picked from the ring ✓';
    const up = game.shrooms ? shroomsReady(game.shrooms) : 0;
    return up > 0 ? `${up} cap${up === 1 ? '' : 's'} up in the ring — south of the landing` : 'the ring is regrowing — rain wakes it faster';
  }
  if (quest.id === 'spring') {
    const soaked = Math.floor(game.stats.soaked || 0);
    if (soaked >= CONFIG.springQuestSec) return 'warm through, mended ✓';
    return game.spring ? `${soaked} / ${CONFIG.springQuestSec} seconds soaked — the steam is east` : 'the steam is east of the landing';
  }
  if (quest.id === 'moon') {
    if ((game.stats.blessings || 0) > 0) return 'blessed by the old stones ✓';
    const charge = game.stones ? Math.floor(game.stones.charge) : 0;
    return game.sky && game.sky.isNight
      ? `${charge} / ${CONFIG.stonesChargeSec} seconds gathered — stand in the ring`
      : 'the runes wake at night — the stones are north';
  }
  if (quest.id === 'spear') return p.spear ? 'spear crafted ✓' : '0 / 1 spear';
  if (quest.id === 'hunt') return `${Math.min(1, game.stats.hunted || 0)} / 1 deer hunted`;
  if (quest.id === 'boarhunt') return `${Math.min(1, game.stats.boarhunted || 0)} / 1 boar hunted`;
  if (quest.id === 'feast') return `${Math.min(1, game.stats.feasts || 0)} / 1 feast cooked`;
  if (quest.id === 'dog') {
    if (game.dog && game.dog.tamed) return 'the dog is yours ✓';
    return (p.inv.meat || 0) + (p.inv.pork || 0) > 0 ? 'find the stray — then F to feed it' : 'the stray wants meat — hunt first';
  }
  if (quest.id === 'cloak') return p.cloak ? 'cloak worn ✓' : `${Math.min(2, p.inv.pelts || 0)} / 2 pelts`;
  if (quest.id === 'treasure') {
    const ev = game.events;
    if (ev && ev.treasure) return 'the map is open — dig at the gold X!';
    if (ev && ev.bottle) return 'a bottle glints on the beach — open it (E)';
    return 'the tide owes you a bottle — walk the beach at dawn';
  }
  if (quest.id === 'escape') return game.day >= 3 ? 'Day 3 — light it!' : `Day ${game.day} / 3`;
  return '';
}

/** Check the live game state and advance every quest that is now satisfied. */
export function updateQuests(log, game) {
  const completed = [];
  let quest = currentQuest(log);
  while (quest) {
    const p = game.player;
    let done = false;
    if (quest.id === 'gather') done = p.inv.wood + game.stats.gatheredWood >= 6 || p.inv.wood >= 6;
    else if (quest.id === 'fire') done = game.world.fires.length > 0;
    else if (quest.id === 'defend') done = game.stats.wolvesDriven > 0;
    else if (quest.id === 'workbench') done = game.world.workbenches.length > 0 && p.axe;
    else if (quest.id === 'cook') done = game.stats.cooked > 0;
    else if (quest.id === 'trap') done = !!(game.world.traps && game.world.traps.length > 0);
    else if (quest.id === 'crab') done = (game.stats.crabsCaught || 0) > 0;
    else if (quest.id === 'coconut') done = (game.stats.coconuts || 0) > 0;
    else if (quest.id === 'egg') done = (game.stats.eggs || 0) > 0;
    else if (quest.id === 'honey') done = (game.stats.honey || 0) > 0;
    else if (quest.id === 'shroom') done = (game.stats.shrooms || 0) > 0;
    else if (quest.id === 'spring') done = (game.stats.soaked || 0) >= CONFIG.springQuestSec;
    else if (quest.id === 'moon') done = (game.stats.blessings || 0) > 0;
    else if (quest.id === 'spear') done = p.spear === true;
    else if (quest.id === 'hunt') done = (game.stats.hunted || 0) > 0;
    else if (quest.id === 'boarhunt') done = (game.stats.boarhunted || 0) > 0;
    else if (quest.id === 'feast') done = (game.stats.feasts || 0) > 0;
    else if (quest.id === 'dog') done = (game.stats.dogTamed || 0) > 0 || (game.dog && game.dog.tamed);
    else if (quest.id === 'treasure') done = (game.stats.treasureDug || 0) > 0;
    else if (quest.id === 'cloak') done = p.cloak === true;
    else if (quest.id === 'escape') done = game.state === 'won';
    if (!done) break;
    completed.push(completeQuest(log, p));
    quest = currentQuest(log);
  }
  return completed;
}
