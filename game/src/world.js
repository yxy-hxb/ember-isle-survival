// Ember Isle — the island itself: terrain, trees, rocks, berry bushes, campfires
// and shelters. All art is drawn in code; this file owns placement and state.
import { CONFIG } from './config.js';

// Seeded RNG so the island is the same every load (deterministic, debuggable).
export function makeRng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function islandRadiusAt(x, y) {
  // Elliptical island centred in the world.
  const dx = (x - CONFIG.worldW / 2) / (CONFIG.worldW / 2);
  const dy = (y - CONFIG.worldH / 2) / (CONFIG.worldH / 2);
  return Math.sqrt(dx * dx + dy * dy);
}

export function isOnLand(x, y) {
  return islandRadiusAt(x, y) < 0.94;
}

function randomLandPoint(rng) {
  for (let i = 0; i < 200; i++) {
    const x = 120 + rng() * (CONFIG.worldW - 240);
    const y = 120 + rng() * (CONFIG.worldH - 240);
    if (isOnLand(x, y)) return { x, y };
  }
  return { x: CONFIG.worldW / 2, y: CONFIG.worldH / 2 };
}

export function createWorld(seed = 20261130) {
  const rng = makeRng(seed);
  const world = { trees: [], rocks: [], bushes: [], fires: [], shelters: [], particles: [], floaters: [] };
  for (let i = 0; i < 46; i++) {
    const p = randomLandPoint(rng);
    world.trees.push({ x: p.x, y: p.y, hp: 3, size: 0.85 + rng() * 0.5, sway: rng() * Math.PI * 2 });
  }
  for (let i = 0; i < 26; i++) {
    const p = randomLandPoint(rng);
    world.rocks.push({ x: p.x, y: p.y, hp: 2, size: 0.8 + rng() * 0.6, rot: rng() * Math.PI });
  }
  for (let i = 0; i < 22; i++) {
    const p = randomLandPoint(rng);
    world.bushes.push({ x: p.x, y: p.y, hp: 3, size: 0.9 + rng() * 0.4, berries: 3 });
  }
  return world;
}

export function nearestResource(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  const consider = (list, kind) => {
    for (const r of list) {
      if (r.hp <= 0) continue;
      const d = Math.hypot(r.x - x, r.y - y);
      if (d < bestD) { bestD = d; best = { kind, node: r, dist: d }; }
    }
  };
  consider(world.trees, 'tree');
  consider(world.rocks, 'rock');
  consider(world.bushes, 'bush');
  return best;
}

export function spawnParticles(world, x, y, color, count, speed = 60) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.8);
    world.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30,
      life: 0.5 + Math.random() * 0.5, maxLife: 1, color, size: 2 + Math.random() * 3,
    });
  }
}

export function addFloater(world, x, y, text, color = '#ffe9a8') {
  world.floaters.push({ x, y, text, color, life: 1.1, maxLife: 1.1 });
}

export function updateParticles(world, dt) {
  for (const p of world.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= 20 * dt; p.life -= dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
  for (const f of world.floaters) { f.y -= 34 * dt; f.life -= dt; }
  world.floaters = world.floaters.filter((f) => f.life > 0);
  // Campfire embers drift up.
  for (const fire of world.fires) {
    if (Math.random() < dt * 14) {
      world.particles.push({
        x: fire.x + (Math.random() - 0.5) * 22, y: fire.y - 6,
        vx: (Math.random() - 0.5) * 14, vy: -46 - Math.random() * 30,
        life: 0.7 + Math.random() * 0.6, maxLife: 1.3,
        color: Math.random() < 0.5 ? '#ffb347' : '#ff7b2f', size: 2 + Math.random() * 2.5,
      });
    }
  }
}

/** Is (x,y) inside any campfire's safe light? Wolves refuse to enter it. */
export function insideFireLight(world, x, y) {
  for (const f of world.fires) {
    if (Math.hypot(f.x - x, f.y - y) < CONFIG.campfireLightRadius * 0.82) return true;
  }
  return false;
}

/** Nearest shelter, for the rest-heal rule. */
export function nearestShelter(world, x, y) {
  let best = null; let bestD = 170;
  for (const s of world.shelters) {
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bestD) { bestD = d; best = s; }
  }
  return best;
}
