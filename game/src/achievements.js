// Ember Isle — achievements. Surviving is a score; this is the cabinet of
// moments the isle remembers: the first wolf pack seen off, the golden fish,
// the night the moon burned red and you were still standing at dawn. Twenty-one
// badges hang here, each earned by a deed the stats already count — checked
// every frame, celebrated with a toast and a fanfare the moment one lands,
// and lined up on the end screens so a finished run shows what it was worth.
// One file, one job: the badges, when they are earned, and how they are shown.
import { CONFIG } from './config.js';
import { QUEST_CHAIN } from './quests.js';

export const ACHIEVEMENTS = [
  { id: 'pathfinder', icon: '🧭', name: 'Pathfinder', chip: 'PATHFINDER', desc: 'Finish 7 quests' },
  { id: 'isle-master', icon: '👑', name: 'Master of the Isle', chip: 'MASTER', desc: 'Finish the whole quest chain' },
  { id: 'wolfbane', icon: '🐺', name: 'Wolfbane', chip: 'WOLFBANE', desc: 'Drive off 10 wolves' },
  { id: 'deer-hunter', icon: '🦌', name: 'Deer Hunter', chip: 'DEER HUNTER', desc: 'Hunt 3 deer' },
  { id: 'boar-slayer', icon: '🐗', name: 'Boar Slayer', chip: 'BOAR SLAYER', desc: 'Hunt 2 boars' },
  { id: 'crab-catcher', icon: '🦀', name: 'Crab Catcher', chip: 'CRAB CATCHER', desc: 'Catch 3 crabs by hand' },
  { id: 'beachcomber', icon: '🦪', name: 'Beachcomber', chip: 'BEACHCOMBER', desc: 'Comb 5 treasures from the sand' },
  { id: 'coconut-cracker', icon: '🥥', name: 'Coconut Cracker', chip: 'COCONUTS', desc: 'Shake 3 coconuts from the palms' },
  { id: 'egg-hunter', icon: '🥚', name: 'Egg Hunter', chip: 'EGG HUNTER', desc: 'Gather 4 eggs from the grass' },
  { id: 'beekeeper', icon: '🍯', name: 'Beekeeper', chip: 'BEEKEEPER', desc: 'Take 3 honeycombs from the wild hive' },
  { id: 'forager', icon: '🍄', name: 'Forager', chip: 'FORAGER', desc: 'Pick 5 wild mushrooms' },
  { id: 'warm-bath', icon: '♨️', name: 'Warm Bath', chip: 'WARM BATH', desc: 'Soak 25 seconds in the hot spring' },
  { id: 'moonwatcher', icon: '🌙', name: 'Moonwatcher', chip: 'MOONWATCHER', desc: 'Take 3 moon blessings at the standing stones' },
  { id: 'green-thumb', icon: '🌱', name: 'Green Thumb', chip: 'GREEN THUMB', desc: 'Plant 3 berry seeds' },
  { id: 'best-friend', icon: '🐕', name: 'Best Friend', chip: 'BEST FRIEND', desc: 'Befriend the stray dog' },
  { id: 'golden-touch', icon: '🌟', name: 'Golden Touch', chip: 'GOLDEN TOUCH', desc: 'Catch the golden fish' },
  { id: 'patient-fisher', icon: '🪤', name: 'Patient Fisher', chip: 'TRAPPER', desc: 'Let a fish trap catch 3 fish' },
  { id: 'salvager', icon: '📦', name: 'Salvager', chip: 'SALVAGER', desc: 'Open 2 washed-up crates' },
  { id: 'treasure-hunter', icon: '💎', name: 'Treasure Hunter', chip: 'TREASURE', desc: 'Dig up the buried treasure' },
  { id: 'blood-moon-survivor', icon: '🩸', name: 'Blood Moon Survivor', chip: 'BLOOD MOON', desc: 'Survive a blood moon night' },
  { id: 'autumn-witness', icon: '🍂', name: 'Autumn Witness', chip: 'AUTUMN', desc: 'See the isle turn to autumn' },
];

export function createAchievements() {
  return { unlocked: [] };
}

/** Has this run earned the badge? Reads only live game state and stats. */
function earned(game, id) {
  const s = game.stats;
  switch (id) {
    case 'pathfinder': return game.quests.done.length >= 7;
    case 'isle-master': return game.quests.done.length >= QUEST_CHAIN.length;
    case 'wolfbane': return (s.wolvesDriven || 0) >= 10;
    case 'deer-hunter': return (s.hunted || 0) >= 3;
    case 'boar-slayer': return (s.boarhunted || 0) >= 2;
    case 'crab-catcher': return (s.crabsCaught || 0) >= 3;
    case 'beachcomber': return (s.starfish || 0) + (s.shells || 0) >= 5;
    case 'coconut-cracker': return (s.coconuts || 0) >= 3;
    case 'egg-hunter': return (s.eggs || 0) >= 4;
    case 'beekeeper': return (s.honey || 0) >= 3;
    case 'forager': return (s.shrooms || 0) >= 5;
    case 'warm-bath': return (s.soaked || 0) >= CONFIG.springBadgeSec;
    case 'moonwatcher': return (s.blessings || 0) >= CONFIG.stonesBadgeCount;
    case 'green-thumb': return (s.seedsPlanted || 0) >= 3;
    case 'best-friend': return (s.dogTamed || 0) >= 1;
    case 'golden-touch': return (s.golden || 0) >= 1;
    case 'patient-fisher': return (s.trapFish || 0) >= 3;
    case 'salvager': return (s.cratesOpened || 0) >= 2;
    case 'treasure-hunter': return (s.treasureDug || 0) >= 1;
    case 'blood-moon-survivor': return (s.bloodMoons || 0) >= 1;
    case 'autumn-witness': return game.day >= CONFIG.autumnDay;
    default: return false;
  }
}

/** Check every badge against the run so far; returns the newly earned ones
 *  (the caller toasts and plays the fanfare for each). */
export function checkAchievements(game) {
  const fresh = [];
  if (!game.achievements || !game.quests) return fresh;
  for (const badge of ACHIEVEMENTS) {
    if (game.achievements.unlocked.includes(badge.id)) continue;
    if (earned(game, badge.id)) {
      game.achievements.unlocked.push(badge.id);
      fresh.push(badge);
    }
  }
  return fresh;
}

/** The cabinet, drawn on the end screens: a gold count line and one chip
 *  per earned badge — icon in a ring, name beneath. Unearned runs show the
 *  empty promise instead, so the cabinet itself is a reason to play again. */
export function drawAchievementChips(ctx, game, cx, y) {
  const unlocked = game.achievements ? game.achievements.unlocked : [];
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23d';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(`🏆 ACHIEVEMENTS  ${unlocked.length} / ${ACHIEVEMENTS.length}`, cx, y);
  if (unlocked.length === 0) {
    ctx.fillStyle = '#c9d6bd';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('None yet — hunt, fish, plant, dig and befriend, and the isle will remember.', cx, y + 26);
    ctx.restore();
    return;
  }
  const badges = ACHIEVEMENTS.filter((b) => unlocked.includes(b.id));
  const chipW = 62, chipH = 52, gap = 6;
  const totalW = badges.length * chipW + (badges.length - 1) * gap;
  let x = cx - totalW / 2;
  for (const badge of badges) {
    ctx.fillStyle = 'rgba(255,210,61,0.18)';
    ctx.beginPath(); ctx.roundRect(x, y + 12, chipW, chipH, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(255,210,61,0.6)';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.roundRect(x, y + 12, chipW, chipH, 10); ctx.stroke();
    ctx.font = '21px system-ui, sans-serif';
    ctx.fillText(badge.icon, x + chipW / 2, y + 39);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 7.5px system-ui, sans-serif';
    ctx.fillText(badge.chip || badge.name.toUpperCase(), x + chipW / 2, y + 58);
    x += chipW + gap;
  }
  ctx.restore();
}
