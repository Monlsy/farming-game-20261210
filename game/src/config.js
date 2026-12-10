// Sunnybrook Acres — configuration: crops, seasons, tools, shop and tuning.
// Every number the game balances on lives here so the other files only read it.
export const TILE = 56;
export const FIELD_COLS = 10;
export const FIELD_ROWS = 6;
export const FIELD_COLS_MAX = 12;
export const FIELD_ROWS_MAX = 8;
export const DAY_SECONDS = 100;
export const DAYS_PER_SEASON = 7;
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const SEASON_COLORS = ['#7ec850', '#e8b93c', '#d97b2f', '#9fc3e8'];

/** Crops: days to mature, seed cost, sell price, best season, regrow after harvest. */
export const CROPS = {
  wheat:   { name: 'Wheat',     days: 2, seed: 6,  sell: 15, season: 'Summer', regrow: false, colors: ['#c9a227', '#e0b93c', '#f2d060'] },
  carrot:  { name: 'Carrot',    days: 3, seed: 10, sell: 26, season: 'Spring', regrow: false, colors: ['#e07b39', '#ef8f4d', '#ff9d5c'] },
  tomato:  { name: 'Tomato',    days: 4, seed: 16, sell: 42, season: 'Summer', regrow: false, colors: ['#c0392b', '#d94f3d', '#e74c3c'] },
  berry:   { name: 'Strawberry',days: 5, seed: 22, sell: 34, season: 'Spring', regrow: true,  colors: ['#d6336c', '#e64980', '#f06595'] },
  pumpkin: { name: 'Pumpkin',   days: 6, seed: 25, sell: 72, season: 'Autumn', regrow: false, colors: ['#d35400', '#e67e22', '#f39c12'] },
};
export const CROP_ORDER = ['wheat', 'carrot', 'tomato', 'berry', 'pumpkin'];

export const TOOLS = [
  { id: 'hoe',     name: 'Hoe',          key: '1', hint: 'till soil' },
  { id: 'seeds',   name: 'Seed Pouch',   key: '2', hint: 'plant seeds' },
  { id: 'water',   name: 'Water Can',    key: '3', hint: 'water crops' },
  { id: 'sickle',  name: 'Sickle',       key: '4', hint: 'harvest crops' },
];

export const SHOP = {
  seeds: CROP_ORDER.map((id) => ({ kind: 'seed', id, price: CROPS[id].seed })),
  goods: [
    { kind: 'chicken', id: 'chicken', name: 'Hen', price: 45, desc: 'Lays 1 egg a day (sells for 10g). Eats 2g of feed a day.' },
    { kind: 'upgrade', id: 'field', name: 'Clear North Field', price: 180, desc: 'Adds 2 rows and 2 columns of farmable land.' },
    { kind: 'upgrade', id: 'goldcan', name: 'Golden Watering Can', price: 150, desc: 'Waters a 3x3 patch at once instead of one tile.' },
    { kind: 'upgrade', id: 'sprinkler', name: 'Sprinkler', price: 220, desc: 'Waters every tilled tile automatically at dawn.' },
    { kind: 'upgrade', id: 'scarecrow', name: 'Scarecrow', price: 60, desc: 'Crops nearby grow one stage faster.' },
  ],
};

export const EGG_PRICE = 10;
export const CHICKEN_FEED = 2;
export const MAX_CHICKENS = 4;
export const FESTIVAL_SEASON = 'Autumn';
export const FESTIVAL_DAY = 7;
export const START_GOLD = 60;
export const START_SEEDS = { wheat: 5, carrot: 3, tomato: 0, berry: 0, pumpkin: 0 };
