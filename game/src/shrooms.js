// Ember Isle — the mushroom ring. South of the landing the grass keeps a
// secret the rain lets out: a fairy ring of red caps, white-flecked, that
// stand up out of the moss a few at a time. Walk into the ring and press
// E and a cap is yours — eaten raw with Q, it is a healer's snack: modest
// food, real mending, no fire, no cooking, no chase. Picked caps come
// back on their own clock, and three times faster while it rains: the
// squall that dims your fire is the same one that wakes the ring. At
// night the ripe caps glow a faint sea-green, the isle's smallest lamps.
// The hens ask you to walk slowly, the hive asks you to come back; the
// ring asks you to look down after the rain.
// One file, one job: the ring, its caps, and the picking.
import { CONFIG } from './config.js';
import { spawnParticles, addFloater } from './world.js';

/** The ring: a fixed circle in the south grass, five spots around it.
 *  Three caps stand ready from the first morning — a landmark as honest
 *  as the hive — and the other two are on their way up. */
export function createShrooms() {
  const cx = CONFIG.worldW / 2, cy = CONFIG.worldH / 2;
  const ring = {
    x: cx + 180, y: cy + 285, // the ring's heart, in the grass south of the landing
    spots: [],
    phase: Math.random() * Math.PI * 2,
  };
  for (let i = 0; i < CONFIG.shroomSpots; i++) {
    const a = (i / CONFIG.shroomSpots) * Math.PI * 2 + 0.6;
    ring.spots.push({
      dx: Math.cos(a) * 38, dy: Math.sin(a) * 21,
      ready: i < 3, // three caps up at dawn; the rest are still underground
      growT: i < 3 ? 0 : CONFIG.shroomRegrowSec * (1.2 + i * 0.3),
      phase: Math.random() * Math.PI * 2,
    });
  }
  return ring;
}

/** How many caps stand ready in the ring right now. */
export function shroomsReady(ring) {
  if (!ring) return 0;
  return ring.spots.reduce((n, s) => n + (s.ready ? 1 : 0), 0);
}

/** The ring's patience: a picked cap pushes back up on its own clock —
 *  and the rain, which waters everything else on the isle, wakes the
 *  ring three times faster than the sun does. */
export function updateShrooms(game, dt) {
  const ring = game.shrooms;
  if (!ring) return;
  const wet = game.weather && game.weather.raining ? 3 : 1;
  for (const spot of ring.spots) {
    if (spot.ready) continue;
    spot.growT -= dt * wet;
    if (spot.growT <= 0) {
      spot.ready = true;
      spawnParticles(game.world, ring.x + spot.dx, ring.y + spot.dy - 6, '#ff7a6b', 4, 36);
    }
  }
}

/** Pick a cap (E inside the ring): red off the moss, into the pack, onto
 *  the run's tally — and the spot goes dark until the ring replaces it.
 *  Returns true when there was a cap to pick. */
export function pickShroom(game) {
  const ring = game.shrooms;
  if (!ring) return false;
  const spot = ring.spots.find((s) => s.ready);
  if (!spot) return false;
  spot.ready = false;
  spot.growT = CONFIG.shroomRegrowSec;
  const p = game.player;
  p.inv.shrooms = (p.inv.shrooms || 0) + 1;
  game.stats.shrooms = (game.stats.shrooms || 0) + 1;
  addFloater(game.world, ring.x + spot.dx, ring.y + spot.dy - 34, '+1 MUSHROOM', '#ff7a6b');
  spawnParticles(game.world, ring.x + spot.dx, ring.y + spot.dy - 8, '#ff7a6b', 6, 60);
  spawnParticles(game.world, ring.x + spot.dx, ring.y + spot.dy - 8, '#fff2df', 4, 50);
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

/** The ring, drawn whole: a moss-dark circle in the grass, a scatter of
 *  small stones along its rim, and at five spots the caps themselves —
 *  cream stems, red domes, white flecks — swaying a breath apiece. A
 *  spot still growing shows only a pale nub. After dark the ripe caps
 *  glow sea-green and shed the odd spore, the isle's smallest lamps,
 *  and the label speaks the landmark language: what it is, what E does. */
export function drawShrooms(ctx, ring, cam, sky, tick) {
  if (!ring) return;
  const sx = ring.x - cam.x, sy = ring.y - cam.y;
  if (sx < -120 || sx > CONFIG.viewW + 120 || sy < -120 || sy > CONFIG.viewH + 120) return;
  const dark = sky.darkness * 0.55;
  const ready = shroomsReady(ring);
  ctx.save();
  ctx.translate(sx, sy);
  // The fairy ring itself: darker moss in an ellipse, older than you.
  ctx.fillStyle = 'rgba(24,52,26,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 4, 52, 30, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = shade('#3f7a3a', dark);
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.5;
  ctx.beginPath(); ctx.ellipse(0, 4, 52, 30, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.globalAlpha = 1;
  // Rim stones: grey pebbles the ring keeps, one between every two caps.
  ctx.fillStyle = shade('#8d9299', dark);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 1.25;
    ctx.beginPath(); ctx.ellipse(Math.cos(a) * 46, 4 + Math.sin(a) * 25, 3.4, 2.4, 0, 0, Math.PI * 2); ctx.fill();
  }
  // The caps, back to front so the near ones overlap the far.
  const spots = [...ring.spots].sort((a, b) => a.dy - b.dy);
  for (const spot of spots) {
    const x = spot.dx, y = spot.dy;
    if (!spot.ready) {
      // A pale nub, still underground in spirit: the promise of a cap.
      ctx.fillStyle = shade('#d8cbb2', dark);
      ctx.beginPath(); ctx.ellipse(x, y, 3.4, 2.6, 0, 0, Math.PI * 2); ctx.fill();
      continue;
    }
    const sway = Math.sin(tick * 1.4 + spot.phase) * 0.06;
    // Night glow: ripe caps are the isle's smallest lamps.
    if (sky.darkness > 0.25) {
      const glow = (sky.darkness - 0.25) * 0.5;
      ctx.fillStyle = `rgba(110,255,205,${glow.toFixed(3)})`;
      ctx.beginPath(); ctx.ellipse(x, y - 8, 15, 11, 0, 0, Math.PI * 2); ctx.fill();
      // A spore lets go now and then, drifting up into the dark.
      const rise = (tick * 0.24 + spot.phase) % 1;
      ctx.fillStyle = `rgba(160,255,220,${((1 - rise) * glow).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(x + Math.sin(rise * 5 + spot.phase) * 3, y - 12 - rise * 16, 1.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(sway);
    // Ground shadow, then the cream stem, then the red dome.
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath(); ctx.ellipse(0, 2, 8, 2.8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = shade('#f2e4c4', dark);
    ctx.beginPath(); ctx.roundRect(-2.6, -8, 5.2, 8, 2); ctx.fill();
    ctx.fillStyle = shade('#d8402e', dark);
    ctx.beginPath(); ctx.ellipse(0, -8, 10.5, 6.4, 0, Math.PI, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, -8, 10.5, 2.2, 0, 0, Math.PI * 2); ctx.fill();
    // The flecks: three white freckles no two caps share alike.
    ctx.fillStyle = shade('#fff6e8', dark);
    for (const [fx, fy, fr] of [[-4.5, -11.5, 1.5], [1.5, -13, 1.8], [5.5, -10.5, 1.2]]) {
      ctx.beginPath(); ctx.arc(fx, fy, fr, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  // The label, in the isle's landmark language: what it is, what E does.
  ctx.fillStyle = shade('#ffd9d2', dark);
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(ready > 0 ? 'MUSHROOM RING — pick the caps (E)' : 'MUSHROOM RING — rain wakes it', 0, -44);
  ctx.restore();
}
