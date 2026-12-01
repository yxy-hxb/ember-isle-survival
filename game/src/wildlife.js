// Ember Isle — wildlife. Wolves are not the only animals on the isle: a small
// herd of deer grazes the clearings by day and beds down in the dark. Deer are
// prey, not enemies — they bolt from hunters and wolves alike — but a spear
// brings one down, and its meat roasts at the campfire into the finest meal
// on the isle. Hunting closes a second loop beside fishing: the wild feeds
// you, if you are quick enough to catch it. One file, one job: the deer
// herd, its behaviour, its meat, and how a deer is drawn.
import { CONFIG } from './config.js';
import { isOnLand, spawnParticles, addFloater } from './world.js';

// ---------- the herd ----------

export function createWildlife() {
  const deer = [];
  for (let i = 0; i < CONFIG.herdSize; i++) deer.push(spawnDeer(i));
  return { deer, respawnTimer: CONFIG.deerRespawnSec };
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

/** Graze, wander, flee, sleep: the whole of a deer's life, per frame. */
export function updateWildlife(wildlife, dt, player, world, pack, isNight) {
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
