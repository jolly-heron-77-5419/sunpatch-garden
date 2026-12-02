// Sunpatch Garden — configuration: crops, seasons, layout and tuning.
// Everything the world and the renderer need to agree on lives here, so a
// balance change touches one file and the screenshots stay honest.

/** Logical canvas size. The page scales it to the window; screenshots are 1280x480. */
export const VIEW = { width: 1280, height: 480 };

/** Fixed simulation step, seconds. */
export const STEP = 1 / 60;

/** Days in a season and seasons in a year. A full game is 20 days. */
export const DAYS_PER_SEASON = 5;
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
export const SEASON_LABELS = { spring: 'Spring', summer: 'Summer', autumn: 'Autumn', winter: 'Winter' };
export const SEASON_EMOJI = { spring: '🌸', summer: '☀️', autumn: '🍂', winter: '❄️' };

/** Starting coins and the coin goal the end-of-year screen rates against. */
export const START_COINS = 50;
export const GOAL_COINS = 300;

/** A crop: what it costs, how many watered days it needs, what it sells for,
 *  and which season it loves (x1.5 growth) and which it hates (x0.6 growth). */
export const CROPS = {
  carrot: {
    id: 'carrot', name: 'Carrot', emoji: '🥕', seedCost: 3, growDays: 2, sellPrice: 8,
    fav: 'autumn', hate: 'summer',
    leaf: '#4da34d', body: '#e8822e', blurb: 'Quick and crunchy. Loves cool autumn soil.',
  },
  strawberry: {
    id: 'strawberry', name: 'Strawberry', emoji: '🍓', seedCost: 5, growDays: 3, sellPrice: 14,
    fav: 'spring', hate: 'winter',
    leaf: '#3f9142', body: '#e63946', blurb: 'Sweet spring berries. Hates the frost.',
  },
  tomato: {
    id: 'tomato', name: 'Tomato', emoji: '🍅', seedCost: 6, growDays: 3, sellPrice: 16,
    fav: 'summer', hate: 'winter',
    leaf: '#3e8e41', body: '#e23b2e', blurb: 'Sun-ripened summer classic.',
  },
  sunflower: {
    id: 'sunflower', name: 'Sunflower', emoji: '🌻', seedCost: 7, growDays: 4, sellPrice: 18,
    fav: 'summer', hate: 'winter',
    leaf: '#4a8c3f', body: '#f2b705', blurb: 'Tall, bright, and always facing the sun.',
  },
  corn: {
    id: 'corn', name: 'Corn', emoji: '🌽', seedCost: 8, growDays: 4, sellPrice: 20,
    fav: 'summer', hate: 'autumn',
    leaf: '#5a9e4b', body: '#f7c948', blurb: 'Golden summer stalks. Slow in the cold.',
  },
  pumpkin: {
    id: 'pumpkin', name: 'Pumpkin', emoji: '🎃', seedCost: 10, growDays: 5, sellPrice: 30,
    fav: 'autumn', hate: 'spring',
    leaf: '#3f7d3a', body: '#ef7d1a', blurb: 'The autumn showpiece. Worth the wait.',
  },
};
export const CROP_ORDER = ['carrot', 'strawberry', 'tomato', 'sunflower', 'corn', 'pumpkin'];

/** Tools the player can hold. Keys 1-6 pick seeds; Q the can; E the trowel. */
export const TOOLS = {
  can: { id: 'can', name: 'Watering Can', key: 'Q' },
  trowel: { id: 'trowel', name: 'Trowel', key: 'E' },
};

/** Garden grid: 6 columns by 2 rows of beds. */
export const GRID = { cols: 6, rows: 2, x: 20, y: 66, plotW: 168, plotH: 128, gapX: 14, gapY: 12 };

/** Bottom inventory bar and the top HUD bar. */
export const SEED_BAR = { x: 20, y: 386, cardW: 140, cardH: 78, gap: 10 };
export const HARVEST_BAR = { x: 930, y: 386, w: 330, h: 78 };
export const HUD = { height: 54 };

/** Season palettes: sky, grass, soil and accent shift with the year. */
export const PALETTES = {
  spring: { sky: '#aee3f5', sky2: '#d8f3e3', grass: '#7ec850', grass2: '#5da83c', soil: '#6b4a2f', soilDry: '#8a6a48', accent: '#ff8fb3', hill: '#8fd07a' },
  summer: { sky: '#8ed0f7', sky2: '#cfeefb', grass: '#5fb53a', grass2: '#4a9a2e', soil: '#5d3f27', soilDry: '#7d5c3c', accent: '#ffd23f', hill: '#79c25e' },
  autumn: { sky: '#f7c98b', sky2: '#fbe3b8', grass: '#c98a3d', grass2: '#a96f2c', soil: '#54371f', soilDry: '#75553a', accent: '#e86a2c', hill: '#d99a4e' },
  winter: { sky: '#c3d6e8', sky2: '#e8f0f7', grass: '#dfe9ec', grass2: '#c3d2d8', soil: '#4e3a28', soilDry: '#6a5138', accent: '#7fb8e8', hill: '#eef4f7' },
};

/** Weather: sunny days grow normally, rain waters every bed for free. */
export const WEATHERS = {
  sunny: { label: 'Sunny', emoji: '☀️', growth: 1 },
  cloudy: { label: 'Cloudy', emoji: '☁️', growth: 1 },
  rainy: { label: 'Rainy', emoji: '🌧️', growth: 1 },
};

/** Odds a new weed or aphid trouble shows up when a day ends. */
export const WEED_CHANCE = 0.22;
export const APHID_CHANCE = 0.14;

/** A plant left dry this many days in a row wilts and must be cleared. */
export const WILT_DRY_DAYS = 2;

/** Which season a day number (1-based) falls in. */
export function seasonOfDay(day) {
  const index = Math.floor((day - 1) / DAYS_PER_SEASON) % SEASONS.length;
  return SEASONS[index];
}

/** Day within its season, 1-based (1..DAYS_PER_SEASON). */
export function dayInSeason(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}

/** Growth multiplier for a crop in a season: loved, hated, or plain. */
export function seasonMultiplier(crop, season) {
  if (crop.fav === season) return 1.5;
  if (crop.hate === season) return 0.6;
  return 1;
}

/** Rotating tips shown on the title screen and in the garden log. */
export const TIPS = [
  'Water a bed every day — a dry plant barely grows.',
  'Rain waters every bed for free. Plant before a storm!',
  'Crops grow 1.5x in their favourite season.',
  'Weeds steal growth. Pull them with a click.',
  'Aphids slow a plant down — click them to shoo them off.',
  'Pumpkins pay best, but take five watered days.',
  'Winter is slow for everything. Harvest before the snow.',
];
