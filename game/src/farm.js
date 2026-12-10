// Farm rules: tools, crop growth, weather, chickens, the shop and the day loop.
import {
  CHICKEN_FEED, CROPS, CROP_ORDER, DAYS_PER_SEASON, DAY_SECONDS, EGG_PRICE,
  FESTIVAL_DAY, FESTIVAL_SEASON, FIELD_COLS_MAX, FIELD_ROWS_MAX, MAX_CHICKENS,
  SEASONS, SHOP,
} from './config.js';
import {
  TILE_EMPTY, TILE_TILLED, createTile, dayOfSeason, isFestivalDay,
  isMature, seasonName, sellPrice, tileAt,
} from './state.js';
import { pickWeighted } from './random.js';

export function setMessage(state, text) {
  state.message = text;
  state.messageAt = state.clock;
}

/** Roll tomorrow's weather: rain is common in spring, rare in winter. */
export function rollWeather(state) {
  const season = seasonName(state);
  const rainWeight = season === 'Spring' ? 35 : season === 'Summer' ? 25 : season === 'Autumn' ? 20 : 10;
  state.weather = pickWeighted(state.rng, [['sunny', 100 - rainWeight - 15], ['rain', rainWeight], ['cloudy', 15]]);
}

/** Use the selected tool on a tile. Returns true when something happened. */
export function useToolOn(state, col, row) {
  const tile = tileAt(state, col, row);
  if (!tile) return false;
  const p = state.player;
  p.swing = 0.28;
  p.swingTool = state.tool;

  if (state.tool === 'hoe') {
    if (tile.soil === TILE_EMPTY && !tile.crop) {
      tile.soil = TILE_TILLED;
      return true;
    }
    setMessage(state, 'Already tilled — plant a seed here.');
    return false;
  }
  if (state.tool === 'seeds') {
    if (tile.soil !== TILE_TILLED || tile.crop) {
      setMessage(state, tile.crop ? 'Something already grows here.' : 'Till the soil with the hoe first.');
      return false;
    }
    if (seasonName(state) === 'Winter') {
      setMessage(state, 'Too cold to plant in Winter — wait for Spring.');
      return false;
    }
    const id = state.seedPick;
    if ((state.seeds[id] || 0) <= 0) {
      setMessage(state, `Out of ${CROPS[id].name} seeds — buy more at the shop (B).`);
      return false;
    }
    state.seeds[id] -= 1;
    tile.crop = id;
    tile.growth = 0;
    state.stats.planted += 1;
    return true;
  }
  if (state.tool === 'water') {
    if (tile.soil !== TILE_TILLED) {
      setMessage(state, 'Nothing to water here.');
      return false;
    }
    const targets = state.upgrades.goldcan
      ? neighbours(state, col, row)
      : [[col, row]];
    let watered = 0;
    for (const [c, r] of targets) {
      const t = tileAt(state, c, r);
      if (t && t.soil === TILE_TILLED && !t.wet) {
        t.wet = true;
        watered += 1;
      }
    }
    state.stats.watered += watered;
    if (watered === 0) setMessage(state, 'Already watered.');
    return watered > 0;
  }
  if (state.tool === 'sickle') {
    if (!tile.crop || !isMature(tile)) {
      setMessage(state, tile.crop ? 'Not ripe yet — wait a day or two.' : 'Nothing to harvest here.');
      return false;
    }
    const id = tile.crop;
    const bonus = nearScarecrow(state, col, row) ? 1 : 0;
    const amount = 1 + bonus;
    state.harvest[id] += amount;
    state.stats.harvested += amount;
    if (CROPS[id].regrow) {
      tile.growth = 0; // strawberry bushes fruit again
      setMessage(state, `Picked ${amount} ${CROPS[id].name} — the bush will fruit again!`);
    } else {
      tile.crop = null;
      tile.growth = 0;
      tile.soil = TILE_TILLED;
      setMessage(state, `Harvested ${amount} ${CROPS[id].name}! Sell it at the shop (B).`);
    }
    return true;
  }
  return false;
}

function neighbours(state, col, row) {
  const out = [];
  for (let r = row - 1; r <= row + 1; r += 1) {
    for (let c = col - 1; c <= col + 1; c += 1) out.push([c, r]);
  }
  return out;
}

function nearScarecrow(state, col, row) {
  if (!state.upgrades.scarecrow || !state.scarecrowAt) return false;
  return Math.abs(state.scarecrowAt[0] - col) <= 2 && Math.abs(state.scarecrowAt[1] - row) <= 2;
}

/** Grow every watered crop one stage-step; rain waters everything first. */
export function growOvernight(state) {
  const raining = state.weather === 'rain';
  for (let r = 0; r < state.rows; r += 1) {
    for (let c = 0; c < state.cols; c += 1) {
      const tile = state.tiles[r][c];
      if (tile.soil !== TILE_TILLED) continue;
      if (raining) tile.wet = true;
      if (state.upgrades.sprinkler) tile.wet = true;
      if (!tile.crop) {
        tile.wet = false;
        continue;
      }
      if (seasonName(state) === 'Winter') {
        tile.wet = false;
        continue; // nothing grows in the frost
      }
      if (tile.wet) {
        let gain = 1;
        if (CROPS[tile.crop].season === seasonName(state)) gain += 0.5;
        if (nearScarecrow(state, c, r)) gain += 0.5;
        tile.growth = Math.min(CROPS[tile.crop].days, tile.growth + gain);
      }
      tile.wet = false;
    }
  }
}

/** Chickens lay eggs and eat feed at dawn. Returns the morning report line. */
export function chickensOvernight(state) {
  if (state.chickens.length === 0) return '';
  const feed = state.chickens.length * CHICKEN_FEED;
  state.gold = Math.max(0, state.gold - feed);
  state.harvest.egg += state.chickens.length;
  return `${state.chickens.length} hen${state.chickens.length > 1 ? 's' : ''} laid ${state.chickens.length} egg${state.chickens.length > 1 ? 's' : ''} (-${feed}g feed).`;
}

/** Sleep: advance the calendar, grow crops, lay eggs, roll tomorrow's weather. */
export function sleepUntilMorning(state) {
  growOvernight(state);
  const report = chickensOvernight(state);
  state.day += 1;
  state.seasonIndex = Math.floor((state.day - 1) / DAYS_PER_SEASON) % SEASONS.length;
  state.clock = 0;
  state.stats.daysPlayed += 1;
  rollWeather(state);
  const seasonChanged = dayOfSeason(state) === 1;
  let note = report;
  if (seasonChanged) note += ` ${seasonName(state)} has arrived!`;
  if (isFestivalDay(state)) note += ' Today is the Harvest Festival — crops sell for double!';
  if (state.weather === 'rain') note += ' Rain today — the field is watered for free.';
  setMessage(state, note.trim() || `Day ${state.day} — a fresh morning on the farm.`);
  state.player.x = 5;
  state.player.y = state.rows + 1.2;
}

/** Advance the day clock; returns true when the day ran out and the farmer sleeps. */
export function advanceClock(state, dt) {
  state.clock += dt;
  if (state.clock >= DAY_SECONDS) {
    sleepUntilMorning(state);
    return true;
  }
  return false;
}

/** Sell everything in the harvest basket. Returns gold earned. */
export function sellAllHarvest(state) {
  let earned = 0;
  for (const id of [...CROP_ORDER, 'egg']) {
    const n = state.harvest[id] || 0;
    if (n > 0) {
      earned += n * sellPrice(state, id);
      state.harvest[id] = 0;
    }
  }
  state.gold += earned;
  state.earnedTotal += earned;
  state.soldToday += earned;
  return earned;
}

/** Buy one shop item. Returns an error string, or '' on success. */
export function buyFromShop(state, item) {
  if (state.gold < item.price) return `Not enough gold — you need ${item.price}g.`;
  if (item.kind === 'seed') {
    state.gold -= item.price;
    state.seeds[item.id] += 1;
    return '';
  }
  if (item.kind === 'chicken') {
    if (state.chickens.length >= MAX_CHICKENS) return 'The coop is full (4 hens).';
    state.gold -= item.price;
    state.chickens.push({ x: 0.5 + state.rng() * 2, y: 0.5 + state.rng(), phase: state.rng() * 6 });
    return '';
  }
  if (item.id === 'field') {
    if (state.upgrades.field) return 'The north field is already cleared.';
    state.gold -= item.price;
    state.upgrades.field = true;
    expandField(state);
    return '';
  }
  if (item.id === 'goldcan') {
    if (state.upgrades.goldcan) return 'You already own the golden can.';
    state.gold -= item.price;
    state.upgrades.goldcan = true;
    return '';
  }
  if (item.id === 'sprinkler') {
    if (state.upgrades.sprinkler) return 'A sprinkler is already installed.';
    state.gold -= item.price;
    state.upgrades.sprinkler = true;
    return '';
  }
  if (item.id === 'scarecrow') {
    if (state.upgrades.scarecrow) return 'You already have a scarecrow.';
    state.gold -= item.price;
    state.upgrades.scarecrow = true;
    state.scarecrowAt = [Math.floor(state.cols / 2), Math.floor(state.rows / 2)];
    return '';
  }
  return 'Unknown item.';
}

function expandField(state) {
  const newTiles = [];
  for (let r = 0; r < FIELD_ROWS_MAX; r += 1) {
    const row = [];
    for (let c = 0; c < FIELD_COLS_MAX; c += 1) {
      row.push(r < state.rows && c < state.cols ? state.tiles[r][c] : createTile());
    }
    newTiles.push(row);
  }
  state.tiles = newTiles;
  state.cols = FIELD_COLS_MAX;
  state.rows = FIELD_ROWS_MAX;
}

export function shopItems() {
  return [...SHOP.seeds, ...SHOP.goods];
}

export { FESTIVAL_DAY, FESTIVAL_SEASON, EGG_PRICE };
