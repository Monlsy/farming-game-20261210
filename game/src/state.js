// Game state: the farm grid, the farmer, the inventory, the calendar and the animals.
// Plain data plus the small helpers that read it; rules live in farm.js.
import {
  CROPS, CROP_ORDER, DAYS_PER_SEASON, FIELD_COLS, FIELD_ROWS,
  SEASONS, START_GOLD, START_SEEDS,
} from './config.js';
import { makeRng } from './random.js';

export const TILE_EMPTY = 0;
export const TILE_TILLED = 1;

export function createTile() {
  return { soil: TILE_EMPTY, wet: false, crop: null, growth: 0 };
}

export function createState(seed) {
  const rng = makeRng(seed);
  const tiles = [];
  for (let r = 0; r < FIELD_ROWS; r += 1) {
    const row = [];
    for (let c = 0; c < FIELD_COLS; c += 1) row.push(createTile());
    tiles.push(row);
  }
  return {
    rng,
    seed,
    cols: FIELD_COLS,
    rows: FIELD_ROWS,
    tiles,
    player: { x: 5, y: 7.2, px: 0, py: 0, dir: 1, moving: false, swing: 0, swingTool: null },
    tool: 'hoe',
    seedPick: 'wheat',
    gold: START_GOLD,
    seeds: { ...START_SEEDS },
    harvest: { wheat: 0, carrot: 0, tomato: 0, berry: 0, pumpkin: 0, egg: 0 },
    soldToday: 0,
    earnedTotal: 0,
    day: 1,
    seasonIndex: 0,
    clock: 0, // seconds into the current day
    weather: 'sunny', // sunny | rain | cloudy
    chickens: [],
    upgrades: { field: false, goldcan: false, sprinkler: false, scarecrow: false },
    scarecrowAt: null,
    screen: 'title', // title | play | shop | calendar | help | paused
    prevScreen: 'play',
    message: '',
    messageAt: 0,
    muted: false,
    stats: { planted: 0, harvested: 0, watered: 0, daysPlayed: 0 },
  };
}

export function seasonName(state) {
  return SEASONS[state.seasonIndex];
}

export function dayOfSeason(state) {
  return ((state.day - 1) % DAYS_PER_SEASON) + 1;
}

export function isFestivalDay(state) {
  return seasonName(state) === 'Autumn' && dayOfSeason(state) === 7;
}

/** Sell price of one unit of a crop today (festival doubles it). */
export function sellPrice(state, cropId) {
  const base = cropId === 'egg' ? 10 : CROPS[cropId].sell;
  return isFestivalDay(state) ? base * 2 : base;
}

export function totalHarvestCount(state) {
  let n = 0;
  for (const id of [...CROP_ORDER, 'egg']) n += state.harvest[id] || 0;
  return n;
}

export function totalSeedCount(state) {
  let n = 0;
  for (const id of CROP_ORDER) n += state.seeds[id] || 0;
  return n;
}

export function tileAt(state, col, row) {
  if (col < 0 || row < 0 || col >= state.cols || row >= state.rows) return null;
  return state.tiles[row][col];
}

/** Growth stage 0..3 of a planted tile, for drawing and harvest checks. */
export function growthStage(tile) {
  if (!tile.crop) return -1;
  const days = CROPS[tile.crop].days;
  return Math.min(3, Math.floor((tile.growth / days) * 4));
}

export function isMature(tile) {
  return tile.crop !== null && tile.growth >= CROPS[tile.crop].days;
}
