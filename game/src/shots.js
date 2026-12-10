// Screenshot scenes behind ?shot=cover|field|shop|harvest. Each one sets up a real,
// deterministic game state — tilled soil, crops at every growth stage, a farmer with a
// tool, a stocked inventory and a day/season counter — so the frame is exactly what a
// player sees after a few good days on the farm. Same seed, same frame.
import { TILE_TILLED } from './state.js';
import { setMessage } from './farm.js';

function tillAndPlant(state, col, row, crop, growth, wet) {
  const tile = state.tiles[row][col];
  tile.soil = TILE_TILLED;
  tile.wet = wet;
  if (crop) {
    tile.crop = crop;
    tile.growth = growth;
  }
}

/** A field showing every crop at every stage: rows of wheat, carrot, tomato, berry, pumpkin. */
function plantShowcaseField(state) {
  const rows = [
    ['wheat', 0.4], ['wheat', 2.0], ['carrot', 0.8], ['carrot', 3.0],
    ['tomato', 1.2], ['pumpkin', 5.5],
  ];
  for (let r = 0; r < state.rows; r += 1) {
    const [crop, growth] = rows[r % rows.length];
    for (let c = 0; c < state.cols; c += 1) {
      const g = growth + (c % 3) * 0.6;
      tillAndPlant(state, c, r, crop, Math.min(g, 6), c % 2 === 0);
    }
  }
  // a few mature crops ready to harvest
  tillAndPlant(state, 0, 0, 'pumpkin', 6, true);
  tillAndPlant(state, 1, 0, 'tomato', 4, true);
  tillAndPlant(state, 2, 0, 'carrot', 3, true);
  tillAndPlant(state, 3, 0, 'wheat', 2, true);
  tillAndPlant(state, 4, 0, 'berry', 5, true);
}

/** Set `state` to the named scene and return the screen to draw over it. */
export function stageShot(name, state) {
  state.screen = 'play';
  state.player.x = 4.5;
  state.player.y = 3.2;
  state.player.dir = 1;
  state.player.swing = 0.2;
  state.player.swingTool = 'hoe';
  state.tool = 'hoe';
  state.clock = 42;

  if (name === 'field') {
    state.day = 10;
    state.seasonIndex = 1; // Summer
    state.weather = 'sunny';
    state.gold = 512;
    state.seeds = { wheat: 8, carrot: 6, tomato: 4, berry: 5, pumpkin: 3 };
    state.harvest = { wheat: 6, carrot: 4, tomato: 2, berry: 0, pumpkin: 1, egg: 3 };
    state.earnedTotal = 486;
    plantShowcaseField(state);
    state.player.x = 2.2;
    state.player.y = 2.4;
    state.player.swingTool = 'water';
    state.tool = 'water';
    setMessage(state, 'Watered crops grow overnight — rain does it for free.');
    return 'play';
  }

  if (name === 'shop') {
    state.day = 8;
    state.seasonIndex = 0; // Spring
    state.weather = 'cloudy';
    state.gold = 340;
    state.seeds = { wheat: 3, carrot: 2, tomato: 1, berry: 0, pumpkin: 0 };
    state.harvest = { wheat: 12, carrot: 8, tomato: 5, berry: 4, pumpkin: 0, egg: 6 };
    state.earnedTotal = 210;
    plantShowcaseField(state);
    state.screen = 'shop';
    setMessage(state, 'Sold 12 wheat for 180g — time to buy pumpkin seeds!');
    return 'shop';
  }

  if (name === 'harvest') {
    state.day = 21;
    state.seasonIndex = 2; // Autumn, day 7 = Harvest Festival
    state.weather = 'sunny';
    state.gold = 890;
    state.seeds = { wheat: 10, carrot: 8, tomato: 6, berry: 6, pumpkin: 5 };
    state.harvest = { wheat: 18, carrot: 12, tomato: 9, berry: 7, pumpkin: 4, egg: 8 };
    state.earnedTotal = 1240;
    state.chickens = [
      { x: 0.5, y: 0.5, phase: 0 },
      { x: 1.2, y: 0.9, phase: 2 },
      { x: 1.8, y: 0.3, phase: 4 },
    ];
    state.upgrades.scarecrow = true;
    state.scarecrowAt = [5, 2];
    state.upgrades.sprinkler = true;
    plantShowcaseField(state);
    state.player.x = 5.5;
    state.player.y = 1.6;
    state.player.swingTool = 'sickle';
    state.tool = 'sickle';
    setMessage(state, '🎉 Harvest Festival! Everything sells for DOUBLE today!');
    return 'play';
  }

  // cover: Spring, day 6, a tended field in full swing
  state.day = 6;
  state.seasonIndex = 0; // Spring
  state.weather = 'sunny';
  state.gold = 340;
  state.seeds = { wheat: 6, carrot: 5, tomato: 3, berry: 2, pumpkin: 1 };
  state.harvest = { wheat: 4, carrot: 3, tomato: 0, berry: 0, pumpkin: 0, egg: 2 };
  state.earnedTotal = 128;
  state.chickens = [
    { x: 0.6, y: 0.4, phase: 1 },
    { x: 1.5, y: 0.8, phase: 3 },
  ];
  plantShowcaseField(state);
  setMessage(state, 'Spring, Day 6 — the field is coming alive. Press B for the market!');
  return 'play';
}
