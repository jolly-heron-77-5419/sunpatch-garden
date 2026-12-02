// Sunpatch Garden — the world: beds, crops, water, seasons and the day loop.
// The world is pure state plus rules; it knows nothing about the canvas, so
// the screenshot scenes can drive it forward without ever drawing a frame.

import {
  CROPS, CROP_ORDER, DAYS_PER_SEASON, GRID, SEASONS, START_COINS, WEATHERS,
  APHID_CHANCE, WEED_CHANCE, WILT_DRY_DAYS, seasonMultiplier, seasonOfDay,
} from './config.js';

export const EVENT_NONE = 0;
export const EVENT_PLANT = 1 << 0;
export const EVENT_WATER = 1 << 1;
export const EVENT_HARVEST = 1 << 2;
export const EVENT_COIN = 1 << 3;
export const EVENT_WEED = 1 << 4;
export const EVENT_APHID = 1 << 5;
export const EVENT_SEASON = 1 << 6;
export const EVENT_YEAR_END = 1 << 7;
export const EVENT_FAIL = 1 << 8;

/** A bed: one garden plot. `crop` is a crop id or null; `growth` is watered
 *  days banked toward maturity; `watered` says it was watered today. */
function emptyBed() {
  return { crop: null, growth: 0, watered: false, dryDays: 0, weed: false, aphids: false, wilted: false, justPlanted: 0 };
}

/** Build a fresh world. `rng` decides weather and where trouble sprouts. */
export function createWorld(rng) {
  const state = {
    rng,
    day: 1,
    season: 'spring',
    weather: 'sunny',
    coins: START_COINS,
    earned: 0,
    harvested: 0,
    harvestCount: {},
    seedCount: {},
    beds: [],
    tool: 'can',
    selectedSeed: 'tomato',
    log: ['Welcome to Sunpatch Garden! Plant something, then water it.'],
    yearOver: false,
    rating: '',
    particles: [],
    floaters: [],
    time: 0,
  };
  for (const id of CROP_ORDER) {
    state.seedCount[id] = id === 'tomato' ? 3 : id === 'carrot' ? 3 : 0;
    state.harvestCount[id] = 0;
  }
  for (let i = 0; i < GRID.cols * GRID.rows; i += 1) state.beds.push(emptyBed());

  return {
    state,

    /** Wipe back to day one, keeping the same rng stream. */
    reset() {
      const fresh = createWorld(state.rng).state;
      for (const key of Object.keys(fresh)) state[key] = fresh[key];
    },

    /** Growth stage 0..3 of a bed (3 is mature and ready to pick). */
    stageOf(bed) {
      if (!bed.crop) return -1;
      const crop = CROPS[bed.crop];
      const ratio = Math.min(1, bed.growth / crop.growDays);
      if (ratio >= 1) return 3;
      if (ratio >= 0.66) return 2;
      if (ratio >= 0.33) return 1;
      return 0;
    },

    /** Is this bed ready to harvest? */
    isMature(bed) {
      return bed.crop !== null && !bed.wilted && bed.growth >= CROPS[bed.crop].growDays;
    },

    /** Plant the selected seed in a bed. Returns an event bitmask. */
    plantAt(index) {
      const bed = state.beds[index];
      if (!bed || bed.crop || bed.weed) return EVENT_FAIL;
      const id = state.selectedSeed;
      if (state.seedCount[id] <= 0) {
        this.say(`No ${CROPS[id].name} seeds left — buy more in the seed bar!`);
        return EVENT_FAIL;
      }
      state.seedCount[id] -= 1;
      bed.crop = id;
      bed.growth = 0;
      bed.watered = false;
      bed.dryDays = 0;
      bed.justPlanted = 1;
      this.say(`Planted ${CROPS[id].name} ${CROPS[id].emoji} — water it to help it grow.`);
      return EVENT_PLANT;
    },

    /** Water a bed with the can. Watered beds grow when the day ends. */
    waterAt(index) {
      const bed = state.beds[index];
      if (!bed || !bed.crop || bed.wilted) return EVENT_FAIL;
      if (bed.watered) return EVENT_FAIL;
      bed.watered = true;
      bed.dryDays = 0;
      return EVENT_WATER;
    },

    /** Pull a weed out of a bed. */
    weedAt(index) {
      const bed = state.beds[index];
      if (!bed || !bed.weed) return EVENT_FAIL;
      bed.weed = false;
      this.say('Weed pulled! The bed can breathe again.');
      return EVENT_WEED;
    },

    /** Shoo aphids off a plant. */
    aphidAt(index) {
      const bed = state.beds[index];
      if (!bed || !bed.aphids) return EVENT_FAIL;
      bed.aphids = false;
      this.say('Aphids shooed away!');
      return EVENT_APHID;
    },

    /** Clear a wilted plant with the trowel. */
    clearAt(index) {
      const bed = state.beds[index];
      if (!bed || !bed.wilted) return EVENT_FAIL;
      state.beds[index] = emptyBed();
      this.say('Cleared the wilted plant.');
      return EVENT_WEED;
    },

    /** Harvest a mature crop: coins in, harvest tally up. */
    harvestAt(index) {
      const bed = state.beds[index];
      if (!bed || !this.isMature(bed)) return EVENT_FAIL;
      const crop = CROPS[bed.crop];
      state.coins += crop.sellPrice;
      state.earned += crop.sellPrice;
      state.harvested += 1;
      state.harvestCount[bed.crop] += 1;
      const cx = GRID.x + (index % GRID.cols) * (GRID.plotW + GRID.gapX) + GRID.plotW / 2;
      const cy = GRID.y + Math.floor(index / GRID.cols) * (GRID.plotH + GRID.gapY) + 40;
      state.floaters.push({ x: cx, y: cy, text: `+${crop.sellPrice} 🪙`, life: 1 });
      state.beds[index] = emptyBed();
      this.say(`Harvested ${crop.name} ${crop.emoji} for ${crop.sellPrice} coins!`);
      return EVENT_HARVEST | EVENT_COIN;
    },

    /** Buy one seed of a crop, if the coins are there. */
    buySeed(id) {
      const crop = CROPS[id];
      if (state.coins < crop.seedCost) {
        this.say(`Not enough coins for ${crop.name} seeds (${crop.seedCost} 🪙).`);
        return EVENT_FAIL;
      }
      state.coins -= crop.seedCost;
      state.seedCount[id] += 1;
      state.selectedSeed = id;
      this.say(`Bought a ${crop.name} seed for ${crop.seedCost} coins.`);
      return EVENT_COIN;
    },

    /** Add a line to the garden log, newest first, capped at three. */
    say(message) {
      state.log.unshift(message);
      if (state.log.length > 3) state.log.length = 3;
    },

    /** Advance the clock a little: particles drift, floaters fade. */
    tick(dt) {
      state.time += dt;
      for (const p of state.particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
      }
      state.particles = state.particles.filter((p) => p.life > 0);
      for (const f of state.floaters) {
        f.y -= 28 * dt;
        f.life -= dt * 0.8;
      }
      state.floaters = state.floaters.filter((f) => f.life > 0);
      for (const bed of state.beds) if (bed.justPlanted > 0) bed.justPlanted -= dt;
    },

    /** End the day: crops grow, weather is drawn, trouble may sprout. */
    endDay() {
      if (state.yearOver) return EVENT_NONE;
      let events = EVENT_NONE;
      const season = state.season;
      for (const bed of state.beds) {
        if (!bed.crop || bed.wilted) continue;
        if (bed.weed) continue; // weeds choke growth entirely
        let gain = 0;
        if (bed.watered) {
          gain = seasonMultiplier(CROPS[bed.crop], season) * WEATHERS[state.weather].growth;
          if (bed.aphids) gain *= 0.5;
          bed.dryDays = 0;
        } else {
          gain = 0.15;
          bed.dryDays += 1;
          if (bed.dryDays >= WILT_DRY_DAYS) {
            bed.wilted = true;
            this.say(`A ${CROPS[bed.crop].name} wilted from thirst! Clear it with the trowel.`);
          }
        }
        bed.growth = Math.min(CROPS[bed.crop].growDays, bed.growth + gain);
        bed.watered = false;
      }
      // A new day dawns.
      state.day += 1;
      const newSeason = seasonOfDay(state.day);
      if (newSeason !== season) {
        state.season = newSeason;
        events |= EVENT_SEASON;
        this.say(`${newSeason === 'winter' ? '❄️ Winter' : newSeason === 'autumn' ? '🍂 Autumn' : newSeason === 'summer' ? '☀️ Summer' : '🌸 Spring'} has arrived!`);
      }
      // Tomorrow's weather.
      const roll = state.rng.next();
      state.weather = roll < 0.55 ? 'sunny' : roll < 0.8 ? 'cloudy' : 'rainy';
      if (state.weather === 'rainy') {
        for (const bed of state.beds) if (bed.crop && !bed.wilted) bed.watered = true;
        this.say('🌧️ Rain overnight — every bed is watered!');
      }
      // Trouble sprouts.
      if (state.rng.next() < WEED_CHANCE) {
        const open = state.beds.map((b, i) => i).filter((i) => !state.beds[i].weed);
        if (open.length) {
          state.beds[state.rng.pick(open)].weed = true;
          this.say('A weed sprouted somewhere — click it to pull it out.');
        }
      }
      if (state.rng.next() < APHID_CHANCE) {
        const growing = state.beds.map((b, i) => i).filter((i) => state.beds[i].crop && !state.beds[i].wilted && !state.beds[i].aphids);
        if (growing.length) {
          state.beds[state.rng.pick(growing)].aphids = true;
          this.say('Aphids on a plant! Click them to shoo them off.');
        }
      }
      if (state.day > SEASONS.length * DAYS_PER_SEASON) {
        state.yearOver = true;
        state.rating = this.rateYear();
        events |= EVENT_YEAR_END;
        this.say(`The year is done! You earned ${state.earned} coins. ${state.rating}`);
      }
      return events;
    },

    /** End-of-year rating from coins earned. */
    rateYear() {
      if (state.earned >= 500) return '🏆 Legend of Sunpatch!';
      if (state.earned >= 300) return '🌟 Master Gardener!';
      if (state.earned >= 150) return '🌱 Green Thumb!';
      return '🌿 Sprout — a good first year!';
    },

    /** Burst of water droplets at a point (for the watering animation). */
    splash(x, y) {
      for (let i = 0; i < 14; i += 1) {
        state.particles.push({
          x: x + (state.rng.next() - 0.5) * 30, y,
          vx: (state.rng.next() - 0.5) * 40, vy: 60 + state.rng.next() * 90,
          life: 0.5 + state.rng.next() * 0.3, kind: 'drop',
        });
      }
    },
  };
}
