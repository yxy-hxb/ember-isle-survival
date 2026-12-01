// Ember Isle — weather. The isle is not always sunny: rain squalls roll in from
// the second day, dim the light, shrink the fire's glow — and water the berry
// bushes, so rain is a risk and a gift at once. One file, one job: when it
// rains, what rain does, and how it looks.
import { CONFIG } from './config.js';

export function createWeather() {
  return { raining: false, rainTimer: 0, nextSquallIn: 26, drops: [] };
}

/** Roll the weather forward. Returns 'rain-start' / 'rain-end' on change. */
export function updateWeather(weather, dt, day, world) {
  if (!weather.raining) {
    weather.nextSquallIn -= dt;
    if (day >= 2 && weather.nextSquallIn <= 0) {
      weather.raining = true;
      weather.rainTimer = 22 + Math.random() * 10;
      // Rain waters the bushes: every bush regrows a berry — and every herb
      // plant grows back, so a squall restocks the medicine too.
      for (const b of world.bushes) b.berries = Math.min(5, b.berries + 1);
      for (const h of world.herbs || []) h.hp = 1;
      return 'rain-start';
    }
    return null;
  }
  weather.rainTimer -= dt;
  // Keep a field of falling drops alive while it rains.
  while (weather.drops.length < 90) {
    weather.drops.push({
      x: Math.random() * CONFIG.viewW, y: -20 - Math.random() * 60,
      speed: 520 + Math.random() * 220, slant: -90 - Math.random() * 40,
    });
  }
  for (const d of weather.drops) {
    d.y += d.speed * dt;
    d.x += d.slant * dt;
    if (d.y > CONFIG.viewH + 20) { d.y = -20; d.x = Math.random() * (CONFIG.viewW + 200); }
  }
  if (weather.rainTimer <= 0) {
    weather.raining = false;
    weather.drops = [];
    weather.nextSquallIn = 30 + Math.random() * 25;
    return 'rain-end';
  }
  return null;
}

/** How much the rain shrinks firelight (0 when dry, up to 0.25 in a squall). */
export function rainLightPenalty(weather) {
  return weather.raining ? 0.25 : 0;
}
