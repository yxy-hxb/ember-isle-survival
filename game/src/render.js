// Ember Isle — all drawing: island, characters, firelight, HUD and screens.
// Canvas 2D only, every sprite drawn in code. One file owns how the game looks.
import { CONFIG } from './config.js';
import { islandRadiusAt } from './world.js';

// ---------- sky / light helpers ----------

/** 0..1 day clock -> {skyTop, skyBottom, light, darkness, sunX, sunY, isNight} */
export function skyFor(time) {
  const t = time % 1;
  const isNight = t >= CONFIG.nightStart && t < CONFIG.nightEnd;
  const dusk = (t >= CONFIG.nightStart - 0.07 && t < CONFIG.nightStart + 0.12)
    || (t >= CONFIG.nightEnd - 0.08 && t < CONFIG.nightEnd + 0.05);
  let darkness = 0;
  if (t >= CONFIG.nightStart && t < CONFIG.nightStart + 0.08) darkness = (t - CONFIG.nightStart) / 0.08 * 0.78;
  else if (t >= CONFIG.nightStart + 0.08 && t < CONFIG.nightEnd - 0.08) darkness = 0.78;
  else if (t >= CONFIG.nightEnd - 0.08 && t < CONFIG.nightEnd) darkness = 0.78 * (1 - (t - (CONFIG.nightEnd - 0.08)) / 0.08);
  const sunAngle = Math.PI * (0.08 + t * 0.84);
  return {
    isNight, dusk,
    darkness,
    sunX: CONFIG.viewW * (0.12 + t * 0.76),
    sunY: 96 - Math.sin(sunAngle) * 46,
    moonX: CONFIG.viewW * 0.78,
    moonY: 84,
  };
}

function lerpColor(a, b, f) {
  const pa = [parseInt(a.slice(1, 3), 16), parseInt(a.slice(3, 5), 16), parseInt(a.slice(5, 7), 16)];
  const pb = [parseInt(b.slice(1, 3), 16), parseInt(b.slice(3, 5), 16), parseInt(b.slice(5, 7), 16)];
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * f));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

// ---------- world ----------

export function drawWorld(ctx, world, cam, time, tick) {
  const sky = skyFor(time);
  // Ocean.
  const ocean = ctx.createLinearGradient(0, 0, 0, CONFIG.viewH);
  ocean.addColorStop(0, lerpColor('#2f7fc9', '#0d2a52', sky.darkness));
  ocean.addColorStop(1, lerpColor('#1d5c96', '#081a38', sky.darkness));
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

  // Island sand + grass.
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  const cx = CONFIG.worldW / 2, cy = CONFIG.worldH / 2;
  const rx = CONFIG.worldW / 2 * 0.94, ry = CONFIG.worldH / 2 * 0.94;
  ctx.fillStyle = lerpColor('#e8cf8f', '#8a7a52', sky.darkness * 0.8);
  ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = lerpColor('#6faf4e', '#2c4a22', sky.darkness * 0.8);
  ctx.beginPath(); ctx.ellipse(cx, cy, rx * 0.88, ry * 0.86, 0, 0, Math.PI * 2); ctx.fill();
  // Grass tufts.
  ctx.strokeStyle = lerpColor('#4c8a35', '#1e3315', sky.darkness * 0.8);
  ctx.lineWidth = 2;
  for (let i = 0; i < 220; i++) {
    const gx = 200 + ((i * 137.5) % (CONFIG.worldW - 400));
    const gy = 160 + ((i * 89.3) % (CONFIG.worldH - 320));
    if (islandRadiusAt(gx, gy) > 0.86) continue;
    ctx.beginPath();
    ctx.moveTo(gx, gy); ctx.lineTo(gx - 3, gy - 7); ctx.moveTo(gx + 3, gy); ctx.lineTo(gx + 5, gy - 8);
    ctx.stroke();
  }

  drawStructures(ctx, world, sky);
  drawResources(ctx, world, tick, sky);
  ctx.restore();
  return sky;
}

function drawStructures(ctx, world, sky) {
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
  for (const t of world.trees) {
    if (t.hp <= 0) continue;
    const sway = Math.sin(tick * 1.4 + t.sway) * 3;
    ctx.save(); ctx.translate(t.x, t.y);
    ctx.fillStyle = lerpColor('#7a4a21', '#3a2210', sky.darkness * 0.7);
    ctx.fillRect(-4, -6, 8, 26);
    ctx.fillStyle = lerpColor('#2f7a33', '#143d17', sky.darkness * 0.7);
    ctx.beginPath(); ctx.arc(sway, -34 * t.size, 26 * t.size, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = lerpColor('#3f9a44', '#1c5220', sky.darkness * 0.7);
    ctx.beginPath(); ctx.arc(sway - 12, -24 * t.size, 18 * t.size, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(sway + 12, -26 * t.size, 18 * t.size, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // Particles and pickup sparkles.
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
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

export function drawPlayer(ctx, p, cam, sky, tick) {
  ctx.save();
  ctx.translate(p.x - cam.x, p.y - cam.y);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(0, 16, 16, 6, 0, 0, Math.PI * 2); ctx.fill();
  const bob = p.moving ? Math.sin(tick * 14) * 2 : 0;
  // Torch glow in hand.
  if (p.torch) {
    const g = ctx.createRadialGradient(14, -6, 2, 14, -6, 60);
    g.addColorStop(0, 'rgba(255,180,80,0.5)');
    g.addColorStop(1, 'rgba(255,140,40,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(14, -6, 60, 0, Math.PI * 2); ctx.fill();
  }
  // Body: tunic, head, hair, satchel.
  ctx.fillStyle = lerpColor('#c96f3b', '#6b3416', sky.darkness * 0.5);
  ctx.beginPath(); ctx.arc(0, 2 + bob, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = lerpColor('#f2c184', '#8a6a45', sky.darkness * 0.5);
  ctx.beginPath(); ctx.arc(0, -14 + bob, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = lerpColor('#5a3a1a', '#2a1a0a', sky.darkness * 0.5);
  ctx.beginPath(); ctx.arc(0, -17 + bob, 11, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2c2118';
  ctx.beginPath(); ctx.arc(-4, -14 + bob, 1.8, 0, Math.PI * 2); ctx.arc(4, -14 + bob, 1.8, 0, Math.PI * 2); ctx.fill();
  // Facing: little nose + torch stick in the facing hand.
  ctx.fillStyle = lerpColor('#f2c184', '#8a6a45', sky.darkness * 0.5);
  ctx.beginPath(); ctx.arc(p.faceX * 11, -14 + bob + p.faceY * 3, 2.4, 0, Math.PI * 2); ctx.fill();
  if (p.torch) {
    ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(p.faceX * 14, 2 + bob); ctx.lineTo(p.faceX * 22, -12 + bob); ctx.stroke();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.arc(p.faceX * 23, -14 + bob, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff0b0';
    ctx.beginPath(); ctx.arc(p.faceX * 23, -14 + bob, 3, 0, Math.PI * 2); ctx.fill();
  }
  // Swing arc flash.
  if (p.swingT > 0) {
    ctx.strokeStyle = `rgba(255,220,120,${p.swingT * 1.6})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 62, p.swingAngle - 0.9, p.swingAngle + 0.9);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawWolves(ctx, pack, cam, sky, tick) {
  for (const w of pack.wolves) {
    ctx.save();
    ctx.translate(w.x - cam.x, w.y - cam.y);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(0, 12, 20, 6, 0, 0, Math.PI * 2); ctx.fill();
    const bob = Math.sin(tick * 10 + w.x) * 1.5;
    ctx.fillStyle = lerpColor('#6e6e78', '#33333a', sky.darkness * 0.5);
    // Body, head, ears, tail.
    ctx.beginPath(); ctx.ellipse(0, 0 + bob, 24, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(w.dir * 22, -6 + bob, 10, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w.dir * 16, -14 + bob); ctx.lineTo(w.dir * 20, -22 + bob); ctx.lineTo(w.dir * 24, -13 + bob);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-w.dir * 22, -2 + bob); ctx.lineTo(-w.dir * 34, -8 + bob); ctx.lineTo(-w.dir * 32, 2 + bob);
    ctx.closePath(); ctx.fill();
    // Glowing eyes — the night threat reads at a glance.
    const eyeGlow = sky.isNight ? 1 : 0.25;
    ctx.fillStyle = `rgba(255,220,80,${eyeGlow})`;
    ctx.beginPath(); ctx.arc(w.dir * 24, -8 + bob, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(w.dir * 24, -3 + bob, 2.2, 0, Math.PI * 2); ctx.fill();
    if (w.growl > 0) {
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(w.dir * 30, 0 + bob); ctx.lineTo(w.dir * 36, -3 + bob); ctx.moveTo(w.dir * 30, 3 + bob); ctx.lineTo(w.dir * 36, 5 + bob); ctx.stroke();
    }
    // Health bar when hurt.
    if (w.hp < CONFIG.wolfHealth) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(-18, -30, 36, 5);
      ctx.fillStyle = '#e23b4e'; ctx.fillRect(-17, -29, 34 * (w.hp / CONFIG.wolfHealth), 3);
    }
    ctx.restore();
  }
}

// ---------- night darkness + firelight ----------

export function drawNightOverlay(ctx, world, player, cam, sky) {
  if (sky.darkness <= 0.01) return;
  const lights = [];
  for (const f of world.fires) lights.push({ x: f.x - cam.x, y: f.y - cam.y, r: CONFIG.campfireLightRadius });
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

function bar(ctx, x, y, w, h, frac, fill, label, text) {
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

export function drawHUD(ctx, game) {
  const p = game.player;
  // Top bar.
  ctx.fillStyle = 'rgba(10,16,10,0.62)';
  ctx.beginPath(); ctx.roundRect(12, 10, 560, 64, 10); ctx.fill();
  bar(ctx, 26, 20, 250, 18, p.health / CONFIG.healthMax, '#e23b4e', '♥ HEALTH', `${Math.ceil(p.health)}`);
  bar(ctx, 26, 46, 250, 18, p.hunger / CONFIG.hungerMax, '#f2a93b', '🍖 HUNGER', `${Math.ceil(p.hunger)}`);
  // Day / time.
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(`DAY ${game.day}`, 300, 30);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(game.sky.isNight ? '🌙 NIGHT — wolves hunt' : (game.sky.dusk ? '🌇 DUSK — get to the fire' : '☀️ DAYTIME'), 300, 54);
  // Clock dial.
  const cx = 540, cy = 42;
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath(); ctx.arc(cx, cy, 20, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = game.sky.isNight ? '#1d2a52' : '#7ec8f2';
  ctx.beginPath(); ctx.arc(cx, cy, 17, 0, Math.PI * 2); ctx.fill();
  const a = -Math.PI / 2 + game.time * Math.PI * 2;
  ctx.fillStyle = game.sky.isNight ? '#ffe9a8' : '#ffdf3d';
  ctx.beginPath(); ctx.arc(cx + Math.cos(a) * 11, cy + Math.sin(a) * 11, 5, 0, Math.PI * 2); ctx.fill();

  // Inventory bar (bottom centre).
  const inv = p.inv;
  const items = [
    ['🪵', 'WOOD', inv.wood, '#8a5a2b'],
    ['🪨', 'STONE', inv.stone, '#9aa0a8'],
    ['🫐', 'BERRIES', inv.berries, '#e23b4e'],
    ['🔥', 'TORCH', p.torch ? 1 : 0, '#ffb347'],
  ];
  const bw = 118, gap = 8;
  const total = items.length * bw + (items.length - 1) * gap;
  let ix = (CONFIG.viewW - total) / 2;
  const iy = CONFIG.viewH - 58;
  items.forEach(([icon, name, count, color]) => {
    ctx.fillStyle = 'rgba(10,16,10,0.66)';
    ctx.beginPath(); ctx.roundRect(ix, iy, bw, 46, 9); ctx.fill();
    ctx.font = '20px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(icon, ix + 10, iy + 29);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(name, ix + 38, iy + 19);
    ctx.fillStyle = color;
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText(`× ${count}`, ix + 38, iy + 37);
    ix += bw + gap;
  });
  // Controls hint (bottom-left, two short lines on a dark pill so it never
  // collides with the centred inventory bar).
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(10,16,10,0.55)';
  ctx.beginPath(); ctx.roundRect(12, CONFIG.viewH - 58, 218, 46, 12); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.textAlign = 'left';
  ctx.fillText('WASD move · E gather · B build', 22, CONFIG.viewH - 42);
  ctx.fillText('Space swing · Q eat · P pause', 22, CONFIG.viewH - 22);

  // Build menu.
  if (game.buildOpen) drawBuildMenu(ctx, game);
  // Toasts.
  drawToasts(ctx, game);
}

function drawBuildMenu(ctx, game) {
  const p = game.player;
  const rows = [
    { key: '1', name: 'CAMPFIRE', desc: 'Light + scares wolves', cost: CONFIG.campfireCost, ok: game.canBuild('fire') },
    { key: '2', name: 'SHELTER', desc: 'Rest nearby to heal', cost: CONFIG.shelterCost, ok: game.canBuild('shelter') },
    { key: '3', name: 'TORCH', desc: 'Light + weapon (Space)', cost: CONFIG.torchCost, ok: game.canBuild('torch') },
  ];
  const w = 360, h = 34 + rows.length * 56;
  const x = CONFIG.viewW - w - 16, y = 92;
  ctx.fillStyle = 'rgba(10,16,10,0.85)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('🔨 BUILD  (click a row, then click the ground)', x + 16, y + 22);
  rows.forEach((r, i) => {
    const ry = y + 40 + i * 56;
    ctx.fillStyle = r.ok ? 'rgba(255,233,168,0.16)' : 'rgba(255,255,255,0.05)';
    ctx.beginPath(); ctx.roundRect(x + 10, ry, w - 20, 48, 8); ctx.fill();
    ctx.fillStyle = r.ok ? '#fff' : '#999';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`[${r.key}] ${r.name}`, x + 22, ry + 16);
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = '#cfd8c2';
    ctx.fillText(r.desc, x + 22, ry + 36);
    ctx.textAlign = 'right';
    ctx.fillStyle = r.ok ? '#8fe388' : '#e26a5a';
    ctx.font = 'bold 13px system-ui, sans-serif';
    const cost = Object.entries(r.cost).map(([k, v]) => `${v} ${k}`).join(' + ');
    ctx.fillText(cost, x + w - 22, ry + 24);
    ctx.textAlign = 'left';
  });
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
    'Gather wood, stone and berries by day. Build a campfire before dark —',
    'its light is the only thing the wolves fear. Raise a shelter to heal.',
    'Eat berries to stay fed. Survive as many days as you can.',
  ];
  lines.forEach((l, i) => ctx.fillText(l, CONFIG.viewW / 2, 306 + i * 26));
  // Controls card.
  ctx.fillStyle = 'rgba(10,16,10,0.78)';
  ctx.beginPath(); ctx.roundRect(CONFIG.viewW / 2 - 330, 408, 660, 92, 14); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('WASD / Arrows — move      E or Click — gather      B — build menu', CONFIG.viewW / 2, 440);
  ctx.fillText('Space — swing torch      Q — eat berries      P — pause', CONFIG.viewW / 2, 472);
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
  const pulse = 0.75 + Math.sin(performance.now() / 280) * 0.25;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('▶  CLICK or press ENTER to try again', CONFIG.viewW / 2, 440);
  ctx.globalAlpha = 1;
}
