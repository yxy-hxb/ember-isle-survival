// Ember Isle — beachcombing. The tide that leaves crates and bottles leaves
// smaller gifts too: STARFISH and SHELLS in the wet sand at dawn, there for
// whoever walks the shore and looks down. They are not food and they build
// nothing — they are the isle's curios, worth score the moment they are
// combed up, a badge when enough of them line a pocket, and two bright
// slots in the pack that say the beach itself was worth the walk.
// One file, one job: what the tide leaves on the sand, and taking it.
import { CONFIG } from './config.js';
import { islandRadiusAt, isOnLand, spawnParticles, addFloater } from './world.js';

export function createBeach() {
  return { starfish: [], shells: [] };
}

/** A random point on the sand ring, clear of the pond — where the tide
 *  leaves things. The same shore the crates and bottles wash up on. */
function sandPoint(game) {
  const cx = CONFIG.worldW / 2, cy = CONFIG.worldH / 2;
  let x = cx + 900, y = cy + 430; // a fallback beach point, south-east shore
  for (let tries = 0; tries < 40; tries++) {
    const a = Math.random() * Math.PI * 2;
    const rf = 0.845 + Math.random() * 0.07; // the sand ring, inside the waterline
    const px = cx + Math.cos(a) * rf * (CONFIG.worldW / 2);
    const py = cy + Math.sin(a) * rf * (CONFIG.worldH / 2);
    if (!isOnLand(px, py) || islandRadiusAt(px, py) > 0.93) continue;
    const pond = game.world.pond;
    if (pond && Math.hypot(px - pond.x, py - pond.y) < 210) continue;
    x = px; y = py; break;
  }
  return { x, y };
}

/** Dawn: the tide combs the beach. Each kind of treasure gets one
 *  near-certain gift and, on a generous tide, a second — never more than
 *  the sand can hold at once. `force` leaves one of each, no roll (tests,
 *  staging). Returns how many treasures the tide left. */
export function spawnBeachTreasures(game, force = false) {
  const beach = game.beach;
  if (!beach) return 0;
  let spawned = 0;
  const kinds = [
    { list: beach.starfish, chance: CONFIG.starfishChance },
    { list: beach.shells, chance: CONFIG.shellChance },
  ];
  for (const { list, chance } of kinds) {
    if (force) {
      if (list.length === 0) {
        const s = sandPoint(game);
        list.push({ x: s.x, y: s.y, phase: Math.random() * Math.PI * 2 });
        spawned += 1;
      }
      continue;
    }
    for (const roll of [chance, chance * 0.5]) {
      if (list.length >= CONFIG.beachTreasureMax) break;
      if (Math.random() < roll) {
        const s = sandPoint(game);
        list.push({ x: s.x, y: s.y, phase: Math.random() * Math.PI * 2 });
        spawned += 1;
      }
    }
  }
  return spawned;
}

/** The nearest combed-up treasure within reach, whichever kind it is. */
export function nearestBeachTreasure(beach, x, y, maxDist) {
  if (!beach) return null;
  let best = null;
  let bestD = maxDist;
  const consider = (list, kind) => {
    for (const item of list) {
      const d = Math.hypot(item.x - x, item.y - y);
      if (d < bestD) { bestD = d; best = { kind, item, dist: d }; }
    }
  };
  consider(beach.starfish, 'starfish');
  consider(beach.shells, 'shell');
  return best;
}

/** Comb a treasure up (E at your feet): off the sand, into the pack, onto
 *  the run's tally. Returns the kind taken, or null when it was gone. */
export function collectBeachTreasure(game, found) {
  const beach = game.beach;
  if (!beach || !found) return null;
  const list = found.kind === 'starfish' ? beach.starfish : beach.shells;
  const i = list.indexOf(found.item);
  if (i < 0) return null;
  list.splice(i, 1);
  const p = game.player;
  if (found.kind === 'starfish') {
    p.inv.starfish = (p.inv.starfish || 0) + 1;
    game.stats.starfish = (game.stats.starfish || 0) + 1;
    addFloater(game.world, found.item.x, found.item.y - 30, '+1 STARFISH', '#ff9a3c');
  } else {
    p.inv.shells = (p.inv.shells || 0) + 1;
    game.stats.shells = (game.stats.shells || 0) + 1;
    addFloater(game.world, found.item.x, found.item.y - 30, '+1 SHELL', '#f2c8e0');
  }
  spawnParticles(game.world, found.item.x, found.item.y - 6, '#fff3b0', 8, 80);
  return found.kind;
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

/** The breathing four-point glint every washed-up thing wears, so a walker
 *  of the beach spots it from a screen away. */
function drawGlint(ctx, x, y, color, tick, phase) {
  const pulse = 0.6 + Math.sin(tick * 3 + phase) * 0.4;
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - 7); ctx.lineTo(x + 2, y - 2); ctx.lineTo(x + 7, y);
  ctx.lineTo(x + 2, y + 2); ctx.lineTo(x, y + 7); ctx.lineTo(x - 2, y + 2);
  ctx.lineTo(x - 7, y); ctx.lineTo(x - 2, y - 2);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

/** Starfish and shells in the wet sand: an orange five-armed star turning
 *  slowly where the tide dropped it, a ridged scallop shell beside it —
 *  small, bright, and patient. They wait all day; the tide only adds. */
export function drawBeachTreasures(ctx, beach, cam, sky, tick) {
  if (!beach) return;
  const dark = sky.darkness * 0.55;
  for (const s of beach.starfish || []) {
    const sx = s.x - cam.x, sy = s.y - cam.y;
    if (sx < -40 || sx > CONFIG.viewW + 40 || sy < -40 || sy > CONFIG.viewH + 40) continue;
    ctx.save();
    ctx.translate(sx, sy + Math.sin(tick * 1.4 + s.phase) * 1.2);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(0, 7, 17, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(Math.sin(tick * 0.4 + s.phase) * 0.24 + s.phase);
    // Five arms around a heart, in the isle's sunset orange.
    ctx.fillStyle = shade('#f28a3b', dark);
    for (let k = 0; k < 5; k++) {
      ctx.save();
      ctx.rotate((k / 5) * Math.PI * 2);
      ctx.beginPath(); ctx.ellipse(10.5, 0, 10.5, 4.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
    // The dotted spine every real starfish wears.
    ctx.fillStyle = shade('#d96a24', dark);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      for (const d of [6.5, 11, 15]) {
        ctx.beginPath(); ctx.arc(Math.cos(a) * d, Math.sin(a) * d, 1.5, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.fillStyle = shade('#ffd9ae', dark);
    ctx.beginPath(); ctx.arc(0, 0, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    drawGlint(ctx, sx + 13, sy - 15, '#ffe9a8', tick, s.phase);
  }
  for (const s of beach.shells || []) {
    const sx = s.x - cam.x, sy = s.y - cam.y;
    if (sx < -40 || sx > CONFIG.viewW + 40 || sy < -40 || sy > CONFIG.viewH + 40) continue;
    ctx.save();
    ctx.translate(sx, sy + Math.sin(tick * 1.2 + s.phase) * 1.2);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(0, 6, 14, 4.4, 0, 0, Math.PI * 2); ctx.fill();
    // A scallop: a ridged fan opening upward from its hinge.
    ctx.fillStyle = shade('#f2d8e8', dark);
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.arc(0, 8, 14.5, Math.PI * 1.08, Math.PI * 1.92);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = shade('#dd94ba', dark);
    ctx.lineWidth = 1.6;
    for (let k = -3; k <= 3; k++) {
      const a = -Math.PI / 2 + k * 0.21;
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.lineTo(Math.cos(a) * 13.5, 8 + Math.sin(a) * 13.5);
      ctx.stroke();
    }
    ctx.fillStyle = shade('#e8a8c8', dark);
    ctx.beginPath(); ctx.ellipse(0, 8, 4.4, 2.8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    drawGlint(ctx, sx + 11, sy - 13, '#ffe4f2', tick, s.phase);
  }
}
