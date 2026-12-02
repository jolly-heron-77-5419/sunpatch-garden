// The screenshot scenes behind ?shot=plant|grow|harvest|seasons. Each one sets
// the world to a fixed, hand-arranged state — a real game state, built with
// the same rules a player would reach — then freezes the clock so the frame
// is the same every time it is taken. ?shot=…&seed=N picks the seed.

import { CROPS, CROP_ORDER, SEASONS } from './config.js';
import { SCREEN_PLAY } from './render.js';

/** Put a crop in a bed at a chosen growth, watered or dry, with extras. */
function setBed(world, index, cropId, growth, watered, extra = {}) {
  const bed = world.state.beds[index];
  bed.crop = cropId;
  bed.growth = growth;
  bed.watered = watered;
  bed.dryDays = 0;
  bed.weed = !!extra.weed;
  bed.aphids = !!extra.aphids;
  bed.wilted = !!extra.wilted;
  bed.justPlanted = 0;
}

/** Give the player a believable seed stash and harvest basket. */
function stockUp(world, seeds, harvest, coins, earned) {
  for (const id of CROP_ORDER) {
    world.state.seedCount[id] = seeds[id] ?? 0;
    world.state.harvestCount[id] = harvest[id] ?? 0;
  }
  world.state.coins = coins;
  world.state.earned = earned;
  world.state.harvested = Object.values(world.state.harvestCount).reduce((a, b) => a + b, 0);
}

/**
 * Set `world` to the named scene and return what to draw over it: the screen,
 * a banner line, and the frozen clock time for the renderer.
 */
export function stageShot(name, world) {
  const s = world.state;
  world.reset();
  if (name === 'grow') {
    // Summer, day 8: every growth stage on show, beds freshly watered.
    s.day = 8;
    s.season = 'summer';
    s.weather = 'sunny';
    s.selectedSeed = 'pumpkin';
    s.tool = 'can';
    setBed(world, 0, 'carrot', 2, true); // mature
    setBed(world, 1, 'tomato', 2.1, true);
    setBed(world, 2, 'sunflower', 2.6, true);
    setBed(world, 3, 'corn', 1.2, true);
    setBed(world, 4, 'strawberry', 0.9, false);
    setBed(world, 5, 'pumpkin', 1.6, true);
    setBed(world, 6, 'tomato', 0.4, true);
    setBed(world, 7, 'carrot', 0.7, true);
    setBed(world, 8, 'corn', 4, true); // mature
    setBed(world, 9, 'strawberry', 3, true); // mature
    setBed(world, 10, 'sunflower', 0.5, false);
    setBed(world, 11, 'pumpkin', 3.4, true);
    s.beds[4].aphids = true;
    stockUp(world, { carrot: 2, strawberry: 4, tomato: 3, sunflower: 2, corn: 1, pumpkin: 2 },
      { carrot: 5, strawberry: 2, tomato: 3, sunflower: 0, corn: 0, pumpkin: 0 }, 86, 132);
    s.log = ['Summer sun — tomatoes and sunflowers love it here.'];
    return { screen: SCREEN_PLAY, banner: null, frozenTime: 1.4 };
  }
  if (name === 'harvest') {
    // Autumn, day 13: pumpkins and corn ripe, coins popping, basket full.
    s.day = 13;
    s.season = 'autumn';
    s.weather = 'sunny';
    s.selectedSeed = 'pumpkin';
    s.tool = 'can';
    setBed(world, 0, 'pumpkin', 5, true); // mature
    setBed(world, 1, 'pumpkin', 5, true); // mature
    setBed(world, 2, 'corn', 4, true); // mature
    setBed(world, 3, 'tomato', 3, true); // mature
    setBed(world, 4, 'carrot', 2, false); // mature
    setBed(world, 5, 'strawberry', 2.2, true);
    setBed(world, 6, 'sunflower', 4, true); // mature
    setBed(world, 7, 'corn', 2.6, true);
    setBed(world, 8, 'tomato', 1.1, false);
    setBed(world, 9, 'pumpkin', 2.2, true);
    setBed(world, 10, 'carrot', 0.5, true);
    s.beds[11].weed = true;
    stockUp(world, { carrot: 5, strawberry: 2, tomato: 4, sunflower: 3, corn: 2, pumpkin: 3 },
      { carrot: 9, strawberry: 6, tomato: 8, sunflower: 3, corn: 4, pumpkin: 2 }, 214, 268);
    s.floaters.push({ x: 340, y: 150, text: '+30 🪙', life: 1 });
    s.floaters.push({ x: 700, y: 130, text: '+20 🪙', life: 1 });
    s.log = ['Autumn harvest! Pumpkins are worth 30 coins each.'];
    return { screen: SCREEN_PLAY, banner: null, frozenTime: 2.1 };
  }
  if (name === 'seasons') {
    // Winter, day 17: snow over the garden, the calendar on Winter.
    s.day = 17;
    s.season = 'winter';
    s.weather = 'cloudy';
    s.selectedSeed = 'carrot';
    s.tool = 'can';
    setBed(world, 0, 'carrot', 2, false); // mature, snow-dusted
    setBed(world, 1, 'tomato', 1.4, false, { wilted: true });
    setBed(world, 2, 'pumpkin', 3.1, false);
    setBed(world, 3, 'corn', 2.2, false);
    setBed(world, 4, 'strawberry', 0.6, false);
    setBed(world, 5, 'sunflower', 1.8, false);
    setBed(world, 7, 'carrot', 0.8, false);
    setBed(world, 8, 'tomato', 2.4, false);
    stockUp(world, { carrot: 4, strawberry: 1, tomato: 2, sunflower: 0, corn: 1, pumpkin: 1 },
      { carrot: 12, strawberry: 8, tomato: 11, sunflower: 5, corn: 6, pumpkin: 4 }, 178, 342);
    s.log = ['Winter is slow for everything. Harvest before the snow!'];
    return { screen: SCREEN_PLAY, banner: '❄️ Winter has arrived!', frozenTime: 1.8 };
  }
  // plant (the cover): spring day 1, seeds just sown, the can watering a bed.
  s.day = 1;
  s.season = 'spring';
  s.weather = 'sunny';
  s.selectedSeed = 'tomato';
  s.tool = 'can';
  setBed(world, 0, 'tomato', 0, true);
  setBed(world, 1, 'carrot', 0, true);
  setBed(world, 2, 'strawberry', 0.4, true);
  setBed(world, 3, 'tomato', 0, false);
  setBed(world, 4, 'pumpkin', 0, true);
  setBed(world, 6, 'carrot', 0.7, true);
  setBed(world, 7, 'sunflower', 0.3, false);
  setBed(world, 8, 'corn', 0.2, true);
  world.splash(20 + 2 * (168 + 14) + 84, 66 + 40);
  s.log = ['Welcome to Sunpatch Garden! Plant something, then water it.'];
  return { screen: SCREEN_PLAY, banner: null, frozenTime: 1.1 };
}
