// Sunpatch Garden — boot and the one loop: input is read every frame, the
// world advances in fixed 1/60 s steps, and the renderer paints what is
// there. The game moves between four screens: title, play, paused and year
// over. Clicks land on beds, seed cards, the tool shelf or the End Day button.
//
// ?seed=N fixes the weather and trouble pattern. ?shot=plant|grow|harvest|
// seasons (with &seed=N) stages that scene instead of running the loop,
// paints it twice and sets window.__shotReady for a screenshot.

import { GRID, SEED_BAR, CROP_ORDER, CROPS, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld, EVENT_COIN, EVENT_HARVEST, EVENT_PLANT, EVENT_SEASON,
  EVENT_WATER, EVENT_WEED, EVENT_YEAR_END, EVENT_APHID,
} from './world.js';
import { ACTION_CONFIRM, ACTION_END_DAY, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();
const input = createInput(canvas);

/** Best year ever, kept in local storage (or 0 when storage is off). */
function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem('sunpatch-best') ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem('sunpatch-best', String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

/** Which bed, if any, a logical point falls in. */
function bedAt(x, y) {
  for (let i = 0; i < world.state.beds.length; i += 1) {
    const col = i % GRID.cols;
    const row = Math.floor(i / GRID.cols);
    const bx = GRID.x + col * (GRID.plotW + GRID.gapX);
    const by = GRID.y + row * (GRID.plotH + GRID.gapY);
    if (x >= bx && x < bx + GRID.plotW && y >= by && y < by + GRID.plotH) return i;
  }
  return -1;
}

/** Which seed card, if any, a logical point falls in. */
function seedAt(x, y) {
  if (y < SEED_BAR.y || y >= SEED_BAR.y + SEED_BAR.cardH) return null;
  for (let i = 0; i < CROP_ORDER.length; i += 1) {
    const sx = SEED_BAR.x + i * (SEED_BAR.cardW + SEED_BAR.gap);
    if (x >= sx && x < sx + SEED_BAR.cardW) return CROP_ORDER[i];
  }
  return null;
}

function inRect(x, y, rx, ry, rw, rh) {
  return x >= rx && x < rx + rw && y >= ry && y < ry + rh;
}

/** Play the right sound for the events a world call returned. */
function soundFor(events) {
  if (events & EVENT_YEAR_END) audio.fanfare();
  else if (events & EVENT_SEASON) audio.season();
  if (events & EVENT_HARVEST) audio.harvest();
  else if (events & EVENT_PLANT) audio.plant();
  else if (events & EVENT_WATER) audio.water();
  else if (events & EVENT_WEED) audio.weed();
  else if (events & EVENT_APHID) audio.click();
  if (events & EVENT_COIN) audio.coin();
}

/** A staged screenshot scene: paint twice, then flag readiness. */
function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, {
      world,
      mouse: input.mouse,
      hoverBed: -1,
      hoverSeed: null,
      banner: scene.banner,
      frozenTime: scene.frozenTime,
      best: readBest(),
    });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

/** The live game. */
function runGame() {
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Plant a seed, water it, and harvest when it is ripe.');
  }

  function endYear() {
    screen = SCREEN_OVER;
    if (world.state.earned > best) {
      best = world.state.earned;
      saveBest(best);
    }
    announce(`The year is done. You earned ${world.state.earned} coins. ${world.state.rating}`);
  }

  /** Apply the tool in hand to a bed: harvest, weed, water, clear or plant. */
  function useToolOnBed(index) {
    const bed = world.state.beds[index];
    let events = 0;
    if (bed.weed) {
      events = world.weedAt(index);
    } else if (bed.aphids) {
      events = world.aphidAt(index);
    } else if (world.isMature(bed)) {
      events = world.harvestAt(index);
    } else if (bed.wilted) {
      events = world.clearAt(index);
    } else if (bed.crop) {
      if (world.state.tool === 'can') {
        events = world.waterAt(index);
        if (events & EVENT_WATER) {
          const col = index % GRID.cols;
          const row = Math.floor(index / GRID.cols);
          world.splash(
            GRID.x + col * (GRID.plotW + GRID.gapX) + GRID.plotW / 2,
            GRID.y + row * (GRID.plotH + GRID.gapY) + 60,
          );
        }
      } else {
        world.say('That plant is growing — water it with the can (Q).');
      }
    } else if (world.state.tool === 'seed') {
      events = world.plantAt(index);
    } else if (world.state.tool === 'can') {
      world.say('Nothing planted here yet — pick a seed (1–6) and plant it first.');
    } else {
      world.say('Nothing to clear here.');
    }
    soundFor(events);
  }

  /** One click, routed to a button, a seed card or a bed. */
  function handleClick(x, y) {
    audio.unlock();
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      startGame();
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    // End Day button, top right.
    if (inRect(x, y, 1130, 10, 134, 34)) {
      const events = world.endDay();
      soundFor(events);
      if (events & EVENT_YEAR_END) endYear();
      return;
    }
    // Tool shelf: watering can and trowel.
    if (inRect(x, y, 1118, GRID.y, 142, 268)) {
      if (y < GRID.y + 140) {
        world.state.tool = 'can';
        world.say('Watering can in hand — click a planted bed to water it.');
      } else {
        world.state.tool = 'trowel';
        world.say('Trowel in hand — click a wilted plant to clear it.');
      }
      audio.click();
      return;
    }
    // Seed cards: select the seed (and buy one more with a second click).
    const seedId = seedAt(x, y);
    if (seedId) {
      if (world.state.selectedSeed === seedId && world.state.tool === 'seed') {
        const events = world.buySeed(seedId);
        soundFor(events);
      } else {
        world.state.selectedSeed = seedId;
        world.state.tool = 'seed';
        world.say(`${CROPS[seedId].name} seeds selected — click an empty bed to plant. Click again to buy more.`);
        audio.click();
      }
      return;
    }
    // A bed.
    const bedIndex = bedAt(x, y);
    if (bedIndex >= 0) useToolOnBed(bedIndex);
  }

  /** Keyboard: 1-6 seeds, Q can, E trowel, Space/Enter, P pause, M mute. */
  function handleKeys() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      world.say(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
      return;
    }
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      if (actions & ACTION_CONFIRM) startGame();
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (actions & ACTION_END_DAY) {
      const events = world.endDay();
      soundFor(events);
      if (events & EVENT_YEAR_END) endYear();
      return;
    }
    for (let i = 0; i < CROP_ORDER.length; i += 1) {
      if (input.isDown(String(i + 1))) {
        const id = CROP_ORDER[i];
        world.state.selectedSeed = id;
        world.state.tool = 'seed';
        world.say(`${CROPS[id].name} seeds selected — click an empty bed to plant.`);
      }
    }
    if (input.isDown('q')) {
      world.state.tool = 'can';
      world.say('Watering can in hand.');
    }
    if (input.isDown('e')) {
      world.state.tool = 'trowel';
      world.say('Trowel in hand.');
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleKeys();
    for (const click of input.takeClicks()) handleClick(click.x, click.y);
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        world.tick(STEP);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const mouse = input.mouse;
    renderer.draw(world.state, screen, {
      world,
      mouse,
      hoverBed: screen === SCREEN_PLAY ? bedAt(mouse.x, mouse.y) : -1,
      hoverSeed: screen === SCREEN_PLAY ? seedAt(mouse.x, mouse.y) : null,
      banner: null,
      frozenTime: null,
      best,
    });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Sunpatch Garden. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
