// Ember Isle — wolves. They spawn after dark, stalk the player, and refuse to
// enter campfire light. From the second night an ALPHA leads the pack: bigger,
// faster, red-eyed, and it bites harder. Spike traps hurt them. One file, one
// job: wolf behaviour and nothing else.
import { CONFIG } from './config.js';
import { insideFireLight, isOnLand, spawnParticles, spikeTrapAt } from './world.js';

export function createWolfPack() {
  return { wolves: [], spawnTimer: 6, howlTimer: 20, alphaSpawnedTonight: false };
}

/** How many wolves the night should hold: more each night, capped. */
export function wolvesForNight(day) {
  return Math.min(2 + day, CONFIG.maxWolves);
}

function spawnWolf(pack, player, rng, alpha = false) {
  const angle = Math.random() * Math.PI * 2;
  const dist = 620 + Math.random() * 260;
  let x = player.x + Math.cos(angle) * dist;
  let y = player.y + Math.sin(angle) * dist;
  x = Math.max(80, Math.min(CONFIG.worldW - 80, x));
  y = Math.max(80, Math.min(CONFIG.worldH - 80, y));
  if (!isOnLand(x, y)) { x = player.x + 420; y = player.y; }
  pack.wolves.push({
    x, y,
    hp: alpha ? CONFIG.alphaHealth : CONFIG.wolfHealth,
    maxHp: alpha ? CONFIG.alphaHealth : CONFIG.wolfHealth,
    speed: (alpha ? CONFIG.alphaSpeed : CONFIG.wolfSpeed) * (0.9 + Math.random() * 0.25) * (pack.bloodMoon ? 1.12 : 1),
    bite: alpha ? CONFIG.alphaBite : CONFIG.wolfBite,
    alpha,
    biteTimer: 0, state: 'stalk', pause: 0, dir: 1, growl: 0, flashT: 0,
  });
}

/** The alpha leads the pack: one per night from night 2, bigger and red-eyed. */
export function spawnAlphaWolf(pack, player) {
  spawnWolf(pack, player, Math.random, true);
  pack.alphaSpawnedTonight = true;
}

export function updateWolves(pack, dt, player, world, isNight, day, onBite, onHowl, onDown = null) {
  // Spawning: only at night, ramping with the day count.
  if (isNight) {
    pack.spawnTimer -= dt;
    // A blood moon's pack runs bigger: two extra wolves under a red moon.
    const want = wolvesForNight(day) + (pack.bloodMoon ? CONFIG.bloodMoonWolfBonus : 0);
    if (pack.spawnTimer <= 0 && pack.wolves.length < want) {
      spawnWolf(pack, player, Math.random);
      pack.spawnTimer = 7 + Math.random() * 6;
    }
    if (day >= 2 && !pack.alphaSpawnedTonight) spawnAlphaWolf(pack, player);
    pack.howlTimer -= dt;
    if (pack.howlTimer <= 0) { pack.howlTimer = 18 + Math.random() * 14; onHowl(); }
  } else {
    pack.alphaSpawnedTonight = false;
  }
  for (const w of pack.wolves) {
    w.biteTimer -= dt;
    w.flashT = Math.max(0, (w.flashT || 0) - dt); // the white hit-flash fades fast
    const dx = player.x - w.x;
    const dy = player.y - w.y;
    const dist = Math.hypot(dx, dy) || 1;
    w.dir = dx >= 0 ? 1 : -1;
    const inFire = insideFireLight(world, w.x, w.y);
    const playerInFire = insideFireLight(world, player.x, player.y);
    if (w.state === 'flee') {
      w.pause -= dt;
      w.x -= (dx / dist) * w.speed * 1.15 * dt;
      w.y -= (dy / dist) * w.speed * 1.15 * dt;
      if (w.pause <= 0) w.state = 'stalk';
    } else if (inFire || (playerInFire && dist < CONFIG.wolfFearRadius)) {
      // Circle the firelight's edge, snarling, but never step into it.
      const ang = Math.atan2(dy, dx) + dt * 0.55;
      const r = CONFIG.campfireLightRadius * 0.9;
      const cx = player.x - Math.cos(ang) * r;
      const cy = player.y - Math.sin(ang) * r;
      w.x += (cx - w.x) * dt * 1.4;
      w.y += (cy - w.y) * dt * 1.4;
      w.growl = Math.max(w.growl, 0.4);
    } else if (dist > 46) {
      // Stalk: close in, with a hunting pause every few seconds.
      w.pause -= dt;
      const speed = w.pause > 0 ? w.speed * 0.25 : w.speed;
      w.x += (dx / dist) * speed * dt;
      w.y += (dy / dist) * speed * dt;
      if (Math.random() < dt * 0.12) w.pause = 0.9;
    } else if (w.biteTimer <= 0) {
      w.biteTimer = CONFIG.wolfBiteCooldownSec;
      onBite(w);
    }
    // A spike trap springs whenever a wolf steps on it, circling or stalking.
    const trap = spikeTrapAt(world, w.x, w.y);
    if (trap && w.state !== 'flee') {
      w.hp -= CONFIG.spikeDamage;
      w.state = 'flee';
      w.pause = 1.8;
      spawnParticles(world, w.x, w.y, '#ffb347', 14, 110);
    }
    w.growl = Math.max(0, w.growl - dt);
    // Wolves stay on the island.
    w.x = Math.max(60, Math.min(CONFIG.worldW - 60, w.x));
    w.y = Math.max(60, Math.min(CONFIG.worldH - 60, w.y));
  }
  // Wolves that went down leave the pack — and the caller hears about each
  // one, so a driven-off wolf can drop its pelt for the player to pick up.
  const down = pack.wolves.filter((w) => w.hp <= 0);
  pack.wolves = pack.wolves.filter((w) => w.hp > 0);
  if (onDown) for (const w of down) onDown(w);
}

/** A torch (or spear) swing hits every wolf in range and arc in front of the player.
 *  Returns the wolves it struck, so the caller can show the damage it dealt. */
export function swingTorch(pack, player, world, angle, damage = CONFIG.torchDamage, range = CONFIG.torchSwingRange, arc = CONFIG.torchSwingArc) {
  const struck = [];
  for (const w of pack.wolves) {
    const d = Math.hypot(w.x - player.x, w.y - player.y);
    if (d > range + 26) continue;
    const a = Math.atan2(w.y - player.y, w.x - player.x);
    let diff = Math.abs(a - angle);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff < arc) {
      w.hp -= damage;
      w.flashT = 0.18; // the hit reads instantly: the wolf flashes white
      w.state = 'flee';
      w.pause = 1.6;
      spawnParticles(world, w.x, w.y, '#ffb347', 10, 90);
      struck.push(w);
    }
  }
  return struck;
}
