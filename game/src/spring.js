// Ember Isle — the hot spring. East of the landing the ground breathes:
// warm water wells up into a ring of river boulders, milky turquoise,
// always steaming. It asks nothing — no E, no fire, no chasing — only
// that you stand in it. While you soak, warmth does what food and rest
// do, steadily: wounds close, colour comes back. The hens ask you to
// walk slowly, the hive asks you to come back, the ring asks you to
// look down after the rain; the spring asks you to stop altogether —
// the one place on the isle where standing still is the strategy.
// One file, one job: the spring, its steam, and the mending.
import { CONFIG } from './config.js';
import { spawnParticles } from './world.js';

/** The spring: a fixed pool in the east meadow grass, boulder-ringed,
 *  steaming from the first morning — a landmark as honest as the hive. */
export function createSpring() {
  const cx = CONFIG.worldW / 2, cy = CONFIG.worldH / 2;
  return {
    x: cx + 440, y: cy + 130, // the pool's heart, in the grass east of the landing
    soakT: 0, // fractional seconds the survivor has stood in the water
    phase: Math.random() * Math.PI * 2,
  };
}

/** Is the survivor standing in the water right now? */
export function inSpring(game) {
  const spring = game.spring;
  if (!spring || !game.player) return false;
  return Math.hypot(spring.x - game.player.x, spring.y - game.player.y) < CONFIG.springRadius;
}

/** The spring's patience: stand in the water and the warmth mends you,
 *  second by counted second. Whole seconds land on the run's tally —
 *  the quest and the badge both read them there. Off the water, the
 *  fractional second is kept, so a dipped toe is never quite wasted. */
export function updateSpring(game, dt) {
  const spring = game.spring;
  if (!spring) return;
  spring.phase += dt;
  if (!inSpring(game)) return;
  const p = game.player;
  if (p.health < CONFIG.healthMax) {
    p.health = Math.min(CONFIG.healthMax, p.health + CONFIG.springHealPerSec * dt);
  }
  spring.soakT += dt;
  while (spring.soakT >= 1) {
    spring.soakT -= 1;
    game.stats.soaked = (game.stats.soaked || 0) + 1;
    // A small breath of steam off the shoulders, once a second.
    spawnParticles(game.world, p.x, p.y - 24, '#eaf6ff', 2, 26);
  }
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

/** The spring, drawn whole: a ring of grey river boulders around milky
 *  turquoise water, slow ripple rings breathing out from the middle,
 *  and three wisps of steam forever climbing off the surface. After
 *  dark the water keeps a faint teal glow — the isle's warmest lamp —
 *  and the label speaks the landmark language: what it is, what it does. */
export function drawSpring(ctx, spring, cam, sky, tick) {
  if (!spring) return;
  const sx = spring.x - cam.x, sy = spring.y - cam.y;
  if (sx < -140 || sx > CONFIG.viewW + 140 || sy < -160 || sy > CONFIG.viewH + 140) return;
  const dark = sky.darkness * 0.55;
  ctx.save();
  ctx.translate(sx, sy);
  // The warm ground: a pale mineral apron the spring has stained.
  ctx.fillStyle = 'rgba(214,205,170,0.28)';
  ctx.beginPath(); ctx.ellipse(0, 6, 74, 44, 0, 0, Math.PI * 2); ctx.fill();
  // The water: milky turquoise, lighter at the heart where it wells up.
  ctx.fillStyle = shade('#57c8bd', dark);
  ctx.beginPath(); ctx.ellipse(0, 2, 56, 33, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = shade('#8fe3d5', dark);
  ctx.beginPath(); ctx.ellipse(0, 0, 38, 21, 0, 0, Math.PI * 2); ctx.fill();
  // Night glow: warm water shines a little against the dark.
  if (sky.darkness > 0.25) {
    ctx.fillStyle = `rgba(110,255,225,${((sky.darkness - 0.25) * 0.22).toFixed(3)})`;
    ctx.beginPath(); ctx.ellipse(0, 0, 46, 27, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Ripples: two slow rings breathing out from the middle, forever.
  ctx.strokeStyle = 'rgba(240,255,250,0.5)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 2; i++) {
    const f = (tick * 0.22 + i * 0.5 + spring.phase * 0.1) % 1;
    ctx.globalAlpha = (1 - f) * 0.55;
    ctx.beginPath(); ctx.ellipse(0, 1, 8 + f * 40, 5 + f * 22, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // The boulders: grey river stones the spring keeps, back row first.
  const rocks = [
    [-48, -16, 13], [-26, -26, 10], [2, -30, 12], [28, -25, 10], [49, -14, 13],
    [54, 8, 11], [34, 24, 12], [6, 30, 10], [-24, 26, 12], [-50, 10, 11],
  ];
  for (const [rx, ry, rr] of rocks) {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.ellipse(rx, ry + 4, rr, rr * 0.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = shade('#9aa0a3', dark);
    ctx.beginPath(); ctx.ellipse(rx, ry, rr, rr * 0.78, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = shade('#c3c9cc', dark);
    ctx.beginPath(); ctx.ellipse(rx - rr * 0.25, ry - rr * 0.28, rr * 0.5, rr * 0.34, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Steam: three wisps, each on its own slow clock, climbing and thinning.
  for (let i = 0; i < 3; i++) {
    const f = (tick * 0.16 + i / 3 + spring.phase * 0.07) % 1;
    const wx = Math.sin(f * 5 + i * 2.1) * 7 + (i - 1) * 16;
    ctx.fillStyle = `rgba(240,250,255,${((1 - f) * 0.34).toFixed(3)})`;
    ctx.beginPath(); ctx.arc(wx, -12 - f * 52, 5 + f * 9, 0, Math.PI * 2); ctx.fill();
  }
  // The label, in the isle's landmark language: what it is, what it does.
  ctx.fillStyle = shade('#d8fff4', dark);
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HOT SPRING — stand in the water, it mends you', 0, -52);
  ctx.restore();
}
