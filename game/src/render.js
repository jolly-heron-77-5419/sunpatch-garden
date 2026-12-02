// Sunpatch Garden — the renderer: one canvas, everything drawn by hand.
// The garden is the hero: beds, crops at four growth stages, water, weeds and
// pests, with the season's palette over it all. The HUD, the seed and harvest
// bars and the season calendar are drawn on the same canvas so a screenshot
// always shows the whole game at a glance.

import {
  VIEW, GRID, SEED_BAR, HARVEST_BAR, HUD, CROPS, CROP_ORDER, SEASONS,
  SEASON_LABELS, SEASON_EMOJI, PALETTES, WEATHERS, DAYS_PER_SEASON,
  GOAL_COINS, TIPS, dayInSeason,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** Round-rect helper (canvas roundRect is not in every headless build). */
function rrect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/** Small pill label, used for counts and badges. */
function pill(ctx, x, y, text, bg, fg) {
  ctx.font = 'bold 13px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 16;
  ctx.fillStyle = bg;
  rrect(ctx, x, y, w, 22, 11);
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + 8, y + 12);
  return w;
}

/** Draw one crop at a growth stage inside a bed, swaying gently. */
function drawCrop(ctx, crop, stage, x, y, w, time, aphids, wilted) {
  const cx = x + w / 2;
  const sway = Math.sin(time * 1.6 + x * 0.05) * (stage >= 2 ? 2.5 : 1);
  ctx.save();
  ctx.translate(cx + sway, y);
  if (wilted) {
    ctx.strokeStyle = '#8a6d3b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.quadraticCurveTo(-12, -18, -22, -26);
    ctx.moveTo(0, 0); ctx.quadraticCurveTo(10, -16, 20, -22);
    ctx.stroke();
    ctx.fillStyle = '#a0824f';
    ctx.font = '16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🥀', 0, -30);
    ctx.restore();
    return;
  }
  if (stage === 0) {
    // Freshly sown seeds: little dots and a first green nub.
    ctx.fillStyle = '#3d2b1a';
    for (const [dx, dy] of [[-18, -4], [0, -8], [18, -4], [-9, -12], [9, -12]]) {
      ctx.beginPath(); ctx.arc(dx, dy, 2.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = '#5da83c';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(0, -8); ctx.quadraticCurveTo(2, -16, 0, -20); ctx.stroke();
    ctx.fillStyle = '#6fbf4a';
    ctx.beginPath(); ctx.ellipse(-4, -20, 5, 2.6, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(4, -20, 5, 2.6, 0.5, 0, Math.PI * 2); ctx.fill();
  } else if (stage === 1) {
    // Sprout: two bright leaves and a thin stem.
    ctx.strokeStyle = '#4a9a2e';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(3, -18, 0, -30); ctx.stroke();
    ctx.fillStyle = '#6fbf4a';
    for (const [dx, rot] of [[-10, -0.7], [10, 0.7], [0, -1.2]]) {
      ctx.save(); ctx.translate(dx * 0.7, -26); ctx.rotate(rot);
      ctx.beginPath(); ctx.ellipse(0, 0, 11, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  } else {
    // Growing (2) and mature (3): the plant in full, fruit by crop.
    const tall = crop.id === 'sunflower' || crop.id === 'corn';
    const h = stage === 3 ? (tall ? 78 : 52) : (tall ? 52 : 34);
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = stage === 3 ? 4 : 3;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(4, -h / 2, 0, -h); ctx.stroke();
    ctx.fillStyle = crop.leaf;
    for (const [dx, dy, rot, s] of [[-13, -h * 0.45, -0.8, 1], [13, -h * 0.55, 0.8, 1], [-8, -h * 0.8, -0.4, 0.8], [9, -h * 0.75, 0.4, 0.8]]) {
      ctx.save(); ctx.translate(dx, dy); ctx.rotate(rot);
      ctx.beginPath(); ctx.ellipse(0, 0, 12 * s, 5.5 * s, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    drawFruit(ctx, crop, stage, h, time);
  }
  if (aphids) {
    ctx.fillStyle = '#2b2b2b';
    for (const [dx, dy] of [[-8, -14], [6, -22], [0, -8]]) {
      ctx.beginPath(); ctx.arc(dx, dy, 2.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', 16, -26);
  }
  ctx.restore();
}

/** The fruit / flower of a crop, per kind and stage, at the top of its stem. */
function drawFruit(ctx, crop, stage, h, time) {
  const ripe = stage === 3;
  if (crop.id === 'sunflower') {
    const r = ripe ? 17 : 10;
    ctx.fillStyle = '#f2b705';
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2 + time * 0.2;
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * r, -h + Math.sin(a) * r * 0.7, 7, 3.4, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#6b4423';
    ctx.beginPath(); ctx.arc(0, -h, r * 0.62, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3d2b1a';
    for (let i = 0; i < 5; i += 1) {
      ctx.beginPath(); ctx.arc(-5 + i * 2.5, -h - 3 + (i % 2) * 5, 1.1, 0, Math.PI * 2); ctx.fill();
    }
  } else if (crop.id === 'corn') {
    ctx.fillStyle = ripe ? '#f7c948' : '#b7d96a';
    ctx.save(); ctx.translate(0, -h - 6); ctx.rotate(0.12);
    rrect(ctx, -7, -16, 14, 30, 7); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (let i = 0; i < 3; i += 1) { ctx.fillRect(-5, -12 + i * 9, 10, 1.4); }
    ctx.restore();
    ctx.fillStyle = crop.leaf;
    ctx.beginPath(); ctx.ellipse(-9, -h + 4, 9, 4, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(9, -h + 6, 9, 4, 0.6, 0, Math.PI * 2); ctx.fill();
  } else if (crop.id === 'pumpkin') {
    const r = ripe ? 26 : 15;
    ctx.fillStyle = ripe ? crop.body : '#e8a34c';
    ctx.beginPath(); ctx.ellipse(0, -r * 0.55, r, r * 0.78, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(120,50,0,0.35)';
    ctx.lineWidth = 2;
    for (const dx of [-r * 0.45, 0, r * 0.45]) {
      ctx.beginPath(); ctx.ellipse(dx, -r * 0.55, r * 0.32, r * 0.78, 0, -Math.PI / 2.4, Math.PI / 2.4); ctx.stroke();
    }
    ctx.strokeStyle = '#4a7d2e';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, -r * 1.28); ctx.quadraticCurveTo(3, -r * 1.55, 8, -r * 1.5); ctx.stroke();
  } else if (crop.id === 'carrot') {
    // Carrots hide underground: show feathery tops, and the orange shoulder when ripe.
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = 2.5;
    for (const dx of [-10, -3, 4, 11]) {
      ctx.beginPath(); ctx.moveTo(dx * 0.6, -h * 0.4); ctx.quadraticCurveTo(dx, -h * 0.9, dx * 1.2, -h * 1.25); ctx.stroke();
    }
    if (ripe) {
      ctx.fillStyle = crop.body;
      ctx.beginPath(); ctx.ellipse(0, -6, 10, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c96a1e';
      ctx.beginPath(); ctx.ellipse(0, -2, 6, 4, 0, 0, Math.PI); ctx.fill();
    }
  } else {
    // Tomato and strawberry: round fruit hanging off the stems.
    const spots = crop.id === 'tomato'
      ? [[-14, -h * 0.55, 9], [12, -h * 0.7, 8], [0, -h * 0.35, 7]]
      : [[-13, -h * 0.5, 5], [11, -h * 0.65, 5], [0, -h * 0.3, 4.5]];
    const n = ripe ? 3 : stage === 2 ? 2 : 1;
    for (let i = 0; i < n; i += 1) {
      const [dx, dy, r] = spots[i];
      ctx.fillStyle = ripe ? crop.body : (crop.id === 'tomato' ? '#7fb069' : '#f2a0a8');
      ctx.beginPath(); ctx.arc(dx, dy, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath(); ctx.arc(dx - r * 0.3, dy - r * 0.3, r * 0.28, 0, Math.PI * 2); ctx.fill();
      if (crop.id === 'strawberry' && ripe) {
        ctx.fillStyle = '#ffe08a';
        for (const [sx, sy] of [[-2, -1], [2, 1], [0, 2]]) {
          ctx.beginPath(); ctx.arc(dx + sx, dy + sy, 0.8, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
    if (ripe) {
      ctx.fillStyle = '#fff7ae';
      ctx.font = '13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const tw = Math.sin(time * 3) * 0.5 + 0.5;
      ctx.globalAlpha = 0.35 + tw * 0.65;
      ctx.fillText('✦', -20, -h - 8);
      ctx.fillText('✦', 20, -h - 16);
      ctx.globalAlpha = 1;
    }
  }
}

/** One garden bed: soil, crop, water sheen, weed and hover ring. */
function drawBed(ctx, bed, index, world, time, hover) {
  const col = index % GRID.cols;
  const row = Math.floor(index / GRID.cols);
  const x = GRID.x + col * (GRID.plotW + GRID.gapX);
  const y = GRID.y + row * (GRID.plotH + GRID.gapY);
  const pal = PALETTES[world.state.season];
  // Soil mound.
  ctx.fillStyle = bed.watered ? pal.soil : pal.soilDry;
  rrect(ctx, x, y + 34, GRID.plotW, GRID.plotH - 34, 14);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  rrect(ctx, x + 6, y + GRID.plotH - 18, GRID.plotW - 12, 10, 5);
  ctx.fill();
  // Furrows.
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 2;
  for (const fy of [y + 52, y + 72, y + 92]) {
    ctx.beginPath(); ctx.moveTo(x + 12, fy); ctx.lineTo(x + GRID.plotW - 12, fy); ctx.stroke();
  }
  // Watered sheen + droplet badge.
  if (bed.watered && bed.crop) {
    ctx.fillStyle = 'rgba(90,160,255,0.20)';
    rrect(ctx, x + 4, y + 38, GRID.plotW - 8, GRID.plotH - 42, 12);
    ctx.fill();
    ctx.font = '15px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('💧', x + GRID.plotW - 8, y + 54);
  }
  if (bed.crop) {
    drawCrop(ctx, CROPS[bed.crop], world.stageOf(bed), x + 8, y + GRID.plotH - 22, GRID.plotW - 16, time, bed.aphids, bed.wilted);
  }
  if (bed.weed) {
    ctx.strokeStyle = '#2e7d32';
    ctx.lineWidth = 3;
    for (const dx of [-24, -8, 8, 24]) {
      ctx.beginPath();
      ctx.moveTo(x + GRID.plotW / 2 + dx, y + GRID.plotH - 22);
      ctx.quadraticCurveTo(x + GRID.plotW / 2 + dx - 4, y + GRID.plotH - 48, x + GRID.plotW / 2 + dx + 6, y + GRID.plotH - 58);
      ctx.stroke();
    }
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('click to pull!', x + GRID.plotW / 2, y + 30);
  }
  if (world.isMature(bed)) {
    pill(ctx, x + 10, y + 8, 'READY!', '#ffd23f', '#5b3a00');
  } else if (bed.crop && !bed.wilted) {
    const crop = CROPS[bed.crop];
    const pct = Math.round((bed.growth / crop.growDays) * 100);
    pill(ctx, x + 10, y + 8, `${crop.name} ${pct}%`, 'rgba(0,0,0,0.45)', '#fff');
  }
  if (hover === index) {
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 3;
    rrect(ctx, x - 3, y + 31, GRID.plotW + 6, GRID.plotH - 31, 16);
    ctx.stroke();
  }
  return { x, y, w: GRID.plotW, h: GRID.plotH };
}

/** Sky, sun, hills and drifting season bits behind the garden. */
function drawBackground(ctx, state, time) {
  const pal = PALETTES[state.season];
  const sky = ctx.createLinearGradient(0, 0, 0, 300);
  sky.addColorStop(0, pal.sky);
  sky.addColorStop(1, pal.sky2);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Sun (or pale winter sun).
  ctx.fillStyle = state.season === 'winter' ? '#fff8dc' : '#ffd94d';
  ctx.beginPath(); ctx.arc(1190, 42, 24, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,217,77,0.25)';
  ctx.beginPath(); ctx.arc(1190, 42, 36, 0, Math.PI * 2); ctx.fill();
  // Clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const [cx, cy, s] of [[180, 34, 1], [520, 26, 0.7], [860, 40, 0.85]]) {
    const drift = ((time * 6 + cx) % 1400) - 60;
    ctx.beginPath();
    ctx.ellipse(drift, cy, 34 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(drift + 22 * s, cy + 4, 24 * s, 10 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Rolling hills and the lawn the beds sit on.
  ctx.fillStyle = pal.hill;
  ctx.beginPath();
  ctx.moveTo(0, 78);
  ctx.quadraticCurveTo(320, 48, 640, 72);
  ctx.quadraticCurveTo(960, 96, 1280, 66);
  ctx.lineTo(1280, 130); ctx.lineTo(0, 130);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = pal.grass;
  ctx.fillRect(0, 58, VIEW.width, VIEW.height - 58);
  ctx.fillStyle = pal.grass2;
  for (let i = 0; i < 40; i += 1) {
    const gx = (i * 97) % VIEW.width;
    ctx.fillRect(gx, 330 + (i % 3) * 40, 26, 3);
  }
  // Season ambience: petals, leaves, snow or fireflies.
  if (state.season === 'spring') {
    ctx.fillStyle = 'rgba(255,183,213,0.9)';
    for (let i = 0; i < 10; i += 1) {
      const px = ((i * 173 + time * 14) % 1300) - 10;
      const py = 60 + ((i * 67 + time * 22) % 300);
      ctx.beginPath(); ctx.ellipse(px, py, 4, 2.6, Math.sin(time + i), 0, Math.PI * 2); ctx.fill();
    }
  } else if (state.season === 'autumn') {
    ctx.fillStyle = 'rgba(232,106,44,0.85)';
    for (let i = 0; i < 10; i += 1) {
      const px = ((i * 211 + time * 20) % 1300) - 10;
      const py = 60 + ((i * 83 + time * 34) % 300);
      ctx.save(); ctx.translate(px, py); ctx.rotate(time * 2 + i);
      ctx.fillRect(-4, -2.4, 8, 4.8); ctx.restore();
    }
  } else if (state.season === 'winter') {
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    for (let i = 0; i < 24; i += 1) {
      const px = ((i * 151 + time * 10) % 1300) - 10;
      const py = 60 + ((i * 97 + time * 26) % 320);
      ctx.beginPath(); ctx.arc(px, py, 2.2, 0, Math.PI * 2); ctx.fill();
    }
  }
  // A butterfly in the warm seasons.
  if (state.season === 'spring' || state.season === 'summer') {
    const bx = 300 + Math.sin(time * 0.5) * 120;
    const by = 84 + Math.cos(time * 0.9) * 10;
    const flap = Math.sin(time * 14) * 0.6;
    ctx.fillStyle = '#ff9ecf';
    ctx.save(); ctx.translate(bx, by);
    ctx.beginPath(); ctx.ellipse(-5, 0, 6, 4, -0.5 - flap, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(5, 0, 6, 4, 0.5 + flap, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

/** The top bar: title, coins, the season calendar, day and End Day. */
function drawHud(ctx, state) {
  ctx.fillStyle = 'rgba(20,40,20,0.55)';
  rrect(ctx, 0, 0, VIEW.width, HUD.height, 0);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('🌻 Sunpatch Garden', 16, 34);
  pill(ctx, 268, 15, `🪙 ${state.coins} coins`, '#ffd23f', '#5b3a00');
  pill(ctx, 396, 15, `Earned ${state.earned} / ${GOAL_COINS}`, 'rgba(255,255,255,0.25)', '#fff');
  // Season calendar: four season boxes, each with its five day-dots.
  const calX = 580;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText('SEASON CALENDAR', calX, 14);
  SEASONS.forEach((season, si) => {
    const bx = calX + si * 104;
    const active = state.season === season;
    ctx.fillStyle = active ? '#fff' : 'rgba(255,255,255,0.22)';
    rrect(ctx, bx, 18, 96, 28, 8);
    ctx.fill();
    ctx.fillStyle = active ? '#2e5d23' : '#fff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${SEASON_EMOJI[season]} ${SEASON_LABELS[season]}`, bx + 7, 30);
    for (let d = 0; d < DAYS_PER_SEASON; d += 1) {
      const done = si < SEASONS.indexOf(state.season) || (active && d < dayInSeason(state.day));
      ctx.fillStyle = done ? (active ? '#2e7d32' : '#fff') : 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.arc(bx + 12 + d * 16, 40, 3.4, 0, Math.PI * 2); ctx.fill();
    }
  });
  // Day + weather + End Day button.
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Day ${state.day} / 20`, 1010, 25);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(`${WEATHERS[state.weather].emoji} ${WEATHERS[state.weather].label}`, 1010, 43);
  ctx.fillStyle = '#ff8c42';
  rrect(ctx, 1130, 10, 134, 34, 9);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('🌙 End Day ⏎', 1197, 32);
}

/** The tool shelf on the right of the garden: the can in hand, the trowel. */
function drawToolShelf(ctx, state) {
  const x = 1118;
  ctx.fillStyle = 'rgba(20,40,20,0.5)';
  rrect(ctx, x, GRID.y, 142, 268, 14);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('IN HAND', x + 71, GRID.y + 22);
  // Watering can (selected tool is highlighted).
  drawWateringCan(ctx, x + 71, GRID.y + 78, 1, state.tool === 'can');
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('Watering Can [Q]', x + 71, GRID.y + 118);
  ctx.fillStyle = state.tool === 'can' ? '#ffd23f' : 'rgba(255,255,255,0.5)';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(state.tool === 'can' ? '● IN HAND' : '○ press Q', x + 71, GRID.y + 136);
  // Trowel.
  drawTrowel(ctx, x + 71, GRID.y + 186, state.tool === 'trowel');
  ctx.fillStyle = '#fff';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('Trowel [E]', x + 71, GRID.y + 222);
  ctx.fillStyle = state.tool === 'trowel' ? '#ffd23f' : 'rgba(255,255,255,0.5)';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(state.tool === 'trowel' ? '● IN HAND' : '○ press E', x + 71, GRID.y + 240);
}

/** The watering can, drawn big in the tool shelf and small at the cursor. */
function drawWateringCan(ctx, x, y, scale, active) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  if (active) {
    ctx.fillStyle = 'rgba(255,210,63,0.25)';
    ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.fill();
  }
  // Body.
  ctx.fillStyle = '#4aa3df';
  rrect(ctx, -22, -12, 36, 28, 8);
  ctx.fill();
  ctx.fillStyle = '#3a8ac2';
  rrect(ctx, -22, 8, 36, 8, 4);
  ctx.fill();
  // Spout with rose head.
  ctx.strokeStyle = '#3a8ac2';
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(12, -4); ctx.lineTo(30, -14); ctx.stroke();
  ctx.fillStyle = '#7cc4ef';
  ctx.beginPath(); ctx.arc(32, -15, 7, 0, Math.PI * 2); ctx.fill();
  // Handle.
  ctx.strokeStyle = '#2f6ea3';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-20, -8); ctx.quadraticCurveTo(-34, -16, -26, -26); ctx.quadraticCurveTo(-14, -30, -8, -18); ctx.stroke();
  // Water drops from the rose.
  ctx.fillStyle = '#9fd8ff';
  for (const [dx, dy] of [[30, -4], [36, 0], [26, 2]]) {
    ctx.beginPath(); ctx.arc(dx, dy, 2.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

/** The trowel for clearing wilted plants. */
function drawTrowel(ctx, x, y, active) {
  ctx.save();
  ctx.translate(x, y);
  if (active) {
    ctx.fillStyle = 'rgba(255,210,63,0.25)';
    ctx.beginPath(); ctx.arc(0, 0, 32, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#c0c8d0';
  ctx.beginPath();
  ctx.moveTo(0, 22); ctx.quadraticCurveTo(-12, 4, -6, -14); ctx.quadraticCurveTo(0, -22, 6, -14);
  ctx.quadraticCurveTo(12, 4, 0, 22);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8b5a2b';
  ctx.fillRect(-3, 20, 6, 16);
  ctx.restore();
}

/** The seed + harvest inventory bars along the bottom. */
function drawInventory(ctx, state, world, hover) {
  // Seed cards: one per crop — emoji, name, seeds owned, price, hotkey.
  CROP_ORDER.forEach((id, i) => {
    const crop = CROPS[id];
    const x = SEED_BAR.x + i * (SEED_BAR.cardW + SEED_BAR.gap);
    const y = SEED_BAR.y;
    const selected = state.selectedSeed === id;
    ctx.fillStyle = selected ? '#fff8e1' : 'rgba(255,255,255,0.88)';
    rrect(ctx, x, y, SEED_BAR.cardW, SEED_BAR.cardH, 10);
    ctx.fill();
    if (selected) {
      ctx.strokeStyle = '#ff8c42';
      ctx.lineWidth = 3;
      rrect(ctx, x, y, SEED_BAR.cardW, SEED_BAR.cardH, 10);
      ctx.stroke();
    }
    ctx.font = '24px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(crop.emoji, x + 8, y + 32);
    ctx.fillStyle = '#2e4a22';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(crop.name, x + 40, y + 20);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = '#5a6b52';
    ctx.fillText(`seeds ×${state.seedCount[id]}`, x + 40, y + 36);
    ctx.fillStyle = '#8a6d1f';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(`🪙 ${crop.seedCost}  [${i + 1}]`, x + 8, y + 58);
    ctx.fillStyle = '#7a4a8a';
    ctx.font = '10px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(crop.fav === state.season ? '★ loves ' + SEASON_LABELS[state.season] : '♥ ' + SEASON_LABELS[crop.fav], x + SEED_BAR.cardW - 8, y + 58);
    ctx.textAlign = 'left';
    if (hover === `seed:${id}`) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      rrect(ctx, x - 2, y - 2, SEED_BAR.cardW + 4, SEED_BAR.cardH + 4, 12);
      ctx.stroke();
    }
  });
  // Harvest bar: what the basket holds, by crop, plus the goal meter.
  const hx = HARVEST_BAR.x;
  const hy = HARVEST_BAR.y;
  ctx.fillStyle = 'rgba(20,40,20,0.55)';
  rrect(ctx, hx, hy, HARVEST_BAR.w, HARVEST_BAR.h, 10);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('🧺 HARVEST', hx + 10, hy + 18);
  ctx.font = '13px system-ui, sans-serif';
  let cx = hx + 10;
  for (const id of CROP_ORDER) {
    const n = state.harvestCount[id];
    ctx.fillText(`${CROPS[id].emoji}×${n}`, cx, hy + 40);
    cx += 50;
  }
  const goalRatio = Math.min(1, state.earned / GOAL_COINS);
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  rrect(ctx, hx + 10, hy + 54, HARVEST_BAR.w - 20, 10, 5);
  ctx.fill();
  ctx.fillStyle = '#ffd23f';
  rrect(ctx, hx + 10, hy + 54, (HARVEST_BAR.w - 20) * goalRatio, 10, 5);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = '10px system-ui, sans-serif';
  ctx.fillText(`Goal ${GOAL_COINS} 🪙 earned — ${state.earned} so far`, hx + 10, hy + 74);
}

/** The garden-log strip between the beds and the inventory. */
function drawLog(ctx, state) {
  ctx.fillStyle = 'rgba(20,40,20,0.45)';
  rrect(ctx, 20, 342, 1098, 32, 9);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`📖 ${state.log[0] ?? ''}`, 34, 363);
}

/** Water droplets and floating "+coins" texts. */
function drawEffects(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 2));
    ctx.fillStyle = '#7cc4ef';
    ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 3;
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

/** Title, pause and year-end overlays. */
function drawOverlay(ctx, state, screen, best) {
  if (screen === SCREEN_TITLE) {
    ctx.fillStyle = 'rgba(20,40,20,0.45)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🌻 Sunpatch Garden', VIEW.width / 2, 130);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText('Plant seeds. Water them. Harvest the seasons.', VIEW.width / 2, 168);
    ctx.fillStyle = '#fff';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('1–6 pick a seed · click a bed to plant · Q watering can · E trowel', VIEW.width / 2, 218);
    ctx.fillText('Click a ripe crop to harvest it · ⏎ End Day to grow · rain waters for free', VIEW.width / 2, 244);
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText(`💡 ${TIPS[0]}`, VIEW.width / 2, 286);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('▶ Click or press Space to start', VIEW.width / 2, 336);
    if (best > 0) {
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillStyle = '#cfe8c0';
      ctx.fillText(`Best year so far: ${best} coins earned`, VIEW.width / 2, 372);
    }
  } else if (screen === SCREEN_PAUSED) {
    ctx.fillStyle = 'rgba(20,40,20,0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⏸ Paused', VIEW.width / 2, 220);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Press P or Esc to keep gardening', VIEW.width / 2, 258);
  } else if (screen === SCREEN_OVER) {
    ctx.fillStyle = 'rgba(20,40,20,0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🎉 The year is done!', VIEW.width / 2, 150);
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText(`${state.rating}`, VIEW.width / 2, 196);
    ctx.fillText(`You earned ${state.earned} coins and harvested ${state.harvested} crops.`, VIEW.width / 2, 232);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = '#cfe8c0';
    ctx.fillText('Press Space to start a new year in the garden.', VIEW.width / 2, 272);
  }
}

/** The tool in hand, drawn at the mouse cursor while playing. */
function drawCursor(ctx, state, mouse) {
  if (!mouse.inside) return;
  if (state.tool === 'can') {
    drawWateringCan(ctx, mouse.x - 6, mouse.y - 14, 0.72, false);
  } else {
    drawTrowel(ctx, mouse.x, mouse.y - 6, false);
  }
  // Seed in hand: the selected seed's emoji rides beside the cursor.
  if (state.tool === 'seed') {
    ctx.font = '22px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(CROPS[state.selectedSeed].emoji, mouse.x + 4, mouse.y - 8);
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText(CROPS[state.selectedSeed].name, mouse.x + 4, mouse.y + 12);
  }
}

/** Create the renderer for a canvas. `draw(state, screen, ui)` paints a frame. */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  return {
    draw(state, screen, ui) {
      const time = ui.frozenTime ?? state.time;
      ctx.clearRect(0, 0, VIEW.width, VIEW.height);
      drawBackground(ctx, state, time);
      for (let i = 0; i < state.beds.length; i += 1) {
        drawBed(ctx, state.beds[i], i, ui.world, time, ui.hoverBed);
      }
      drawToolShelf(ctx, state);
      drawLog(ctx, state);
      drawInventory(ctx, state, null, ui.hoverSeed);
      drawHud(ctx, state);
      drawEffects(ctx, state);
      if (ui.banner) {
        // The season banner rides on the log strip, never over the beds.
        ctx.fillStyle = 'rgba(20,40,20,0.65)';
        rrect(ctx, VIEW.width / 2 - 260, 340, 520, 36, 12);
        ctx.fill();
        ctx.fillStyle = '#ffd23f';
        ctx.font = 'bold 22px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ui.banner, VIEW.width / 2, 364);
      }
      if (screen === SCREEN_PLAY) drawCursor(ctx, state, ui.mouse);
      drawOverlay(ctx, state, screen, ui.best);
    },
  };
}
