// Ember Isle — the standing stones. North of the landing, older than
// any wreck on the beach, seven grey slabs ring a worn hilltop circle.
// By day they are only a ruin — good stones, a fine view, nothing asked
// and nothing given. But the carvings on them are not decoration: when
// the dark comes down the runes wake, the circle fills with a cold
// silver light, and the isle pays back the survivor brave enough to
// stand in the open while the wolves are out. Stand in the ring at
// night and the moonlight gathers; when it has gathered enough it
// lands all at once — a blessing: wounds close, hunger eases, and the
// stones go quiet again, counting toward the next one. The hive asks
// patience, the ring asks weather, the spring asks stillness by day;
// the stones ask you to be somewhere dangerous, at night, standing
// still — the boldest bargain on the isle.
// One file, one job: the stones, their runes, and the moon's blessing.
import { CONFIG } from './config.js';
import { spawnParticles } from './world.js';

/** The stones: a fixed ring on the north hill, standing since before
 *  the landing had a name — a landmark as honest as the hive. */
export function createStones() {
  const cx = CONFIG.worldW / 2, cy = CONFIG.worldH / 2;
  return {
    x: cx - 60, y: cy - 300, // the ring's heart, on the rise north of the landing
    charge: 0, // fractional seconds of night-standing gathered toward a blessing
    phase: Math.random() * Math.PI * 2,
  };
}

/** Is the survivor standing inside the ring right now? */
export function inStones(game) {
  const stones = game.stones;
  if (!stones || !game.player) return false;
  return Math.hypot(stones.x - game.player.x, stones.y - game.player.y) < CONFIG.stonesRadius;
}

/** Are the runes awake? The stones only work in true night — dusk and
 *  dawn find them still asleep, grey and ordinary. */
export function stonesAwake(game) {
  return !!(game.sky && game.sky.isNight);
}

/** The stones' bargain: stand in the ring at night and the moonlight
 *  gathers, second by counted second. When the gathered light reaches
 *  its measure it lands as a blessing — health and hunger restored in
 *  one silver breath — and the counting starts again. Daylight, or
 *  stepping out of the ring, keeps the fraction gathered so far: the
 *  moon is patient, and so are the stones. Returns true on the frame
 *  a blessing lands, so the caller can speak of it. */
export function updateStones(game, dt) {
  const stones = game.stones;
  if (!stones) return false;
  stones.phase += dt;
  if (!stonesAwake(game) || !inStones(game)) return false;
  stones.charge += dt;
  // Whole seconds land on the run's tally while the light gathers.
  stones.tally = (stones.tally || 0) + dt;
  while (stones.tally >= 1) {
    stones.tally -= 1;
    game.stats.moonlit = (game.stats.moonlit || 0) + 1;
  }
  if (stones.charge < CONFIG.stonesChargeSec) return false;
  // The blessing lands: one silver breath that mends and feeds.
  stones.charge = 0;
  const p = game.player;
  p.health = Math.min(CONFIG.healthMax, p.health + CONFIG.stonesHeal);
  p.hunger = Math.min(CONFIG.hungerMax, p.hunger + CONFIG.stonesFood);
  game.stats.blessings = (game.stats.blessings || 0) + 1;
  spawnParticles(game.world, stones.x, stones.y, '#dfe9ff', 26, 64);
  spawnParticles(game.world, p.x, p.y - 20, '#a8c8ff', 14, 40);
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

/** The seven slabs of the ring: angle, lean, height — old stones, none
 *  of them plumb, all of them still standing. */
const SLABS = [
  { a: -1.62, lean: -0.05, h: 62 }, { a: -0.72, lean: 0.04, h: 52 },
  { a: 0.18, lean: -0.03, h: 58 }, { a: 1.05, lean: 0.06, h: 48 },
  { a: 1.92, lean: -0.04, h: 60 }, { a: 2.78, lean: 0.03, h: 50 },
  { a: 3.62, lean: -0.06, h: 55 },
];

/** The stones, drawn whole: a worn circle of bare earth, seven grey
 *  slabs leaning at their old angles, moss at their feet. By day the
 *  carvings are only scratches. At night the runes wake one by one in
 *  cold silver, a pool of moonlight gathers inside the ring, and fine
 *  motes climb through it like slow snow rising. While a survivor
 *  stands inside, a thin ring of light fills stone by stone to show
 *  how close the blessing is. The label speaks the landmark language:
 *  what it is, what it asks, what it pays. */
export function drawStones(ctx, stones, cam, sky, tick) {
  if (!stones) return;
  const sx = stones.x - cam.x, sy = stones.y - cam.y;
  if (sx < -160 || sx > CONFIG.viewW + 160 || sy < -180 || sy > CONFIG.viewH + 160) return;
  const dark = sky.darkness * 0.55;
  const awake = sky.isNight ? 1 : Math.max(0, (sky.darkness - 0.3) * 1.4);
  ctx.save();
  ctx.translate(sx, sy);
  // The worn circle: bare trodden earth inside the ring, moss-dark rim.
  ctx.fillStyle = 'rgba(96,88,66,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 8, 74, 46, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(70,84,52,0.30)';
  ctx.beginPath(); ctx.ellipse(0, 8, 82, 51, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(110,100,78,0.32)';
  ctx.beginPath(); ctx.ellipse(0, 8, 72, 44, 0, 0, Math.PI * 2); ctx.fill();
  // The moonlight pool: gathered light lying inside the ring at night.
  if (awake > 0) {
    const pulse = 0.75 + Math.sin(tick * 1.7 + stones.phase) * 0.25;
    ctx.fillStyle = `rgba(190,214,255,${(awake * 0.16 * pulse).toFixed(3)})`;
    ctx.beginPath(); ctx.ellipse(0, 6, 62, 38, 0, 0, Math.PI * 2); ctx.fill();
  }
  // The slabs, back row first so the front stones stand over the pool.
  const ordered = [...SLABS].sort((m, n) => Math.sin(m.a) - Math.sin(n.a));
  for (const slab of ordered) {
    const bx = Math.cos(slab.a) * 66, by = Math.sin(slab.a) * 40 + 6;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(slab.lean);
    // The stone's shadow and body: a tall grey slab, lighter at the brow.
    ctx.fillStyle = 'rgba(0,0,0,0.20)';
    ctx.beginPath(); ctx.ellipse(2, 5, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = shade('#8d9299', dark);
    ctx.beginPath(); ctx.roundRect(-9, -slab.h, 18, slab.h + 4, 5); ctx.fill();
    ctx.fillStyle = shade('#b7bcc0', dark);
    ctx.beginPath(); ctx.roundRect(-9, -slab.h, 8, slab.h + 4, 4); ctx.fill();
    // Moss at the foot of every stone, older than the carving.
    ctx.fillStyle = shade('#5d7a43', dark);
    ctx.beginPath(); ctx.ellipse(0, 2, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
    // The runes: three carved marks down the face — scratches by day,
    // cold silver fire by night, each stone waking on its own beat.
    const wake = awake * (0.7 + 0.3 * Math.sin(tick * 2.2 + slab.a * 3.1 + stones.phase));
    for (let i = 0; i < 3; i++) {
      const ry = -slab.h + 12 + i * 13;
      if (wake > 0.06) {
        ctx.strokeStyle = `rgba(168,216,255,${(wake * 0.9).toFixed(3)})`;
        ctx.lineWidth = 2;
      } else {
        ctx.strokeStyle = 'rgba(40,44,48,0.45)';
        ctx.lineWidth = 1.4;
      }
      ctx.beginPath();
      ctx.moveTo(-3.5, ry); ctx.lineTo(3.5, ry - 4); ctx.lineTo(-1, ry + 3);
      ctx.stroke();
    }
    ctx.restore();
  }
  // Moon motes: fine silver dust climbing through the gathered light.
  if (awake > 0) {
    for (let i = 0; i < 7; i++) {
      const f = (tick * 0.11 + i / 7 + stones.phase * 0.05) % 1;
      const mx = Math.sin(f * 6 + i * 2.4) * 34;
      ctx.fillStyle = `rgba(220,234,255,${(awake * (1 - f) * 0.5).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(mx, 16 - f * 66, 1.6, 0, Math.PI * 2); ctx.fill();
    }
  }
  // The gathering ring: while the blessing charges, light fills the
  // circle's rim — a survivor can watch the moon make up its mind.
  if (awake > 0 && stones.charge > 0) {
    ctx.strokeStyle = `rgba(190,220,255,${(awake * 0.85).toFixed(3)})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 8, 72, 44, 0, -Math.PI / 2, -Math.PI / 2 + (stones.charge / CONFIG.stonesChargeSec) * Math.PI * 2);
    ctx.stroke();
  }
  // The label, in the isle's landmark language.
  ctx.fillStyle = shade('#e6efff', dark);
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(sky.isNight
    ? 'THE STANDING STONES — stand in the ring, take the moon\'s blessing'
    : 'THE STANDING STONES — the runes wake at night', 0, -84);
  ctx.restore();
}
