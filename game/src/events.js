// Ember Isle — island events. The isle keeps its own calendar of surprises:
// from the third day some nights a BLOOD MOON rises — the pack runs bigger
// and faster, but every wolf that falls leaves a rich pelt — most dawns the
// tide leaves a SUPPLY CRATE on the beach for whoever walks the shore, half
// of dawns wash a MESSAGE IN A BOTTLE up beside it — a map to BURIED
// TREASURE somewhere inland, dug up where the gold X glitters — and when a
// rain squall passes, a RAINBOW stands over the isle for a while.
// Events are the isle acting on you, not you acting on the isle. One file,
// one job: the blood moon, the washed-up crate, the bottle and its treasure,
// and the rainbow.
import { CONFIG } from './config.js';
import { islandRadiusAt, isOnLand, spawnParticles, addFloater } from './world.js';

export function createEvents() {
  return { bloodMoon: false, crate: null, rainbowT: 0, bottle: null, treasure: null, treasureDug: false };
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

// ---------- the message in a bottle, and the treasure it maps ----------

/** A random point on the sand ring, clear of the pond — where the tide
 *  leaves things. Shared by the crate and the bottle. */
function beachPoint(game) {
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
  return { x, y };
}

/** The tide leaves a bottle on the sand ring: inside it, a map. Only one
 *  hunt runs at a time — no bottle while a treasure waits, none after the
 *  chest is dug. `force` skips the dawn chance roll (the treasure quest
 *  itself guarantees its bottle). Returns the bottle, or null. */
export function spawnBottle(game, force = false) {
  const events = game.events;
  if (!events || events.bottle || events.treasure || events.treasureDug) return null;
  if (!force && Math.random() >= CONFIG.bottleChance) return null;
  const spot = beachPoint(game);
  events.bottle = { x: spot.x, y: spot.y, phase: Math.random() * Math.PI * 2 };
  return events.bottle;
}

/** Open the bottle (E beside it): the map inside marks a spot inland with
 *  a gold X — far enough from where you stand to be a walk, never in the
 *  pond, never on the water. Returns true when a bottle was opened. */
export function pickupBottle(game) {
  const events = game.events;
  if (!events || !events.bottle) return false;
  events.bottle = null;
  const cx = CONFIG.worldW / 2, cy = CONFIG.worldH / 2;
  let x = cx, y = cy - 200; // a fallback inland point, north of the landing
  for (let tries = 0; tries < 60; tries++) {
    const a = Math.random() * Math.PI * 2;
    const rf = 0.2 + Math.random() * 0.5; // inland: clear of the sand and sea
    const px = cx + Math.cos(a) * rf * (CONFIG.worldW / 2);
    const py = cy + Math.sin(a) * rf * (CONFIG.worldH / 2);
    if (!isOnLand(px, py) || islandRadiusAt(px, py) > 0.78) continue;
    const pond = game.world.pond;
    if (pond && Math.hypot(px - pond.x, py - pond.y) < 190) continue;
    if (Math.hypot(px - game.player.x, py - game.player.y) < 280) continue;
    x = px; y = py; break;
  }
  events.treasure = { x, y, phase: Math.random() * Math.PI * 2 };
  spawnParticles(game.world, game.player.x, game.player.y - 12, '#bfefff', 10, 80);
  return true;
}

/** Dig where the map's X glitters (E on the spot): the chest a castaway
 *  before you buried — a pelt, herbs, berries, and the story itself.
 *  Returns true when the treasure was dug up. */
export function digTreasure(game) {
  const events = game.events;
  if (!events || !events.treasure) return false;
  const spot = events.treasure;
  if (Math.hypot(spot.x - game.player.x, spot.y - game.player.y) > CONFIG.gatherRange) return false;
  events.treasure = null;
  events.treasureDug = true;
  const p = game.player;
  p.inv.pelts = (p.inv.pelts || 0) + 1;
  p.inv.herbs = (p.inv.herbs || 0) + 1;
  p.inv.berries += 3;
  addFloater(game.world, spot.x, spot.y - 66, '💎 BURIED TREASURE!', '#ffd23d');
  addFloater(game.world, spot.x, spot.y - 46, '+1 PELT', '#c9a25e');
  addFloater(game.world, spot.x, spot.y - 26, '+1 HERB  +3 BERRIES', '#8fe388');
  game.stats.treasureDug = (game.stats.treasureDug || 0) + 1;
  spawnParticles(game.world, spot.x, spot.y - 8, '#ffd23d', 22, 130);
  spawnParticles(game.world, spot.x, spot.y - 8, '#fff3b0', 12, 90);
  spawnParticles(game.world, spot.x, spot.y - 8, '#7a5c38', 12, 80);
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

/** The bottle: green glass lying in the sand, a cork in its neck and the
 *  map rolled white inside — bobbing gently, glinting like the crate, so
 *  a walker of the beach spots the hunt the tide left for them. */
export function drawBottle(ctx, events, cam, sky, tick) {
  if (!events || !events.bottle) return;
  const bottle = events.bottle;
  ctx.save();
  ctx.translate(bottle.x - cam.x, bottle.y - cam.y + Math.sin(tick * 1.6 + bottle.phase) * 2);
  ctx.rotate(-0.5);
  const dark = sky.darkness * 0.55;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(2, 10, 22, 5, 0, 0, Math.PI * 2); ctx.fill();
  // The glass body and neck.
  ctx.fillStyle = shade('#2e7a5c', dark);
  ctx.beginPath(); ctx.roundRect(-18, -7, 30, 14, 7); ctx.fill();
  ctx.beginPath(); ctx.moveTo(10, -5); ctx.lineTo(20, -3); ctx.lineTo(20, 3); ctx.lineTo(10, 5); ctx.closePath(); ctx.fill();
  // The map inside: a pale scroll seen through the glass.
  ctx.fillStyle = shade('#f2ead2', dark);
  ctx.beginPath(); ctx.roundRect(-13, -3.5, 18, 7, 3); ctx.fill();
  // The cork.
  ctx.fillStyle = shade('#c9a25e', dark);
  ctx.fillRect(20, -3.4, 5, 6.8);
  // A glass highlight along the top.
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-14, -4); ctx.lineTo(4, -4); ctx.stroke();
  ctx.restore();
  // The glint, breathing like the crate's, in screen space above the glass.
  const pulse = 0.6 + Math.sin(tick * 3 + bottle.phase) * 0.4;
  ctx.save();
  ctx.translate(bottle.x - cam.x, bottle.y - cam.y);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#bfefff';
  const gx = 10, gy = -18;
  ctx.beginPath();
  ctx.moveTo(gx, gy - 7); ctx.lineTo(gx + 2, gy - 2); ctx.lineTo(gx + 7, gy);
  ctx.lineTo(gx + 2, gy + 2); ctx.lineTo(gx, gy + 7); ctx.lineTo(gx - 2, gy + 2);
  ctx.lineTo(gx - 7, gy); ctx.lineTo(gx - 2, gy - 2);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

/** The treasure mark: a gold X scratched on the ground where the map says
 *  dig — it pulses and throws sparkles, so the walk inland ends in a spot
 *  that cannot be mistaken for anywhere else on the isle. */
export function drawTreasureMark(ctx, events, cam, sky, tick) {
  if (!events || !events.treasure) return;
  const spot = events.treasure;
  const sx = spot.x - cam.x, sy = spot.y - cam.y;
  if (sx < -60 || sx > CONFIG.viewW + 60 || sy < -60 || sy > CONFIG.viewH + 60) return;
  const pulse = 0.72 + Math.sin(tick * 2.6 + spot.phase) * 0.28;
  ctx.save();
  ctx.translate(sx, sy);
  // A ring of turned earth the digger before you left behind.
  ctx.fillStyle = 'rgba(90,64,34,0.5)';
  ctx.beginPath(); ctx.ellipse(0, 4, 26, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = `rgba(255,210,61,${pulse})`;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-13, -11); ctx.lineTo(13, 11);
  ctx.moveTo(13, -11); ctx.lineTo(-13, 11);
  ctx.stroke();
  // Sparkles rise off the X, slow and golden.
  ctx.fillStyle = `rgba(255,243,176,${pulse})`;
  for (let i = 0; i < 3; i++) {
    const f = ((tick * 0.35 + i / 3 + spot.phase) % 1);
    const ox = Math.sin(spot.phase * 7 + i * 2.4) * 14;
    ctx.globalAlpha = (1 - f) * pulse;
    ctx.beginPath(); ctx.arc(ox, -6 - f * 30, 2.2, 0, Math.PI * 2); ctx.fill();
  }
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
