// Ember Isle — quests. A shipwrecked survivor needs more than "survive": a chain
// of five goals turns gathering into a plan and gives the game an ending —
// light the signal fire and escape. One file, one job: the quest chain, its
// progress, and what completing a step earns.
import { CONFIG } from './config.js';

/** The quest chain, in order. `goal` is checked against live game state. */
export const QUEST_CHAIN = [
  { id: 'gather', title: 'Gather 6 wood', hint: 'Chop trees (E or click)' },
  { id: 'fire', title: 'Build a campfire', hint: 'Press B, then 1 — before dark' },
  { id: 'defend', title: 'Drive off a wolf', hint: 'Craft a torch, swing with Space' },
  { id: 'workbench', title: 'Build a workbench + craft an axe', hint: 'B, then 4 — then craft at the bench' },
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
    else if (quest.id === 'escape') done = game.state === 'won';
    if (!done) break;
    completed.push(completeQuest(log, p));
    quest = currentQuest(log);
  }
  return completed;
}
