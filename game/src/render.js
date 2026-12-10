// All canvas drawing for Sunnybrook Acres: the yard, the field, the farmer, the HUD
// and the shop / calendar / help overlays. Everything is drawn with canvas shapes —
// no image files — in a warm, tended-farm palette.
import {
  CROPS, CROP_ORDER, DAYS_PER_SEASON, DAY_SECONDS, FIELD_COLS_MAX, FIELD_ROWS_MAX,
  SEASONS, SEASON_COLORS, TILE, TOOLS,
} from './config.js';
import {
  TILE_TILLED, dayOfSeason, growthStage, isFestivalDay, isMature, seasonName,
  sellPrice, tileAt, totalHarvestCount, totalSeedCount,
} from './state.js';
import { shopItems } from './farm.js';

export const VIEW_W = 1280;
export const VIEW_H = 800;
const FIELD_X = 60;
const FIELD_Y = 110;
const YARD_COLS = 21;
const YARD_ROWS = 9;

/** Yard (walkable) rectangle in pixels and every interactive rectangle on screen. */
export function layout(state) {
  const yard = { x: FIELD_X, y: FIELD_Y, w: YARD_COLS * TILE, h: YARD_ROWS * TILE };
  const hudButtons = [
    { id: 'shop', label: 'Shop (B)', x: 940, y: 14, w: 96, h: 36 },
    { id: 'calendar', label: 'Calendar (C)', x: 1044, y: 14, w: 118, h: 36 },
    { id: 'help', label: 'Help (H)', x: 1170, y: 14, w: 88, h: 36 },
  ];
  const sleep = { id: 'sleep', label: 'Sleep until morning', x: 1060, y: 640, w: 180, h: 44 };
  const shop = { id: 'shopPanel', x: 240, y: 90, w: 800, h: 620 };
  const calendar = { id: 'calendarPanel', x: 340, y: 110, w: 600, h: 560 };
  const help = { id: 'helpPanel', x: 340, y: 110, w: 600, h: 560 };
  return {
    yard, field: { x: FIELD_X, y: FIELD_Y },
    house: { x: FIELD_X + 14 * TILE, y: FIELD_Y + 0 * TILE, w: 4 * TILE, h: 3 * TILE },
    coop: { x: FIELD_X + 13 * TILE, y: FIELD_Y + 4.5 * TILE, w: 4.5 * TILE, h: 2.5 * TILE },
    stall: { x: FIELD_X + 11 * TILE, y: FIELD_Y + 0 * TILE, w: 2.5 * TILE, h: 2 * TILE },
    well: { x: FIELD_X + 11 * TILE, y: FIELD_Y + 3 * TILE, w: 2 * TILE, h: 2 * TILE },
    hudButtons, sleep, shop, calendar, help,
    toolbelt: { x: 60, y: 700, w: 560, h: 76 },
    seeds: { x: 640, y: 700, w: 600, h: 76 },
  };
}

export function yardToPixel(lay, x, y) {
  return { x: lay.yard.x + x * TILE, y: lay.yard.y + y * TILE };
}

export function pixelToField(lay, state, px, py) {
  const c = Math.floor((px - lay.field.x) / TILE);
  const r = Math.floor((py - lay.field.y) / TILE);
  if (c < 0 || r < 0 || c >= state.cols || r >= state.rows) return null;
  return { col: c, row: r };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align, weight) {
  ctx.fillStyle = color;
  ctx.font = `${weight || '600'} ${size}px system-ui, -apple-system, 'Segoe UI', sans-serif`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function draw(ctx, state, input, lay, time) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  if (state.screen === 'title') {
    drawTitle(ctx, state, time);
    return;
  }
  drawSky(ctx, state);
  drawYard(ctx, state, lay, time);
  drawField(ctx, state, lay, input);
  drawHouse(ctx, state, lay);
  drawStall(ctx, state, lay);
  drawWell(ctx, state, lay);
  drawCoop(ctx, state, lay, time);
  drawFarmer(ctx, state, lay, time);
  drawHud(ctx, state, lay);
  drawToolbelt(ctx, state, lay);
  drawMessage(ctx, state);
  if (state.screen === 'shop') drawShop(ctx, state, lay);
  if (state.screen === 'calendar') drawCalendar(ctx, state, lay);
  if (state.screen === 'help') drawHelp(ctx, state, lay);
  if (state.screen === 'paused') {
    ctx.fillStyle = 'rgba(20, 26, 18, 0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    text(ctx, 'Paused', VIEW_W / 2, VIEW_H / 2 - 20, 44, '#fff', 'center', '800');
    text(ctx, 'Press P or Esc to keep farming', VIEW_W / 2, VIEW_H / 2 + 30, 20, '#ffe9b0', 'center');
  }
}

function drawSky(ctx, state) {
  const season = seasonName(state);
  const top = season === 'Winter' ? '#b8d4ea' : season === 'Autumn' ? '#f7d9a0' : '#aee2ff';
  const bottom = season === 'Winter' ? '#e8f1f8' : '#fff3d6';
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Sun or moon by time of day
  const frac = state.clock / DAY_SECONDS;
  const sx = 90 + frac * 1100;
  const sy = 60 + Math.sin(frac * Math.PI) * 30;
  ctx.fillStyle = frac > 0.85 ? '#f5d76e' : '#ffd94d';
  ctx.beginPath();
  ctx.arc(sx, sy, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 217, 77, 0.25)';
  ctx.beginPath();
  ctx.arc(sx, sy, 38, 0, Math.PI * 2);
  ctx.fill();
  if (state.weather === 'rain') {
    ctx.fillStyle = 'rgba(120, 140, 170, 0.25)';
    ctx.fillRect(0, 0, VIEW_W, 64);
    text(ctx, '🌧 Rain — the field waters itself today', VIEW_W / 2, 84, 16, '#3d5a80', 'center');
  }
}

function drawYard(ctx, state, lay, time) {
  const y = lay.yard;
  ctx.fillStyle = '#8bc34a';
  ctx.fillRect(y.x - 20, y.y - 20, y.w + 40, y.h + 40);
  // grass speckles
  ctx.fillStyle = 'rgba(0,0,0,0.05)';
  for (let i = 0; i < 90; i += 1) {
    const gx = y.x + ((i * 137) % y.w);
    const gy = y.y + ((i * 89) % y.h);
    ctx.fillRect(gx, gy, 5, 2);
  }
  // dirt path from house to field
  ctx.fillStyle = '#d9b380';
  ctx.fillRect(lay.field.x + 10 * TILE, lay.field.y - 4, TILE * 3.4, TILE * 0.9);
  ctx.fillRect(lay.field.x + 12.4 * TILE, lay.field.y - 4, TILE * 0.9, TILE * 3.4);
  // flowers along the fence
  const flowers = ['#ff6b9d', '#ffd93d', '#ffffff', '#c084fc'];
  for (let i = 0; i < 12; i += 1) {
    const fx = y.x + 8 + i * 96;
    const fy = y.y + y.h - 6;
    ctx.fillStyle = flowers[i % flowers.length];
    ctx.beginPath();
    ctx.arc(fx, fy, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  void time;
}

function drawField(ctx, state, lay, input) {
  for (let r = 0; r < state.rows; r += 1) {
    for (let c = 0; c < state.cols; c += 1) {
      const tile = state.tiles[r][c];
      const x = lay.field.x + c * TILE;
      const y = lay.field.y + r * TILE;
      if (tile.soil === TILE_TILLED) {
        ctx.fillStyle = tile.wet ? '#6b4423' : '#8a5a2e';
        ctx.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
        ctx.strokeStyle = 'rgba(0,0,0,0.25)';
        ctx.lineWidth = 2;
        for (let f = 0; f < 3; f += 1) {
          ctx.beginPath();
          ctx.moveTo(x + 6, y + 12 + f * 16);
          ctx.lineTo(x + TILE - 6, y + 12 + f * 16);
          ctx.stroke();
        }
        if (tile.wet) {
          ctx.fillStyle = 'rgba(120, 180, 255, 0.35)';
          ctx.fillRect(x + 4, y + TILE - 10, TILE - 8, 5);
        }
      } else {
        ctx.fillStyle = (c + r) % 2 === 0 ? '#7cb342' : '#84bd47';
        ctx.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
      }
      if (tile.crop) drawCrop(ctx, tile, x, y);
    }
  }
  // hover highlight on the tile under the mouse
  if (state.screen === 'play' && input) {
    const cell = pixelToField(lay, state, input.mouse.x, input.mouse.y);
    if (cell) {
      ctx.strokeStyle = '#fff8d6';
      ctx.lineWidth = 3;
      ctx.strokeRect(lay.field.x + cell.col * TILE + 1, lay.field.y + cell.row * TILE + 1, TILE - 2, TILE - 2);
    }
  }
}

function drawCrop(ctx, tile, x, y) {
  const crop = CROPS[tile.crop];
  const stage = growthStage(tile);
  const cx = x + TILE / 2;
  const mature = isMature(tile);
  if (stage === 0) {
    ctx.strokeStyle = '#4e9a3d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 6, y + TILE - 10);
    ctx.quadraticCurveTo(cx - 10, y + TILE - 26, cx - 4, y + TILE - 30);
    ctx.moveTo(cx + 6, y + TILE - 10);
    ctx.quadraticCurveTo(cx + 10, y + TILE - 26, cx + 4, y + TILE - 30);
    ctx.stroke();
    return;
  }
  if (stage === 1) {
    ctx.strokeStyle = '#3f8f33';
    ctx.lineWidth = 4;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(cx + i * 8, y + TILE - 8);
      ctx.quadraticCurveTo(cx + i * 12, y + TILE - 30, cx + i * 6, y + TILE - 36);
      ctx.stroke();
    }
    return;
  }
  // stage 2: leafy bush; stage 3: mature, crop-coloured
  ctx.fillStyle = stage === 2 ? '#2f7d28' : '#2e7d26';
  ctx.beginPath();
  ctx.arc(cx - 10, y + TILE - 18, 12, 0, Math.PI * 2);
  ctx.arc(cx + 10, y + TILE - 18, 12, 0, Math.PI * 2);
  ctx.arc(cx, y + TILE - 28, 13, 0, Math.PI * 2);
  ctx.fill();
  if (tile.crop === 'wheat') {
    ctx.strokeStyle = mature ? '#f2d060' : '#c9a227';
    ctx.lineWidth = 3;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(cx + i * 10, y + TILE - 8);
      ctx.lineTo(cx + i * 10, y + TILE - (mature ? 44 : 32));
      ctx.stroke();
      ctx.fillStyle = mature ? '#f2d060' : '#c9a227';
      ctx.beginPath();
      ctx.ellipse(cx + i * 10, y + TILE - (mature ? 44 : 32), 4, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  if (tile.crop === 'carrot' && mature) {
    ctx.fillStyle = '#ff9d5c';
    ctx.beginPath();
    ctx.moveTo(cx - 5, y + TILE - 22);
    ctx.lineTo(cx + 5, y + TILE - 22);
    ctx.lineTo(cx, y + TILE - 8);
    ctx.closePath();
    ctx.fill();
    return;
  }
  if (mature) {
    const color = crop.colors[2];
    const spots = tile.crop === 'pumpkin'
      ? [[0, -16, 13], [-12, -8, 9], [12, -8, 9]]
      : [[-9, -24, 6], [8, -28, 6], [0, -14, 6]];
    ctx.fillStyle = color;
    for (const [dx, dy, r] of spots) {
      ctx.beginPath();
      ctx.arc(cx + dx, y + TILE + dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (tile.crop === 'pumpkin') {
      ctx.strokeStyle = '#8a5a2e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, y + TILE - 28);
      ctx.lineTo(cx, y + TILE - 36);
      ctx.stroke();
    }
  }
}

function drawHouse(ctx, state, lay) {
  const h = lay.house;
  ctx.fillStyle = '#f5e6c8';
  ctx.fillRect(h.x, h.y + 40, h.w, h.h - 40);
  ctx.fillStyle = '#c0392b';
  ctx.beginPath();
  ctx.moveTo(h.x - 10, h.y + 46);
  ctx.lineTo(h.x + h.w / 2, h.y - 6);
  ctx.lineTo(h.x + h.w + 10, h.y + 46);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7b4b2a';
  ctx.fillRect(h.x + h.w / 2 - 16, h.y + h.h - 52, 32, 52);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(h.x + 18, h.y + 60, 34, 30);
  ctx.fillRect(h.x + h.w - 52, h.y + 60, 34, 30);
  ctx.fillStyle = '#8a5a2e';
  ctx.fillRect(h.x + h.w - 44, h.y + 8, 18, 34);
  text(ctx, '🏠 Home — press Enter to sleep', h.x + h.w / 2, h.y + h.h + 16, 13, '#5b4636', 'center');
  void state;
}

function drawStall(ctx, state, lay) {
  const s = lay.stall;
  ctx.fillStyle = '#a0522d';
  ctx.fillRect(s.x, s.y + 60, s.w, 14);
  ctx.fillStyle = '#f7e7c3';
  ctx.fillRect(s.x + 8, s.y + 74, s.w - 16, 30);
  ctx.fillStyle = '#e74c3c';
  ctx.beginPath();
  ctx.moveTo(s.x - 6, s.y + 62);
  ctx.lineTo(s.x + s.w / 2, s.y + 20);
  ctx.lineTo(s.x + s.w + 6, s.y + 62);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ff9d5c';
  ctx.beginPath();
  ctx.arc(s.x + 30, s.y + 66, 7, 0, Math.PI * 2);
  ctx.arc(s.x + 60, s.y + 66, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e74c3c';
  ctx.beginPath();
  ctx.arc(s.x + 90, s.y + 66, 7, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, '🛒 Market — press B', s.x + s.w / 2, s.y + s.h + 16, 13, '#5b4636', 'center');
  void state;
}

function drawWell(ctx, state, lay) {
  const w = lay.well;
  ctx.fillStyle = '#9c9c9c';
  ctx.fillRect(w.x + 20, w.y + 40, w.w - 40, 50);
  ctx.fillStyle = '#5b4636';
  ctx.fillRect(w.x + 14, w.y + 10, 10, 44);
  ctx.fillRect(w.x + w.w - 24, w.y + 10, 10, 44);
  ctx.fillStyle = '#c0392b';
  ctx.beginPath();
  ctx.moveTo(w.x, w.y + 16);
  ctx.lineTo(w.x + w.w / 2, w.y - 12);
  ctx.lineTo(w.x + w.w, w.y + 16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3d7ab8';
  ctx.fillRect(w.x + 30, w.y + 48, w.w - 60, 18);
  void state;
}

function drawCoop(ctx, state, lay, time) {
  const c = lay.coop;
  ctx.fillStyle = '#d9b380';
  ctx.fillRect(c.x, c.y, c.w, c.h);
  ctx.strokeStyle = '#8a5a2e';
  ctx.lineWidth = 3;
  ctx.strokeRect(c.x, c.y, c.w, c.h);
  ctx.fillStyle = '#a0522d';
  ctx.fillRect(c.x + 10, c.y + 10, 60, 44);
  ctx.beginPath();
  ctx.moveTo(c.x + 4, c.y + 12);
  ctx.lineTo(c.x + 40, c.y - 8);
  ctx.lineTo(c.x + 76, c.y + 12);
  ctx.closePath();
  ctx.fillStyle = '#c0392b';
  ctx.fill();
  for (let i = 0; i < state.chickens.length; i += 1) {
    const ch = state.chickens[i];
    const bob = Math.sin(time * 2 + ch.phase) * 2;
    const hx = c.x + 90 + ch.x * 40 + Math.sin(time * 0.7 + ch.phase) * 12;
    const hy = c.y + c.h - 34 + ch.y * 20 + bob;
    ctx.fillStyle = '#fff8ec';
    ctx.beginPath();
    ctx.ellipse(hx, hy, 14, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(hx + 10, hy - 10, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e74c3c';
    ctx.beginPath();
    ctx.arc(hx + 10, hy - 18, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f39c12';
    ctx.beginPath();
    ctx.moveTo(hx + 17, hy - 10);
    ctx.lineTo(hx + 23, hy - 7);
    ctx.lineTo(hx + 17, hy - 5);
    ctx.closePath();
    ctx.fill();
  }
  text(ctx, `🐔 Coop (${state.chickens.length}/4)`, c.x + c.w / 2, c.y + c.h + 16, 13, '#5b4636', 'center');
  if (state.upgrades.sprinkler) {
    text(ctx, '💦 Sprinkler installed', c.x + c.w / 2, c.y - 14, 13, '#2e6fb0', 'center');
  }
}

function drawFarmer(ctx, state, lay, time) {
  const p = yardToPixel(lay, state.player.x, state.player.y);
  const bob = state.player.moving ? Math.sin(time * 14) * 3 : Math.sin(time * 2) * 1;
  const swing = state.player.swing > 0 ? Math.sin((0.28 - state.player.swing) / 0.28 * Math.PI) * 26 : 0;
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 16, 18, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // legs
  ctx.strokeStyle = '#3b5a9e';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(p.x - 5, p.y - 2);
  ctx.lineTo(p.x - 7, p.y + 14 + bob);
  ctx.moveTo(p.x + 5, p.y - 2);
  ctx.lineTo(p.x + 7, p.y + 14 - bob);
  ctx.stroke();
  // body: blue overalls
  ctx.fillStyle = '#3b6fd4';
  roundRect(ctx, p.x - 12, p.y - 22, 24, 22, 6);
  ctx.fill();
  ctx.fillStyle = '#e74c3c';
  ctx.fillRect(p.x - 12, p.y - 22, 24, 6);
  // head + straw hat
  ctx.fillStyle = '#ffdbac';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 30, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y - 38, 18, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(p.x - 9, p.y - 48, 18, 10);
  // tool in hand
  const tool = state.player.swingTool || state.tool;
  const tx = p.x + state.player.dir * 16;
  const ty = p.y - 12 - swing;
  ctx.strokeStyle = '#8a5a2e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(p.x + state.player.dir * 8, p.y - 8);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.fillStyle = tool === 'water' ? '#4aa3df' : tool === 'sickle' ? '#c0c0c0' : tool === 'seeds' ? '#e67e22' : '#7a7a7a';
  ctx.beginPath();
  if (tool === 'water') {
    ctx.arc(tx, ty - 4, 8, 0, Math.PI * 2);
  } else if (tool === 'sickle') {
    ctx.arc(tx, ty - 4, 9, Math.PI, Math.PI * 2);
  } else if (tool === 'seeds') {
    ctx.arc(tx, ty - 4, 7, 0, Math.PI * 2);
  } else {
    ctx.fillRect(tx - 8, ty - 8, 16, 5);
    ctx.fill();
    return;
  }
  ctx.fill();
  if (state.upgrades.scarecrow && state.scarecrowAt) {
    const sx = lay.field.x + state.scarecrowAt[0] * TILE + TILE / 2;
    const sy = lay.field.y + state.scarecrowAt[1] * TILE + TILE / 2;
    ctx.strokeStyle = '#8a5a2e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(sx, sy + 20);
    ctx.lineTo(sx, sy - 26);
    ctx.moveTo(sx - 16, sy - 8);
    ctx.lineTo(sx + 16, sy - 8);
    ctx.stroke();
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath();
    ctx.arc(sx, sy - 30, 8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHud(ctx, state, lay) {
  ctx.fillStyle = 'rgba(255, 251, 235, 0.94)';
  ctx.fillRect(0, 0, VIEW_W, 64);
  ctx.fillStyle = '#e8c87a';
  ctx.fillRect(0, 64, VIEW_W, 4);
  text(ctx, '🌻 Sunnybrook Acres', 20, 33, 22, '#5b4636', 'left', '800');
  const season = seasonName(state);
  const seasonColor = SEASON_COLORS[SEASONS.indexOf(season)];
  ctx.fillStyle = seasonColor;
  roundRect(ctx, 290, 16, 230, 32, 16);
  ctx.fill();
  text(ctx, `${season} · Day ${dayOfSeason(state)} (Year Day ${state.day})`, 405, 33, 15, '#fff', 'center', '700');
  const weatherIcon = state.weather === 'rain' ? '🌧' : state.weather === 'cloudy' ? '☁️' : '☀️';
  if (isFestivalDay(state)) text(ctx, '🎉 Festival — 2× prices!', 540, 33, 14, '#c0392b', 'left', '800');
  else text(ctx, `${weatherIcon} ${state.weather}`, 540, 33, 15, '#5b4636', 'left', '700');
  // time-of-day bar
  ctx.fillStyle = '#d8c9a3';
  roundRect(ctx, 760, 48, 140, 8, 4);
  ctx.fill();
  ctx.fillStyle = '#f2a541';
  roundRect(ctx, 760, 48, 140 * (state.clock / DAY_SECONDS), 8, 4);
  ctx.fill();
  text(ctx, 'day', 908, 52, 12, '#8a6d1f', 'left');
  text(ctx, `💰 ${state.gold}g`, 760, 26, 18, '#8a6d1f', 'left', '800');
  for (const b of lay.hudButtons) {
    if (b.hidden) continue;
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#c9a86a';
    ctx.lineWidth = 2;
    roundRect(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.fill();
    ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, 15, '#5b4636', 'center', '700');
  }
}

function drawToolbelt(ctx, state, lay) {
  const tb = lay.toolbelt;
  ctx.fillStyle = 'rgba(255, 251, 235, 0.94)';
  roundRect(ctx, tb.x, tb.y, tb.w, tb.h, 12);
  ctx.fill();
  ctx.strokeStyle = '#c9a86a';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'Tools — click a tile to use it', tb.x + 14, tb.y + 16, 13, '#8a6d1f', 'left', '700');
  TOOLS.forEach((tool, i) => {
    const x = tb.x + 14 + i * 128;
    const y = tb.y + 28;
    const selected = state.tool === tool.id;
    ctx.fillStyle = selected ? '#ffe9a8' : '#fff';
    ctx.strokeStyle = selected ? '#e8a13c' : '#c9a86a';
    ctx.lineWidth = selected ? 3 : 2;
    roundRect(ctx, x, y, 118, 36, 8);
    ctx.fill();
    ctx.stroke();
    const icon = tool.id === 'hoe' ? '⛏' : tool.id === 'seeds' ? '🌱' : tool.id === 'water' ? '💧' : '🌾';
    text(ctx, `${icon} ${tool.key} ${tool.name}`, x + 59, y + 19, 14, '#5b4636', 'center', '700');
  });
  const sb = lay.seeds;
  ctx.fillStyle = 'rgba(255, 251, 235, 0.94)';
  roundRect(ctx, sb.x, sb.y, sb.w, sb.h, 12);
  ctx.fill();
  ctx.strokeStyle = '#c9a86a';
  ctx.stroke();
  text(ctx, 'Seed pouch — press Q to change seed', sb.x + 14, sb.y + 16, 13, '#8a6d1f', 'left', '700');
  CROP_ORDER.forEach((id, i) => {
    const x = sb.x + 14 + i * 114;
    const y = sb.y + 28;
    const selected = state.seedPick === id;
    ctx.fillStyle = selected ? '#ffe9a8' : '#fff';
    ctx.strokeStyle = selected ? '#e8a13c' : '#c9a86a';
    ctx.lineWidth = selected ? 3 : 2;
    roundRect(ctx, x, y, 104, 36, 8);
    ctx.fill();
    ctx.stroke();
    const dot = CROPS[id].colors[2];
    ctx.fillStyle = dot;
    ctx.beginPath();
    ctx.arc(x + 14, y + 18, 7, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, `${CROPS[id].name} ×${state.seeds[id]}`, x + 58, y + 19, 12, '#5b4636', 'center', '700');
  });
  // sleep button
  const sl = lay.sleep;
  ctx.fillStyle = '#5b7fa6';
  roundRect(ctx, sl.x, sl.y, sl.w, sl.h, 10);
  ctx.fill();
  text(ctx, '🌙 ' + sl.label, sl.x + sl.w / 2, sl.y + sl.h / 2 + 1, 15, '#fff', 'center', '700');
  // inventory strip: harvest basket
  text(ctx, '🧺 Basket:', 60, 676, 14, '#5b4636', 'left', '700');
  let bx = 150;
  for (const id of [...CROP_ORDER, 'egg']) {
    const n = state.harvest[id] || 0;
    if (n === 0) continue;
    const name = id === 'egg' ? 'Egg' : CROPS[id].name;
    const label = `${name} ×${n} (${sellPrice(state, id)}g)`;
    text(ctx, label, bx, 676, 14, '#5b4636', 'left');
    bx += ctx.measureText(label).width + 26;
  }
  if (totalHarvestCount(state) === 0) text(ctx, 'empty — harvest ripe crops with the sickle', 150, 676, 14, '#9a8a6a', 'left');
}

function drawMessage(ctx, state) {
  if (!state.message) return;
  const age = state.clock - state.messageAt;
  if (age > 6 && state.screen === 'play') return;
  ctx.fillStyle = 'rgba(40, 32, 20, 0.85)';
  const w = Math.min(900, 20 + state.message.length * 8);
  roundRect(ctx, VIEW_W / 2 - w / 2, 616, w, 34, 17);
  ctx.fill();
  text(ctx, state.message, VIEW_W / 2, 634, 15, '#ffe9b0', 'center');
}

function drawShop(ctx, state, lay) {
  const p = lay.shop;
  ctx.fillStyle = 'rgba(20, 26, 18, 0.5)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#fff8e7';
  roundRect(ctx, p.x, p.y, p.w, p.h, 16);
  ctx.fill();
  ctx.strokeStyle = '#c9a86a';
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, '🛒 Market — Sunnybrook General Store', p.x + 30, p.y + 34, 24, '#5b4636', 'left', '800');
  text(ctx, `Your gold: ${state.gold}g`, p.x + p.w - 30, p.y + 34, 18, '#8a6d1f', 'right', '800');
  text(ctx, isFestivalDay(state) ? '🎉 Festival today — everything you sell is worth DOUBLE!' : 'Sell your basket with the button below. Seeds grow faster in their favourite season.', p.x + 30, p.y + 64, 14, '#8a6d1f', 'left');
  const items = shopItems();
  items.forEach((item, i) => {
    const y = p.y + 84 + i * 44;
    const owned = item.kind === 'upgrade' && state.upgrades[item.id];
    const name = item.kind === 'seed' ? `${CROPS[item.id].name} seeds` : item.name;
    const desc = item.kind === 'seed'
      ? `Grows in ${CROPS[item.id].days} days · sells for ${CROPS[item.id].sell}g · loves ${CROPS[item.id].season}${CROPS[item.id].regrow ? ' · regrows!' : ''}`
      : item.desc;
    ctx.fillStyle = i % 2 === 0 ? '#fdf3d8' : '#fff8e7';
    ctx.fillRect(p.x + 16, y, p.w - 32, 40);
    text(ctx, name, p.x + 30, y + 20, 16, '#5b4636', 'left', '700');
    text(ctx, desc, p.x + 280, y + 20, 13, '#8a6d1f', 'left');
    ctx.fillStyle = owned ? '#9a9a9a' : '#5b7fa6';
    roundRect(ctx, p.x + p.w - 130, y + 5, 110, 30, 8);
    ctx.fill();
    text(ctx, owned ? 'Owned ✓' : `Buy ${item.price}g`, p.x + p.w - 75, y + 21, 14, '#fff', 'center', '700');
  });
  const sellY = p.y + p.h - 64;
  ctx.fillStyle = '#2e7d32';
  roundRect(ctx, p.x + 30, sellY, 300, 44, 10);
  ctx.fill();
  text(ctx, `💰 Sell all harvest (${totalHarvestCount(state)} items)`, p.x + 180, sellY + 23, 16, '#fff', 'center', '700');
  text(ctx, 'Click an item to buy · B or Esc to close', p.x + p.w - 30, sellY + 23, 14, '#8a6d1f', 'right');
}

function drawCalendar(ctx, state, lay) {
  const p = lay.calendar;
  ctx.fillStyle = 'rgba(20, 26, 18, 0.5)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#fff8e7';
  roundRect(ctx, p.x, p.y, p.w, p.h, 16);
  ctx.fill();
  ctx.strokeStyle = '#c9a86a';
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, '📅 Farm Calendar', p.x + 30, p.y + 34, 24, '#5b4636', 'left', '800');
  text(ctx, 'Each season lasts 7 days. Winter is too cold to grow — plan ahead!', p.x + 30, p.y + 64, 14, '#8a6d1f', 'left');
  SEASONS.forEach((season, si) => {
    const y = p.y + 92 + si * 100;
    ctx.fillStyle = SEASON_COLORS[si];
    roundRect(ctx, p.x + 30, y, 90, 80, 10);
    ctx.fill();
    text(ctx, season, p.x + 75, y + 40, 16, '#fff', 'center', '800');
    for (let d = 1; d <= DAYS_PER_SEASON; d += 1) {
      const x = p.x + 140 + (d - 1) * 62;
      const isToday = seasonName(state) === season && dayOfSeason(state) === d;
      const isPast = si < state.seasonIndex || (si === state.seasonIndex && d < dayOfSeason(state));
      ctx.fillStyle = isToday ? '#ffe9a8' : isPast ? '#e8e0cc' : '#fff';
      ctx.strokeStyle = isToday ? '#e8a13c' : '#c9a86a';
      ctx.lineWidth = isToday ? 3 : 1;
      roundRect(ctx, x, y, 54, 80, 8);
      ctx.fill();
      ctx.stroke();
      text(ctx, `${d}`, x + 27, y + 22, 18, '#5b4636', 'center', '800');
      if (season === 'Autumn' && d === 7) text(ctx, '🎉 Fest', x + 27, y + 48, 11, '#c0392b', 'center', '700');
      if (season === 'Winter') text(ctx, '❄️', x + 27, y + 48, 14, '#5b8fd4', 'center');
      if (season === 'Spring' && d === 3) text(ctx, '🌧 Rain', x + 27, y + 48, 11, '#2e6fb0', 'center', '700');
      if (isToday) text(ctx, 'YOU', x + 27, y + 66, 11, '#8a6d1f', 'center', '800');
    }
  });
  text(ctx, 'C or Esc to close · Plan around the Harvest Festival (Autumn Day 7, double prices)', p.x + 30, p.y + p.h - 24, 14, '#8a6d1f', 'left');
}

function drawHelp(ctx, state, lay) {
  const p = lay.help;
  ctx.fillStyle = 'rgba(20, 26, 18, 0.5)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#fff8e7';
  roundRect(ctx, p.x, p.y, p.w, p.h, 16);
  ctx.fill();
  ctx.strokeStyle = '#c9a86a';
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, '🌻 How to play Sunnybrook Acres', p.x + 30, p.y + 34, 24, '#5b4636', 'left', '800');
  const lines = [
    ['Move', 'WASD or arrow keys — walk around the farm.'],
    ['Use a tool', 'Click a field tile, or press Space on the tile in front of you.'],
    ['Tools', '1 Hoe (till) · 2 Seeds (plant) · 3 Watering can · 4 Sickle (harvest).'],
    ['Seeds', 'Press Q to change the seed in your pouch.'],
    ['Grow', 'Watered crops grow overnight. Rain waters for free.'],
    ['Seasons', 'Each season lasts 7 days. Crops love their favourite season.'],
    ['Winter', 'Nothing grows in the frost — sell up and buy hens.'],
    ['Hens', 'Buy hens at the market: one egg a day, 10g each.'],
    ['Money', 'Sell your basket at the market (B). Spend it on seeds and upgrades.'],
    ['Sleep', 'Press Enter (or the Sleep button) to end the day.'],
    ['Goal', 'Grow the farm, earn gold, and enjoy the Harvest Festival!'],
  ];
  lines.forEach(([head, body], i) => {
    const y = p.y + 78 + i * 38;
    text(ctx, head, p.x + 30, y, 16, '#5b4636', 'left', '800');
    text(ctx, body, p.x + 150, y, 15, '#5b4636', 'left');
  });
  text(ctx, 'H or Esc to close · M toggles sound', p.x + 30, p.y + p.h - 24, 14, '#8a6d1f', 'left');
  void state;
}

function drawTitle(ctx, state, time) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, '#aee2ff');
  g.addColorStop(1, '#fff3d6');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // rolling hills
  ctx.fillStyle = '#8bc34a';
  ctx.beginPath();
  ctx.moveTo(0, 560);
  ctx.quadraticCurveTo(320, 460, 640, 540);
  ctx.quadraticCurveTo(960, 620, 1280, 520);
  ctx.lineTo(1280, 800);
  ctx.lineTo(0, 800);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7cb342';
  ctx.beginPath();
  ctx.moveTo(0, 640);
  ctx.quadraticCurveTo(400, 560, 800, 630);
  ctx.quadraticCurveTo(1080, 680, 1280, 620);
  ctx.lineTo(1280, 800);
  ctx.lineTo(0, 800);
  ctx.closePath();
  ctx.fill();
  // tilled rows
  ctx.fillStyle = '#8a5a2e';
  for (let i = 0; i < 5; i += 1) {
    ctx.fillRect(120 + i * 90, 640, 60, 160);
  }
  // sun
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.arc(1080, 130, 44, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, '🌻 Sunnybrook Acres', VIEW_W / 2, 200, 64, '#5b4636', 'center', '800');
  text(ctx, 'A little farm of your own — till, plant, water, harvest, and grow rich.', VIEW_W / 2, 260, 22, '#6b5a3e', 'center');
  text(ctx, 'Five crops · Four seasons · Hens, upgrades and a Harvest Festival', VIEW_W / 2, 296, 18, '#8a6d1f', 'center');
  const pulse = 0.75 + Math.sin(time * 3) * 0.25;
  ctx.fillStyle = `rgba(46, 125, 50, ${pulse})`;
  roundRect(ctx, VIEW_W / 2 - 190, 350, 380, 64, 14);
  ctx.fill();
  text(ctx, '▶  Click or press Enter to start', VIEW_W / 2, 383, 22, '#fff', 'center', '800');
  text(ctx, 'WASD move · 1-4 tools · Q change seed · B market · C calendar · H help', VIEW_W / 2, 470, 17, '#5b4636', 'center');
  text(ctx, 'An original game — no part of it copies any other farm game.', VIEW_W / 2, 740, 14, '#8a6d1f', 'center');
  void state;
}
