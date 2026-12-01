// Ember Isle — minimap. A live map of the isle in the corner of the screen: the
// island, the pond, your camp, and every wolf hunting you, all as dots. One
// file, one job: turn world positions into map pixels and draw the legend.
import { CONFIG } from './config.js';

const MAP_W = 150;
const MAP_H = 108;

/** World -> minimap pixel, keeping the island's ellipse inside the panel. */
export function worldToMap(x, y) {
  return {
    x: ((x / CONFIG.worldW) * (MAP_W - 16)) + 8,
    y: ((y / CONFIG.worldH) * (MAP_H - 16)) + 8,
  };
}

/** The minimap panel: island, pond, camp, player and wolves. */
export function drawMinimap(ctx, game) {
  const x0 = CONFIG.viewW - MAP_W - 12;
  const y0 = CONFIG.viewH - MAP_H - 12;
  ctx.fillStyle = 'rgba(10,16,10,0.66)';
  ctx.beginPath(); ctx.roundRect(x0, y0, MAP_W, MAP_H, 10); ctx.fill();
  ctx.save();
  ctx.translate(x0, y0);
  // Ocean, then the island's sand and grass, shrunk to fit.
  ctx.fillStyle = '#1d5c96';
  ctx.beginPath(); ctx.roundRect(6, 6, MAP_W - 12, MAP_H - 12, 8); ctx.fill();
  ctx.fillStyle = '#6faf4e';
  ctx.beginPath(); ctx.ellipse(MAP_W / 2, MAP_H / 2, (MAP_W - 16) / 2, (MAP_H - 16) / 2, 0, 0, Math.PI * 2); ctx.fill();
  // The pond.
  if (game.world.pond) {
    const pond = worldToMap(game.world.pond.x, game.world.pond.y);
    ctx.fillStyle = '#4fa8dd';
    ctx.beginPath(); ctx.arc(pond.x, pond.y, 5, 0, Math.PI * 2); ctx.fill();
  }
  const dot = (wx, wy, color, r = 3) => {
    const p = worldToMap(wx, wy);
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
  };
  // Camp: fires burn orange, shelters green, the workbench brown.
  for (const f of game.world.fires) dot(f.x, f.y, '#ffb347', 3.5);
  for (const s of game.world.shelters) dot(s.x, s.y, '#8fe388', 3);
  for (const w of game.world.workbenches) dot(w.x, w.y, '#c9a25e', 3);
  for (const s of game.world.signals) dot(s.x, s.y, s.lit ? '#ffd23d' : '#ffe9a8', s.lit ? 5 : 3);
  // Herbs grow light green, dropped pelts brown, dropped venison red.
  for (const h of game.world.herbs || []) if (h.hp > 0) dot(h.x, h.y, '#8fe388', 2);
  for (const pelt of game.world.pelts || []) dot(pelt.x, pelt.y, '#c9a25e', 2.5);
  for (const meat of game.world.meats || []) dot(meat.x, meat.y, '#ff9a7a', 2.5);
  for (const pork of game.world.porks || []) dot(pork.x, pork.y, '#ffb0c8', 2.5);
  // Deer graze in tan — prey worth hunting, if you can corner one.
  for (const d of game.wildlife?.deer || []) dot(d.x, d.y, '#d8b988', 2.5);
  // Boars root in dark plum — prey that charges back, so the dot warns you.
  for (const b of game.wildlife?.boars || []) dot(b.x, b.y, '#a34d68', 3);
  // Crabs scuttle the beach in red-orange — a chase worth taking.
  for (const c of game.wildlife?.crabs || []) dot(c.x, c.y, '#ff7b4d', 2);
  // A washed-up crate glints white on the sand — the dawn's errand.
  if (game.events && game.events.crate) dot(game.events.crate.x, game.events.crate.y, '#ffffff', 3.5);
  // A message in a bottle glints pale blue beside it — the treasure hunt.
  if (game.events && game.events.bottle) dot(game.events.bottle.x, game.events.bottle.y, '#bfefff', 3);
  // And where the bottle's map says dig: a gold X, drawn as an X, not a dot.
  if (game.events && game.events.treasure) {
    const tp = worldToMap(game.events.treasure.x, game.events.treasure.y);
    ctx.strokeStyle = '#ffd23d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tp.x - 4, tp.y - 4); ctx.lineTo(tp.x + 4, tp.y + 4);
    ctx.moveTo(tp.x + 4, tp.y - 4); ctx.lineTo(tp.x - 4, tp.y + 4);
    ctx.stroke();
  }
  // Your garden grows in pale green — sprouts you planted yourself.
  for (const s of game.world.sprouts || []) dot(s.x, s.y, '#b8f28a', 2);
  // Hens scratch the grass in white — and their eggs wait in cream.
  for (const h of game.hens?.hens || []) dot(h.x, h.y, '#ffffff', 2);
  for (const e of game.hens?.eggs || []) dot(e.x, e.y, '#ffe9a8', 2);
  // The hive tree stands in honey gold — brighter while the comb is heavy.
  if (game.hive) dot(game.hive.x, game.hive.y, game.hive.honey > 0 ? '#ffcf4d' : '#a08c5a', 3);
  // The mushroom ring glows cap-red in the south grass — brighter with caps up.
  if (game.shrooms) dot(game.shrooms.x, game.shrooms.y, game.shrooms.spots.some((s) => s.ready) ? '#ff7a6b' : '#a05a4a', 2.5);
  // The hot spring steams in warm teal in the east grass.
  if (game.spring) dot(game.spring.x, game.spring.y, '#7ef0d4', 3);
  // The standing stones wait in moon silver on the north hill — lit at night.
  if (game.stones) dot(game.stones.x, game.stones.y, game.sky && game.sky.isNight ? '#cfe2ff' : '#9aa4ae', 3);
  // Palms ring the beach in deep green — and their coconuts with them.
  for (const p of game.world.palms || []) dot(p.x, p.y, '#2f8a3c', 2);
  // A set fish trap waits in pond blue — working while you are elsewhere.
  for (const t of game.world.traps || []) dot(t.x, t.y, '#7ec8f2', 2.5);
  // The tide's small treasures comb the sand: starfish orange, shells pink.
  for (const s of game.beach?.starfish || []) dot(s.x, s.y, '#ff9a3c', 2);
  for (const s of game.beach?.shells || []) dot(s.x, s.y, '#f2c8e0', 2);
  // The dog, in warm amber — a stray to find, or a friend at your heel.
  if (game.dog) dot(game.dog.x, game.dog.y, game.dog.tamed ? '#ffb347' : '#e8c890', 3);
  // Wolves hunt in red — an alpha is a bigger red dot.
  for (const w of game.pack.wolves) dot(w.x, w.y, '#ff5a3c', w.alpha ? 5 : 3);
  // You, in the middle of it all: a white dot with a ring.
  const you = worldToMap(game.player.x, game.player.y);
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(you.x, you.y, 4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(you.x, you.y, 6.5, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  // Legend, one line under the map.
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MAP · ● you  ● wolf  ● fire', x0 + MAP_W / 2, y0 + MAP_H - 4);
}
