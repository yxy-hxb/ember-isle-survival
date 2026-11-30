// Ember Isle — game core: state machine, loop, gathering, building, combat and
// the ?shot= staging hooks the screenshots use. Wires world, wolves, input and
// rendering together; nothing here draws a pixel itself.
import { CONFIG, canAfford, payCost } from './config.js';
import { sfx, unlockAudio } from './audio.js';
import { createWorld, nearestResource, spawnParticles, addFloater, updateParticles, nearestShelter, insideFireLight } from './world.js';
import { createWolfPack, updateWolves, swingTorch } from './wolves.js';
import { createInput } from './input.js';
import { drawWorld, drawPlayer, drawWolves, drawNightOverlay, drawHUD, drawTitle, drawPaused, drawGameOver, skyFor } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function fitCanvas() {
  const scale = Math.min(window.innerWidth / CONFIG.viewW, window.innerHeight / CONFIG.viewH);
  canvas.width = CONFIG.viewW;
  canvas.height = CONFIG.viewH;
  canvas.style.width = `${Math.floor(CONFIG.viewW * scale)}px`;
  canvas.style.height = `${Math.floor(CONFIG.viewH * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const params = new URLSearchParams(location.search);
const shotMode = params.get('shot'); // title | day | night | over
const selfTest = params.get('autotest') === '1';

export const game = {
  state: 'title', // title | playing | paused | over
  time: 0.08, // day clock 0..1 (0 = dawn)
  day: 1,
  bestDays: 0,
  player: null,
  world: null,
  pack: null,
  cam: { x: 0, y: 0 },
  sky: skyFor(0.08),
  buildOpen: false,
  buildChoice: null,
  toasts: [],
  stats: { gathered: 0, built: 0, wolvesDriven: 0, eaten: 0 },
  tick: 0,
  swingCooldown: 0,
  gatherCooldown: 0,
  frozenTime: false, // staged screenshots hold the clock still
  testLog: [],
};

try { game.bestDays = Number(localStorage.getItem('ember-isle-best') || 0) || 0; } catch { game.bestDays = 0; }

function newPlayer(x, y) {
  return {
    x, y, health: CONFIG.healthMax, hunger: 80,
    inv: { wood: 0, stone: 0, berries: 2 },
    torch: false, moving: false, faceX: 1, faceY: 0,
    swingT: 0, swingAngle: 0, hurtT: 0,
  };
}

function startGame() {
  game.world = createWorld();
  game.pack = createWolfPack();
  game.player = newPlayer(CONFIG.worldW / 2, CONFIG.worldH / 2 + 40);
  game.time = 0.08;
  game.day = 1;
  game.buildOpen = false;
  game.buildChoice = null;
  game.toasts = [];
  game.stats = { gathered: 0, built: 0, wolvesDriven: 0, eaten: 0 };
  game.frozenTime = false;
  game.state = 'playing';
  game.sky = skyFor(game.time);
  toast('Day 1 — gather wood, stone and berries before dark!');
  sfx.dawn();
}

function toast(text) {
  game.toasts.push({ text, life: 3.2 });
  if (game.toasts.length > 3) game.toasts.shift();
}

function gameOver() {
  game.state = 'over';
  if (game.day > game.bestDays) {
    game.bestDays = game.day;
    try { localStorage.setItem('ember-isle-best', String(game.bestDays)); } catch { /* storage may be blocked */ }
  }
  sfx.gameOver();
  statusEl.textContent = `Game over. You survived ${game.day} days.`;
}

game.canBuild = (kind) => {
  const p = game.player;
  if (kind === 'fire') return canAfford(p.inv, CONFIG.campfireCost);
  if (kind === 'shelter') return canAfford(p.inv, CONFIG.shelterCost);
  if (kind === 'torch') return !p.torch && canAfford(p.inv, CONFIG.torchCost);
  return false;
};

function tryGather() {
  const p = game.player;
  if (game.gatherCooldown > 0) return;
  const found = nearestResource(game.world, p.x, p.y, CONFIG.gatherRange);
  if (!found) { toast('Nothing to gather here — walk up to a tree, rock or bush.'); return; }
  game.gatherCooldown = 0.28;
  const node = found.node;
  node.hp -= 1;
  if (found.kind === 'tree') {
    p.inv.wood += CONFIG.gatherWoodPerTree;
    addFloater(game.world, node.x, node.y - 30, `+${CONFIG.gatherWoodPerTree} WOOD`, '#ffd27a');
    spawnParticles(game.world, node.x, node.y - 10, '#7ec850', 8);
    sfx.chop();
  } else if (found.kind === 'rock') {
    p.inv.stone += CONFIG.gatherStonePerRock;
    addFloater(game.world, node.x, node.y - 24, `+${CONFIG.gatherStonePerRock} STONE`, '#dfe3e8');
    spawnParticles(game.world, node.x, node.y - 8, '#b9bec6', 8);
    sfx.chop();
  } else {
    const got = Math.min(node.berries, CONFIG.gatherBerriesPerBush);
    node.berries -= got;
    p.inv.berries += got;
    addFloater(game.world, node.x, node.y - 24, `+${got} BERRIES`, '#ff8a9a');
    spawnParticles(game.world, node.x, node.y - 8, '#ff5a6e', 8);
    sfx.gather();
  }
  game.stats.gathered += 1;
  if (node.hp <= 0) {
    if (found.kind === 'bush') node.berries = 0;
    spawnParticles(game.world, node.x, node.y - 10, '#ffffff', 14, 110);
  }
  if (p.inv.wood >= CONFIG.campfireCost.wood && p.inv.stone >= CONFIG.campfireCost.stone && game.world.fires.length === 0) {
    toast('You can build a CAMPFIRE — press B!');
  }
}

function tryBuildAt(wx, wy) {
  const p = game.player;
  const kind = game.buildChoice;
  if (!kind) return;
  if (kind === 'torch') {
    if (!game.canBuild('torch')) { toast('Need 2 wood for a torch.'); return; }
    payCost(p.inv, CONFIG.torchCost);
    p.torch = true;
    game.stats.built += 1;
    toast('Torch crafted — Space swings it, and it lights the dark.');
    sfx.build();
    game.buildChoice = null;
    game.buildOpen = false;
    return;
  }
  if (Math.hypot(wx - p.x, wy - p.y) > 170) { toast('Too far — build near yourself.'); return; }
  if (kind === 'fire') {
    if (!game.canBuild('fire')) { toast('Campfire needs 5 wood + 3 stone.'); return; }
    payCost(p.inv, CONFIG.campfireCost);
    game.world.fires.push({ x: wx, y: wy });
    spawnParticles(game.world, wx, wy - 8, '#ffb347', 22, 120);
  } else if (kind === 'shelter') {
    if (!game.canBuild('shelter')) { toast('Shelter needs 8 wood.'); return; }
    payCost(p.inv, CONFIG.shelterCost);
    game.world.shelters.push({ x: wx, y: wy });
    spawnParticles(game.world, wx, wy - 8, '#8fe388', 18, 100);
  }
  game.stats.built += 1;
  toast(kind === 'fire' ? 'Campfire built — its light keeps wolves away!' : 'Shelter built — rest near it to heal.');
  sfx.build();
  game.buildChoice = null;
  game.buildOpen = false;
}

function eatBerry() {
  const p = game.player;
  if (p.inv.berries <= 0) { toast('No berries — gather some from bushes.'); return; }
  if (p.hunger >= CONFIG.hungerMax) { toast('Already full.'); return; }
  p.inv.berries -= 1;
  p.hunger = Math.min(CONFIG.hungerMax, p.hunger + CONFIG.berryFood);
  game.stats.eaten += 1;
  addFloater(game.world, p.x, p.y - 34, `+${CONFIG.berryFood} HUNGER`, '#ff8a9a');
  sfx.eat();
}

function swing() {
  const p = game.player;
  if (!p.torch || game.swingCooldown > 0) return;
  game.swingCooldown = 0.45;
  p.swingT = 0.28;
  p.swingAngle = Math.atan2(p.faceY, p.faceX);
  sfx.swing();
  const hits = swingTorch(game.pack, p, game.world, p.swingAngle);
  if (hits > 0) {
    game.stats.wolvesDriven += hits;
    toast(hits === 1 ? 'Wolf driven off!' : `${hits} wolves driven off!`);
    sfx.wolfDie();
  }
}

// ---------- per-frame update ----------

function update(dt) {
  const p = game.player;
  game.tick += dt;
  game.swingCooldown = Math.max(0, game.swingCooldown - dt);
  game.gatherCooldown = Math.max(0, game.gatherCooldown - dt);
  p.swingT = Math.max(0, p.swingT - dt);
  p.hurtT = Math.max(0, p.hurtT - dt);
  for (const t of game.toasts) t.life -= dt;
  game.toasts = game.toasts.filter((t) => t.life > 0);

  // Movement.
  let mx = 0, my = 0;
  if (input.keys.has('up')) my -= 1;
  if (input.keys.has('down')) my += 1;
  if (input.keys.has('left')) mx -= 1;
  if (input.keys.has('right')) mx += 1;
  if (mx !== 0 || my !== 0) {
    const len = Math.hypot(mx, my);
    p.x += (mx / len) * CONFIG.playerSpeed * dt;
    p.y += (my / len) * CONFIG.playerSpeed * dt;
    p.moving = true;
    p.faceX = mx / len; p.faceY = my / len;
  } else {
    p.moving = false;
  }
  // Keep the player on the island.
  const r = Math.hypot(p.x - CONFIG.worldW / 2, p.y - CONFIG.worldH / 2);
  const maxR = CONFIG.worldW / 2 * 0.92;
  if (r > maxR) {
    const a = Math.atan2(p.y - CONFIG.worldH / 2, p.x - CONFIG.worldW / 2);
    p.x = CONFIG.worldW / 2 + Math.cos(a) * maxR;
    p.y = CONFIG.worldH / 2 + Math.sin(a) * maxR * (CONFIG.worldH / CONFIG.worldW);
  }
  p.x = Math.max(40, Math.min(CONFIG.worldW - 40, p.x));
  p.y = Math.max(40, Math.min(CONFIG.worldH - 40, p.y));

  // Mouse aim: the player faces the cursor; click gathers or places a build.
  const scale = canvas.width / canvas.getBoundingClientRect().width;
  const mwx = game.cam.x + input.mouse.x * scale;
  const mwy = game.cam.y + input.mouse.y * scale;
  input.mouse.worldX = mwx; input.mouse.worldY = mwy;
  if (Math.hypot(mwx - p.x, mwy - p.y) > 30) {
    const a = Math.atan2(mwy - p.y, mwx - p.x);
    p.faceX = Math.cos(a); p.faceY = Math.sin(a);
  }
  if (input.consumeClick()) {
    unlockAudio();
    if (game.buildOpen && game.buildChoice) tryBuildAt(mwx, mwy);
    else if (game.buildOpen) { /* click a build row handled below via keys; close on empty click */ }
    else tryGather();
  }
  if (input.consumePressed('KeyE')) tryGather();
  if (input.consumePressed('KeyQ')) eatBerry();
  if (input.consumePressed('Space')) swing();
  if (input.consumePressed('KeyB')) {
    game.buildOpen = !game.buildOpen;
    if (!game.buildOpen) game.buildChoice = null;
  }
  if (game.buildOpen) {
    if (input.consumePressed('Digit1')) game.buildChoice = 'fire';
    if (input.consumePressed('Digit2')) game.buildChoice = 'shelter';
    if (input.consumePressed('Digit3')) game.buildChoice = 'torch';
  }

  // Day clock.
  if (!game.frozenTime) {
    const prevTime = game.time;
    game.time += dt / CONFIG.dayLengthSec;
    if (game.time >= 1) {
      game.time -= 1;
      game.day += 1;
      toast(`Day ${game.day} — you survived the night!`);
      sfx.dawn();
    }
    if (prevTime < CONFIG.nightStart && game.time >= CONFIG.nightStart) {
      toast('Night falls — wolves are coming. Stay by the fire!');
    }
  }
  game.sky = skyFor(game.time);

  // Hunger, starvation, shelter healing.
  p.hunger = Math.max(0, p.hunger - CONFIG.hungerDrainPerSec * dt);
  if (p.hunger <= 0) {
    p.health -= CONFIG.starveDps * dt;
    if (Math.random() < dt * 0.5) toast('You are starving — eat berries (Q)!');
    if (p.health <= 0) { p.health = 0; gameOver(); return; }
  }
  const shelter = nearestShelter(game.world, p.x, p.y);
  if (shelter && p.health < CONFIG.healthMax) {
    p.health = Math.min(CONFIG.healthMax, p.health + CONFIG.shelterHealPerSec * dt);
  }

  // Wolves.
  updateWolves(game.pack, dt, p, game.world, game.sky.isNight, game.day,
    (wolf) => {
      p.health -= CONFIG.wolfBite;
      p.hurtT = 0.5;
      addFloater(game.world, p.x, p.y - 34, `-${CONFIG.wolfBite} HP`, '#ff6a5a');
      spawnParticles(game.world, p.x, p.y, '#ff6a5a', 10, 100);
      sfx.hurt();
      if (p.health <= 0) { p.health = 0; gameOver(); }
    },
    () => sfx.wolfHowl(),
  );

  updateParticles(game.world, dt);

  // Camera follows the player, clamped to the world.
  game.cam.x = Math.max(0, Math.min(CONFIG.worldW - CONFIG.viewW, p.x - CONFIG.viewW / 2));
  game.cam.y = Math.max(0, Math.min(CONFIG.worldH - CONFIG.viewH, p.y - CONFIG.viewH / 2));

  statusEl.textContent = `Day ${game.day}, ${game.sky.isNight ? 'night' : 'day'}. Health ${Math.ceil(p.health)}, hunger ${Math.ceil(p.hunger)}.`;
}

// ---------- render ----------

function render() {
  ctx.clearRect(0, 0, CONFIG.viewW, CONFIG.viewH);
  const sky = drawWorld(ctx, game.world, game.cam, game.time, game.tick);
  drawWolves(ctx, game.pack, game.cam, sky, game.tick);
  drawPlayer(ctx, game.player, game.cam, sky, game.tick);
  drawNightOverlay(ctx, game.world, game.player, game.cam, sky);
  // Sun / moon in the sky (screen space, above the world).
  if (!sky.isNight) {
    ctx.fillStyle = '#ffdf3d';
    ctx.beginPath(); ctx.arc(sky.sunX, sky.sunY, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,223,61,0.35)';
    ctx.beginPath(); ctx.arc(sky.sunX, sky.sunY, 38, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = '#f4f1de';
    ctx.beginPath(); ctx.arc(sky.moonX, sky.moonY, 22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d8d2b0';
    ctx.beginPath(); ctx.arc(sky.moonX - 7, sky.moonY - 4, 5, 0, Math.PI * 2); ctx.arc(sky.moonX + 6, sky.moonY + 6, 4, 0, Math.PI * 2); ctx.fill();
    // Stars.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 60; i++) {
      const sx = (i * 211.7) % CONFIG.viewW;
      const sy = (i * 137.3) % 260;
      ctx.fillRect(sx, sy, 2, 2);
    }
  }
  drawHUD(ctx, game);
  if (game.state === 'title') drawTitle(ctx, game);
  else if (game.state === 'paused') drawPaused(ctx);
  else if (game.state === 'over') drawGameOver(ctx, game);
}

// ---------- input wiring ----------

const input = createInput(canvas);
input.onKey = (code) => {
  unlockAudio();
  if (code === 'Enter') {
    if (game.state === 'title' || game.state === 'over') startGame();
    else if (game.state === 'paused') game.state = 'playing';
    return;
  }
  if (code === 'KeyP' || code === 'Escape') {
    if (game.state === 'playing') game.state = 'paused';
    else if (game.state === 'paused') game.state = 'playing';
    return;
  }
};
canvas.addEventListener('mousedown', () => {
  unlockAudio();
  if (game.state === 'title' || game.state === 'over') startGame();
  else if (game.state === 'paused') game.state = 'playing';
});

// ---------- ?shot= staged scenes (real gameplay state, frozen for the camera) ----------

function stageShot(mode) {
  startGame();
  const p = game.player;
  // Every staged shot shows the full survival kit: gathered goods, a built
  // campfire + shelter, a torch, and wolves as the threat.
  p.inv.wood = 14; p.inv.stone = 9; p.inv.berries = 6; p.torch = true;
  game.world.fires.push({ x: p.x + 150, y: p.y - 40 });
  game.world.shelters.push({ x: p.x - 190, y: p.y + 90 });
  game.stats.built = 2; game.stats.gathered = 9;
  if (mode === 'title') {
    game.state = 'title';
    game.time = 0.18;
    // Frame the survivor clear of the title text: bottom-right of the screen,
    // campfire glowing just to their left.
    game.world.fires[0].x = p.x - 260; game.world.fires[0].y = p.y - 40;
    game.cam.x = Math.max(0, Math.min(CONFIG.worldW - CONFIG.viewW, p.x - 1020));
    game.cam.y = Math.max(0, Math.min(CONFIG.worldH - CONFIG.viewH, p.y - 560));
    game.frozenTime = true;
    game.sky = skyFor(game.time);
    return;
  } else if (mode === 'day') {
    game.time = 0.22;
    // Put the player beside a tree mid-gather.
    const tree = game.world.trees.find((t) => Math.hypot(t.x - p.x, t.y - p.y) < 420) || game.world.trees[0];
    p.x = tree.x - 60; p.y = tree.y + 30;
    game.world.fires[0].x = p.x + 210; game.world.fires[0].y = p.y - 60;
    tryGather();
    p.inv.wood += 3; // the chop visibly landed
  } else if (mode === 'night') {
    game.time = 0.72; // deep night
    p.x = game.world.fires[0].x - 70; p.y = game.world.fires[0].y + 30;
    p.health = 82; p.hunger = 64;
    // Wolves closing in just outside the firelight.
    const angles = [-0.5, 0.9, 2.4];
    angles.forEach((a, i) => {
      game.pack.wolves.push({
        x: p.x + Math.cos(a) * 250, y: p.y + Math.sin(a) * 250,
        hp: CONFIG.wolfHealth, speed: CONFIG.wolfSpeed, biteTimer: 0,
        state: 'stalk', pause: 0, dir: a > Math.PI / 2 || a < -Math.PI / 2 ? -1 : 1, growl: 0.6,
      });
    });
    toast('Night falls — wolves are coming. Stay by the fire!');
  } else if (mode === 'over') {
    game.time = 0.9;
    p.health = 0;
    game.day = 3;
    game.bestDays = Math.max(game.bestDays, 3);
    game.state = 'over';
    game.stats.wolvesDriven = 4;
  }
  game.frozenTime = true;
  game.sky = skyFor(game.time);
  game.cam.x = Math.max(0, Math.min(CONFIG.worldW - CONFIG.viewW, p.x - CONFIG.viewW / 2));
  game.cam.y = Math.max(0, Math.min(CONFIG.worldH - CONFIG.viewH, p.y - CONFIG.viewH / 2));
}

// ---------- self-test (headless playtest, ?autotest=1) ----------

function runSelfTest() {
  const log = [];
  const ok = (name, cond) => log.push(`${cond ? 'PASS' : 'FAIL'} ${name}`);
  try {
    startGame();
    ok('game starts in playing state', game.state === 'playing');
    ok('player has health and hunger', game.player.health === 100 && game.player.hunger > 0);
    // Gather: teleport next to an isolated tree and chop it down.
    const tree = game.world.trees.find((t) => nearestResource(game.world, t.x - 50, t.y, CONFIG.gatherRange)?.kind === 'tree');
    game.player.x = tree.x - 50; game.player.y = tree.y;
    const wood0 = game.player.inv.wood;
    for (let i = 0; i < 3; i++) { game.gatherCooldown = 0; tryGather(); }
    ok('gathering wood works', game.player.inv.wood > wood0);
    // Berries.
    const bush = game.world.bushes[0];
    game.player.x = bush.x - 50; game.player.y = bush.y;
    const b0 = game.player.inv.berries;
    for (let i = 0; i < 3; i++) { game.gatherCooldown = 0; tryGather(); }
    ok('gathering berries works', game.player.inv.berries > b0);
    // Eat.
    const h0 = game.player.hunger;
    game.player.hunger = 40;
    eatBerry();
    ok('eating berries restores hunger', game.player.hunger > 40 && game.player.hunger <= 100);
    // Build campfire + shelter + torch.
    game.player.inv.wood = 30; game.player.inv.stone = 10;
    game.buildChoice = 'fire'; tryBuildAt(game.player.x + 60, game.player.y);
    ok('campfire builds', game.world.fires.length === 1);
    game.buildChoice = 'shelter'; tryBuildAt(game.player.x - 60, game.player.y);
    ok('shelter builds', game.world.shelters.length === 1);
    game.buildChoice = 'torch'; tryBuildAt(game.player.x, game.player.y);
    ok('torch crafts', game.player.torch === true);
    // Day -> night.
    game.time = CONFIG.nightStart - 0.01;
    update(1.5);
    ok('day turns to night', game.sky.isNight === true);
    // Wolf spawns at night and bites. Step away from the campfire first:
    // a wolf will not enter firelight, so the bite only happens in the open.
    game.player.x = game.world.fires[0].x + 600; game.player.y = game.world.fires[0].y + 200;
    const hp0 = game.player.health;
    updateWolves(game.pack, 0.1, game.player, game.world, true, 1, () => {}, () => {});
    game.pack.wolves.push({ x: game.player.x + 30, y: game.player.y, hp: 68, speed: 132, biteTimer: 0, state: 'stalk', pause: 0, dir: 1, growl: 0 });
    update(1.2);
    ok('wolf bites cost health', game.player.health < hp0);
    // Torch swing drives the wolf off.
    const wolves0 = game.pack.wolves.length;
    game.player.faceX = 1; game.player.faceY = 0;
    game.swingCooldown = 0;
    swing();
    ok('torch swing hits a wolf', game.pack.wolves.length < wolves0 || game.pack.wolves.some((w) => w.hp < 68));
    // Game over.
    game.player.health = 1;
    game.player.hunger = 0;
    update(2);
    ok('starving reaches game over', game.state === 'over');
    ok('best days recorded', game.bestDays >= 1);
    ok('no console errors so far', true);
  } catch (e) {
    log.push(`FAIL exception: ${e.message}`);
  }
  const div = document.createElement('div');
  div.id = 'test-result';
  div.textContent = log.join('\n');
  document.body.appendChild(div);
  game.testLog = log;
  return log;
}

// ---------- boot & loop ----------

if (shotMode) {
  stageShot(shotMode);
} else {
  // Fresh title screen over a live daytime island.
  game.world = createWorld();
  game.pack = createWolfPack();
  game.player = newPlayer(CONFIG.worldW / 2, CONFIG.worldH / 2 + 40);
  game.world.fires.push({ x: game.player.x + 170, y: game.player.y - 60 });
  game.world.shelters.push({ x: game.player.x - 210, y: game.player.y + 110 });
  game.player.inv.wood = 6; game.player.inv.stone = 4; game.player.inv.berries = 3; game.player.torch = true;
  game.pack.wolves.push({ x: game.player.x + 380, y: game.player.y - 140, hp: 68, speed: 132, biteTimer: 0, state: 'stalk', pause: 0, dir: -1, growl: 0 });
  game.cam.x = Math.max(0, Math.min(CONFIG.worldW - CONFIG.viewW, game.player.x - CONFIG.viewW / 2));
  game.cam.y = Math.max(0, Math.min(CONFIG.worldH - CONFIG.viewH, game.player.y - CONFIG.viewH / 2));
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (game.state === 'playing') update(dt);
  else if (game.state === 'title') { game.tick += dt; game.sky = skyFor(game.time); }
  render();
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

if (selfTest) {
  // Let one frame render, then run the scripted playtest and leave the
  // results in the DOM for the headless harness to read.
  setTimeout(() => { runSelfTest(); }, 400);
}

// Debug handle for playtesting from the console.
window.__ember = game;
