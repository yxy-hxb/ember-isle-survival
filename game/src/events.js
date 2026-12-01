// Ember Isle — island events. The isle keeps its own calendar of surprises:
// from the third day some nights a BLOOD MOON rises — the pack runs bigger
// and faster, but every wolf that falls leaves a rich pelt — most dawns the
// tide leaves a SUPPLY CRATE on the beach for whoever walks the shore, and
// when a rain squall passes, a RAINBOW stands over the isle for a while.
// Events are the isle acting on you, not you acting on the isle. One file,
// one job: the blood moon, the washed-up crate, and the rainbow.
import { CONFIG } from './config.js';
import { islandRadiusAt, isOnLand, spawnParticles, addFloater } from './world.js';

export function createEvents() {
  return { bloodMoon: false, crate: null, rainbowT: 0 };
}

/** Does tonight's moon rise red? Only from day 3, and never guaranteed. */
export function rollBloodMoon(day) {
  return day >= 3 && Math.random() < CONFIG.bloodMoonChance;
}

// ---------- the washed-up crate ----------

/** The tide leaves a crate on the sand ring: a random point of beach,
 *  clear of the pond. `force` skips the dawn chance roll (staging, tests).
 *  Returns the crate, or null when the tide left nothing. */
export function spawnCrate(game, force = false) {
  const events = game.events;
  if (!events || events.crate) return null;
  if (!force && Math.random() >= CONFIG.crateChance) return null;
  const cx = CONFIG.worldW / 2, cy = CONFIG.worldH / 2;
  let x = cx + 900, y = cy + 430; // a fallback beach point, south-east shore
  for (let tries = 0; tries < 40; tries++) {
    const a = Math.random() * Math.PI * 2;
    const rf = 0.865 + Math.random() * 0.055; // the sand ring, inside the waterline
    const px = cx + Math.cos(a) * rf * (CONFIG.worldW / 2);
    const py = cy + Math.sin(a) * rf * (CONFIG.worldH / 2);
    if (!isOnLand(px, py) || islandRadiusAt(px, py) > 0.93) continue;
    const pond = game.world.pond;
    if (pond && Math.hypot(px - pond.x, py - pond.y) < 200) continue;
    x = px; y = py; break;
  }
  events.crate = { x, y, phase: Math.random() * Math.PI * 2 };
  return events.crate;
}

/** Pry the crate open: driftwood, stone, and one good thing the sea saved.
 *  Returns true when a crate was opened. */
export function openCrate(game) {
  const events = game.events;
  if (!events || !events.crate) return false;
  const crate = events.crate;
  events.crate = null;
  const p = game.player;
  p.inv.wood += 3;
  p.inv.stone += 2;
  addFloater(game.world, crate.x, crate.y - 46, '+3 WOOD', '#ffd27a');
  addFloater(game.world, crate.x, crate.y - 26, '+2 STONE', '#dfe3e8');
  // The sea's gift: berries, a fish, or a herb, whatever the wreck spared.
  const gift = Math.random();
  if (gift < 0.4) {
    p.inv.berries += 2;
    addFloater(game.world, crate.x, crate.y - 66, '+2 BERRIES', '#ff8a9a');
  } else if (gift < 0.7) {
    p.inv.fish = (p.inv.fish || 0) + 1;
    addFloater(game.world, crate.x, crate.y - 66, '+1 FISH', '#7ec8f2');
  } else {
    p.inv.herbs = (p.inv.herbs || 0) + 1;
    addFloater(game.world, crate.x, crate.y - 66, '+1 HERB', '#8fe388');
  }
  game.stats.cratesOpened = (game.stats.cratesOpened || 0) + 1;
  spawnParticles(game.world, crate.x, crate.y - 10, '#c9a25e', 16, 110);
  spawnParticles(game.world, crate.x, crate.y - 10, '#8a5a2b', 10, 80);
  return true;
}

// ---------- the rainbow ----------

/** A squall has passed: the rainbow stands for a while, then thins away. */
export function startRainbow(events) {
  if (events) events.rainbowT = 26;
}

/** Per-frame event housekeeping: the rainbow fades, nothing else ticks. */
export function updateEvents(game, dt) {
  const events = game.events;
  if (!events) return;
  events.rainbowT = Math.max(0, events.rainbowT - dt);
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

/** The washed-up crate: salt-stained planks, rope, and a pulsing glint so a
 *  walker of the beach spots it from a screen away. */
export function drawCrate(ctx, events, cam, sky, tick) {
  if (!events || !events.crate) return;
  const crate = events.crate;
  ctx.save();
  ctx.translate(crate.x - cam.x, crate.y - cam.y);
  const dark = sky.darkness * 0.55;
  // Ground shadow, like everything else that sits on the isle.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(0, 12, 26, 7, 0, 0, Math.PI * 2); ctx.fill();
  // The box: three planks, dark braces at the corners, a rope across the lid.
  ctx.fillStyle = shade('#a97c46', dark);
  ctx.fillRect(-24, -16, 48, 28);
  ctx.fillStyle = shade('#8a6134', dark);
  ctx.fillRect(-24, -7, 48, 3);
  ctx.fillRect(-24, 3, 48, 3);
  ctx.fillStyle = shade('#6b4423', dark);
  ctx.fillRect(-24, -16, 7, 28);
  ctx.fillRect(17, -16, 7, 28);
  ctx.fillRect(-24, -16, 48, 5);
  ctx.strokeStyle = shade('#d8c49a', dark);
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-24, -2); ctx.lineTo(24, -2); ctx.stroke();
  // Barnacle specks: it has been in the sea.
  ctx.fillStyle = shade('#e8e4d2', dark);
  for (const [bx, by] of [[-14, 8], [8, -12], [14, 9]]) {
    ctx.beginPath(); ctx.arc(bx, by, 1.8, 0, Math.PI * 2); ctx.fill();
  }
  // The glint: a four-point sparkle, breathing, so the eye finds the crate.
  const pulse = 0.6 + Math.sin(tick * 3 + crate.phase) * 0.4;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#fff3b0';
  const gx = 12, gy = -24;
  ctx.beginPath();
  ctx.moveTo(gx, gy - 8); ctx.lineTo(gx + 2.2, gy - 2.2); ctx.lineTo(gx + 8, gy);
  ctx.lineTo(gx + 2.2, gy + 2.2); ctx.lineTo(gx, gy + 8); ctx.lineTo(gx - 2.2, gy + 2.2);
  ctx.lineTo(gx - 8, gy); ctx.lineTo(gx - 2.2, gy - 2.2);
  ctx.closePath(); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.restore();
}

/** The rainbow: six bands standing over the isle after the rain, fading in
 *  as the squall clears and thinning away half a minute later. Day only. */
export function drawRainbow(ctx, events, sky) {
  if (!events || events.rainbowT <= 0) return;
  if (sky.darkness > 0.35) return;
  const fadeIn = Math.min(1, (26 - events.rainbowT) / 2.5);
  const fadeOut = Math.min(1, events.rainbowT / 6);
  const alpha = 0.5 * Math.min(fadeIn, fadeOut);
  if (alpha <= 0.01) return;
  const cx = CONFIG.viewW * 0.5;
  const cy = CONFIG.viewH * 1.06;
  const bands = ['#e23b4e', '#f28a3b', '#ffd23d', '#5da244', '#4fa8dd', '#8a6fd6'];
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  bands.forEach((color, i) => {
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, 640 - i * 11, Math.PI * 1.16, Math.PI * 1.84);
    ctx.stroke();
  });
  ctx.restore();
}
