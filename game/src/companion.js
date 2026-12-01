// Ember Isle — the dog. You are not the only castaway on the isle: a stray
// dog washed up here too, and it wanders the clearings hungry and wary. Feed
// it raw meat or pork (hunt first, then stand close and press F) and it is
// yours for good: it follows at your heel, barks the wolves off your camp,
// digs up small finds in the dirt, and sleeps beside your fire at night.
// The dog cannot be hurt and nothing hunts it — it is the one friend the
// isle gives you. One file, one job: the dog, stray and tamed alike.
import { CONFIG } from './config.js';
import { isOnLand, insideFireLight, spawnParticles, addFloater } from './world.js';

/** The stray, as it first appears: hungry, wandering, not yet yours. */
export function createDog() {
  // It keeps to the clearings a short walk from the landing — close enough
  // to find on the first day, far enough to feel like a discovery.
  let x = CONFIG.worldW / 2 + 320;
  let y = CONFIG.worldH / 2 - 210;
  for (let tries = 0; tries < 40; tries++) {
    const cx = 200 + Math.random() * (CONFIG.worldW - 400);
    const cy = 200 + Math.random() * (CONFIG.worldH - 400);
    if (!isOnLand(cx, cy)) continue;
    const fromCamp = Math.hypot(cx - CONFIG.worldW / 2, cy - CONFIG.worldH / 2);
    if (fromCamp < 240 || fromCamp > 520) continue;
    x = cx; y = cy; break;
  }
  return {
    x, y,
    tamed: false,
    state: 'graze', pause: 1 + Math.random() * 2,
    wanderA: Math.random() * Math.PI * 2,
    dir: 1, moving: false,
    tailPhase: Math.random() * Math.PI * 2,
    barkT: 0, digT: 20 + Math.random() * 12, heartT: 0,
  };
}

/** Feed the stray: one raw meat or pork, given up close, and it is yours.
 *  Returns 'tamed' / 'too-far' / 'no-food' / 'already' for the caller. */
export function tryFeedDog(game) {
  const dog = game.dog;
  const p = game.player;
  if (!dog) return 'no-dog';
  if (dog.tamed) return 'already';
  if (Math.hypot(dog.x - p.x, dog.y - p.y) > CONFIG.dogFeedRadius) return 'too-far';
  if ((p.inv.meat || 0) > 0) p.inv.meat -= 1;
  else if ((p.inv.pork || 0) > 0) p.inv.pork -= 1;
  else return 'no-food';
  dog.tamed = true;
  dog.state = 'follow';
  dog.heartT = 2.2; // hearts over its head: the moment it chooses you
  game.stats.dogTamed = (game.stats.dogTamed || 0) + 1;
  spawnParticles(game.world, dog.x, dog.y - 14, '#ff8ab0', 14, 90);
  addFloater(game.world, dog.x, dog.y - 40, '♥ THE DOG JOINS YOU!', '#ff8ab0');
  return 'tamed';
}

/** Keep the dog on the island and out of the pond, like every animal. */
function keepOnIsle(dog, world, dt) {
  dog.x = Math.max(60, Math.min(CONFIG.worldW - 60, dog.x));
  dog.y = Math.max(60, Math.min(CONFIG.worldH - 60, dog.y));
  if (world.pond) {
    const px = (dog.x - world.pond.x) / world.pond.rx;
    const py = (dog.y - world.pond.y) / world.pond.ry;
    if (px * px + py * py < 1) {
      dog.x += (dog.x >= world.pond.x ? 1 : -1) * 90 * dt;
      dog.y += (dog.y >= world.pond.y ? 1 : -1) * 60 * dt;
    }
  }
}

/** The dog's whole life, per frame. A stray wanders and sniffs; a tamed dog
 *  follows, barks wolves away from the camp, digs up small finds, and beds
 *  down by the fire at night. `hooks.onBark()` plays the bark. */
export function updateDog(game, dt, hooks = {}) {
  const dog = game.dog;
  if (!dog) return;
  const p = game.player;
  const world = game.world;
  dog.heartT = Math.max(0, dog.heartT - dt);
  dog.tailPhase += dt * (dog.tamed ? (dog.moving ? 16 : 9) : 5);

  if (!dog.tamed) {
    // Stray: root around, wander a little way, root again — and drift a
    // step back from a stranger who crowds it, until food changes its mind.
    const pd = Math.hypot(p.x - dog.x, p.y - dog.y);
    dog.moving = false;
    if (pd < 52) {
      dog.x += ((dog.x - p.x) / (pd || 1)) * 60 * dt;
      dog.y += ((dog.y - p.y) / (pd || 1)) * 60 * dt;
      dog.dir = dog.x >= p.x ? 1 : -1;
      dog.moving = true;
    } else {
      dog.pause -= dt;
      if (dog.state === 'graze' && dog.pause <= 0) {
        dog.state = 'wander';
        dog.pause = 1.5 + Math.random() * 2;
        dog.wanderA = Math.random() * Math.PI * 2;
      } else if (dog.state === 'wander') {
        dog.x += Math.cos(dog.wanderA) * 34 * dt;
        dog.y += Math.sin(dog.wanderA) * 34 * dt;
        dog.dir = Math.cos(dog.wanderA) >= 0 ? 1 : -1;
        dog.moving = true;
        if (dog.pause <= 0) { dog.state = 'graze'; dog.pause = 2 + Math.random() * 3; }
      }
    }
    keepOnIsle(dog, world, dt);
    return;
  }

  // Tamed. By the fire at night it beds down; the rest of the time it
  // trots at your heel, a half-step behind the way you face.
  const dist = Math.hypot(p.x - dog.x, p.y - dog.y);
  const byFire = game.sky && game.sky.isNight && insideFireLight(world, p.x, p.y);
  if (byFire && dist < 100) dog.state = 'sleep';
  else if (dog.state === 'sleep') dog.state = 'follow';
  dog.moving = false;
  if (dog.state !== 'sleep') {
    const tx = p.x - p.faceX * 46;
    const ty = p.y - p.faceY * 46 + 12;
    const dx = tx - dog.x;
    const dy = ty - dog.y;
    const dd = Math.hypot(dx, dy);
    if (dd > 26) {
      const speed = dd > 280 ? 335 : 218; // it always catches up in the end
      dog.x += (dx / dd) * speed * dt;
      dog.y += (dy / dd) * speed * dt;
      dog.dir = dx >= 0 ? 1 : -1;
      dog.moving = true;
    } else {
      dog.dir = p.faceX >= 0 ? 1 : -1;
    }
  }

  // Barking: a wolf that closes on the camp gets told, loudly, and runs.
  dog.barkT = Math.max(0, dog.barkT - dt);
  if (dog.barkT <= 0 && game.pack) {
    for (const w of game.pack.wolves) {
      if (w.state === 'flee') continue;
      if (Math.hypot(w.x - dog.x, w.y - dog.y) < CONFIG.dogBarkRadius) {
        w.state = 'flee';
        w.pause = CONFIG.dogBarkScareSec;
        dog.barkT = 7;
        addFloater(world, dog.x, dog.y - 36, 'BARK! BARK!', '#ffe9a8');
        if (hooks.onBark) hooks.onBark(dog);
        break;
      }
    }
  }

  // Digging: now and then the dog scrabbles at the dirt and turns up
  // something the isle buried — a stone, a stick, a lost berry.
  dog.digT -= dt;
  if (dog.digT <= 0) {
    dog.digT = 24 + Math.random() * 14;
    const finds = ['stone', 'wood', 'berries'];
    const found = finds[Math.floor(Math.random() * finds.length)];
    p.inv[found] = (p.inv[found] || 0) + 1;
    spawnParticles(world, dog.x, dog.y + 6, '#8a6a3a', 8, 70);
    addFloater(world, dog.x, dog.y - 28, `DOG DUG UP +1 ${found.toUpperCase()}!`, '#ffe9a8');
  }
  keepOnIsle(dog, world, dt);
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

/** The dog: shadow, cream coat, floppy ears, a tail that never quite stops.
 *  Tamed, it wears a red bandana; asleep by the fire, it dreams in Zzz.
 *  Drawn in the isle's shared creature language, like the deer and boars. */
export function drawDog(ctx, dog, cam, sky, tick) {
  if (!dog) return;
  ctx.save();
  ctx.translate(dog.x - cam.x, dog.y - cam.y);
  const dark = sky.darkness * 0.55;
  const sleeping = dog.state === 'sleep';
  // Ground shadow, like every other creature on the isle.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(0, 13, 18, 5.5, 0, 0, Math.PI * 2); ctx.fill();
  const trot = dog.moving ? Math.sin(tick * 18 + dog.x) * 4 : 0;
  // Legs: short, busy, scissoring at the trot.
  ctx.strokeStyle = shade('#c8a068', dark);
  ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  for (const lx of [-11, -4, 7, 13]) {
    const lift = sleeping ? 0 : (lx < 0 ? trot : -trot);
    ctx.beginPath(); ctx.moveTo(lx, 4); ctx.lineTo(lx + lift * 0.5, sleeping ? 9 : 13); ctx.stroke();
  }
  // Body: a warm cream barrel, lower when bedded down.
  const bodyY = sleeping ? 5 : 0;
  ctx.fillStyle = shade('#e8c890', dark);
  ctx.beginPath(); ctx.ellipse(0, bodyY, 23, sleeping ? 9 : 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = shade('#f4e2b8', dark);
  ctx.beginPath(); ctx.ellipse(2, bodyY + 3, 14, 6, 0, 0, Math.PI * 2); ctx.fill();
  // Tail: up and wagging — faster when it is happy, which is always.
  const wag = Math.sin(dog.tailPhase) * 0.5;
  ctx.strokeStyle = shade('#e8c890', dark);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-dog.dir * 21, bodyY - 3);
  ctx.quadraticCurveTo(-dog.dir * 30, bodyY - 10 + wag * 6, -dog.dir * 33, bodyY - 16 + wag * 8);
  ctx.stroke();
  // Head at the front: muzzle, nose, one ear up and one flopped down.
  const headX = dog.dir * 24;
  const headY = sleeping ? 7 : -8;
  ctx.fillStyle = shade('#eecfa0', dark);
  ctx.beginPath(); ctx.arc(headX, headY, 9.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = shade('#f4e2b8', dark);
  ctx.beginPath(); ctx.ellipse(headX + dog.dir * 7, headY + 3, 6, 4.4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2c2118';
  ctx.beginPath(); ctx.arc(headX + dog.dir * 11, headY + 2, 2.4, 0, Math.PI * 2); ctx.fill();
  // Ears: the standing one and the floppy one, in a darker tan.
  ctx.fillStyle = shade('#b5854d', dark);
  ctx.beginPath();
  ctx.moveTo(headX - 3, headY - 7); ctx.lineTo(headX - 1, headY - 15); ctx.lineTo(headX + 4, headY - 8);
  ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.ellipse(headX - dog.dir * 6, headY - 2, 4, 7, dog.dir * 0.5, 0, Math.PI * 2); ctx.fill();
  // Eye: dark by day, a soft glint at night.
  ctx.fillStyle = sky.isNight ? 'rgba(255,230,160,0.9)' : '#2c2118';
  ctx.beginPath(); ctx.arc(headX + dog.dir * 3, headY - 2, 1.9, 0, Math.PI * 2); ctx.fill();
  // The red bandana of a dog that belongs to somebody.
  if (dog.tamed) {
    ctx.fillStyle = shade('#e23b4e', dark);
    ctx.beginPath();
    ctx.moveTo(headX - dog.dir * 9, headY + 5);
    ctx.lineTo(headX + dog.dir * 5, headY + 7);
    ctx.lineTo(headX - dog.dir * 3, headY + 13);
    ctx.closePath(); ctx.fill();
  }
  // Hearts, in the first seconds after it chooses you.
  if (dog.heartT > 0) {
    ctx.globalAlpha = Math.min(1, dog.heartT);
    ctx.fillStyle = '#ff8ab0';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const rise = (2.2 - dog.heartT) * 12;
    ctx.fillText('♥', -6, headY - 16 - rise);
    ctx.fillText('♥', 8, headY - 24 - rise * 1.3);
    ctx.globalAlpha = 1;
  }
  // A sleeping dog's slow Zzz, same as the deer's and the boar's.
  if (sleeping) {
    ctx.fillStyle = 'rgba(230,240,255,0.75)';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const zPhase = (tick * 0.5) % 1;
    ctx.globalAlpha = 1 - zPhase;
    ctx.fillText('z', headX + 10, headY - 8 - zPhase * 12);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}
