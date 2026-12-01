// Ember Isle — all drawing: island, characters, firelight, HUD and screens.
// Canvas 2D only, every sprite drawn in code. One file owns how the game looks.
import { CONFIG } from './config.js';
import { RECIPES } from './crafting.js';
import { QUEST_CHAIN, currentQuest, questProgress } from './quests.js';
import { drawAchievementChips } from './achievements.js';
import { drawMinimap } from './minimap.js';
import { islandRadiusAt } from './world.js';

// ---------- sky / light helpers ----------

/** 0..1 day clock -> {skyTop, skyBottom, light, darkness, sunX, sunY, isNight} */
export function skyFor(time) {
  const t = time % 1;
  const isNight = t >= CONFIG.nightStart && t < CONFIG.nightEnd;
  const dusk = (t >= CONFIG.nightStart - 0.07 && t < CONFIG.nightStart + 0.12)
    || (t >= CONFIG.nightEnd - 0.08 && t < CONFIG.nightEnd + 0.05);
  let darkness = 0;
  if (t >= CONFIG.nightStart && t < CONFIG.nightStart + 0.08) darkness = (t - CONFIG.nightStart) / 0.08 * 0.66;
  else if (t >= CONFIG.nightStart + 0.08 && t < CONFIG.nightEnd - 0.08) darkness = 0.66;
  else if (t >= CONFIG.nightEnd - 0.08 && t < CONFIG.nightEnd) darkness = 0.66 * (1 - (t - (CONFIG.nightEnd - 0.08)) / 0.08);
  // Dusk burns orange: the sky itself warns you the wolves are coming.
  let duskF = 0;
  if (t >= CONFIG.nightStart - 0.07 && t < CONFIG.nightStart + 0.05) duskF = 1 - Math.abs(t - (CONFIG.nightStart - 0.01)) / 0.06;
  if (t >= CONFIG.nightEnd - 0.05 && t < CONFIG.nightEnd + 0.05) duskF = 1 - Math.abs(t - CONFIG.nightEnd) / 0.05;
  duskF = Math.max(0, Math.min(1, duskF));
  const sunAngle = Math.PI * (0.08 + t * 0.84);
  return {
    isNight, dusk, duskF,
    darkness,
    sunX: CONFIG.viewW * (0.12 + t * 0.76),
    sunY: 96 - Math.sin(sunAngle) * 46,
    moonX: CONFIG.viewW * 0.78,
    moonY: 84,
  };
}

function lerpColor(a, b, f) {
  // Accepts '#rrggbb' or 'rgb(r,g,b)' on either side (nested lerps return rgb()).
  const parse = (s) => {
    if (s.startsWith('rgb')) return s.slice(4, -1).split(',').map((v) => Number(v.trim()));
    return [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
  };
  const pa = parse(a);
  const pb = parse(b);
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * f));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

// ---------- world ----------

/** Pass 1 — the ocean: blue by day, orange at dusk, deep blue at night. */
function drawOcean(ctx, sky, tick, cam) {
  const ocean = ctx.createLinearGradient(0, 0, 0, CONFIG.viewH);
  ocean.addColorStop(0, lerpColor(lerpColor('#2f7fc9', '#0d2a52', sky.darkness), '#e8863a', sky.duskF * 0.7));
  ocean.addColorStop(1, lerpColor(lerpColor('#1d5c96', '#081a38', sky.darkness), '#7a3a1e', sky.duskF * 0.6));
  ctx.fillStyle = ocean;
  ctx.fillRect(0, 0, CONFIG.viewW, CONFIG.viewH);

  // Waves (screen-space, cheap).
  ctx.strokeStyle = `rgba(255,255,255,${0.10 - sky.darkness * 0.06})`;
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    const wx = ((i * 173 + tick * 12) % (CONFIG.viewW + 240)) - 120;
    const wy = ((i * 97) % CONFIG.viewH) + 20;
    ctx.beginPath();
    ctx.arc(wx - cam.x * 0.15, wy - cam.y * 0.15, 26 + (i % 3) * 8, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }
}

/** Pass 2 — the island itself: sand ring, grass, and grass tufts. In autumn
 *  (from day 4) the grass itself turns to straw-gold under the gold trees. */
function drawIsland(ctx, sky, world) {
  const autumn = world && world.season === 'autumn';
  const cx = CONFIG.worldW / 2, cy = CONFIG.worldH / 2;
  const rx = CONFIG.worldW / 2 * 0.94, ry = CONFIG.worldH / 2 * 0.94;
  ctx.fillStyle = lerpColor('#e8cf8f', '#8a7a52', sky.darkness * 0.8);
  ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = lerpColor(autumn ? '#c2a24e' : '#6faf4e', autumn ? '#5c4c22' : '#2c4a22', sky.darkness * 0.8);
  ctx.beginPath(); ctx.ellipse(cx, cy, rx * 0.88, ry * 0.86, 0, 0, Math.PI * 2); ctx.fill();
  // Grass tufts.
  ctx.strokeStyle = lerpColor(autumn ? '#a8873a' : '#4c8a35', autumn ? '#54441c' : '#1e3315', sky.darkness * 0.8);
  ctx.lineWidth = 2;
  for (let i = 0; i < 220; i++) {
    const gx = 200 + ((i * 137.5) % (CONFIG.worldW - 400));
    const gy = 160 + ((i * 89.3) % (CONFIG.worldH - 320));
    if (islandRadiusAt(gx, gy) > 0.86) continue;
    ctx.beginPath();
    ctx.moveTo(gx, gy); ctx.lineTo(gx - 3, gy - 7); ctx.moveTo(gx + 3, gy); ctx.lineTo(gx + 5, gy - 8);
    ctx.stroke();
  }
}

/** Pass 2b — cloud shadows: great soft shapes drifting over the grass, so a
 *  still day still moves. They fade out as the dark comes down. */
function drawCloudShadows(ctx, sky, tick) {
  if (sky.darkness > 0.5) return;
  ctx.fillStyle = `rgba(18,38,28,${0.10 * (1 - sky.darkness)})`;
  for (let i = 0; i < 5; i++) {
    const cx = ((i * 613 + tick * 14) % (CONFIG.worldW + 500)) - 250;
    const cy = 180 + ((i * 389) % (CONFIG.worldH - 360));
    ctx.beginPath();
    ctx.ellipse(cx, cy, 240 + (i % 3) * 70, 90 + (i % 2) * 40, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Pass 3 — decoration: the freshwater pond, wildflowers, beach palms. */
function drawDecorations(ctx, world, sky) {
  // Freshwater pond.
  if (world.pond) {
    ctx.fillStyle = lerpColor('#4fa8dd', '#16355c', sky.darkness * 0.8);
    ctx.beginPath(); ctx.ellipse(world.pond.x, world.pond.y, world.pond.rx, world.pond.ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = `rgba(255,255,255,${0.25 - sky.darkness * 0.15})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(world.pond.x, world.pond.y, world.pond.rx * 0.7, world.pond.ry * 0.6, 0, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke();
    // Ripples: slow rings spreading from the pond's heart, fish moving below.
    for (let i = 0; i < 3; i++) {
      const f = ((performance.now() / 2600 + i / 3) % 1);
      ctx.strokeStyle = `rgba(255,255,255,${0.26 * (1 - f) * (1 - sky.darkness * 0.6)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(world.pond.x, world.pond.y, world.pond.rx * (0.2 + f * 0.62), world.pond.ry * (0.2 + f * 0.62), 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  // Wildflowers.
  for (const f of world.flowers || []) {
    ctx.fillStyle = f.color;
    ctx.beginPath(); ctx.arc(f.x, f.y, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = lerpColor('#3f7a2e', '#1c3a13', sky.darkness * 0.7);
    ctx.fillRect(f.x - 1, f.y, 2, 6);
  }
  // Palms on the beach ring — and the coconuts under their fronds, two
  // brown nuts a palm, there to be shaken down until dawn renews them.
  for (const p of world.palms || []) {
    ctx.save(); ctx.translate(p.x, p.y);
    ctx.strokeStyle = lerpColor('#8a6a3a', '#4a3418', sky.darkness * 0.7);
    ctx.lineWidth = 7 * p.size; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(p.lean * 40, -30, p.lean * 60, -52 * p.size); ctx.stroke();
    ctx.fillStyle = lerpColor('#2f8a3c', '#143d17', sky.darkness * 0.7);
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI * (0.15 + i * 0.17) + p.lean;
      ctx.beginPath();
      ctx.ellipse(p.lean * 60 + Math.cos(a) * 26, -52 * p.size + Math.sin(a) * 14, 26, 7, a, 0, Math.PI * 2);
      ctx.fill();
    }
    if ((p.nuts || 0) > 0) {
      ctx.fillStyle = lerpColor('#6a4a26', '#33220e', sky.darkness * 0.7);
      const crownX = p.lean * 60, crownY = -52 * p.size + 4;
      ctx.beginPath(); ctx.arc(crownX - 6, crownY, 5.5, 0, Math.PI * 2); ctx.fill();
      if (p.nuts > 1) { ctx.beginPath(); ctx.arc(crownX + 6, crownY + 2, 5.5, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.restore();
  }
}

/** The world, in passes: ocean, island, decorations, structures, resources. */
export function drawWorld(ctx, world, cam, time, tick) {
  const sky = skyFor(time);
  drawOcean(ctx, sky, tick, cam);
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  drawIsland(ctx, sky, world);
  drawCloudShadows(ctx, sky, tick);
  drawDecorations(ctx, world, sky);
  drawStructures(ctx, world, sky);
  drawResources(ctx, world, tick, sky);
  ctx.restore();
  return sky;
}

function drawStructures(ctx, world, sky) {
  // The wreck of your own ship: broken planks crossed like a raft that
  // lost, a barrel with iron bands, a scrap of torn sail — half-buried
  // south-west of the landing. One salvage in it; afterwards it fades to
  // splinters, a landmark instead of a larder.
  if (world.wreck) {
    const wreck = world.wreck;
    ctx.save(); ctx.translate(wreck.x, wreck.y);
    ctx.globalAlpha = wreck.hp > 0 ? 1 : 0.45;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(0, 12, 46, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = lerpColor('#8a5a2b', '#3d2712', sky.darkness * 0.7);
    ctx.save(); ctx.rotate(-0.32); ctx.fillRect(-40, -6, 80, 11); ctx.restore();
    ctx.save(); ctx.rotate(0.24); ctx.fillRect(-36, -1, 74, 10); ctx.restore();
    ctx.fillStyle = lerpColor('#6b4423', '#33200f', sky.darkness * 0.7);
    ctx.save(); ctx.rotate(-0.32); ctx.fillRect(-40, -1.5, 80, 2.4); ctx.restore();
    // The barrel: staves and two iron bands — the stone in the salvage.
    ctx.fillStyle = lerpColor('#a97c46', '#54401f', sky.darkness * 0.7);
    ctx.beginPath(); ctx.roundRect(18, -26, 24, 30, 6); ctx.fill();
    ctx.fillStyle = lerpColor('#5a5e66', '#2c2e33', sky.darkness * 0.7);
    ctx.fillRect(18, -19, 24, 3.4);
    ctx.fillRect(18, -6, 24, 3.4);
    // A scrap of the sail that brought you here.
    ctx.fillStyle = lerpColor('#e8e2d0', '#8a8578', sky.darkness * 0.7);
    ctx.beginPath(); ctx.moveTo(-34, -8); ctx.lineTo(-16, -22); ctx.lineTo(-12, -6); ctx.closePath(); ctx.fill();
    ctx.restore();
    if (wreck.hp > 0) {
      ctx.fillStyle = '#ffe9a8';
      ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('THE WRECK — search it (E)', wreck.x, wreck.y - 42);
    }
  }
  for (const w of world.workbenches || []) {
    // Workbench: a plank table with tools on it — the crafting station.
    ctx.save(); ctx.translate(w.x, w.y);
    ctx.fillStyle = lerpColor('#8a5a2b', '#3d2712', sky.darkness * 0.7);
    ctx.fillRect(-30, -6, 60, 10);
    ctx.fillRect(-26, 4, 6, 16); ctx.fillRect(20, 4, 6, 16);
    ctx.fillStyle = lerpColor('#c9a25e', '#6a4d22', sky.darkness * 0.7);
    ctx.fillRect(-24, -14, 18, 6); // a plank
    ctx.fillStyle = lerpColor('#9aa0a8', '#4a4e55', sky.darkness * 0.7);
    ctx.beginPath(); ctx.arc(16, -12, 7, 0, Math.PI * 2); ctx.fill(); // axe head
    ctx.strokeStyle = lerpColor('#7a4a21', '#3a2210', sky.darkness * 0.7);
    ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(16, -6); ctx.lineTo(24, 4); ctx.stroke();
    ctx.restore();
  }
  for (const s of world.spikes || []) {
    // Spike trap: sharpened stakes in the ground.
    ctx.save(); ctx.translate(s.x, s.y);
    ctx.fillStyle = lerpColor('#6b4423', '#33200f', sky.darkness * 0.7);
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath(); ctx.moveTo(i * 12 - 6, 8); ctx.lineTo(i * 12, -16); ctx.lineTo(i * 12 + 6, 8); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  for (const s of world.signals || []) {
    // Signal fire: a tall wood pyre — unlit it is a stack of logs, lit it roars.
    ctx.save(); ctx.translate(s.x, s.y);
    ctx.strokeStyle = lerpColor('#6b4423', '#33200f', sky.darkness * 0.7);
    ctx.lineWidth = 8; ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(i * 10 - 14, 14); ctx.lineTo(i * 10 + 14, -14 - Math.abs(i) * 2); ctx.stroke();
    }
    if (s.lit) {
      const flick = 1 + Math.sin(performance.now() / 80 + s.x) * 0.15;
      const flame = ctx.createRadialGradient(0, -26, 4, 0, -26, 60 * flick);
      flame.addColorStop(0, '#fff6c9');
      flame.addColorStop(0.45, '#ffb347');
      flame.addColorStop(1, 'rgba(255,90,20,0)');
      ctx.fillStyle = flame;
      ctx.beginPath(); ctx.ellipse(0, -26, 34 * flick, 52 * flick, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#ffe9a8';
      ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('SIGNAL FIRE — light it to escape', 0, -44);
    }
    ctx.restore();
  }
  for (const s of world.shelters) {
    // Lean-to: wooden A-frame with a leaf roof.
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.fillStyle = lerpColor('#8a5a2b', '#3d2712', sky.darkness * 0.7);
    ctx.beginPath(); ctx.moveTo(-34, 10); ctx.lineTo(0, -34); ctx.lineTo(34, 10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = lerpColor('#5d8a3c', '#243d18', sky.darkness * 0.7);
    ctx.beginPath(); ctx.moveTo(-40, 12); ctx.lineTo(0, -40); ctx.lineTo(40, 12); ctx.lineTo(30, 16); ctx.lineTo(0, -28); ctx.lineTo(-30, 16); ctx.closePath(); ctx.fill();
    ctx.fillStyle = lerpColor('#3a2a16', '#171006', sky.darkness * 0.7);
    ctx.beginPath(); ctx.ellipse(0, 8, 20, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  for (const f of world.fires) {
    const flick = 1 + Math.sin(performance.now() / 90 + f.x) * 0.12;
    // Stone ring.
    ctx.fillStyle = '#8d8d8d';
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(f.x + Math.cos(a) * 26, f.y + Math.sin(a) * 16, 7, 0, Math.PI * 2); ctx.fill();
    }
    // Logs.
    ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(f.x - 16, f.y + 4); ctx.lineTo(f.x + 16, f.y - 4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(f.x - 16, f.y - 4); ctx.lineTo(f.x + 16, f.y + 4); ctx.stroke();
    // Flame.
    const flame = ctx.createRadialGradient(f.x, f.y - 12, 2, f.x, f.y - 12, 34 * flick);
    flame.addColorStop(0, '#fff6c9');
    flame.addColorStop(0.45, '#ffb347');
    flame.addColorStop(1, 'rgba(255,90,20,0)');
    ctx.fillStyle = flame;
    ctx.beginPath(); ctx.ellipse(f.x, f.y - 12, 26 * flick, 34 * flick, 0, 0, Math.PI * 2); ctx.fill();
  }
}

function drawResources(ctx, world, tick, sky) {
  for (const r of world.rocks) {
    if (r.hp <= 0) continue;
    ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(r.rot);
    ctx.fillStyle = lerpColor('#9aa0a8', '#4a4e55', sky.darkness * 0.7);
    ctx.beginPath(); ctx.moveTo(-22 * r.size, 8); ctx.lineTo(-14 * r.size, -16 * r.size); ctx.lineTo(10 * r.size, -18 * r.size); ctx.lineTo(22 * r.size, 2); ctx.lineTo(12 * r.size, 12); ctx.lineTo(-12 * r.size, 12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = lerpColor('#c7ccd2', '#6a6e76', sky.darkness * 0.7);
    ctx.beginPath(); ctx.moveTo(-14 * r.size, -16 * r.size); ctx.lineTo(10 * r.size, -18 * r.size); ctx.lineTo(2 * r.size, -4); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  for (const b of world.bushes) {
    if (b.hp <= 0) continue;
    ctx.save(); ctx.translate(b.x, b.y);
    ctx.fillStyle = lerpColor('#3f7a2e', '#1c3a13', sky.darkness * 0.7);
    ctx.beginPath(); ctx.arc(-10, 2, 15 * b.size, 0, Math.PI * 2); ctx.arc(10, 0, 16 * b.size, 0, Math.PI * 2); ctx.arc(0, -10, 17 * b.size, 0, Math.PI * 2); ctx.fill();
    if (b.berries > 0) {
      ctx.fillStyle = '#e23b4e';
      for (let i = 0; i < b.berries * 2; i++) {
        const a = (i / (b.berries * 2)) * Math.PI * 2;
        ctx.beginPath(); ctx.arc(Math.cos(a) * 13, -2 + Math.sin(a) * 9, 3.4, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }
  // Medicinal herbs: a green cross on a stem — the medicine you can pick.
  for (const h of world.herbs || []) {
    if (h.hp <= 0) continue;
    ctx.save(); ctx.translate(h.x, h.y);
    ctx.strokeStyle = lerpColor('#4c8a35', '#1e3315', sky.darkness * 0.7);
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -14 * h.size); ctx.stroke();
    ctx.fillStyle = lerpColor('#8fe388', '#3d7a35', sky.darkness * 0.7);
    ctx.fillRect(-3, -26 * h.size, 6, 14);
    ctx.fillRect(-8, -21 * h.size, 16, 6);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, -28 * h.size, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // Dropped pelts: brown hides waiting on the grass, gently bobbing.
  for (const pelt of world.pelts || []) {
    const bob = Math.sin(performance.now() / 400 + pelt.bob) * 2;
    ctx.save(); ctx.translate(pelt.x, pelt.y + bob);
    ctx.fillStyle = lerpColor('#8a5a2b', '#3d2712', sky.darkness * 0.7);
    ctx.beginPath(); ctx.ellipse(0, 0, 18, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = lerpColor('#c9a25e', '#6a4d22', sky.darkness * 0.7);
    ctx.beginPath(); ctx.ellipse(0, -2, 11, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  for (const t of world.trees) {
    if (t.hp <= 0) continue;
    // A fresh chop shakes the whole tree — the hit reads instantly.
    const shake = (t.shakeT || 0) > 0 ? Math.sin(t.shakeT * 40) * 5 * t.shakeT : 0;
    const sway = Math.sin(tick * 1.4 + t.sway) * 3 + shake;
    // Autumn crowns: from day 4 every canopy burns amber and rust.
    const autumn = world.season === 'autumn';
    ctx.save(); ctx.translate(t.x, t.y);
    ctx.fillStyle = lerpColor('#7a4a21', '#3a2210', sky.darkness * 0.7);
    ctx.fillRect(-4, -6, 8, 26);
    ctx.fillStyle = lerpColor(autumn ? '#c96a2e' : '#2f7a33', autumn ? '#5c2c10' : '#143d17', sky.darkness * 0.7);
    ctx.beginPath(); ctx.arc(sway, -34 * t.size, 26 * t.size, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = lerpColor(autumn ? '#e2a63b' : '#3f9a44', autumn ? '#6e4c14' : '#1c5220', sky.darkness * 0.7);
    ctx.beginPath(); ctx.arc(sway - 12, -24 * t.size, 18 * t.size, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(sway + 12, -26 * t.size, 18 * t.size, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // Particles and pickup sparkles. Smoke rides the same loop but thinner:
  // a hearth's breath is a suggestion of grey, never a blob.
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife) * (p.smoke ? 0.16 : 1);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const f of world.floaters) {
    ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

// ---------- characters ----------
// One shared language for every creature: a ground shadow, a body, a head,
// eyes that glow at night, and a health bar when hurt. The survivor and the
// wolves are drawn from the same helpers, so they read as one world.

/** The soft ellipse every creature stands on. */
function drawShadow(ctx, rx, ry, y = 16) {
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(0, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
}

/** A small health bar over a creature, shown only while it is hurt. */
function drawCreatureHealthBar(ctx, y, frac, color) {
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(-18, y, 36, 5);
  ctx.fillStyle = color; ctx.fillRect(-17, y + 1, 34 * Math.max(0, frac), 3);
}

export function drawPlayer(ctx, p, cam, sky, tick) {
  ctx.save();
  ctx.translate(p.x - cam.x, p.y - cam.y);
  drawShadow(ctx, 16, 6);
  const bob = p.moving ? Math.sin(tick * 14) * 2 : 0;
  // A fur cloak: a brown cape over the shoulders, worn over the tunic.
  if (p.cloak) {
    ctx.fillStyle = lerpColor('#8a5a2b', '#3d2712', sky.darkness * 0.5);
    ctx.beginPath(); ctx.ellipse(0, 4 + bob, 22, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = lerpColor('#c9a25e', '#6a4d22', sky.darkness * 0.5);
    ctx.beginPath(); ctx.ellipse(0, 2 + bob, 18, 11, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Torch glow in hand.
  if (p.torch) {
    const g = ctx.createRadialGradient(14, -6, 2, 14, -6, 60);
    g.addColorStop(0, 'rgba(255,180,80,0.5)');
    g.addColorStop(1, 'rgba(255,140,40,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(14, -6, 60, 0, Math.PI * 2); ctx.fill();
  }
  // Body: tunic, head, hair. Drawn big so the survivor reads at a glance.
  ctx.fillStyle = lerpColor('#c96f3b', '#6b3416', sky.darkness * 0.5);
  ctx.beginPath(); ctx.arc(0, 2 + bob, 19, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = lerpColor('#f2c184', '#8a6a45', sky.darkness * 0.5);
  ctx.beginPath(); ctx.arc(0, -18 + bob, 14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = lerpColor('#5a3a1a', '#2a1a0a', sky.darkness * 0.5);
  ctx.beginPath(); ctx.arc(0, -21 + bob, 14, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2c2118';
  ctx.beginPath(); ctx.arc(-5, -18 + bob, 2.2, 0, Math.PI * 2); ctx.arc(5, -18 + bob, 2.2, 0, Math.PI * 2); ctx.fill();
  // Facing: little nose + the tool in the facing hand.
  ctx.fillStyle = lerpColor('#f2c184', '#8a6a45', sky.darkness * 0.5);
  ctx.beginPath(); ctx.arc(p.faceX * 14, -18 + bob + p.faceY * 3, 3, 0, Math.PI * 2); ctx.fill();
  if (p.spear) {
    // A crafted spear: long shaft, stone tip — it out-reaches the torch.
    ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(p.faceX * 16, 10 + bob); ctx.lineTo(p.faceX * 34, -26 + bob); ctx.stroke();
    ctx.fillStyle = '#c7ccd2';
    ctx.beginPath(); ctx.moveTo(p.faceX * 34, -26 + bob); ctx.lineTo(p.faceX * 42, -32 + bob); ctx.lineTo(p.faceX * 30, -18 + bob); ctx.closePath(); ctx.fill();
  } else if (p.rod) {
    // A fishing rod: a thin pole with a line trailing into the water.
    ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(p.faceX * 14, 8 + bob); ctx.lineTo(p.faceX * 36, -30 + bob); ctx.stroke();
    ctx.strokeStyle = 'rgba(220,230,240,0.8)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(p.faceX * 36, -30 + bob); ctx.lineTo(p.faceX * 44, -14 + bob); ctx.stroke();
  } else if (p.axe) {
    // A stone axe on the back reads as "this survivor is equipped".
    ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-14, -6 + bob); ctx.lineTo(-22, -26 + bob); ctx.stroke();
    ctx.fillStyle = '#9aa0a8';
    ctx.beginPath(); ctx.arc(-23, -28 + bob, 7, 0, Math.PI * 2); ctx.fill();
  }
  if (p.torch) {
    ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(p.faceX * 14, 2 + bob); ctx.lineTo(p.faceX * 22, -12 + bob); ctx.stroke();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.arc(p.faceX * 23, -14 + bob, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff0b0';
    ctx.beginPath(); ctx.arc(p.faceX * 23, -14 + bob, 3, 0, Math.PI * 2); ctx.fill();
  }
  // Swing arc flash — a spear sweeps a much wider arc than a torch.
  if (p.swingT > 0) {
    ctx.strokeStyle = `rgba(255,220,120,${p.swingT * 1.6})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, p.spear ? 110 : 62, p.swingAngle - 0.9, p.swingAngle + 0.9);
    ctx.stroke();
  }
  // Hurt: the survivor flashes red for a split second after a bite.
  if (p.hurtT > 0) {
    ctx.fillStyle = `rgba(226,59,78,${p.hurtT * 0.5})`;
    ctx.beginPath(); ctx.arc(0, -4, 22, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export function drawWolves(ctx, pack, cam, sky, tick) {
  for (const w of pack.wolves) {
    ctx.save();
    ctx.translate(w.x - cam.x, w.y - cam.y);
    // An alpha is a third again as big, dark rust-red, and impossible to miss.
    const s = w.alpha ? 1.3 : 1.15;
    ctx.scale(s, s);
    drawShadow(ctx, 20, 6, 12);
    const bob = Math.sin(tick * 10 + w.x) * 1.5;
    const fur = lerpColor(w.alpha ? '#7a4030' : '#6e6e78', w.alpha ? '#38160e' : '#33333a', sky.darkness * 0.5);
    ctx.fillStyle = fur;
    // Body, head, ears, tail.
    ctx.beginPath(); ctx.ellipse(0, 0 + bob, 24, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(w.dir * 22, -6 + bob, 10, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w.dir * 16, -14 + bob); ctx.lineTo(w.dir * 20, -22 + bob); ctx.lineTo(w.dir * 24, -13 + bob);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-w.dir * 22, -2 + bob); ctx.lineTo(-w.dir * 34, -8 + bob); ctx.lineTo(-w.dir * 32, 2 + bob);
    ctx.closePath(); ctx.fill();
    // Glowing eyes — the night threat reads at a glance. Alphas burn red.
    const eyeGlow = sky.isNight ? 1 : 0.35;
    ctx.fillStyle = w.alpha ? `rgba(255,60,40,${eyeGlow})` : `rgba(255,220,80,${eyeGlow})`;
    ctx.beginPath(); ctx.arc(w.dir * 24, -8 + bob, w.alpha ? 3.4 : 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(w.dir * 24, -3 + bob, w.alpha ? 2.8 : 2.2, 0, Math.PI * 2); ctx.fill();
    if (w.alpha) {
      ctx.fillStyle = '#ffe9a8';
      ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('ALPHA', 0, -32);
    }
    if (w.growl > 0) {
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(w.dir * 30, 0 + bob); ctx.lineTo(w.dir * 36, -3 + bob); ctx.moveTo(w.dir * 30, 3 + bob); ctx.lineTo(w.dir * 36, 5 + bob); ctx.stroke();
    }
    // Health bar when hurt.
    const maxHp = w.maxHp || CONFIG.wolfHealth;
    if (w.hp < maxHp) drawCreatureHealthBar(ctx, -30, w.hp / maxHp, w.alpha ? '#ff5a3c' : '#e23b4e');
    // Hit flash: a struck wolf blazes white for an instant.
    if ((w.flashT || 0) > 0) {
      ctx.fillStyle = `rgba(255,255,255,${Math.min(1, w.flashT * 4)})`;
      ctx.beginPath(); ctx.ellipse(0, 0 + bob, 24, 11, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}

// ---------- night darkness + firelight ----------

export function drawNightOverlay(ctx, world, player, cam, sky, weather = null) {
  if (sky.darkness <= 0.01) return;
  const penalty = weather && weather.raining ? 0.75 : 1; // rain shrinks every flame
  const lights = [];
  for (const f of world.fires) lights.push({ x: f.x - cam.x, y: f.y - cam.y, r: CONFIG.campfireLightRadius * penalty });
  for (const s of world.signals || []) {
    if (s.lit) lights.push({ x: s.x - cam.x, y: s.y - cam.y, r: CONFIG.signalLightRadius });
  }
  lights.push({ x: player.x - cam.x, y: player.y - cam.y, r: player.torch ? CONFIG.torchLightRadius : 110 });
  // Darkness layer with radial holes cut at each light, drawn on an offscreen canvas.
  const off = drawNightOverlay._off || (drawNightOverlay._off = document.createElement('canvas'));
  off.width = CONFIG.viewW; off.height = CONFIG.viewH;
  const o = off.getContext('2d');
  o.clearRect(0, 0, CONFIG.viewW, CONFIG.viewH);
  o.fillStyle = `rgba(4,8,26,${sky.darkness})`;
  o.fillRect(0, 0, CONFIG.viewW, CONFIG.viewH);
  o.globalCompositeOperation = 'destination-out';
  for (const l of lights) {
    const g = o.createRadialGradient(l.x, l.y, 10, l.x, l.y, l.r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.7, 'rgba(0,0,0,0.85)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    o.fillStyle = g;
    o.beginPath(); o.arc(l.x, l.y, l.r, 0, Math.PI * 2); o.fill();
  }
  o.globalCompositeOperation = 'source-over';
  ctx.drawImage(off, 0, 0);
}

// ---------- HUD ----------

/** One labelled meter: health, hunger, or anything with a 0..1 fill. */
function drawMeter(ctx, x, y, w, h, frac, fill, label, text) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath(); ctx.roundRect(x - 4, y - 4, w + 8, h + 8, 7); ctx.fill();
  ctx.fillStyle = '#222';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 4); ctx.fill();
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(0, w * frac), h, 4); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 8, y + h / 2 + 0.5);
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w - 8, y + h / 2 + 0.5);
}

/** Top-left: health and hunger meters, day and time, and the clock dial. */
function drawTopBar(ctx, game) {
  const p = game.player;
  ctx.fillStyle = 'rgba(10,16,10,0.62)';
  ctx.beginPath(); ctx.roundRect(12, 10, 560, 64, 10); ctx.fill();
  drawMeter(ctx, 26, 20, 250, 18, p.health / CONFIG.healthMax, '#e23b4e', '♥ HEALTH', `${Math.ceil(p.health)}`);
  drawMeter(ctx, 26, 46, 250, 18, p.hunger / CONFIG.hungerMax, '#f2a93b', '🍖 HUNGER', `${Math.ceil(p.hunger)}`);
  // Day / time.
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(`DAY ${game.day}`, 300, 30);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#ffe9a8';
  const rainNote = game.weather && game.weather.raining ? '  🌧 RAIN' : '';
  const nightNote = game.events && game.events.bloodMoon ? '🩸 BLOOD MOON RISES' : '🌙 NIGHT — wolves hunt';
  ctx.fillText(game.sky.isNight ? nightNote : (game.sky.dusk ? '🌇 DUSK — get to the fire' : '☀️ DAYTIME') + rainNote, 300, 54);
  // Clock dial.
  const cx = 540, cy = 42;
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath(); ctx.arc(cx, cy, 20, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = game.sky.isNight ? '#1d2a52' : '#7ec8f2';
  ctx.beginPath(); ctx.arc(cx, cy, 17, 0, Math.PI * 2); ctx.fill();
  const a = -Math.PI / 2 + game.time * Math.PI * 2;
  ctx.fillStyle = game.sky.isNight ? '#ffe9a8' : '#ffdf3d';
  ctx.beginPath(); ctx.arc(cx + Math.cos(a) * 11, cy + Math.sin(a) * 11, 5, 0, Math.PI * 2); ctx.fill();
}

/** Top-right: the quest tracker — the goal that turns gathering into a plan. */
function drawQuestPanel(ctx, game) {
  const quest = currentQuest(game.quests);
  const total = QUEST_CHAIN.length;
  const qx = CONFIG.viewW - 316, qy = 10, qw = 304, qh = 84;
  ctx.fillStyle = 'rgba(10,16,10,0.62)';
  ctx.beginPath(); ctx.roundRect(qx, qy, qw, qh, 10); ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(quest ? `★ QUEST ${game.quests.index + 1}/${total}` : '★ ALL QUESTS DONE', qx + 14, qy + 19);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(quest ? quest.title : 'Light the signal fire — escape!', qx + 14, qy + 40);
  ctx.fillStyle = '#c9d6bd';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(quest ? quest.hint : 'You escaped Ember Isle!', qx + 14, qy + 57);
  // Live progress, so the next goal is always visible.
  ctx.fillStyle = '#8fe388';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(questProgress(game.quests, game), qx + 14, qy + 76);
}

/** Bottom centre: everything you carry, at a glance. Empty slots dim. */
function drawInventoryBar(ctx, game) {
  const p = game.player;
  const inv = p.inv;
  const items = [
    ['🪵', 'WOOD', inv.wood, '#8a5a2b'],
    ['🪨', 'STONE', inv.stone, '#9aa0a8'],
    ['🫐', 'BERRY', inv.berries, '#e23b4e'],
    ['🌱', 'SEEDS', inv.seeds || 0, '#b8f28a'],
    ['🐟', 'FISH', inv.fish || 0, '#7ec8f2'],
    ['🌟', 'GOLD', inv.golden || 0, '#ffd23d'],
    ['🥩', 'MEAT', inv.meat || 0, '#ff9a7a'],
    ['🐖', 'PORK', inv.pork || 0, '#ffb0c8'],
    ['🦀', 'CRAB', inv.crab || 0, '#ff7b4d'],
    ['🥥', 'NUTS', inv.coconut || 0, '#d8b36a'],
    ['🥚', 'EGGS', inv.eggs || 0, '#ffe9a8'],
    ['🍯', 'HONEY', inv.honey || 0, '#ffcf4d'],
    ['🍄', 'FUNGI', inv.shrooms || 0, '#ff7a6b'],
    ['⭐', 'STAR', inv.starfish || 0, '#ff9a3c'],
    ['🦪', 'SHELL', inv.shells || 0, '#f2c8e0'],
    ['🌿', 'HERBS', inv.herbs || 0, '#8fe388'],
    ['🦴', 'PELTS', inv.pelts || 0, '#c9a25e'],
    ['🍲', 'MEAL', inv.meals, '#ffb347'],
    ['🐠', 'GRILL', inv.grilled || 0, '#ffd23d'],
    ['🍖', 'ROAST', inv.roast || 0, '#ffb27a'],
    ['🍗', 'CHOP', inv.porkchop || 0, '#ffb0c8'],
    ['🍤', 'CAKE', inv.crabcake || 0, '#ff9a66'],
    ['🪓', 'AXE', p.axe ? 1 : 0, '#c9a25e'],
    ['🔱', 'SPEAR', p.spear ? 1 : 0, '#7ec8f2'],
  ];
  const bw = 43, gap = 2;
  // Left-aligned and slim: with twenty-four slots a centred bar would run under
  // the minimap in the corner, so the bar starts at the screen's edge instead.
  let ix = 12;
  const iy = CONFIG.viewH - 58;
  items.forEach(([icon, name, count, color]) => {
    ctx.fillStyle = count > 0 ? 'rgba(10,16,10,0.66)' : 'rgba(10,16,10,0.4)';
    ctx.beginPath(); ctx.roundRect(ix, iy, bw, 46, 9); ctx.fill();
    ctx.font = '16px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(icon, ix + 2, iy + 29);
    ctx.fillStyle = count > 0 ? '#fff' : '#888';
    ctx.font = 'bold 8.5px system-ui, sans-serif';
    ctx.fillText(name, ix + 19, iy + 19);
    ctx.fillStyle = color;
    ctx.font = 'bold 12.5px system-ui, sans-serif';
    ctx.fillText(`× ${count}`, ix + 19, iy + 37);
    ix += bw + gap;
  });
}

/** Top-left, under the top bar: the controls hint, on a dark pill. */
function drawControlsHint(ctx) {
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(10,16,10,0.55)';
  ctx.beginPath(); ctx.roundRect(12, 80, 356, 46, 12); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.textAlign = 'left';
  ctx.fillText('WASD move · E gather / fish / catch · B build', 22, 96);
  ctx.fillText('Space swing · C cook · Q eat · H herb · F feed dog · G plant', 22, 116);
}

/** Low health: the screen itself bleeds red so the danger reads instantly. */
function drawLowHealthVignette(ctx, game) {
  const p = game.player;
  if (p.health >= 30 || game.state !== 'playing') return;
  const pulse = 0.25 + Math.sin(performance.now() / 300) * 0.12;
  ctx.strokeStyle = `rgba(226,59,78,${pulse})`;
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, CONFIG.viewW - 14, CONFIG.viewH - 14);
}

/** The whole interface, in pieces: top bar, quest, inventory, hints, minimap. */
export function drawHUD(ctx, game) {
  drawTopBar(ctx, game);
  drawQuestPanel(ctx, game);
  drawInventoryBar(ctx, game);
  drawControlsHint(ctx);
  drawMinimap(ctx, game);
  drawLowHealthVignette(ctx, game);
  // Build menu.
  if (game.buildOpen) drawBuildMenu(ctx, game);
  // Toasts.
  drawToasts(ctx, game);
}

function drawBuildMenu(ctx, game) {
  const rows = RECIPES.map((r, i) => ({
    key: i < 9 ? String(i + 1) : i === 9 ? '0' : 'T', name: r.name, desc: r.desc, cost: r.cost,
    ok: !game.craftReason(r),
  }));
  const w = 400, h = 48 + rows.length * 40;
  const x = CONFIG.viewW - w - 16, y = 92;
  ctx.fillStyle = 'rgba(10,16,10,0.88)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('🔨 BUILD & CRAFT', x + 16, y + 18);
  ctx.fillStyle = '#c9d6bd';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('press a number, then click the ground', x + 16, y + 34);
  rows.forEach((r, i) => {
    const ry = y + 42 + i * 40;
    ctx.fillStyle = r.ok ? 'rgba(255,233,168,0.16)' : 'rgba(255,255,255,0.05)';
    ctx.beginPath(); ctx.roundRect(x + 10, ry, w - 20, 36, 8); ctx.fill();
    ctx.fillStyle = r.ok ? '#fff' : '#999';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`[${r.key}] ${r.name}`, x + 22, ry + 12);
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = '#cfd8c2';
    ctx.fillText(r.desc, x + 22, ry + 27);
    ctx.textAlign = 'right';
    ctx.fillStyle = r.ok ? '#8fe388' : '#e26a5a';
    ctx.font = 'bold 13px system-ui, sans-serif';
    const cost = Object.entries(r.cost).map(([k, v]) => `${v} ${k}`).join(' + ');
    ctx.fillText(cost, x + w - 22, ry + 19);
    ctx.textAlign = 'left';
  });
}

/** Morning mist: in the first stretch of the day, low white bands drift
 *  over the isle and thin as the sun climbs — dawn made visible, gone by
 *  mid-morning. Screen space, above the world, below the interface. */
export function drawMist(ctx, time, tick) {
  const strength = Math.max(0, 1 - time / 0.28);
  if (strength <= 0) return;
  ctx.save();
  for (let i = 0; i < 4; i++) {
    const y = 130 + i * 150 + Math.sin(tick * 0.12 + i * 1.7) * 14;
    const x = Math.sin(tick * 0.05 + i * 2.3) * 120 - 160;
    ctx.fillStyle = `rgba(238,246,252,${0.10 * strength})`;
    ctx.beginPath();
    ctx.ellipse(x + CONFIG.viewW / 2, y, CONFIG.viewW * 0.62, 30 + (i % 2) * 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Rain streaks across the whole screen while a squall passes. */
export function drawRain(ctx, weather) {
  if (!weather.raining) return;
  ctx.strokeStyle = weather.storm ? 'rgba(190,215,255,0.6)' : 'rgba(180,210,255,0.45)';
  ctx.lineWidth = weather.storm ? 2 : 1.5;
  ctx.beginPath();
  for (const d of weather.drops) {
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x - 6, d.y + 16);
  }
  ctx.stroke();
}

/** A lightning flash: for an instant the whole isle is lit bone-white. */
export function drawLightning(ctx, weather) {
  if (!weather || weather.flash <= 0) return;
  ctx.fillStyle = `rgba(240,246,255,${weather.flash * 0.55})`;
  ctx.fillRect(0, 0, CONFIG.viewW, CONFIG.viewH);
}

// ---------- shooting stars ----------

// Night only: now and then a star falls — a bright head and a fading trail,
// there for a second and gone. Pure sky dressing, kept in module state so
// the render pass owns it end to end.
const meteors = [];
let meteorClock = 0;
let nextMeteorIn = 2.5;

export function drawMeteors(ctx, sky, tick) {
  const dt = Math.min(0.1, Math.max(0, tick - meteorClock));
  meteorClock = tick;
  if (!sky.isNight) { meteors.length = 0; return; }
  nextMeteorIn -= dt;
  if (nextMeteorIn <= 0) {
    nextMeteorIn = 2 + Math.random() * 5;
    meteors.push({
      x: 150 + Math.random() * (CONFIG.viewW - 300), y: 24 + Math.random() * 90,
      vx: -(260 + Math.random() * 180), vy: 150 + Math.random() * 90,
      life: 0.9,
    });
  }
  for (let i = meteors.length - 1; i >= 0; i--) {
    const m = meteors[i];
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    m.life -= dt;
    if (m.life <= 0) { meteors.splice(i, 1); continue; }
    const fade = Math.min(1, m.life / 0.5);
    const trail = 0.16; // the trail is a short slice of the path behind the head
    const grad = ctx.createLinearGradient(m.x, m.y, m.x - m.vx * trail, m.y - m.vy * trail);
    grad.addColorStop(0, `rgba(255,255,255,${0.95 * fade})`);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(m.x, m.y);
    ctx.lineTo(m.x - m.vx * trail, m.y - m.vy * trail);
    ctx.stroke();
    ctx.fillStyle = `rgba(255,250,220,${fade})`;
    ctx.beginPath(); ctx.arc(m.x, m.y, 2.4, 0, Math.PI * 2); ctx.fill();
  }
}

// ---------- the aurora ----------

/** The northern lights: on a clear night the sky itself dances — slow
 *  curtains of green and violet light, waving as they drift, drawn behind
 *  nothing and over everything. Never under a blood moon (the isle does not
 *  dance when it is cruel) and never through rain. Screen space, like the
 *  stars: the whole sky is the canvas. */
export function drawAurora(ctx, sky, tick) {
  if (!sky.isNight || sky.darkness < 0.4) return;
  const bands = [
    { color: '77,255,184', base: 30, amp: 26, speed: 0.11, width: 120, alpha: 0.16 },
    { color: '64,220,255', base: 66, amp: 34, speed: 0.083, width: 150, alpha: 0.12 },
    { color: '178,120,255', base: 108, amp: 24, speed: 0.067, width: 110, alpha: 0.10 },
  ];
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const band of bands) {
    // A curtain: a wavy top edge, a wavy hem, light falling between them.
    const grad = ctx.createLinearGradient(0, band.base - 30, 0, band.base + band.width);
    grad.addColorStop(0, `rgba(${band.color},0)`);
    grad.addColorStop(0.35, `rgba(${band.color},${band.alpha})`);
    grad.addColorStop(1, `rgba(${band.color},0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    const step = 64;
    for (let x = -40; x <= CONFIG.viewW + step; x += step) {
      const y = band.base + Math.sin(x * 0.006 + tick * band.speed * 6 + band.base) * band.amp
        + Math.sin(x * 0.017 - tick * band.speed * 3) * band.amp * 0.35;
      if (x === -40) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    for (let x = CONFIG.viewW + step; x >= -40; x -= step) {
      const y = band.base + band.width + Math.sin(x * 0.005 - tick * band.speed * 5 + band.base * 2) * band.amp * 0.7;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    // Rays: faint vertical striations inside the curtain, slowly sliding.
    ctx.fillStyle = `rgba(${band.color},${band.alpha * 0.5})`;
    for (let i = 0; i < 9; i++) {
      const rx = ((i * 173 + tick * band.speed * 260 + band.base * 3) % (CONFIG.viewW + 120)) - 60;
      const ry = band.base + Math.sin(rx * 0.006 + tick * band.speed * 6 + band.base) * band.amp;
      ctx.fillRect(rx, ry + 6, 7, band.width * 0.72);
    }
  }
  ctx.restore();
}

function drawToasts(ctx, game) {
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  let ty = 96;
  for (const t of game.toasts) {
    ctx.globalAlpha = Math.min(1, t.life * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    const w = ctx.measureText(t.text).width + 28;
    ctx.beginPath(); ctx.roundRect((CONFIG.viewW - w) / 2, ty - 15, w, 30, 15); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(t.text, CONFIG.viewW / 2, ty + 5);
    ty += 38;
  }
  ctx.globalAlpha = 1;
}

// ---------- scoring ----------

/** One number for the whole run: days, deeds and quests, weighted. */
export function scoreFor(game) {
  const s = game.stats;
  return game.day * 100
    + (s.wolvesDriven || 0) * 25
    + (s.hunted || 0) * 40
    + (s.boarhunted || 0) * 50
    + (s.crabsCaught || 0) * 30
    + (s.starfish || 0) * 25
    + (s.shells || 0) * 15
    + (s.coconuts || 0) * 15
    + (s.eggs || 0) * 12
    + (s.honey || 0) * 18
    + (s.shrooms || 0) * 14
    + (s.soaked || 0) * 2
    + (s.blessings || 0) * 30
    + (s.trapFish || 0) * 20
    + (s.cratesOpened || 0) * 25
    + (s.treasureDug || 0) * 80
    + (s.dogTamed || 0) * 60
    + (s.seedsPlanted || 0) * 10
    + (s.golden || 0) * 30
    + (s.built || 0) * 15
    + (s.cooked || 0) * 10
    + (s.fished || 0) * 10
    + (s.gathered || 0) * 2
    + (game.achievements ? game.achievements.unlocked.length * 25 : 0)
    + game.quests.done.length * 40;
}

/** The title a score earns, from driftwood to legend. */
export function rankFor(score) {
  if (score >= 1200) return 'ISLE LEGEND';
  if (score >= 800) return 'ISLE MASTER';
  if (score >= 500) return 'SEASONED SURVIVOR';
  if (score >= 250) return 'CASTAWAY';
  return 'DRIFTWOOD';
}

/** A gold arrow bouncing over the current quest's target, so the first
 *  minute teaches itself: the nearest tree, then the nearest deer. */
export function drawQuestArrow(ctx, game) {
  if (game.state !== 'playing' || !game.quests) return;
  const quest = currentQuest(game.quests);
  if (!quest) return;
  let target = null;
  let best = Infinity;
  if (quest.id === 'gather') {
    for (const t of game.world.trees) {
      if (t.hp <= 0) continue;
      const d = Math.hypot(t.x - game.player.x, t.y - game.player.y);
      if (d < best) { best = d; target = t; }
    }
  } else if (quest.id === 'hunt' && game.wildlife) {
    for (const d of game.wildlife.deer) {
      const dist = Math.hypot(d.x - game.player.x, d.y - game.player.y);
      if (dist < best) { best = dist; target = d; }
    }
  } else if (quest.id === 'crab' && game.wildlife) {
    for (const c of game.wildlife.crabs || []) {
      if (c.state === 'hide') continue;
      const dist = Math.hypot(c.x - game.player.x, c.y - game.player.y);
      if (dist < best) { best = dist; target = c; }
    }
  } else if (quest.id === 'boarhunt' && game.wildlife) {
    for (const b of game.wildlife.boars || []) {
      const dist = Math.hypot(b.x - game.player.x, b.y - game.player.y);
      if (dist < best) { best = dist; target = b; }
    }
  } else if (quest.id === 'dog' && game.dog && !game.dog.tamed) {
    target = game.dog; // the stray itself, wherever it is wandering
  } else if (quest.id === 'trap') {
    // A set trap, once there is one; until then, the pond it belongs in.
    target = (game.world.traps && game.world.traps[0]) || game.world.pond || null;
  } else if (quest.id === 'coconut') {
    for (const p of game.world.palms || []) {
      if ((p.nuts || 0) <= 0) continue;
      const dist = Math.hypot(p.x - game.player.x, p.y - game.player.y);
      if (dist < best) { best = dist; target = p; }
    }
  } else if (quest.id === 'egg' && game.hens) {
    // An egg already waiting in the grass, first; until one lands, the
    // nearest hen — where an egg is a matter of time and patience.
    for (const e of game.hens.eggs || []) {
      const dist = Math.hypot(e.x - game.player.x, e.y - game.player.y);
      if (dist < best) { best = dist; target = e; }
    }
    if (!target) {
      for (const h of game.hens.hens || []) {
        const dist = Math.hypot(h.x - game.player.x, h.y - game.player.y);
        if (dist < best) { best = dist; target = h; }
      }
    }
  } else if (quest.id === 'honey' && game.hive) {
    // The hive tree itself: west of the landing, gold when it is heavy.
    target = game.hive;
  } else if (quest.id === 'shroom' && game.shrooms) {
    // The mushroom ring itself: south of the landing, red when ripe.
    target = game.shrooms;
  } else if (quest.id === 'spring' && game.spring) {
    // The hot spring itself: east of the landing, where the steam rises.
    target = game.spring;
  } else if (quest.id === 'moon' && game.stones) {
    // The standing stones themselves: north of the landing, runes asleep till dark.
    target = game.stones;
  } else if (quest.id === 'treasure' && game.events) {
    // The hunt, in order: the bottle on the beach, then the X it maps.
    target = game.events.bottle || game.events.treasure || null;
  }
  if (!target) return;
  const sx = target.x - game.cam.x;
  const sy = target.y - game.cam.y;
  if (sx < -40 || sx > CONFIG.viewW + 40 || sy < -40 || sy > CONFIG.viewH + 40) return;
  const bounce = Math.sin(performance.now() / 240) * 6;
  ctx.fillStyle = '#ffd23d';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('▼', sx, sy - 62 + bounce);
}

// ---------- screens ----------

export function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(6,14,8,0.45)';
  ctx.fillRect(0, 0, CONFIG.viewW, CONFIG.viewH);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 84px Georgia, serif';
  ctx.fillText('EMBER ISLE', CONFIG.viewW / 2, 210);
  ctx.fillStyle = '#fff';
  ctx.font = 'italic 26px Georgia, serif';
  ctx.fillText('Shipwrecked. Hungry. Night is coming.', CONFIG.viewW / 2, 258);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = '#e8f0dc';
  const lines = [
    'Gather wood, stone and berries by day — and salvage the wreck by your landing for its last timber.',
    'Fish the pond (a golden fish hides in it), pick herbs, plant seeds (G) and grow a garden,',
    'set a fish trap in the shallows (B, then T), shake the beach palms for coconuts.',
    'A stray dog wanders the isle: feed it meat (F) — it follows, barks wolves off, digs.',
    'Hunt deer and boars, catch crabs, comb the dawn sand; wild hens leave eggs in the grass,',
    'a wild hive drips honey, mushrooms ring the south grass, a hot spring steams in the east, standing stones glow north under the moon, dolphins circle the shore. Twenty-one achievements — escape Day 3.',
  ];
  lines.forEach((l, i) => ctx.fillText(l, CONFIG.viewW / 2, 290 + i * 25));
  // Controls card.
  ctx.fillStyle = 'rgba(10,16,10,0.78)';
  ctx.beginPath(); ctx.roundRect(CONFIG.viewW / 2 - 330, 408, 660, 92, 14); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('WASD / Arrows — move      E or Click — gather / fish      B — build & craft', CONFIG.viewW / 2, 440);
  ctx.fillText('Space swing · C cook · Q eat · H herb · F feed dog · G plant · P pause', CONFIG.viewW / 2, 472);
  const pulse = 0.75 + Math.sin(performance.now() / 280) * 0.25;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('▶  CLICK or press ENTER to play', CONFIG.viewW / 2, 556);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#c9d6bd';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText(`Best survival: ${game.bestDays} day${game.bestDays === 1 ? '' : 's'}`, CONFIG.viewW / 2, 596);
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(4,8,20,0.6)';
  ctx.fillRect(0, 0, CONFIG.viewW, CONFIG.viewH);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 56px Georgia, serif';
  ctx.fillText('PAUSED', CONFIG.viewW / 2, 330);
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillStyle = '#e8f0dc';
  ctx.fillText('Press P or click to keep surviving', CONFIG.viewW / 2, 380);
}

export function drawGameOver(ctx, game) {
  ctx.fillStyle = 'rgba(10,4,6,0.72)';
  ctx.fillRect(0, 0, CONFIG.viewW, CONFIG.viewH);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff8a7a';
  ctx.font = 'bold 72px Georgia, serif';
  ctx.fillText('THE ISLE CLAIMS YOU', CONFIG.viewW / 2, 250);
  ctx.fillStyle = '#fff';
  ctx.font = '26px Georgia, serif';
  ctx.fillText(`You survived ${game.day} day${game.day === 1 ? '' : 's'} on Ember Isle.`, CONFIG.viewW / 2, 316);
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(`Best: ${game.bestDays} day${game.bestDays === 1 ? '' : 's'}  ·  Wolves driven off: ${game.stats.wolvesDriven}  ·  Built: ${game.stats.built}`, CONFIG.viewW / 2, 360);
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23d';
  ctx.fillText(`SCORE ${scoreFor(game)} — ${rankFor(scoreFor(game))}`, CONFIG.viewW / 2, 398);
  drawAchievementChips(ctx, game, CONFIG.viewW / 2, 428);
  const pulse = 0.75 + Math.sin(performance.now() / 280) * 0.25;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('▶  CLICK or press ENTER to try again', CONFIG.viewW / 2, 530);
  ctx.globalAlpha = 1;
}

/** The escape ending: the signal fire is lit and rescue is on its way. */
export function drawVictory(ctx, game) {
  ctx.fillStyle = 'rgba(8,20,10,0.55)';
  ctx.fillRect(0, 0, CONFIG.viewW, CONFIG.viewH);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23d';
  ctx.font = 'bold 84px Georgia, serif';
  ctx.fillText('RESCUED!', CONFIG.viewW / 2, 250);
  ctx.fillStyle = '#fff';
  ctx.font = 'italic 26px Georgia, serif';
  ctx.fillText('The signal fire burns bright — a ship turns toward the isle.', CONFIG.viewW / 2, 306);
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(`You escaped after ${game.day} day${game.day === 1 ? '' : 's'}  ·  Wolves driven off: ${game.stats.wolvesDriven}  ·  Built: ${game.stats.built}  ·  Quests done: ${game.quests.done.length}/${QUEST_CHAIN.length}`, CONFIG.viewW / 2, 360);
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23d';
  ctx.fillText(`SCORE ${scoreFor(game)} — ${rankFor(scoreFor(game))}`, CONFIG.viewW / 2, 398);
  drawAchievementChips(ctx, game, CONFIG.viewW / 2, 428);
  const pulse = 0.75 + Math.sin(performance.now() / 280) * 0.25;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('▶  CLICK or press ENTER to play again', CONFIG.viewW / 2, 530);
  ctx.globalAlpha = 1;
}
