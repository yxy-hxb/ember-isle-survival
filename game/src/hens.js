// Ember Isle — the isle's hens. Nobody brought them here and nobody feeds
// them: three wild hens scratch the grass clearings for seeds and bugs,
// burst away half-flying when anything hurries toward them, and — left in
// peace — lay an egg in the grass every little while. An egg is found food:
// press E beside it, eat it with Q, no fire, no cooking, no chase. The
// flock is the isle's gentlest system and its most honest one: everything
// else on Ember Isle must be fought, built or dug for. The hens just ask
// you to walk slowly and look down.
// One file, one job: the hens, their eggs, and taking one.
import { CONFIG } from './config.js';
import { islandRadiusAt, spawnParticles, addFloater } from './world.js';

/** Is this a place a hen would scratch? Open grass: well inside the
 *  treeline ring, clear of the pond's water and its muddy edge. */
function henGround(world, x, y) {
  if (islandRadiusAt(x, y) > 0.8) return false;
  const pond = world.pond;
  if (pond) {
    const ex = (x - pond.x) / (pond.rx * 1.3);
    const ey = (y - pond.y) / (pond.ry * 1.3);
    if (ex * ex + ey * ey < 1) return false;
  }
  return true;
}

/** The flock: three hens at their own scratching patches around the
 *  landing clearing, each with her laying clock already running — the
 *  first eggs land inside the first minute, while the survivor is still
 *  learning the trees. */
export function createHens() {
  const cx = CONFIG.worldW / 2, cy = CONFIG.worldH / 2;
  const spots = [
    { x: cx - 330, y: cy - 260 },
    { x: cx + 240, y: cy + 330 },
    { x: cx - 90, y: cy + 470 },
  ];
  const hens = spots.map((s, i) => ({
    x: s.x, y: s.y,
    state: 'peck', // peck | wander | flee
    pause: 1 + i * 0.7, // time left in the current peck or wander leg
    wanderA: Math.random() * Math.PI * 2,
    dir: i % 2 === 0 ? 1 : -1,
    phase: Math.random() * Math.PI * 2,
    layT: 16 + i * 17, // staggered: an egg at ~16s, ~33s, ~50s
  }));
  return { hens, eggs: [] };
}

/** The flock's minute: peck, wander, burst away from trouble, and lay.
 *  A hen never leaves her grass — the sand, the pond and the sea turn
 *  her around, and a hunter learns to take the egg, not the hen. */
export function updateHens(game, dt) {
  const flock = game.hens;
  if (!flock) return;
  const p = game.player;
  for (const hen of flock.hens) {
    const dPlayer = Math.hypot(p.x - hen.x, p.y - hen.y);
    if (dPlayer < CONFIG.henFleeRadius) {
      // Burst away: a squawking half-run, half-flutter straight off.
      hen.state = 'flee';
      const a = Math.atan2(hen.y - p.y, hen.x - p.x);
      hen.dir = Math.cos(a) >= 0 ? 1 : -1;
      const nx = hen.x + Math.cos(a) * CONFIG.henFleeSpeed * dt;
      const ny = hen.y + Math.sin(a) * CONFIG.henFleeSpeed * dt;
      if (henGround(game.world, nx, ny)) { hen.x = nx; hen.y = ny; }
      hen.pause = 0.9 + Math.random() * 0.8; // settle time once she stops
    } else if (hen.state === 'flee') {
      hen.state = 'peck'; // the danger passed; back to scratching
    } else if (hen.state === 'peck') {
      hen.pause -= dt;
      if (hen.pause <= 0) {
        hen.state = 'wander';
        hen.wanderA = Math.random() * Math.PI * 2;
        hen.pause = 1.1 + Math.random() * 1.5;
      }
    } else { // wander
      hen.pause -= dt;
      const nx = hen.x + Math.cos(hen.wanderA) * CONFIG.henWanderSpeed * dt;
      const ny = hen.y + Math.sin(hen.wanderA) * CONFIG.henWanderSpeed * dt;
      if (henGround(game.world, nx, ny)) {
        hen.x = nx; hen.y = ny;
        hen.dir = Math.cos(hen.wanderA) >= 0 ? 1 : -1;
      } else {
        hen.wanderA += Math.PI * (0.7 + Math.random() * 0.6); // the shore turns her
      }
      if (hen.pause <= 0) {
        hen.state = 'peck';
        hen.pause = 1.2 + Math.random() * 1.6;
      }
    }
    // The laying clock runs through every mood: a contented isle provides.
    hen.layT -= dt;
    if (hen.layT <= 0) {
      hen.layT = CONFIG.eggLaySec * (0.75 + Math.random() * 0.6);
      if (flock.eggs.length < CONFIG.eggMax) {
        flock.eggs.push({
          x: hen.x + (Math.random() - 0.5) * 26,
          y: hen.y + 12 + Math.random() * 10,
          phase: Math.random() * Math.PI * 2,
        });
      }
    }
  }
}

/** The nearest unclaimed egg within reach, or null. */
export function nearestEgg(flock, x, y, maxDist) {
  if (!flock) return null;
  let best = null;
  let bestD = maxDist;
  for (const egg of flock.eggs) {
    const d = Math.hypot(egg.x - x, egg.y - y);
    if (d < bestD) { bestD = d; best = egg; }
  }
  return best;
}

/** Take an egg (E at your feet): off the grass, into the pack, onto the
 *  run's tally. Returns true when the egg was there to take. */
export function collectEgg(game, egg) {
  const flock = game.hens;
  if (!flock || !egg) return false;
  const i = flock.eggs.indexOf(egg);
  if (i < 0) return false;
  flock.eggs.splice(i, 1);
  const p = game.player;
  p.inv.eggs = (p.inv.eggs || 0) + 1;
  game.stats.eggs = (game.stats.eggs || 0) + 1;
  addFloater(game.world, egg.x, egg.y - 26, '+1 EGG', '#ffe9a8');
  spawnParticles(game.world, egg.x, egg.y - 4, '#fff3d6', 6, 70);
  return true;
}

// ---------- drawing ----------

/** Mix a '#rrggbb' colour toward black by f (the cheap night shade). */
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * (1 - f));
  const g = Math.round(((n >> 8) & 255) * (1 - f));
  const b = Math.round((n & 255) * (1 - f));
  return `rgb(${r},${g},${b})`;
}

/** Hens and their eggs, in the isle's creature language: a soft shadow,
 *  a plump white body, a red comb, and a head that never stops working —
 *  dipping to peck when she scratches, up and stretched when she runs.
 *  The eggs wait in the grass as small cream ovals, easy to walk past,
 *  which is exactly the point of them. */
export function drawHens(ctx, flock, cam, sky, tick) {
  if (!flock) return;
  const dark = sky.darkness * 0.55;
  // The eggs first: they lie in the grass, under everything that walks.
  for (const egg of flock.eggs || []) {
    const sx = egg.x - cam.x, sy = egg.y - cam.y;
    if (sx < -30 || sx > CONFIG.viewW + 30 || sy < -30 || sy > CONFIG.viewH + 30) continue;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath(); ctx.ellipse(0, 4, 9, 2.8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = shade('#fdf6e3', dark);
    ctx.beginPath(); ctx.ellipse(0, 0, 7.5, 5.6, -0.35, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = shade('#ffffff', dark);
    ctx.beginPath(); ctx.ellipse(-2, -2, 2.6, 1.7, -0.35, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  for (const hen of flock.hens || []) {
    const sx = hen.x - cam.x, sy = hen.y - cam.y;
    if (sx < -50 || sx > CONFIG.viewW + 50 || sy < -50 || sy > CONFIG.viewH + 50) continue;
    const fleeing = hen.state === 'flee';
    const bob = fleeing ? Math.abs(Math.sin(tick * 16 + hen.phase)) * 2.4 : Math.sin(tick * 2.2 + hen.phase) * 0.8;
    ctx.save();
    ctx.translate(sx, sy - bob);
    ctx.scale(hen.dir, 1);
    // Shadow, dragged a little behind a running hen.
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(fleeing ? -3 : 0, 13, 15, 4.4, 0, 0, Math.PI * 2); ctx.fill();
    // Legs: two thin orange sticks, scissoring when she runs.
    ctx.strokeStyle = shade('#e8862e', dark);
    ctx.lineWidth = 1.8;
    const stride = fleeing ? Math.sin(tick * 18 + hen.phase) * 5 : 0;
    ctx.beginPath();
    ctx.moveTo(-3, 8); ctx.lineTo(-3 + stride, 14);
    ctx.moveTo(4, 8); ctx.lineTo(4 - stride, 14);
    ctx.stroke();
    // Tail: three stiff feathers fanned up at the rear.
    ctx.fillStyle = shade('#e8e2d2', dark);
    for (const ta of [-0.5, -0.15, 0.2]) {
      ctx.save();
      ctx.translate(-11, -6);
      ctx.rotate(ta - 0.5);
      ctx.beginPath(); ctx.ellipse(-6, 0, 7.5, 2.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    // Body: a plump teardrop, breast forward.
    ctx.fillStyle = shade('#f7f3e8', dark);
    ctx.beginPath(); ctx.ellipse(0, 0, 14.5, 10.5, -0.12, 0, Math.PI * 2); ctx.fill();
    // Wing: a soft grey shell over the flank, lifted when she bursts away.
    ctx.fillStyle = shade('#ddd6c2', dark);
    ctx.save();
    ctx.translate(-1, -1);
    ctx.rotate(fleeing ? -0.55 - Math.sin(tick * 20 + hen.phase) * 0.25 : -0.08);
    ctx.beginPath(); ctx.ellipse(0, 0, 9.5, 5.6, 0.25, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // Head: high and stretched when fleeing, dipping to the grass to peck.
    const dip = hen.state === 'peck' ? Math.max(0, Math.sin(tick * 5.2 + hen.phase)) * 6.5 : 0;
    const hx = 12 + dip * 0.7, hy = -9 + dip;
    ctx.fillStyle = shade('#f7f3e8', dark);
    ctx.beginPath(); ctx.arc(hx, hy, 5.6, 0, Math.PI * 2); ctx.fill();
    // The comb: three red bumps, the hen's whole flag.
    ctx.fillStyle = shade('#e23b4e', dark);
    for (const cxOff of [-2.6, 0, 2.6]) {
      ctx.beginPath(); ctx.arc(hx + cxOff, hy - 5.4 - Math.abs(cxOff) * -0.4, 1.9, 0, Math.PI * 2); ctx.fill();
    }
    // The wattle, a smaller red drop under the beak.
    ctx.beginPath(); ctx.ellipse(hx + 3.4, hy + 4.4, 1.7, 2.6, 0.3, 0, Math.PI * 2); ctx.fill();
    // Beak and eye.
    ctx.fillStyle = shade('#f28a3b', dark);
    ctx.beginPath(); ctx.moveTo(hx + 4.6, hy - 1.2); ctx.lineTo(hx + 9.4, hy + 0.4); ctx.lineTo(hx + 4.6, hy + 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#221a12';
    ctx.beginPath(); ctx.arc(hx + 1.8, hy - 1.2, 1.25, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}
