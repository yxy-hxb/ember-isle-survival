// Ember Isle — effects. Everything that makes a hit feel like a hit: the screen
// shake when a wolf bites, the red flash of getting hurt, and damage numbers
// that rise off the wound. One file, one job: transient feedback, no game state.
import { CONFIG } from './config.js';

export function createEffects() {
  return { shake: 0, hurtFlash: 0, numbers: [] };
}

/** Jolt the camera. `power` 0..1, decays every frame. */
export function shakeScreen(fx, power) {
  fx.shake = Math.max(fx.shake, power);
}

/** The red flash that washes the screen the instant you are hurt. */
export function flashHurt(fx) {
  fx.hurtFlash = 0.55;
}

/** A damage number that rises off a world position and fades. */
export function addDamageNumber(fx, x, y, text, color = '#ff6a5a') {
  fx.numbers.push({ x, y, text, color, life: 1.0, maxLife: 1.0 });
  if (fx.numbers.length > 12) fx.numbers.shift();
}

/** Tick the shake, the flash and the rising numbers. */
export function updateEffects(fx, dt) {
  fx.shake = Math.max(0, fx.shake - dt * 2.2);
  fx.hurtFlash = Math.max(0, fx.hurtFlash - dt * 1.4);
  for (const n of fx.numbers) { n.y -= 42 * dt; n.life -= dt; }
  fx.numbers = fx.numbers.filter((n) => n.life > 0);
}

/** How far the camera is jolted this frame, in pixels. */
export function shakeOffset(fx) {
  if (fx.shake <= 0) return { x: 0, y: 0 };
  return {
    x: (Math.random() - 0.5) * fx.shake * 22,
    y: (Math.random() - 0.5) * fx.shake * 22,
  };
}

/** Draw the hurt flash (screen space: call after the camera transform is off). */
export function drawHurtFlash(ctx, fx) {
  if (fx.hurtFlash <= 0) return;
  ctx.fillStyle = `rgba(226,59,78,${fx.hurtFlash * 0.45})`;
  ctx.fillRect(0, 0, CONFIG.viewW, CONFIG.viewH);
}

/** Draw every rising damage number (world space: call inside the camera transform). */
export function drawDamageNumbers(ctx, fx, cam) {
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const n of fx.numbers) {
    ctx.globalAlpha = Math.max(0, n.life / n.maxLife);
    ctx.fillStyle = '#000';
    ctx.fillText(n.text, n.x - cam.x + 1, n.y - cam.y + 1);
    ctx.fillStyle = n.color;
    ctx.fillText(n.text, n.x - cam.x, n.y - cam.y);
  }
  ctx.globalAlpha = 1;
}
