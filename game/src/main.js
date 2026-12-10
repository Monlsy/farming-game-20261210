// Sunnybrook Acres — main loop: screens, movement, tools, the day clock and overlays.
// Play: WASD/arrows to walk, click a field tile to use the selected tool, 1-4 tools,
// Q changes seed, B market, C calendar, H help, Enter sleeps, P pauses, M mutes.
import { DAY_SECONDS, TILE } from './config.js';
import { createState } from './state.js';
import { advanceClock, buyFromShop, sellAllHarvest, setMessage, shopItems, sleepUntilMorning, useToolOn } from './farm.js';
import { attachInput, createInput, endFrameInput, moveVector, toolKeys } from './input.js';
import { VIEW_H, VIEW_W, draw, layout, pixelToField, yardToPixel } from './render.js';
import { stageShot } from './shots.js';
import { sfx } from './audio.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '7');
const state = createState(seed);
const input = createInput();
attachInput(input, canvas);
const lay = layout(state);

let last = performance.now();
let shotStaged = false;

function announce() {
  if (!statusEl) return;
  statusEl.textContent = `Sunnybrook Acres. Day ${state.day}, ${state.screen}. Gold ${state.gold}.`;
}

function pointIn(rect, x, y) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

function handleClick() {
  const { x, y } = input.mouse;
  if (state.screen === 'title') {
    state.screen = 'play';
    announce();
    return;
  }
  if (state.screen === 'paused') {
    state.screen = 'play';
    return;
  }
  // HUD buttons
  for (const b of lay.hudButtons) {
    if (pointIn(b, x, y)) {
      sfx.click(state);
      if (b.id === 'shop') state.screen = 'shop';
      if (b.id === 'calendar') state.screen = 'calendar';
      if (b.id === 'help') state.screen = 'help';
      return;
    }
  }
  if (pointIn(lay.sleep, x, y) && state.screen === 'play') {
    sfx.sleep(state);
    sleepUntilMorning(state);
    announce();
    return;
  }
  // toolbelt: click a tool or a seed
  const tb = lay.toolbelt;
  if (state.screen === 'play' && y >= tb.y && y <= tb.y + tb.h && x >= tb.x && x <= tb.x + tb.w) {
    const i = Math.floor((x - tb.x - 14) / 128);
    if (i >= 0 && i < 4) {
      state.tool = ['hoe', 'seeds', 'water', 'sickle'][i];
      sfx.click(state);
    }
    return;
  }
  const sb = lay.seeds;
  if (state.screen === 'play' && y >= sb.y && y <= sb.y + sb.h && x >= sb.x && x <= sb.x + sb.w) {
    const i = Math.floor((x - sb.x - 14) / 114);
    const order = ['wheat', 'carrot', 'tomato', 'berry', 'pumpkin'];
    if (i >= 0 && i < order.length) {
      state.seedPick = order[i];
      sfx.click(state);
    }
    return;
  }
  if (state.screen === 'shop') {
    const p = lay.shop;
    const items = shopItems();
    for (let i = 0; i < items.length; i += 1) {
      const rowY = p.y + 84 + i * 44;
      if (y >= rowY && y <= rowY + 40 && x >= p.x + p.w - 130 && x <= p.x + p.w - 20) {
        const err = buyFromShop(state, items[i]);
        if (err) {
          setMessage(state, err);
          sfx.error(state);
        } else {
          sfx.coin(state);
          setMessage(state, `Bought ${items[i].kind === 'seed' ? items[i].id + ' seeds' : items[i].name}!`);
        }
        return;
      }
    }
    const sellY = p.y + p.h - 64;
    if (y >= sellY && y <= sellY + 44 && x >= p.x + 30 && x <= p.x + 330) {
      const earned = sellAllHarvest(state);
      if (earned > 0) {
        sfx.coin(state);
        setMessage(state, `Sold the whole basket for ${earned}g!`);
      } else {
        setMessage(state, 'Your basket is empty — harvest something first.');
        sfx.error(state);
      }
      return;
    }
    return;
  }
  if (state.screen === 'calendar' || state.screen === 'help') {
    state.screen = 'play';
    return;
  }
  // field: use the tool where clicked
  if (state.screen === 'play') {
    const cell = pixelToField(lay, state, x, y);
    if (cell) {
      const toolBefore = state.tool;
      const ok = useToolOn(state, cell.col, cell.row);
      if (ok) {
        if (toolBefore === 'hoe') sfx.till(state);
        if (toolBefore === 'seeds') sfx.plant(state);
        if (toolBefore === 'water') sfx.water(state);
        if (toolBefore === 'sickle') sfx.harvest(state);
      } else {
        sfx.error(state);
      }
    }
  }
}

function step(dt) {
  const shot = params.get('shot');
  if (shot && !shotStaged) {
    shotStaged = true;
    state.screen = stageShot(shot, state);
    announce();
    return;
  }
  if (input.mouse.clicked) handleClick();
  if (input.pressed.has('m')) state.muted = !state.muted;
  if (state.screen === 'title') {
    if (input.pressed.has('enter') || input.pressed.has(' ')) state.screen = 'play';
    return;
  }
  if (input.pressed.has('p') || input.pressed.has('escape')) {
    if (state.screen === 'play') state.screen = 'paused';
    else if (state.screen === 'paused') state.screen = 'play';
    else state.screen = 'play';
    return;
  }
  if (state.screen === 'shop' && (input.pressed.has('b') || input.pressed.has('escape'))) {
    state.screen = 'play';
    return;
  }
  if (state.screen === 'calendar' && (input.pressed.has('c') || input.pressed.has('escape'))) {
    state.screen = 'play';
    return;
  }
  if (state.screen === 'help' && (input.pressed.has('h') || input.pressed.has('escape'))) {
    state.screen = 'play';
    return;
  }
  if (state.screen !== 'play') return;

  if (input.pressed.has('b')) { state.screen = 'shop'; sfx.click(state); return; }
  if (input.pressed.has('c')) { state.screen = 'calendar'; sfx.click(state); return; }
  if (input.pressed.has('h')) { state.screen = 'help'; sfx.click(state); return; }
  if (input.pressed.has('enter')) {
    sfx.sleep(state);
    sleepUntilMorning(state);
    announce();
    return;
  }
  toolKeys(input, state);

  // movement: walk the yard in tile units
  const mv = moveVector(input);
  const p = state.player;
  p.moving = mv.x !== 0 || mv.y !== 0;
  if (p.moving) {
    p.x += mv.x * 5 * dt;
    p.y += mv.y * 5 * dt;
    if (mv.x !== 0) p.dir = mv.x > 0 ? 1 : -1;
    p.x = Math.max(0.4, Math.min(20.6, p.x));
    p.y = Math.max(0.4, Math.min(8.6, p.y));
  }
  if (p.swing > 0) p.swing = Math.max(0, p.swing - dt);

  // Space uses the tool on the tile in front of the farmer
  if (input.pressed.has(' ')) {
    const front = yardToPixel(lay, p.x + p.dir * 0.6, p.y);
    const cell = pixelToField(lay, state, front.x, front.y + TILE / 2);
    if (cell) {
      const ok = useToolOn(state, cell.col, cell.row);
      if (ok) {
        if (state.tool === 'hoe') sfx.till(state);
        if (state.tool === 'seeds') sfx.plant(state);
        if (state.tool === 'water') sfx.water(state);
        if (state.tool === 'sickle') sfx.harvest(state);
      } else sfx.error(state);
    }
  }

  if (advanceClock(state, dt)) {
    sfx.sleep(state);
    announce();
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  step(dt);
  draw(ctx, state, input, lay, now / 1000);
  endFrameInput(input);
  requestAnimationFrame(frame);
}

announce();
requestAnimationFrame(frame);
