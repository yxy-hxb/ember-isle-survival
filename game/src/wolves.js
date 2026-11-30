// Ember Isle — wolves. They spawn after dark, stalk the player, and refuse to
// enter campfire light. One file, one job: wolf behaviour and nothing else.
import { CONFIG } from './config.js';
import { insideFireLight, isOnLand, spawnParticles } from './world.js';

export function createWolfPack() {
  return { wolves: [], spawnTimer: 6, howlTimer: 20 };
}

/** How many wolves the night should hold: more each night, capped. */
export function wolvesForNight(day) {
  return Math.min(1 + Math.floor(day / 1), CONFIG.maxWolves);
}

function spawnWolf(pack, player, rng) {
  const angle = Math.random() * Math.PI * 2;
  const dist = 620 + Math.random() * 260;
  let x = player.x + Math.cos(angle) * dist;
  let y = player.y + Math.sin(angle) * dist;
  x = Math.max(80, Math.min(CONFIG.worldW - 80, x));
  y = Math.max(80, Math.min(CONFIG.worldH - 80, y));
  if (!isOnLand(x, y)) { x = player.x + 420; y = player.y; }
  pack.wolves.push({
    x, y, hp: CONFIG.wolfHealth, speed: CONFIG.wolfSpeed * (0.9 + Math.random() * 0.25),
    biteTimer: 0, state: 'stalk', pause: 0, dir: 1, growl: 0,
  });
}

export function updateWolves(pack, dt, player, world, isNight, day, onBite, onHowl) {
  // Spawning: only at night, ramping with the day count.
  if (isNight) {
    pack.spawnTimer -= dt;
    const want = wolvesForNight(day);
    if (pack.spawnTimer <= 0 && pack.wolves.length < want) {
      spawnWolf(pack, player, Math.random);
      pack.spawnTimer = 7 + Math.random() * 6;
    }
    pack.howlTimer -= dt;
    if (pack.howlTimer <= 0) { pack.howlTimer = 18 + Math.random() * 14; onHowl(); }
  }
  for (const w of pack.wolves) {
    w.biteTimer -= dt;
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
    w.growl = Math.max(0, w.growl - dt);
    // Wolves stay on the island.
    w.x = Math.max(60, Math.min(CONFIG.worldW - 60, w.x));
    w.y = Math.max(60, Math.min(CONFIG.worldH - 60, w.y));
  }
  pack.wolves = pack.wolves.filter((w) => w.hp > 0);
}

/** A torch swing hits every wolf in range and arc in front of the player. */
export function swingTorch(pack, player, world, angle) {
  let hits = 0;
  for (const w of pack.wolves) {
    const d = Math.hypot(w.x - player.x, w.y - player.y);
    if (d > CONFIG.torchSwingRange + 26) continue;
    const a = Math.atan2(w.y - player.y, w.x - player.x);
    let diff = Math.abs(a - angle);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff < CONFIG.torchSwingArc) {
      w.hp -= CONFIG.torchDamage;
      w.state = 'flee';
      w.pause = 1.6;
      spawnParticles(world, w.x, w.y, '#ffb347', 10, 90);
      hits++;
    }
  }
  return hits;
}
