// Ember Isle — foraging. The pond and the undergrowth were decoration; now
// they feed you. Fish the pond with a rod, pick medicinal herbs that heal on
// the spot, and skin the wolves you drive off — their pelts become a fur cloak
// that soaks up bites. This file also owns the ambient life: fireflies at
// night and birds by day, so the isle feels alive even when nothing hunts you.
// One file, one job: everything you gather beyond wood, stone and berries.
import { CONFIG } from './config.js';
import { spawnParticles, addFloater } from './world.js';

// ---------- fishing ----------

/** Is the player close enough to the pond's edge to cast a line? */
export function nearPond(world, x, y) {
  const pond = world.pond;
  if (!pond) return false;
  const dx = (x - pond.x) / pond.rx;
  const dy = (y - pond.y) / pond.ry;
  return Math.sqrt(dx * dx + dy * dy) < 1.55;
}

/** A catch: a splash, a floater, and a fish in hand. One cast in a while
 *  hooks the pond's golden fish instead — the richest meal on the isle,
 *  eaten raw from the catch with Q. Returns true when something bit. */
export function tryFish(game) {
  const p = game.player;
  if (!p.rod) return false;
  if (game.fishCooldown > 0) return false;
  game.fishCooldown = CONFIG.fishCatchCooldownSec;
  const pond = game.world.pond;
  const sx = p.x + (pond.x - p.x) * 0.35;
  const sy = p.y + (pond.y - p.y) * 0.35;
  if (Math.random() < CONFIG.goldenFishChance) {
    p.inv.golden = (p.inv.golden || 0) + 1;
    game.stats.golden = (game.stats.golden || 0) + 1;
    spawnParticles(game.world, sx, sy, '#ffd23d', 18, 130);
    spawnParticles(game.world, sx, sy, '#fff3b0', 10, 90);
    addFloater(game.world, p.x, p.y - 34, '★ GOLDEN FISH!', '#ffd23d');
    return true;
  }
  p.inv.fish += 1;
  game.stats.fished = (game.stats.fished || 0) + 1;
  spawnParticles(game.world, sx, sy, '#7ec8f2', 12, 110);
  spawnParticles(game.world, sx, sy, '#ffffff', 6, 70);
  addFloater(game.world, p.x, p.y - 34, '+1 FISH', '#7ec8f2');
  return true;
}

// ---------- medicinal herbs ----------

/** Chew a herb raw: +18 health, one herb gone. Returns true when it helped. */
export function useHerb(player) {
  if ((player.inv.herbs || 0) <= 0) return 'no-herb';
  if (player.health >= CONFIG.healthMax) return 'full-health';
  player.inv.herbs -= 1;
  player.health = Math.min(CONFIG.healthMax, player.health + CONFIG.herbHeal);
  return 'used';
}

// ---------- wolf pelts and the fur cloak ----------

/** A wolf that goes down leaves its pelt behind: always for an alpha, usually. */
export function dropPelt(world, wolf) {
  if (!wolf.alpha && Math.random() >= CONFIG.peltDropChance) return null;
  const pelt = { x: wolf.x, y: wolf.y, bob: Math.random() * Math.PI * 2 };
  world.pelts.push(pelt);
  return pelt;
}

/** Walk over a pelt to pick it up. Returns how many were collected. */
export function collectPelts(game) {
  const p = game.player;
  let got = 0;
  game.world.pelts = game.world.pelts.filter((pelt) => {
    if (Math.hypot(pelt.x - p.x, pelt.y - p.y) < CONFIG.peltPickupRadius) {
      p.inv.pelts = (p.inv.pelts || 0) + 1;
      got += 1;
      addFloater(game.world, pelt.x, pelt.y - 24, '+1 PELT', '#c9a25e');
      return false;
    }
    return true;
  });
  return got;
}

/** What a bite costs once the cloak soaks up part of it. */
export function biteAfterCloak(player, rawBite) {
  if (!player.cloak) return rawBite;
  return Math.max(1, Math.round(rawBite * CONFIG.cloakBiteFactor));
}

// ---------- ambient life: fireflies by night, birds by day ----------

export function createAmbient() {
  const flies = [];
  for (let i = 0; i < 26; i++) {
    flies.push({
      x: 300 + Math.random() * 1600, y: 200 + Math.random() * 1100,
      phase: Math.random() * Math.PI * 2, speed: 0.5 + Math.random() * 0.8,
    });
  }
  const birds = [];
  for (let i = 0; i < 3; i++) {
    birds.push({
      x: Math.random() * CONFIG.viewW, y: 60 + Math.random() * 120,
      speed: 34 + Math.random() * 26, flap: Math.random() * Math.PI * 2,
    });
  }
  return { flies, birds };
}

/** Fireflies drift, birds cross the sky; nothing here can hurt the player. */
export function updateAmbient(ambient, dt, tick) {
  for (const f of ambient.flies) {
    f.x += Math.sin(tick * f.speed + f.phase) * 14 * dt;
    f.y += Math.cos(tick * f.speed * 0.8 + f.phase) * 10 * dt;
  }
  for (const b of ambient.birds) {
    b.x += b.speed * dt;
    b.flap += dt * 9;
    if (b.x > CONFIG.viewW + 40) { b.x = -40; b.y = 60 + Math.random() * 120; }
  }
}

/** Fireflies: soft green-gold glows that pulse in the dark. */
export function drawFireflies(ctx, ambient, cam, sky, tick) {
  if (!sky.isNight) return;
  for (const f of ambient.flies) {
    const sx = f.x - cam.x;
    const sy = f.y - cam.y;
    if (sx < -20 || sx > CONFIG.viewW + 20 || sy < -20 || sy > CONFIG.viewH + 20) continue;
    const glow = 0.45 + Math.sin(tick * 2 + f.phase) * 0.35;
    const g = ctx.createRadialGradient(sx, sy, 1, sx, sy, 12);
    g.addColorStop(0, `rgba(190,255,120,${glow})`);
    g.addColorStop(1, 'rgba(190,255,120,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(sx, sy, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = `rgba(230,255,170,${Math.min(1, glow + 0.3)})`;
    ctx.beginPath(); ctx.arc(sx, sy, 2.2, 0, Math.PI * 2); ctx.fill();
  }
}

/** Birds: three little V shapes crossing the daytime sky. */
export function drawBirds(ctx, ambient, sky) {
  if (sky.isNight) return;
  ctx.strokeStyle = 'rgba(40,50,60,0.75)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (const b of ambient.birds) {
    const flap = Math.sin(b.flap) * 5;
    ctx.beginPath();
    ctx.moveTo(b.x - 9, b.y + flap);
    ctx.lineTo(b.x, b.y - 2);
    ctx.lineTo(b.x + 9, b.y + flap);
    ctx.stroke();
  }
}
