// Ember Isle — the hive tree. At the west edge of the landing meadow one
// old tree carries a wild hive: a golden teardrop under a low branch, a
// slow crown of bees turning above it, and — while the comb is heavy — a
// drip of honey that catches the light. Press E beneath it and the comb
// is yours: honey is the isle's sweetest found food, eaten with Q, no
// fire, no cooking, no chase. The bees keep the tree, though: an emptied
// hive hangs grey and quiet until the colony fills it again, about a
// minute later. The hens ask you to walk slowly; the hive asks you to
// come back — two kinds of patience, one island.
// One file, one job: the hive, its bees, and the harvest.
import { CONFIG } from './config.js';
import { spawnParticles, addFloater } from './world.js';

/** The hive: one tree, one comb. It starts heavy — the first harvest is
 *  there from the first morning, a sweet landmark west of the landing. */
export function createHive() {
  const cx = CONFIG.worldW / 2, cy = CONFIG.worldH / 2;
  return {
    x: cx - 430, y: cy - 140, // the tree's foot, in the west meadow grass
    honey: 1, // 1: a comb hangs ready · 0: harvested, the bees are refilling
    regrowT: 0, // seconds until the comb is heavy again
    phase: Math.random() * Math.PI * 2,
  };
}

/** The colony's minute: an emptied hive refills on its own clock. No
 *  fanfare when it lands — the gold simply comes back to the tree, and
 *  whoever walks the west meadow looking up will see it. */
export function updateHive(game, dt) {
  const hive = game.hive;
  if (!hive || hive.honey > 0) return;
  hive.regrowT -= dt;
  if (hive.regrowT <= 0) {
    hive.honey = 1;
    spawnParticles(game.world, hive.x + 18, hive.y - 58, '#ffcf4d', 7, 50);
  }
}

/** Take the comb (E beneath the tree): gold off the branch, into the
 *  pack, onto the run's tally — and a brief, offended crown of bees.
 *  Returns true when there was a comb to take. */
export function harvestHoney(game) {
  const hive = game.hive;
  if (!hive || hive.honey <= 0) return false;
  hive.honey = 0;
  hive.regrowT = CONFIG.hiveRegrowSec;
  const p = game.player;
  p.inv.honey = (p.inv.honey || 0) + 1;
  game.stats.honey = (game.stats.honey || 0) + 1;
  addFloater(game.world, hive.x + 18, hive.y - 96, '+1 HONEY', '#ffcf4d');
  spawnParticles(game.world, hive.x + 18, hive.y - 58, '#ffcf4d', 9, 80);
  spawnParticles(game.world, hive.x + 18, hive.y - 58, '#2e2110', 6, 110);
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

/** The hive tree, drawn whole: a leaning trunk, a low branch, a canopy
 *  that breathes — and under the branch the hive itself, striped gold
 *  while the comb is heavy, dull wax-grey while the colony refills.
 *  Three bees keep a slow crown above it, day and night alike; when the
 *  honey is ready a single drip swells and falls, over and over, the
 *  isle's smallest fountain. */
export function drawHive(ctx, hive, world, cam, sky, tick) {
  if (!hive) return;
  const sx = hive.x - cam.x, sy = hive.y - cam.y;
  if (sx < -160 || sx > CONFIG.viewW + 160 || sy < -220 || sy > CONFIG.viewH + 80) return;
  const dark = sky.darkness * 0.55;
  const ready = hive.honey > 0;
  ctx.save();
  ctx.translate(sx, sy);
  // Ground shadow: the tree stands somewhere, and the light agrees.
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.ellipse(0, 6, 46, 10, 0, 0, Math.PI * 2); ctx.fill();
  // Trunk: an old lean, roots at the grass, rising past the frame's care.
  ctx.strokeStyle = shade('#6e4a26', dark);
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 4); ctx.quadraticCurveTo(-6, -52, 4, -104); ctx.stroke();
  ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(2, -78); ctx.quadraticCurveTo(20, -92, 40, -96); ctx.stroke(); // the hive's branch
  ctx.beginPath(); ctx.moveTo(-2, -96); ctx.quadraticCurveTo(-24, -112, -38, -128); ctx.stroke();
  // Canopy: three soft crowns breathing on a slow sine, autumn-gold when
  // the isle turns — the hive tree wears the season like every other.
  const sway = Math.sin(tick * 0.9 + hive.phase) * 2.2;
  const leaf = world && world.season === 'autumn' ? '#c98a2d' : '#4d8a37';
  const leafHi = world && world.season === 'autumn' ? '#e8b34d' : '#69a84b';
  for (const [lx, ly, r] of [[-30, -128, 40], [16, -142, 46], [52, -118, 34]]) {
    ctx.fillStyle = shade(leaf, dark);
    ctx.beginPath(); ctx.arc(lx + sway, ly, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = shade(leafHi, dark);
    ctx.beginPath(); ctx.arc(lx - 8 + sway, ly - 9, r * 0.55, 0, Math.PI * 2); ctx.fill();
  }
  // The hive: a striped teardrop hanging from the branch by a wax stem.
  const hx = 40, hy = -96;
  const bob = Math.sin(tick * 1.7 + hive.phase) * 1.4;
  ctx.strokeStyle = shade('#8a6a3a', dark);
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx, hy + 10 + bob); ctx.stroke();
  ctx.save();
  ctx.translate(hx, hy + 26 + bob);
  const body = ready ? '#e8a91c' : '#9a8a72';
  const band = ready ? '#b97e0e' : '#77694f';
  ctx.fillStyle = shade(body, dark);
  ctx.beginPath(); ctx.ellipse(0, 0, 15, 17, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = shade(band, dark);
  for (const by of [-9, -2, 5]) {
    ctx.beginPath(); ctx.ellipse(0, by, 14.2 - Math.abs(by) * 0.55, 2.6, 0, 0, Math.PI * 2); ctx.fill();
  }
  // The door: one dark oval, busy all day.
  ctx.fillStyle = shade('#3a2a10', dark);
  ctx.beginPath(); ctx.ellipse(0, 11, 4.4, 3.2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // The drip: while the comb is heavy, a bead of honey swells at the
  // hive's lip and falls — the surest sign on the isle that E will pay.
  if (ready) {
    const fall = (tick * 0.55 + hive.phase) % 1;
    const dy = hy + 44 + bob + fall * 16;
    ctx.fillStyle = shade('#ffcf4d', dark);
    ctx.globalAlpha = 1 - fall * 0.6;
    ctx.beginPath(); ctx.ellipse(hx, dy, 2.4, 3.4 + fall * 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  // The bees: three workers on slow, offset crowns above the hive —
  // dark beads with a blur of wing, there in every light.
  for (let i = 0; i < 3; i++) {
    const a = tick * (1.1 + i * 0.23) + hive.phase + i * 2.1;
    const bx = hx + Math.cos(a) * (24 + i * 5);
    const by = hy + 18 + Math.sin(a * 1.3) * 9 + Math.sin(tick * 9 + i * 2.4) * 1.6;
    ctx.fillStyle = shade('#2e2110', dark);
    ctx.beginPath(); ctx.ellipse(bx, by, 3.4, 2.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.ellipse(bx - 0.6, by - 3, 3, 1.5, -0.5, 0, Math.PI * 2); ctx.fill();
  }
  // The label, in the isle's landmark language: what it is, what E does.
  ctx.fillStyle = shade('#ffe9a8', dark);
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(ready ? 'WILD HIVE — take the honey (E)' : 'WILD HIVE — the bees are refilling it', hx, hy - 26);
  ctx.restore();
}
