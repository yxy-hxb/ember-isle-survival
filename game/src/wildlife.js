// Ember Isle — wildlife. Wolves are not the only animals on the isle: a small
// herd of deer grazes the clearings by day and beds down in the dark, wild
// boars root through the woods — prey with a temper, for a boar that is
// cornered or struck lowers its head, paws the ground, and charges — and red
// crabs scuttle the sand ring, sideways and quick, burying themselves in the
// sand at night. Deer are prey, not enemies — they bolt from hunters and wolves alike — but a spear
// brings one down, and its meat roasts at the campfire into the finest meal
// on the isle. A boar's pork roasts nearly as fine, if you can dodge the
// charge and land the hits. Hunting closes a second loop beside fishing:
// the wild feeds you, if you are quick enough to catch it. One file, one
// job: the deer herd, the boars and the beach crabs — their behaviour,
// their meat, and how each is drawn.
import { CONFIG } from './config.js';
import { isOnLand, islandRadiusAt, spawnParticles, addFloater } from './world.js';

// ---------- the herd ----------

export function createWildlife() {
  const deer = [];
  for (let i = 0; i < CONFIG.herdSize; i++) deer.push(spawnDeer(i));
  const boars = [];
  for (let i = 0; i < CONFIG.boarCount; i++) boars.push(spawnBoar());
  const crabs = [];
  for (let i = 0; i < CONFIG.crabCount; i++) crabs.push(spawnCrab());
  return { deer, boars, crabs, respawnTimer: CONFIG.deerRespawnSec, boarRespawnTimer: CONFIG.boarRespawnSec, crabRespawnTimer: CONFIG.crabRespawnSec };
}

function spawnDeer(i = 0) {
  // Graze the clearings away from the landing spot: a deer is something you
  // find while exploring, not something standing on your doorstep.
  let x = CONFIG.worldW / 2 + 420;
  let y = CONFIG.worldH / 2 - 260;
  for (let tries = 0; tries < 40; tries++) {
    const cx = 200 + Math.random() * (CONFIG.worldW - 400);
    const cy = 200 + Math.random() * (CONFIG.worldH - 400);
    if (!isOnLand(cx, cy)) continue;
    if (Math.hypot(cx - CONFIG.worldW / 2, cy - CONFIG.worldH / 2) < 260) continue;
    x = cx; y = cy; break;
  }
  return {
    x, y,
    hp: CONFIG.deerHealth, maxHp: CONFIG.deerHealth,
    state: 'graze', pause: Math.random() * 2,
    wanderA: Math.random() * Math.PI * 2,
    dir: 1, grazePhase: Math.random() * Math.PI * 2,
    flashT: 0, antlers: i % 2 === 0,
  };
}

function spawnBoar() {
  // Boars keep to the woods away from the landing: a sound in the trees,
  // found while exploring — and best approached with respect.
  let x = CONFIG.worldW / 2 - 480;
  let y = CONFIG.worldH / 2 + 300;
  for (let tries = 0; tries < 40; tries++) {
    const cx = 200 + Math.random() * (CONFIG.worldW - 400);
    const cy = 200 + Math.random() * (CONFIG.worldH - 400);
    if (!isOnLand(cx, cy)) continue;
    if (Math.hypot(cx - CONFIG.worldW / 2, cy - CONFIG.worldH / 2) < 300) continue;
    x = cx; y = cy; break;
  }
  return {
    x, y,
    hp: CONFIG.boarHealth, maxHp: CONFIG.boarHealth,
    state: 'graze', pause: Math.random() * 2,
    wanderA: Math.random() * Math.PI * 2,
    dir: 1, grazePhase: Math.random() * Math.PI * 2,
    flashT: 0, windupT: 0, chargeT: 0, chargeA: 0, hitDone: true, cooldown: 0,
  };
}

/** Graze, wander, flee, sleep: the whole of a deer's life, per frame.
 *  `hooks` carries the boar callbacks: onChargeStart(boar) when a charge
 *  begins, onChargeHit(boar) when a charge connects with the player. */
export function updateWildlife(wildlife, dt, player, world, pack, isNight, hooks = {}) {
  // A taken deer is replaced after a while, by day: the herd endures.
  if (!isNight && wildlife.deer.length < CONFIG.herdSize) {
    wildlife.respawnTimer -= dt;
    if (wildlife.respawnTimer <= 0) {
      wildlife.deer.push(spawnDeer(wildlife.deer.length));
      wildlife.respawnTimer = CONFIG.deerRespawnSec;
    }
  }
  for (const d of wildlife.deer) {
    d.flashT = Math.max(0, (d.flashT || 0) - dt);
    // Threats: the hunter first, then any wolf — a deer fears both alike.
    let threat = null;
    let threatD = CONFIG.deerFleeRadius;
    const pd = Math.hypot(player.x - d.x, player.y - d.y);
    if (pd < threatD) { threat = player; threatD = pd; }
    if (pack) {
      for (const w of pack.wolves) {
        const wd = Math.hypot(w.x - d.x, w.y - d.y);
        if (wd < threatD) { threat = w; threatD = wd; }
      }
    }
    if (threat) {
      // Bolt straight away from the danger, ears flat.
      d.state = 'flee';
      const dx = d.x - threat.x;
      const dy = d.y - threat.y;
      const len = Math.hypot(dx, dy) || 1;
      d.x += (dx / len) * CONFIG.deerFleeSpeed * dt;
      d.y += (dy / len) * CONFIG.deerFleeSpeed * dt;
      d.dir = dx >= 0 ? 1 : -1;
    } else if (isNight) {
      d.state = 'sleep'; // bedded down in the dark, still as a stone
    } else if (d.state === 'flee' || d.state === 'sleep') {
      d.state = 'graze';
      d.pause = 1 + Math.random() * 2;
    } else {
      // Graze a while, wander a little way, graze again.
      d.pause -= dt;
      if (d.state === 'graze' && d.pause <= 0) {
        d.state = 'wander';
        d.pause = 1.5 + Math.random() * 2;
        d.wanderA = Math.random() * Math.PI * 2;
      } else if (d.state === 'wander') {
        d.x += Math.cos(d.wanderA) * CONFIG.deerWanderSpeed * dt;
        d.y += Math.sin(d.wanderA) * CONFIG.deerWanderSpeed * dt;
        d.dir = Math.cos(d.wanderA) >= 0 ? 1 : -1;
        if (d.pause <= 0) { d.state = 'graze'; d.pause = 2 + Math.random() * 3; }
      }
    }
    // Deer stay on the island, and out of the pond.
    d.x = Math.max(60, Math.min(CONFIG.worldW - 60, d.x));
    d.y = Math.max(60, Math.min(CONFIG.worldH - 60, d.y));
    if (world.pond) {
      const px = (d.x - world.pond.x) / world.pond.rx;
      const py = (d.y - world.pond.y) / world.pond.ry;
      if (px * px + py * py < 1) {
        d.x += (d.x >= world.pond.x ? 1 : -1) * 90 * dt;
        d.y += (d.y >= world.pond.y ? 1 : -1) * 60 * dt;
      }
    }
  }
  updateBoars(wildlife, dt, player, world, isNight, hooks);
  updateCrabs(wildlife, dt, player, world, isNight);
}

/** Root, wander, wind up, charge: the whole of a boar's life, per frame.
 *  A boar fears nothing on the isle — not the hunter, not the wolves. Come
 *  inside its temper (or strike it) and it paws the ground, locks onto you,
 *  and charges in a straight line: sidestep, or take the hit. */
function updateBoars(wildlife, dt, player, world, isNight, hooks) {
  if (!wildlife.boars) wildlife.boars = [];
  // A taken boar is replaced after a while, by day: the woods stay dangerous.
  if (!isNight && wildlife.boars.length < CONFIG.boarCount) {
    wildlife.boarRespawnTimer -= dt;
    if (wildlife.boarRespawnTimer <= 0) {
      wildlife.boars.push(spawnBoar());
      wildlife.boarRespawnTimer = CONFIG.boarRespawnSec;
    }
  }
  for (const b of wildlife.boars) {
    b.flashT = Math.max(0, (b.flashT || 0) - dt);
    b.cooldown = Math.max(0, (b.cooldown || 0) - dt);
    const pd = Math.hypot(player.x - b.x, player.y - b.y);
    if (b.state === 'charge') {
      // The charge: one straight furious line, one hit if it connects.
      b.x += Math.cos(b.chargeA) * CONFIG.boarChargeSpeed * dt;
      b.y += Math.sin(b.chargeA) * CONFIG.boarChargeSpeed * dt;
      b.dir = Math.cos(b.chargeA) >= 0 ? 1 : -1;
      const chargeDist = Math.hypot(player.x - b.x, player.y - b.y);
      if (!b.hitDone && chargeDist < 38) {
        b.hitDone = true;
        if (hooks.onChargeHit) hooks.onChargeHit(b);
      }
      b.chargeT -= dt;
      if (b.chargeT <= 0) { b.state = 'recover'; b.pause = 1.1; b.cooldown = CONFIG.boarChargeCooldownSec; }
    } else if (b.state === 'windup') {
      // Head down, pawing the ground, eyes locked on the hunter.
      b.dir = player.x >= b.x ? 1 : -1;
      b.windupT -= dt;
      if (b.windupT <= 0) {
        b.state = 'charge';
        b.chargeA = Math.atan2(player.y - b.y, player.x - b.x);
        b.chargeT = CONFIG.boarChargeSec;
        b.hitDone = false;
        if (hooks.onChargeStart) hooks.onChargeStart(b);
      }
    } else if (isNight) {
      b.state = 'sleep'; // even a boar beds down in the dark
    } else if (b.state === 'sleep' || b.state === 'recover') {
      b.pause -= dt;
      if (b.pause <= 0) { b.state = 'graze'; b.pause = 1 + Math.random() * 2; }
    } else if (b.cooldown <= 0 && pd < CONFIG.boarAggroRadius && pd > 12) {
      // Too close. The head goes down — you have half a second to move.
      b.state = 'windup';
      b.windupT = CONFIG.boarWindupSec;
      b.dir = player.x >= b.x ? 1 : -1;
    } else {
      // Root a while, wander a little way, root again.
      b.pause -= dt;
      if (b.state === 'graze' && b.pause <= 0) {
        b.state = 'wander';
        b.pause = 1.5 + Math.random() * 2;
        b.wanderA = Math.random() * Math.PI * 2;
      } else if (b.state === 'wander') {
        b.x += Math.cos(b.wanderA) * CONFIG.boarWanderSpeed * dt;
        b.y += Math.sin(b.wanderA) * CONFIG.boarWanderSpeed * dt;
        b.dir = Math.cos(b.wanderA) >= 0 ? 1 : -1;
        if (b.pause <= 0) { b.state = 'graze'; b.pause = 2 + Math.random() * 3; }
      }
    }
    // Boars stay on the island, and out of the pond.
    b.x = Math.max(60, Math.min(CONFIG.worldW - 60, b.x));
    b.y = Math.max(60, Math.min(CONFIG.worldH - 60, b.y));
    if (world.pond) {
      const px = (b.x - world.pond.x) / world.pond.rx;
      const py = (b.y - world.pond.y) / world.pond.ry;
      if (px * px + py * py < 1) {
        b.x += (b.x >= world.pond.x ? 1 : -1) * 90 * dt;
        b.y += (b.y >= world.pond.y ? 1 : -1) * 60 * dt;
      }
    }
  }
}

// ---------- hunting ----------

/** A swing that connects with deer, mirroring the wolf swing's arc test.
 *  Returns the deer it struck, so the caller can show the damage dealt. */
export function swingAtDeer(wildlife, player, angle, damage, range, arc) {
  const struck = [];
  for (const d of wildlife.deer) {
    const dist = Math.hypot(d.x - player.x, d.y - player.y);
    if (dist > range + 26) continue;
    const a = Math.atan2(d.y - player.y, d.x - player.x);
    let diff = Math.abs(a - angle);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff < arc) {
      d.hp -= damage;
      d.flashT = 0.18; // the hit reads instantly, same as a wolf's
      d.state = 'flee';
      struck.push(d);
    }
  }
  return struck;
}

/** Deer that went down leave the herd; each leaves its meat on the grass. */
export function settleDeer(wildlife, world) {
  const down = wildlife.deer.filter((d) => d.hp <= 0);
  wildlife.deer = wildlife.deer.filter((d) => d.hp > 0);
  for (const d of down) {
    world.meats.push({ x: d.x, y: d.y, bob: Math.random() * Math.PI * 2 });
    spawnParticles(world, d.x, d.y, '#c96f3b', 12, 90);
  }
  return down;
}

/** Walk over a cut of venison to claim it. Returns how many were collected. */
export function collectMeats(game) {
  const p = game.player;
  let got = 0;
  game.world.meats = game.world.meats.filter((meat) => {
    if (Math.hypot(meat.x - p.x, meat.y - p.y) < CONFIG.peltPickupRadius) {
      p.inv.meat = (p.inv.meat || 0) + 1;
      got += 1;
      addFloater(game.world, meat.x, meat.y - 24, '+1 MEAT', '#ff9a7a');
      return false;
    }
    return true;
  });
  return got;
}

/** A swing that connects with boars, mirroring the deer swing's arc test.
 *  A struck boar that survives answers at once: head down, then a charge. */
export function swingAtBoars(wildlife, player, angle, damage, range, arc) {
  const struck = [];
  for (const b of wildlife.boars || []) {
    const dist = Math.hypot(b.x - player.x, b.y - player.y);
    if (dist > range + 30) continue;
    const a = Math.atan2(b.y - player.y, b.x - player.x);
    let diff = Math.abs(a - angle);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff < arc) {
      b.hp -= damage;
      b.flashT = 0.18; // the hit reads instantly, same as a deer's
      if (b.hp > 0 && b.state !== 'charge' && b.state !== 'windup') {
        b.state = 'windup'; // struck, it turns on the hunter
        b.windupT = 0.35;
        b.cooldown = 0;
        b.dir = player.x >= b.x ? 1 : -1;
      }
      struck.push(b);
    }
  }
  return struck;
}

/** Boars that went down leave the woods; each leaves its pork on the grass. */
export function settleBoars(wildlife, world) {
  if (!wildlife.boars) return [];
  const down = wildlife.boars.filter((b) => b.hp <= 0);
  wildlife.boars = wildlife.boars.filter((b) => b.hp > 0);
  for (const b of down) {
    world.porks.push({ x: b.x, y: b.y, bob: Math.random() * Math.PI * 2 });
    spawnParticles(world, b.x, b.y, '#8a6a52', 12, 90);
  }
  return down;
}

/** Walk over a cut of pork to claim it. Returns how many were collected. */
export function collectPorks(game) {
  const p = game.player;
  let got = 0;
  game.world.porks = (game.world.porks || []).filter((pork) => {
    if (Math.hypot(pork.x - p.x, pork.y - p.y) < CONFIG.peltPickupRadius) {
      p.inv.pork = (p.inv.pork || 0) + 1;
      got += 1;
      addFloater(game.world, pork.x, pork.y - 24, '+1 PORK', '#ffb0c8');
      return false;
    }
    return true;
  });
  return got;
}

// ---------- the beach crabs ----------

function spawnCrab() {
  // Crabs own the sand ring: somewhere on the beach, clear of the pond,
  // where the grass gives up and the shore begins.
  const cx = CONFIG.worldW / 2, cy = CONFIG.worldH / 2;
  let x = cx + 880, y = cy + 430;
  for (let tries = 0; tries < 40; tries++) {
    const a = Math.random() * Math.PI * 2;
    const rf = 0.855 + Math.random() * 0.065;
    const px = cx + Math.cos(a) * rf * (CONFIG.worldW / 2);
    const py = cy + Math.sin(a) * rf * (CONFIG.worldH / 2);
    if (!isOnLand(px, py)) continue;
    x = px; y = py; break;
  }
  return {
    x, y,
    state: 'scuttle', pause: Math.random() * 2,
    wanderA: Math.random() * Math.PI * 2,
    dir: 1, phase: Math.random() * Math.PI * 2, moving: false,
  };
}

/** Scuttle, sidestep, bury: the whole of a crab's life, per frame. A crab
 *  walks sideways along the sand, bursts away — sideways again, zigzagging —
 *  from anything that closes on it, and at night it digs itself into the
 *  sand until only its eye stalks show. */
function updateCrabs(wildlife, dt, player, world, isNight) {
  if (!wildlife.crabs) wildlife.crabs = [];
  // A caught crab is replaced after a while, by day: the beach endures.
  if (!isNight && wildlife.crabs.length < CONFIG.crabCount) {
    wildlife.crabRespawnTimer -= dt;
    if (wildlife.crabRespawnTimer <= 0) {
      wildlife.crabs.push(spawnCrab());
      wildlife.crabRespawnTimer = CONFIG.crabRespawnSec;
    }
  }
  for (const c of wildlife.crabs) {
    c.phase += dt * 11; // the scuttle never quite stops
    c.moving = false;
    if (isNight) {
      c.state = 'hide'; // buried in the sand until dawn
      continue;
    }
    if (c.state === 'hide') { c.state = 'scuttle'; c.pause = 0.5; }
    const pd = Math.hypot(player.x - c.x, player.y - c.y);
    if (pd < CONFIG.crabFleeRadius) {
      // Burst away — but a crab runs sideways, so the escape zigzags:
      // straight off the threat, wobbling hard to either side.
      c.state = 'flee';
      const away = Math.atan2(c.y - player.y, c.x - player.x);
      const zig = Math.sin(c.phase * 1.7) * 0.65;
      c.x += Math.cos(away + zig) * CONFIG.crabFleeSpeed * dt;
      c.y += Math.sin(away + zig) * CONFIG.crabFleeSpeed * dt;
      c.dir = player.x >= c.x ? 1 : -1; // it faces you while it backs away
      c.moving = true;
    } else {
      if (c.state === 'flee') { c.state = 'scuttle'; c.pause = 0.6 + Math.random(); }
      // Scuttle a little way along the beach, rest, scuttle again.
      c.pause -= dt;
      if (c.state === 'scuttle' && c.pause <= 0) {
        c.state = 'walk';
        c.pause = 1.2 + Math.random() * 1.6;
        c.wanderA = Math.random() * Math.PI * 2;
      } else if (c.state === 'walk') {
        c.x += Math.cos(c.wanderA) * 42 * dt;
        c.y += Math.sin(c.wanderA) * 42 * dt;
        c.dir = Math.cos(c.wanderA) >= 0 ? 1 : -1;
        c.moving = true;
        if (c.pause <= 0) { c.state = 'scuttle'; c.pause = 1 + Math.random() * 2.4; }
      }
    }
    // Crabs stay on the sand: never inland past the grass line for long,
    // never out in the sea, and never in the pond.
    const r = islandRadiusAt(c.x, c.y);
    if (r > 0.945) {
      const a = Math.atan2(c.y - CONFIG.worldH / 2, c.x - CONFIG.worldW / 2);
      c.x = CONFIG.worldW / 2 + Math.cos(a) * 0.945 * (CONFIG.worldW / 2);
      c.y = CONFIG.worldH / 2 + Math.sin(a) * 0.945 * (CONFIG.worldH / 2);
    }
    if (world.pond) {
      const px = (c.x - world.pond.x) / world.pond.rx;
      const py = (c.y - world.pond.y) / world.pond.ry;
      if (px * px + py * py < 1) {
        c.x += (c.x >= world.pond.x ? 1 : -1) * 90 * dt;
        c.y += (c.y >= world.pond.y ? 1 : -1) * 60 * dt;
      }
    }
  }
}

/** The crab nearest to (x, y) within maxDist, or null. */
export function nearestCrab(wildlife, x, y, maxDist) {
  if (!wildlife || !wildlife.crabs) return null;
  let best = null;
  let bestD = maxDist;
  for (const c of wildlife.crabs) {
    const d = Math.hypot(c.x - x, c.y - y);
    if (d < bestD) { bestD = d; best = c; }
  }
  return best;
}

/** Grab a crab by hand (E, up close): no weapon, just quicker hands than
 *  its sideways burst. Returns 'caught', or 'hidden' when the crabs have
 *  buried themselves for the night. */
export function catchCrab(game, crab) {
  if (crab.state === 'hide') return 'hidden';
  game.wildlife.crabs = game.wildlife.crabs.filter((c) => c !== crab);
  game.player.inv.crab = (game.player.inv.crab || 0) + 1;
  game.stats.crabsCaught = (game.stats.crabsCaught || 0) + 1;
  spawnParticles(game.world, crab.x, crab.y, '#ff9a66', 10, 90);
  spawnParticles(game.world, crab.x, crab.y, '#e8cf8f', 6, 60);
  addFloater(game.world, crab.x, crab.y - 26, '+1 CRAB', '#ff9a66');
  return 'caught';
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

/** Every deer: shadow, legs, spotted coat, antlers on the stags, white tail. */
export function drawDeer(ctx, wildlife, cam, sky, tick) {
  if (!wildlife) return;
  for (const d of wildlife.deer) {
    ctx.save();
    ctx.translate(d.x - cam.x, d.y - cam.y);
    const dark = sky.darkness * 0.55;
    const sleeping = d.state === 'sleep';
    // Ground shadow, like every other creature on the isle.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(0, 15, 21, 6, 0, 0, Math.PI * 2); ctx.fill();
    const run = d.state === 'flee' ? Math.sin(tick * 22 + d.x) * 5 : 0;
    // Legs: still while grazing, scissoring while bolting.
    ctx.strokeStyle = shade('#8a5f36', dark);
    ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    for (const lx of [-13, -6, 8, 15]) {
      const lift = sleeping ? 0 : (lx < 0 ? run : -run);
      ctx.beginPath(); ctx.moveTo(lx, 6); ctx.lineTo(lx + lift * 0.5, sleeping ? 10 : 15); ctx.stroke();
    }
    // Body: a spotted tan ellipse, lower and longer when bedded down.
    const bodyY = sleeping ? 6 : 0;
    ctx.fillStyle = shade('#b5854d', dark);
    ctx.beginPath(); ctx.ellipse(0, bodyY, 27, sleeping ? 10 : 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = shade('#d8b988', dark);
    for (const [sx, sy] of [[-12, -3], [-2, -6], [9, -2]]) {
      ctx.beginPath(); ctx.arc(sx, bodyY + sy, 2.6, 0, Math.PI * 2); ctx.fill();
    }
    // White tail flag at the rear — up when bolting.
    ctx.fillStyle = shade('#f4ead2', dark);
    ctx.beginPath(); ctx.ellipse(-d.dir * 26, bodyY - (d.state === 'flee' ? 8 : 2), 5, 3.4, 0, 0, Math.PI * 2); ctx.fill();
    // Neck and head: lowered to the grass while grazing, tucked while asleep.
    const grazeDip = d.state === 'graze' ? Math.sin(tick * 1.6 + d.grazePhase) * 4 + 5 : 0;
    const headX = d.dir * 28;
    const headY = sleeping ? 8 : -12 + grazeDip;
    ctx.strokeStyle = shade('#b5854d', dark);
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(d.dir * 16, bodyY - 4); ctx.lineTo(headX, headY + 4); ctx.stroke();
    ctx.fillStyle = shade('#c49a5e', dark);
    ctx.beginPath(); ctx.arc(headX, headY, 8, 0, Math.PI * 2); ctx.fill();
    // Ears.
    ctx.fillStyle = shade('#b5854d', dark);
    ctx.beginPath();
    ctx.moveTo(headX - 5, headY - 6); ctx.lineTo(headX - 9, headY - 12); ctx.lineTo(headX - 1, headY - 9);
    ctx.closePath(); ctx.fill();
    // Antlers on the stags: two little branching strokes.
    if (d.antlers && !sleeping) {
      ctx.strokeStyle = shade('#7a5a34', dark);
      ctx.lineWidth = 2.2;
      for (const s of [-1, 1]) {
        const ax = headX + s * 3;
        ctx.beginPath();
        ctx.moveTo(ax, headY - 6);
        ctx.lineTo(ax + s * 5, headY - 15);
        ctx.moveTo(ax + s * 3, headY - 11);
        ctx.lineTo(ax + s * 8, headY - 13);
        ctx.stroke();
      }
    }
    // Eye: dark by day, a faint glint at night.
    ctx.fillStyle = sky.isNight ? 'rgba(255,230,160,0.9)' : '#2c2118';
    ctx.beginPath(); ctx.arc(headX + d.dir * 3, headY - 1, 1.9, 0, Math.PI * 2); ctx.fill();
    // A sleeping deer's slow Zzz.
    if (sleeping) {
      ctx.fillStyle = 'rgba(230,240,255,0.75)';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const zPhase = (tick * 0.5 + d.grazePhase) % 1;
      ctx.globalAlpha = 1 - zPhase;
      ctx.fillText('z', headX + 10, headY - 8 - zPhase * 12);
      ctx.globalAlpha = 1;
    }
    // Health bar when hurt, in the isle's shared creature language.
    if (d.hp < d.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(-18, -34, 36, 5);
      ctx.fillStyle = '#e2a63b'; ctx.fillRect(-17, -33, 34 * Math.max(0, d.hp / d.maxHp), 3);
    }
    // Hit flash, the same white blaze a struck wolf gets.
    if ((d.flashT || 0) > 0) {
      ctx.fillStyle = `rgba(255,255,255,${Math.min(1, d.flashT * 4)})`;
      ctx.beginPath(); ctx.ellipse(0, bodyY, 27, 12, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}

/** Dropped venison on the grass: a red cut with a pale bone, gently bobbing. */
export function drawMeats(ctx, world, cam, sky) {
  for (const meat of world.meats || []) {
    const bob = Math.sin(performance.now() / 400 + meat.bob) * 2;
    ctx.save();
    ctx.translate(meat.x - cam.x, meat.y - cam.y + bob);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(0, 8, 15, 4.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = sky.darkness > 0.3 ? '#8a3b32' : '#c04a3a';
    ctx.beginPath(); ctx.ellipse(0, 0, 15, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f4ead2';
    ctx.beginPath(); ctx.ellipse(3, -2, 6, 3.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

/** Every boar: shadow, bristled back, snout and tusks, a curled tail. In the
 *  wind-up the head drops and a front hoof paws the ground; in the charge
 *  the whole body leans into the run. The isle's shared creature language:
 *  health bar when hurt, white blaze when struck, Zzz when bedded down. */
export function drawBoars(ctx, wildlife, cam, sky, tick) {
  if (!wildlife || !wildlife.boars) return;
  for (const b of wildlife.boars) {
    ctx.save();
    ctx.translate(b.x - cam.x, b.y - cam.y);
    const dark = sky.darkness * 0.55;
    const sleeping = b.state === 'sleep';
    const charging = b.state === 'charge';
    const winding = b.state === 'windup';
    // Ground shadow, like every other creature on the isle.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.ellipse(0, 16, 24, 6.5, 0, 0, Math.PI * 2); ctx.fill();
    const gallop = charging ? Math.sin(tick * 30 + b.x) * 6 : (b.state === 'wander' ? Math.sin(tick * 10 + b.x) * 2.5 : 0);
    // Legs: planted while rooting, scissoring at the charge.
    ctx.strokeStyle = shade('#4a3826', dark);
    ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (const lx of [-14, -6, 9, 16]) {
      let lift = lx < 0 ? gallop : -gallop;
      let footY = sleeping ? 11 : 16;
      if (winding && lx === 16) { lift = Math.sin(tick * 18) * 5; footY = 13; } // the pawing hoof
      ctx.beginPath(); ctx.moveTo(lx, 6); ctx.lineTo(lx + lift * 0.5, footY); ctx.stroke();
    }
    // Dust kicked up by the pawing hoof — the charge is being wound.
    if (winding) {
      ctx.fillStyle = 'rgba(190,160,110,0.5)';
      for (let i = 0; i < 3; i++) {
        const dx = b.dir * (20 + ((tick * 40 + i * 9) % 16));
        ctx.beginPath(); ctx.arc(dx, 14 - ((tick * 30 + i * 7) % 8), 2.6, 0, Math.PI * 2); ctx.fill();
      }
    }
    // Body: a heavy dark barrel, lower when bedded down.
    const bodyY = sleeping ? 7 : 1;
    ctx.fillStyle = shade('#5d4632', dark);
    ctx.beginPath(); ctx.ellipse(0, bodyY, 30, sleeping ? 11 : 14, 0, 0, Math.PI * 2); ctx.fill();
    // The bristle ridge along the back: short dark strokes standing up.
    ctx.strokeStyle = shade('#3a2a1c', dark);
    ctx.lineWidth = 2.4;
    for (let i = -3; i <= 3; i++) {
      const bx = i * 7;
      ctx.beginPath(); ctx.moveTo(bx, bodyY - 12); ctx.lineTo(bx - 2, bodyY - 19 - (charging ? 2 : 0)); ctx.stroke();
    }
    // Curled tail at the rear.
    ctx.strokeStyle = shade('#4a3826', dark);
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(-b.dir * 31, bodyY - 4, 4.5, 0, Math.PI * 1.6); ctx.stroke();
    // Head: low at the front — dropped lower still in the wind-up and charge.
    const headX = b.dir * 30;
    const headY = sleeping ? 9 : (winding || charging ? 6 : -2);
    ctx.fillStyle = shade('#6b5138', dark);
    ctx.beginPath(); ctx.arc(headX, headY, 11, 0, Math.PI * 2); ctx.fill();
    // Snout: a pale disc at the very front, with two nostrils.
    ctx.fillStyle = shade('#c9a184', dark);
    ctx.beginPath(); ctx.ellipse(headX + b.dir * 9, headY + 2, 6, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = shade('#5d4632', dark);
    ctx.beginPath(); ctx.arc(headX + b.dir * 8, headY + 1, 1.3, 0, Math.PI * 2); ctx.arc(headX + b.dir * 11, headY + 3, 1.3, 0, Math.PI * 2); ctx.fill();
    // Tusks: two white curves up from the snout — the charge's whole point.
    ctx.strokeStyle = shade('#f4ead2', dark);
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(headX + b.dir * 6, headY + 6); ctx.quadraticCurveTo(headX + b.dir * 12, headY + 4, headX + b.dir * 12, headY - 2); ctx.stroke();
    // Ear: one triangular flap on top of the head.
    ctx.fillStyle = shade('#5d4632', dark);
    ctx.beginPath();
    ctx.moveTo(headX - 6, headY - 8); ctx.lineTo(headX - 2, headY - 15); ctx.lineTo(headX + 3, headY - 8);
    ctx.closePath(); ctx.fill();
    // Eye: dark by day, a faint angry glint at night.
    ctx.fillStyle = sky.isNight ? 'rgba(255,150,90,0.9)' : '#241a10';
    ctx.beginPath(); ctx.arc(headX + b.dir * 2, headY - 2, 2, 0, Math.PI * 2); ctx.fill();
    // A warning word while the charge is wound: MOVE.
    if (winding) {
      ctx.fillStyle = '#ff8a5a';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', headX, headY - 24);
    }
    // A sleeping boar's slow Zzz, same as a deer's.
    if (sleeping) {
      ctx.fillStyle = 'rgba(230,240,255,0.75)';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const zPhase = (tick * 0.5 + b.grazePhase) % 1;
      ctx.globalAlpha = 1 - zPhase;
      ctx.fillText('z', headX + 10, headY - 10 - zPhase * 12);
      ctx.globalAlpha = 1;
    }
    // Health bar when hurt, in the isle's shared creature language.
    if (b.hp < b.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(-18, -36, 36, 5);
      ctx.fillStyle = '#c96f3b'; ctx.fillRect(-17, -35, 34 * Math.max(0, b.hp / b.maxHp), 3);
    }
    // Hit flash, the same white blaze a struck deer gets.
    if ((b.flashT || 0) > 0) {
      ctx.fillStyle = `rgba(255,255,255,${Math.min(1, b.flashT * 4)})`;
      ctx.beginPath(); ctx.ellipse(0, bodyY, 30, 14, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}

/** Dropped pork on the grass: a pink cut with a fat stripe, gently bobbing. */
export function drawPorks(ctx, world, cam, sky) {
  for (const pork of world.porks || []) {
    const bob = Math.sin(performance.now() / 400 + pork.bob) * 2;
    ctx.save();
    ctx.translate(pork.x - cam.x, pork.y - cam.y + bob);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(0, 8, 15, 4.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = sky.darkness > 0.3 ? '#96505e' : '#d97a8a';
    ctx.beginPath(); ctx.ellipse(0, 0, 15, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f7dde2';
    ctx.beginPath(); ctx.ellipse(-2, -3, 9, 3, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f4ead2';
    ctx.beginPath(); ctx.ellipse(5, 1, 5, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

/** Every crab: a wide red shell, two claws up front, eye stalks, and six
 *  legs that scuttle when it moves — sideways, always sideways. Buried for
 *  the night it is a sand mound with eyes. The isle's shared creature
 *  language: a ground shadow, and a body that reads at a glance. */
export function drawCrabs(ctx, wildlife, cam, sky, tick) {
  if (!wildlife || !wildlife.crabs) return;
  for (const c of wildlife.crabs) {
    ctx.save();
    ctx.translate(c.x - cam.x, c.y - cam.y);
    const dark = sky.darkness * 0.55;
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(0, 8, 17, 5, 0, 0, Math.PI * 2); ctx.fill();
    if (c.state === 'hide') {
      // Buried: a mound of sand, and two eye stalks watching the dark.
      ctx.fillStyle = shade('#d9ba7c', dark);
      ctx.beginPath(); ctx.ellipse(0, 4, 15, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = shade('#b5854d', dark);
      ctx.lineWidth = 2;
      for (const s of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(s * 5, 0); ctx.lineTo(s * 7, -8); ctx.stroke();
        ctx.fillStyle = '#2c2118';
        ctx.beginPath(); ctx.arc(s * 7, -9, 2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      continue;
    }
    const scuttle = c.moving ? Math.sin(c.phase * 2.4) * 3 : 0;
    // Legs: three a side, scissoring sideways as it runs.
    ctx.strokeStyle = shade('#a34a28', dark);
    ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const lx = side * (6 + i * 5);
        const lift = (i % 2 === 0 ? scuttle : -scuttle) * side;
        ctx.beginPath();
        ctx.moveTo(lx, 2);
        ctx.lineTo(lx + side * 8, 5);
        ctx.lineTo(lx + side * 11 + lift, 9);
        ctx.stroke();
      }
    }
    // Shell: a wide red dome with a paler rim and speckles.
    ctx.fillStyle = shade('#d95f33', dark);
    ctx.beginPath(); ctx.ellipse(0, 0, 17, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = shade('#e8734a', dark);
    ctx.beginPath(); ctx.ellipse(0, -3, 12, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = shade('#b54a26', dark);
    for (const [sx, sy] of [[-7, -4], [3, -6], [8, -1]]) {
      ctx.beginPath(); ctx.arc(sx, sy, 1.7, 0, Math.PI * 2); ctx.fill();
    }
    // Claws: two pale-tipped pincers at the front, up and ready.
    for (const s of [-1, 1]) {
      const cxp = c.dir * 14 + s * 5;
      ctx.fillStyle = shade('#e8734a', dark);
      ctx.beginPath(); ctx.arc(cxp, -6 + (s === 1 ? 3 : 0), 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = shade('#f4ead2', dark);
      ctx.beginPath();
      ctx.moveTo(cxp + c.dir * 3, -10);
      ctx.lineTo(cxp + c.dir * 7, -13);
      ctx.lineTo(cxp + c.dir * 5, -7);
      ctx.closePath(); ctx.fill();
    }
    // Eye stalks: two black beads on stalks, facing the way it faces.
    ctx.strokeStyle = shade('#a34a28', dark);
    ctx.lineWidth = 2;
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(c.dir * 6 + s * 3, -8); ctx.lineTo(c.dir * 8 + s * 4, -14); ctx.stroke();
      ctx.fillStyle = '#241a10';
      ctx.beginPath(); ctx.arc(c.dir * 8 + s * 4, -15, 2.1, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}
