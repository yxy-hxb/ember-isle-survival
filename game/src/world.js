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
  const world = {
    trees: [], rocks: [], bushes: [], herbs: [], pelts: [], meats: [], porks: [], fires: [], shelters: [],
    workbenches: [], spikes: [], signals: [], sprouts: [], traps: [],
    particles: [], floaters: [], flowers: [], palms: [], pond: null, wreck: null,
    season: 'green', // the isle's colours, turned by the day count (see seasonForDay)
  };
  for (let i = 0; i < 46; i++) {
    const p = randomLandPoint(rng);
    world.trees.push({ x: p.x, y: p.y, hp: 3, size: 0.85 + rng() * 0.5, sway: rng() * Math.PI * 2, shakeT: 0 });
  }
  for (let i = 0; i < 26; i++) {
    const p = randomLandPoint(rng);
    world.rocks.push({ x: p.x, y: p.y, hp: 2, size: 0.8 + rng() * 0.6, rot: rng() * Math.PI });
  }
  for (let i = 0; i < 22; i++) {
    const p = randomLandPoint(rng);
    world.bushes.push({ x: p.x, y: p.y, hp: 3, size: 0.9 + rng() * 0.4, berries: 3 });
  }
  // Medicinal herbs: small green-cross plants, scattered thinly so finding one
  // feels like a find. One gather each; rain grows them back.
  for (let i = 0; i < 12; i++) {
    const p = randomLandPoint(rng);
    world.herbs.push({ x: p.x, y: p.y, hp: 1, size: 0.9 + rng() * 0.3 });
  }
  // A rich clearing around the spawn point, so the first 30 seconds are dense:
  // trees, rocks and bushes all within a short walk, not a long empty hike.
  const cx = CONFIG.worldW / 2, cy = CONFIG.worldH / 2;
  const cluster = [
    ['tree', -180, -120], ['tree', -120, 140], ['tree', 200, -160], ['tree', 260, 120],
    ['rock', -260, 60], ['rock', 180, 190], ['bush', -60, -190], ['bush', 120, -220], ['bush', -240, -40],
  ];
  for (const [kind, dx, dy] of cluster) {
    if (kind === 'tree') world.trees.push({ x: cx + dx, y: cy + dy, hp: 3, size: 1.0 + rng() * 0.3, sway: rng() * Math.PI * 2, shakeT: 0 });
    else if (kind === 'rock') world.rocks.push({ x: cx + dx, y: cy + dy, hp: 2, size: 1.0, rot: rng() * Math.PI });
    else world.bushes.push({ x: cx + dx, y: cy + dy, hp: 3, size: 1.0, berries: 3 });
  }
  // Decoration: wildflowers, a freshwater pond, and palms on the beach ring.
  for (let i = 0; i < 40; i++) {
    const p = randomLandPoint(rng);
    world.flowers.push({ x: p.x, y: p.y, color: ['#ff8ab0', '#ffd23d', '#c9a7ff', '#ffffff'][i % 4], phase: rng() * Math.PI * 2 });
  }
  world.pond = { x: cx + 520, y: cy - 320, rx: 130, ry: 80 };
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    world.palms.push({ x: cx + Math.cos(a) * 980, y: cy + Math.sin(a) * 640, lean: (rng() - 0.5) * 0.5, size: 0.9 + rng() * 0.4, nuts: CONFIG.palmNuts });
  }
  // The wreck of the ship that brought you: broken planks and a barrel,
  // half-buried in the grass south-west of the landing. One good salvage
  // in it — timber and iron — and then only splinters. The first morning's
  // most honest work, waiting where every run begins.
  world.wreck = { x: cx - 420, y: cy + 330, hp: 1 };
  return world;
}

/** Which season a day count means: green spring until the autumn day,
 *  then the isle turns gold. One rule, read by the world and the renderer. */
export function seasonForDay(day) {
  return day >= CONFIG.autumnDay ? 'autumn' : 'green';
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
  consider(world.herbs, 'herb');
  // A palm still carrying coconuts is a resource too: shake it (E) and a
  // nut drops. A bare palm is just shade until dawn renews it.
  for (const p of world.palms || []) {
    if ((p.nuts || 0) <= 0) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { bestD = d; best = { kind: 'palm', node: p, dist: d }; }
  }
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
    if (p.smoke) {
      // Campfire smoke: it climbs, thins and drifts sideways on a slow
      // wobble, swelling as it rises — a hearth's breath, not an ember.
      p.x += (p.vx + Math.sin(p.life * 2 + p.maxLife * 7) * 7) * dt;
      p.y += p.vy * dt;
      p.size += 8 * dt;
      p.life -= dt;
      continue;
    }
    if (p.leaf) {
      // A falling leaf: it sinks, swaying side to side, nothing like an ember.
      p.vy = Math.min(42, p.vy + 60 * dt);
      p.x += (p.vx + Math.sin(p.life * 5 + p.maxLife * 10) * 26) * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      continue;
    }
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= 20 * dt; p.life -= dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
  // Autumn: the gold trees shed — a leaf lets go every second or so.
  if (world.season === 'autumn' && Math.random() < dt * 1.4) {
    const t = world.trees[Math.floor(Math.random() * world.trees.length)];
    if (t && t.hp > 0) {
      world.particles.push({
        x: t.x + (Math.random() - 0.5) * 36, y: t.y - 30,
        vx: (Math.random() - 0.5) * 16, vy: 6,
        life: 2 + Math.random() * 0.8, maxLife: 2.8,
        color: ['#e2a63b', '#c96a2e', '#d94f30'][Math.floor(Math.random() * 3)],
        size: 2.6 + Math.random() * 2, leaf: true,
      });
    }
  }
  for (const f of world.floaters) { f.y -= 34 * dt; f.life -= dt; }
  world.floaters = world.floaters.filter((f) => f.life > 0);
  for (const t of world.trees) t.shakeT = Math.max(0, (t.shakeT || 0) - dt);
  // Campfire embers drift up — and with them, a slow column of smoke:
  // a lived-in camp reads from across the isle by its hearth's breath.
  for (const fire of world.fires) {
    if (Math.random() < dt * 14) {
      world.particles.push({
        x: fire.x + (Math.random() - 0.5) * 22, y: fire.y - 6,
        vx: (Math.random() - 0.5) * 14, vy: -46 - Math.random() * 30,
        life: 0.7 + Math.random() * 0.6, maxLife: 1.3,
        color: Math.random() < 0.5 ? '#ffb347' : '#ff7b2f', size: 2 + Math.random() * 2.5,
      });
    }
    if (Math.random() < dt * 7) {
      world.particles.push({
        x: fire.x + (Math.random() - 0.5) * 10, y: fire.y - 26,
        vx: (Math.random() - 0.5) * 8, vy: -36 - Math.random() * 16,
        life: 1.6 + Math.random() * 0.8, maxLife: 2.4,
        color: '#a8adb5', size: 5 + Math.random() * 4, smoke: true,
      });
    }
  }
  // A lit signal fire throws a tall column of embers skyward — and a
  // thicker smoke above them, the column a rescue ship actually sees.
  for (const s of world.signals) {
    if (!s.lit) continue;
    if (Math.random() < dt * 30) {
      world.particles.push({
        x: s.x + (Math.random() - 0.5) * 30, y: s.y - 30,
        vx: (Math.random() - 0.5) * 20, vy: -120 - Math.random() * 80,
        life: 1 + Math.random() * 0.8, maxLife: 1.8,
        color: Math.random() < 0.5 ? '#ffd23d' : '#ff7b2f', size: 3 + Math.random() * 3,
      });
    }
    if (Math.random() < dt * 10) {
      world.particles.push({
        x: s.x + (Math.random() - 0.5) * 16, y: s.y - 52,
        vx: (Math.random() - 0.5) * 10, vy: -64 - Math.random() * 22,
        life: 1.8 + Math.random() * 0.8, maxLife: 2.6,
        color: '#9aa0a8', size: 7 + Math.random() * 5, smoke: true,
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

/** Nearest workbench, for the axe/spear crafting rule. */
export function nearestWorkbench(world, x, y) {
  let best = null; let bestD = 200;
  for (const w of world.workbenches) {
    const d = Math.hypot(w.x - x, w.y - y);
    if (d < bestD) { bestD = d; best = w; }
  }
  return best;
}

/** A spike trap a wolf just stepped on: hurt it and spring it (one use). */
export function spikeTrapAt(world, x, y) {
  for (let i = 0; i < world.spikes.length; i++) {
    const s = world.spikes[i];
    if (Math.hypot(s.x - x, s.y - y) < 34) {
      world.spikes.splice(i, 1);
      return s;
    }
  }
  return null;
}
