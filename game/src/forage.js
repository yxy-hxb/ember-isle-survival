// Ember Isle — foraging. The pond and the undergrowth were decoration; now
// they feed you. Fish the pond with a rod, set a trap in its shallows and
// let it fish while you work, pick medicinal herbs that heal on the spot, plant the seeds the berry bushes drop and grow new bushes where
// you camp, and skin the wolves you drive off — their pelts become a fur cloak
// that soaks up bites. This file also owns the ambient life: fireflies at
// night, birds and seagulls and butterflies by day, so the isle feels
// alive even when nothing hunts you.
// One file, one job: everything you gather beyond wood, stone and berries.
import { CONFIG } from './config.js';
import { spawnParticles, addFloater, isOnLand } from './world.js';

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

// ---------- fish traps: the pond fishes while you work ----------

/** Does this trap stand in the pond's shallows? Only wet traps fish —
 *  a trap on dry grass is just a basket, and the game says so when set. */
export function trapInShallows(world, trap) {
  const pond = world.pond;
  if (!pond) return false;
  const dx = (trap.x - pond.x) / pond.rx;
  const dy = (trap.y - pond.y) / pond.ry;
  return Math.sqrt(dx * dx + dy * dy) < CONFIG.trapShallows;
}

/** The nearest set trap within reach, full or empty. */
export function nearestTrap(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const t of world.traps || []) {
    const d = Math.hypot(t.x - x, t.y - y);
    if (d < bestD) { bestD = d; best = t; }
  }
  return best;
}

/** Traps tick: a wet trap lands a fish every so often, up to its hold,
 *  whether or not anyone is watching. The catch counts when it lands —
 *  patience is the deed, emptying the trap is just the errand. */
export function updateTraps(game, dt) {
  for (const trap of game.world.traps || []) {
    if (!trapInShallows(game.world, trap)) continue;
    trap.timer = (trap.timer || 0) + dt;
    while (trap.timer >= CONFIG.trapCatchSec && trap.fish < CONFIG.trapMaxFish) {
      trap.timer -= CONFIG.trapCatchSec;
      trap.fish += 1;
      game.stats.trapFish = (game.stats.trapFish || 0) + 1;
      spawnParticles(game.world, trap.x, trap.y, '#7ec8f2', 6, 70);
    }
    if (trap.fish >= CONFIG.trapMaxFish) trap.timer = 0;
  }
}

/** Empty a trap into the player's pack (E beside it). Returns the catch. */
export function collectTrap(game, trap) {
  const n = trap.fish || 0;
  if (n <= 0) return 0;
  trap.fish = 0;
  trap.timer = 0;
  game.player.inv.fish = (game.player.inv.fish || 0) + n;
  addFloater(game.world, trap.x, trap.y - 30, `+${n} FISH — the trap provides!`, '#7ec8f2');
  spawnParticles(game.world, trap.x, trap.y, '#7ec8f2', 10, 90);
  return n;
}

/** A woven trap in the shallows: slatted basket, a cork float, and —
 *  the whole point — a bubble over it once the catch is waiting. */
export function drawTraps(ctx, world, cam, sky, tick) {
  for (const trap of world.traps || []) {
    const sx = trap.x - cam.x;
    const sy = trap.y - cam.y;
    if (sx < -60 || sx > CONFIG.viewW + 60 || sy < -60 || sy > CONFIG.viewH + 60) continue;
    ctx.save();
    ctx.translate(sx, sy);
    // The waterline shadow it sits in.
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(0, 6, 24, 7, 0, 0, Math.PI * 2); ctx.fill();
    // The basket: a woven cone of slats, sunk to its rim.
    ctx.fillStyle = sky.darkness > 0.3 ? '#5a4020' : '#8a6a3a';
    ctx.beginPath();
    ctx.moveTo(-20, -2); ctx.lineTo(20, -2); ctx.lineTo(13, 12); ctx.lineTo(-13, 12);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = sky.darkness > 0.3 ? '#3a2812' : '#6a4d22';
    ctx.lineWidth = 1.6;
    for (const lx of [-12, -6, 0, 6, 12]) {
      ctx.beginPath(); ctx.moveTo(lx * 1.25, -2); ctx.lineTo(lx, 12); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(-20, 4); ctx.lineTo(20, 4); ctx.stroke();
    // The cork float bobs beside it, so the trap reads from a distance.
    const bob = Math.sin(tick * 2.4 + trap.x) * 2;
    ctx.fillStyle = '#e8dcc0';
    ctx.beginPath(); ctx.arc(26, -2 + bob, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e23b4e';
    ctx.beginPath(); ctx.arc(26, -3.5 + bob, 4.5, Math.PI, Math.PI * 2); ctx.fill();
    // The catch, announced: a fish bubble that pulses until collected.
    if ((trap.fish || 0) > 0) {
      const pulse = 1 + Math.sin(tick * 4) * 0.08;
      ctx.save();
      ctx.translate(0, -30);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = 'rgba(10,16,10,0.72)';
      ctx.beginPath(); ctx.roundRect(-21, -13, 42, 24, 12); ctx.fill();
      ctx.font = '14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`🐟×${trap.fish}`, 0, 4);
      ctx.restore();
    }
    ctx.restore();
  }
}

// ---------- berry seeds and the garden ----------

/** Plant a seed at your feet (G): a sprout goes in, and in under a minute
 *  it is a berry bush of your own, growing where you chose to camp.
 *  Returns 'planted' / 'no-seed' / 'bad-spot' for the caller. */
export function plantSeed(game) {
  const p = game.player;
  if ((p.inv.seeds || 0) <= 0) return 'no-seed';
  const x = p.x + p.faceX * 34;
  const y = p.y + p.faceY * 34;
  if (!isOnLand(x, y)) return 'bad-spot';
  const pond = game.world.pond;
  if (pond) {
    const dx = (x - pond.x) / pond.rx;
    const dy = (y - pond.y) / pond.ry;
    if (dx * dx + dy * dy < 1.1) return 'bad-spot'; // too wet: seeds drown
  }
  p.inv.seeds -= 1;
  if (!game.world.sprouts) game.world.sprouts = [];
  game.world.sprouts.push({ x, y, age: 0 });
  game.stats.seedsPlanted = (game.stats.seedsPlanted || 0) + 1;
  spawnParticles(game.world, x, y, '#8fe388', 8, 60);
  addFloater(game.world, x, y - 22, 'SEED PLANTED', '#b8f28a');
  return 'planted';
}

/** Sprouts grow: at full age a sprout stands up as a berry bush, berries
 *  and all — the garden pays you back beside your own campfire. */
export function updateGarden(world, dt) {
  if (!world.sprouts) world.sprouts = [];
  for (let i = world.sprouts.length - 1; i >= 0; i--) {
    const s = world.sprouts[i];
    s.age += dt;
    if (s.age >= CONFIG.sproutGrowSec) {
      world.sprouts.splice(i, 1);
      world.bushes.push({ x: s.x, y: s.y, hp: 3, size: 0.9 + Math.random() * 0.2, berries: 3 });
      spawnParticles(world, s.x, s.y - 8, '#8fe388', 10, 70);
      addFloater(world, s.x, s.y - 28, 'A BERRY BUSH GREW!', '#8fe388');
    }
  }
}

/** Sprouts on the grass: two leaves, then a stem, then the first berries —
 *  the garden growing in stages you can read at a glance. */
export function drawSprouts(ctx, world, cam, sky) {
  for (const s of world.sprouts || []) {
    const stage = Math.min(1, s.age / CONFIG.sproutGrowSec);
    ctx.save();
    ctx.translate(s.x - cam.x, s.y - cam.y);
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath(); ctx.ellipse(0, 3, 10 + stage * 6, 3.5, 0, 0, Math.PI * 2); ctx.fill();
    // The mound of turned earth it grows from.
    ctx.fillStyle = sky.darkness > 0.3 ? '#4a3826' : '#7a5c38';
    ctx.beginPath(); ctx.ellipse(0, 2, 9 + stage * 5, 4, 0, 0, Math.PI * 2); ctx.fill();
    // Stem and leaves, taller and fuller as it grows.
    const h = 6 + stage * 20;
    ctx.strokeStyle = sky.darkness > 0.3 ? '#2c5a24' : '#4c8a35';
    ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(0, -h); ctx.stroke();
    ctx.fillStyle = sky.darkness > 0.3 ? '#3d7a35' : '#5da244';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(side * (3 + stage * 4), -h * 0.6, 4 + stage * 4, 2.4 + stage * 2, side * 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(side * (2 + stage * 3), -h + 2, 3.4 + stage * 3.4, 2 + stage * 1.8, side * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Nearly grown: the first red berries already show.
    if (stage > 0.7) {
      ctx.fillStyle = '#e23b4e';
      for (const [bx, by] of [[-5, -h * 0.5], [5, -h * 0.72], [0, -h - 2]]) {
        ctx.beginPath(); ctx.arc(bx, by, 2.6, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }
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

/** A wolf that goes down leaves its pelt behind: always for an alpha, usually.
 *  `force` is the blood moon's promise: on a red-moon night, every pelt is rich. */
export function dropPelt(world, wolf, force = false) {
  if (!force && !wolf.alpha && Math.random() >= CONFIG.peltDropChance) return null;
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
  // Butterflies work the flowers by day: each keeps to its own patch of
  // meadow, wandering it in lazy loops, wings in the isle's bright colours.
  const wingColors = ['#ff9a66', '#ffd23d', '#c99af2', '#7ec8f2', '#ff8a9a', '#fff3b0'];
  const wings = [];
  for (let i = 0; i < 6; i++) {
    const ax = 350 + Math.random() * 1500, ay = 250 + Math.random() * 1000;
    wings.push({
      ax, ay, x: ax, y: ay,
      phase: Math.random() * Math.PI * 2,
      speed: 0.5 + Math.random() * 0.5,
      color: wingColors[i % wingColors.length],
    });
  }
  // Seagulls own the shore's air: each circles its own patch of sky — over
  // the pond, over the south-west shore, over the south-east — white wings
  // beating slow, crying now and then. The isle's daytime voice.
  const gullAnchors = [
    { x: CONFIG.worldW / 2 + 520, y: CONFIG.worldH / 2 - 320 }, // over the pond
    { x: CONFIG.worldW / 2 - 700, y: CONFIG.worldH / 2 + 470 }, // the south-west shore
    { x: CONFIG.worldW / 2 + 760, y: CONFIG.worldH / 2 + 410 }, // the south-east shore
  ];
  const gulls = [];
  for (let i = 0; i < 3; i++) {
    gulls.push({
      ax: gullAnchors[i].x, ay: gullAnchors[i].y,
      x: gullAnchors[i].x, y: gullAnchors[i].y,
      r: 90 + i * 26, a: Math.random() * Math.PI * 2,
      speed: 0.22 + Math.random() * 0.14, flap: Math.random() * Math.PI * 2,
    });
  }
  // Dolphins own the water beyond the sand: two of them circle the isle
  // just past the waterline, porpoising — a fin, a leap, a splash, gone.
  // They never come ashore and nothing hunts them; they are the proof
  // the sea around Ember Isle is as alive as the isle itself.
  const dolphins = [];
  for (let i = 0; i < 2; i++) {
    dolphins.push({
      a: i * 2.4 + 0.6, // where on the ring they swim
      speed: (0.045 + i * 0.011) * (i === 0 ? 1 : -1), // one each way round
      rf: 1.05 + i * 0.05, // how far past the waterline they hold
      leap: i * 0.45, // the porpoising clock, staggered
    });
  }
  return { flies, birds, wings, gulls, dolphins };
}

/** Fireflies drift, birds cross the sky, butterflies loop their meadows. */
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
  for (const w of ambient.wings || []) {
    // A lazy lissajous loop around the anchor, with a bobbing hover.
    w.x = w.ax + Math.sin(tick * w.speed + w.phase) * 90;
    w.y = w.ay + Math.sin(tick * w.speed * 1.7 + w.phase * 2) * 46 + Math.sin(tick * 3 + w.phase) * 5;
  }
  for (const g of ambient.gulls || []) {
    // A wide, slow ellipse over its patch of shore, rising and dipping
    // a little with each circuit — soaring, not commuting.
    g.a += g.speed * dt;
    g.flap += dt * 6.5;
    g.x = g.ax + Math.cos(g.a) * g.r;
    g.y = g.ay + Math.sin(g.a) * g.r * 0.45 + Math.sin(g.a * 2.3) * 9;
  }
  for (const d of ambient.dolphins || []) {
    // Round and round the isle, forever mid-leap or just about to be.
    d.a += d.speed * dt;
    d.leap += dt * 0.42;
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

/** Seagulls: white wings over the shore, circling slow above the pond and
 *  the sand, a grey fleck at each wingtip and an orange beak. Day creatures
 *  like the butterflies — at dusk they settle somewhere off-screen and the
 *  sky belongs to the fireflies. Drawn in the world, so they pass over the
 *  water and the camp alike, shadows skimming beneath them. */
export function drawGulls(ctx, ambient, cam, sky, tick) {
  if (sky.isNight || sky.darkness > 0.3) return;
  for (const g of ambient.gulls || []) {
    const sx = g.x - cam.x;
    const sy = g.y - cam.y;
    if (sx < -50 || sx > CONFIG.viewW + 50 || sy < -50 || sy > CONFIG.viewH + 50) continue;
    ctx.save();
    ctx.translate(sx, sy);
    // The shadow it drags across the water and sand far below.
    ctx.fillStyle = 'rgba(0,0,0,0.13)';
    ctx.beginPath(); ctx.ellipse(7, 27, 12, 3.5, 0, 0, Math.PI * 2); ctx.fill();
    const flap = Math.sin(g.flap) * 7;
    // Wings: two long arcs in one stroke, beating slow and deep.
    ctx.strokeStyle = '#e9edf1';
    ctx.lineWidth = 4.6; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-21, -3 - flap);
    ctx.quadraticCurveTo(-10, -9 - flap * 0.4, 0, -1);
    ctx.quadraticCurveTo(10, -9 - flap * 0.4, 21, -3 - flap);
    ctx.stroke();
    // Grey at the tips, where a real gull wears its black.
    ctx.strokeStyle = '#98a2ac';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-21, -3 - flap); ctx.lineTo(-14.5, -5.4 - flap * 0.7);
    ctx.moveTo(21, -3 - flap); ctx.lineTo(14.5, -5.4 - flap * 0.7);
    ctx.stroke();
    // Body and head, one white oval and a coin of a head.
    ctx.fillStyle = '#f5f8fa';
    ctx.beginPath(); ctx.ellipse(0, 0, 8.5, 3.8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(8, -1.5, 3.2, 0, Math.PI * 2); ctx.fill();
    // The beak: a fleck of the isle's sunset orange.
    ctx.fillStyle = '#f28a3b';
    ctx.beginPath(); ctx.moveTo(10.5, -1.9); ctx.lineTo(15, -0.8); ctx.lineTo(10.5, 0.3); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

/** Butterflies: two bright wings beating over the flowers, a dark body
 *  between them. Day creatures — when the dark comes down they are gone,
 *  folded away in the grass until the sun is back. */
export function drawButterflies(ctx, ambient, cam, sky, tick) {
  if (sky.isNight || sky.darkness > 0.3) return;
  for (const w of ambient.wings || []) {
    const sx = w.x - cam.x;
    const sy = w.y - cam.y;
    if (sx < -30 || sx > CONFIG.viewW + 30 || sy < -30 || sy > CONFIG.viewH + 30) continue;
    // The wings beat fast; the spread narrows to a sliver at the top of
    // each beat, which is what makes it read as flight and not a sticker.
    const spread = 0.35 + Math.abs(Math.sin(tick * 11 + w.phase)) * 0.65;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.beginPath(); ctx.ellipse(0, 16, 7, 2.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = w.color;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(side * 7 * spread, -2, 7.5 * spread, 4.6, side * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(side * 5.5 * spread, 3.5, 5.5 * spread, 3.6, side * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#2c2118';
    ctx.beginPath(); ctx.ellipse(0, 0, 1.8, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

/** Dolphins: two grey arcs porpoising around the isle, just past the
 *  waterline. Half the cycle they are airborne — nose up, over, nose
 *  down, a splash where they re-enter — and half they are a fin and a
 *  widening ripple, there and not there. Day creatures, like the gulls:
 *  at dusk the sea keeps them to itself. */
export function drawDolphins(ctx, ambient, cam, sky, tick) {
  if (sky.isNight || sky.darkness > 0.3) return;
  const cx = CONFIG.worldW / 2, cy = CONFIG.worldH / 2;
  for (const d of ambient.dolphins || []) {
    const wx = cx + Math.cos(d.a) * d.rf * cx;
    const wy = cy + Math.sin(d.a) * d.rf * cy;
    const sx = wx - cam.x, sy = wy - cam.y;
    if (sx < -80 || sx > CONFIG.viewW + 80 || sy < -80 || sy > CONFIG.viewH + 80) continue;
    // Heading: the tangent to the ring at this point, flipped when the
    // dolphin swims the other way round. The body is drawn facing +x
    // and the context turns it onto its course.
    let heading = Math.atan2(Math.cos(d.a) * cy, -Math.sin(d.a) * cx);
    if (d.speed < 0) heading += Math.PI;
    const ph = d.leap % 1;
    ctx.save();
    ctx.translate(sx, sy);
    if (ph < 0.38) {
      // Airborne: the arc of the leap, nose following the curve — up
      // out of the water, over, and down toward the splash.
      const t = ph / 0.38;
      const h = Math.sin(t * Math.PI) * 46;
      const pitch = -Math.cos(t * Math.PI) * 0.7;
      // A splash ring where the leap began, fading as she climbs.
      ctx.strokeStyle = `rgba(230,245,255,${0.5 * (1 - t)})`;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, 2, 8 + t * 16, 3 + t * 5, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.save();
      ctx.translate(0, -h);
      ctx.rotate(heading + pitch);
      // The body: one sleek grey-blue arc, paler at the belly.
      ctx.fillStyle = '#7d99ae';
      ctx.beginPath(); ctx.ellipse(0, 0, 27, 7.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c8d8e2';
      ctx.beginPath(); ctx.ellipse(2, 3.4, 21, 3.6, 0, 0, Math.PI * 2); ctx.fill();
      // Dorsal fin and tail fluke, the dolphin's two signatures.
      ctx.fillStyle = '#6d8a9e';
      ctx.beginPath(); ctx.moveTo(-2, -5); ctx.quadraticCurveTo(3, -14, 8, -6); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-25, 0); ctx.lineTo(-35, -6.5); ctx.lineTo(-32, 0); ctx.lineTo(-35, 6.5);
      ctx.closePath(); ctx.fill();
      // The beak: a short grey snout at the front.
      ctx.beginPath(); ctx.moveTo(24, -1.6); ctx.lineTo(33, 0.6); ctx.lineTo(24, 2.6); ctx.closePath(); ctx.fill();
      ctx.restore();
    } else {
      // Underway below: a fin cutting the surface and a ripple spreading.
      const rt = (ph - 0.38) / 0.62;
      ctx.strokeStyle = `rgba(230,245,255,${0.4 * (1 - rt)})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.ellipse(0, 2, 10 + rt * 30, 3.5 + rt * 9, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#6d8a9e';
      ctx.save();
      ctx.rotate(heading);
      ctx.beginPath(); ctx.moveTo(-6, 2); ctx.quadraticCurveTo(0, -9, 7, 2); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
}
