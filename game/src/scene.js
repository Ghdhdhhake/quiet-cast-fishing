// Quiet Cast scenery: the whole lake is painted in code — sky, hills, pines,
// water, dock and angler — and its colours follow the hour of the day.

export const W = 1280;
export const H = 720;
export const WATER_Y = 302;
export const DOCK_Y = 296;
export const ANGLER_X = 268;

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const sceneryRng = mulberry(20261214);
const PINES = Array.from({ length: 90 }, () => ({ x: sceneryRng() * W, s: 0.5 + sceneryRng() * 1.15, tone: sceneryRng() }));
const STARS = Array.from({ length: 70 }, () => ({ x: sceneryRng() * W, y: sceneryRng() * 210, r: 0.6 + sceneryRng() * 1.4, tw: sceneryRng() * 6.28 }));
const PLANTS = Array.from({ length: 46 }, () => ({ x: 30 + sceneryRng() * (W - 60), h: 34 + sceneryRng() * 95, lean: sceneryRng() * 6.28, tone: sceneryRng() }));
const ROCKS = Array.from({ length: 26 }, () => ({ x: sceneryRng() * W, w: 26 + sceneryRng() * 90, h: 10 + sceneryRng() * 26, tone: sceneryRng() }));
const SPARKLES = Array.from({ length: 130 }, () => ({ x: sceneryRng() * W, y: WATER_Y + 4 + sceneryRng() * 120, p: sceneryRng() * 6.28, w: 5 + sceneryRng() * 16 }));
const CLOUDS = Array.from({ length: 9 }, (_, i) => ({ x: sceneryRng() * W, y: 26 + sceneryRng() * 130, s: 0.6 + sceneryRng() * 1.3, v: 2.5 + sceneryRng() * 5, seed: i * 1.7 }));

function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(a, b, t) {
  const ca = hexRgb(a), cb = hexRgb(b);
  return `rgb(${ca.map((v, i) => Math.round(v + (cb[i] - v) * t)).join(',')})`;
}

// Colour script for the day: [hour, skyTop, skyLow, sun, hillFar, hillNear, waterTop, waterDeep]
const DAY_SCRIPT = [
  [6.0,  '#3d4a7a', '#f2a56b', '#ffd9a0', '#5d6a96', '#33455e', '#7d94b8', '#1d3350'],
  [8.0,  '#6fa8d8', '#cfe6f2', '#fff3cf', '#7d9bb5', '#46655a', '#6fb3c9', '#1f4d63'],
  [12.5, '#4f9fd8', '#d8f0f7', '#fffbe8', '#8fb4c4', '#527a63', '#5fb8cf', '#175a74'],
  [16.5, '#5d9fd0', '#f2e2bc', '#ffedb8', '#86a8b0', '#4d705c', '#62aec4', '#1c546e'],
  [18.8, '#6a5f9e', '#f7b267', '#ffc98a', '#6d6395', '#3d4a63', '#7d8fb8', '#22365c'],
  [20.0, '#2c3358', '#c96f4a', '#ffb37a', '#454e78', '#26324a', '#55689c', '#16263f'],
];

export function paletteFor(hour) {
  const h = Math.max(6, Math.min(20, hour));
  let i = 0;
  while (i < DAY_SCRIPT.length - 2 && DAY_SCRIPT[i + 1][0] < h) i++;
  const a = DAY_SCRIPT[i], b = DAY_SCRIPT[i + 1];
  const t = Math.max(0, Math.min(1, (h - a[0]) / (b[0] - a[0])));
  return {
    skyTop: mix(a[1], b[1], t), skyLow: mix(a[2], b[2], t), sun: mix(a[3], b[3], t),
    hillFar: mix(a[4], b[4], t), hillNear: mix(a[5], b[5], t),
    waterTop: mix(a[6], b[6], t), waterDeep: mix(a[7], b[7], t),
    dusk: Math.max(0, (h - 17.6) / 2.4), dawn: Math.max(0, 1 - (h - 6) / 2.2),
  };
}

export function sunPosition(hour) {
  const t = (hour - 6) / 14; // 6:00 left horizon, 20:00 right horizon
  return { x: 140 + t * 1000, y: WATER_Y - 26 - Math.sin(t * Math.PI) * 215, t };
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function pine(ctx, x, baseY, s, colour) {
  ctx.fillStyle = colour;
  ctx.fillRect(x - 1.6 * s, baseY - 8 * s, 3.2 * s, 9 * s);
  for (let i = 0; i < 3; i++) {
    const wHalf = (17 - i * 4.4) * s;
    const yTop = baseY - (20 + i * 15) * s;
    ctx.beginPath();
    ctx.moveTo(x - wHalf, yTop + 20 * s);
    ctx.lineTo(x, yTop);
    ctx.lineTo(x + wHalf, yTop + 20 * s);
    ctx.closePath();
    ctx.fill();
  }
}

export function drawBackdrop(ctx, view) {
  const pal = view.palette;
  const sky = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  sky.addColorStop(0, pal.skyTop);
  sky.addColorStop(1, pal.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, WATER_Y + 2);

  // Early stars fade as the sun climbs, and return at dusk.
  const starAlpha = Math.max(pal.dawn, pal.dusk) * 0.75;
  if (starAlpha > 0.03) {
    for (const s of STARS) {
      ctx.globalAlpha = starAlpha * (0.45 + 0.55 * Math.abs(Math.sin(view.t * 0.9 + s.tw)));
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.29); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Sun with a soft halo.
  const sun = sunPosition(view.hour);
  const halo = ctx.createRadialGradient(sun.x, sun.y, 4, sun.x, sun.y, 130);
  halo.addColorStop(0, 'rgba(255,240,200,0.85)');
  halo.addColorStop(0.35, 'rgba(255,214,150,0.32)');
  halo.addColorStop(1, 'rgba(255,214,150,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sun.x - 135, sun.y - 135, 270, 270);
  ctx.fillStyle = pal.sun;
  ctx.beginPath(); ctx.arc(sun.x, sun.y, 27, 0, 6.29); ctx.fill();

  // Drifting clouds, greyed by overcast and drizzle.
  const grey = view.weather.id === 'overcast' || view.weather.id === 'drizzle';
  for (const c of CLOUDS) {
    const x = ((c.x + view.t * c.v * (1 + view.weather.wind)) % (W + 320)) - 160;
    ctx.fillStyle = grey ? 'rgba(150,162,178,0.75)' : 'rgba(255,252,246,0.82)';
    for (let i = 0; i < 5; i++) {
      const px = x + Math.cos(c.seed + i * 1.25) * 44 * c.s;
      const py = c.y + Math.sin(c.seed + i * 2.1) * 9 * c.s;
      ctx.beginPath();
      ctx.ellipse(px, py, (34 + (i % 3) * 15) * c.s, 15 * c.s, 0, 0, 6.29);
      ctx.fill();
    }
  }

  // Distant birds crossing now and then.
  ctx.strokeStyle = 'rgba(40,55,75,0.75)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const bx = ((view.t * (13 + i * 4) + i * 430) % (W + 200)) - 100;
    const by = 74 + i * 30 + Math.sin(view.t * 0.8 + i * 2) * 7;
    const flap = Math.sin(view.t * 7 + i * 1.8) * 4;
    ctx.beginPath();
    ctx.moveTo(bx - 9, by - flap); ctx.quadraticCurveTo(bx - 3, by + 2, bx, by);
    ctx.quadraticCurveTo(bx + 3, by + 2, bx + 9, by - flap);
    ctx.stroke();
  }

  // Two hill ridges, then the pine shore.
  ctx.fillStyle = pal.hillFar;
  ctx.beginPath();
  ctx.moveTo(0, WATER_Y);
  ctx.lineTo(0, 218);
  ctx.quadraticCurveTo(210, 128, 430, 196);
  ctx.quadraticCurveTo(650, 108, 880, 188);
  ctx.quadraticCurveTo(1090, 132, W, 206);
  ctx.lineTo(W, WATER_Y);
  ctx.closePath(); ctx.fill();

  ctx.fillStyle = pal.hillNear;
  ctx.beginPath();
  ctx.moveTo(0, WATER_Y);
  ctx.lineTo(0, 262);
  ctx.quadraticCurveTo(300, 196, 590, 248);
  ctx.quadraticCurveTo(900, 192, W, 254);
  ctx.lineTo(W, WATER_Y);
  ctx.closePath(); ctx.fill();

  for (const p of PINES) {
    const shoreY = WATER_Y - 4 - Math.abs(Math.sin(p.x * 0.004)) * 22;
    pine(ctx, p.x, shoreY, p.s, p.tone > 0.5 ? 'rgba(28,54,44,0.92)' : 'rgba(36,68,52,0.92)');
  }
  // Far shore sand line.
  ctx.fillStyle = 'rgba(232,214,170,0.8)';
  ctx.fillRect(0, WATER_Y - 3, W, 4);
}

export function drawWater(ctx, view) {
  const pal = view.palette;
  const water = ctx.createLinearGradient(0, WATER_Y, 0, H);
  water.addColorStop(0, pal.waterTop);
  water.addColorStop(0.35, mix('#2e7d99', '#274a72', pal.dusk));
  water.addColorStop(1, pal.waterDeep);
  ctx.fillStyle = water;
  ctx.fillRect(0, WATER_Y, W, H - WATER_Y);

  // Sunlight column shimmering down from the surface.
  const sun = sunPosition(view.hour);
  const column = ctx.createLinearGradient(sun.x - 90, 0, sun.x + 90, 0);
  column.addColorStop(0, 'rgba(255,236,190,0)');
  column.addColorStop(0.5, `rgba(255,236,190,${0.16 + pal.dusk * 0.14})`);
  column.addColorStop(1, 'rgba(255,236,190,0)');
  ctx.fillStyle = column;
  ctx.fillRect(sun.x - 90, WATER_Y, 180, H - WATER_Y);

  // Slanted god rays in the shallows.
  ctx.save();
  ctx.globalAlpha = 0.07 + (1 - pal.dusk) * 0.05;
  ctx.fillStyle = '#fff7dd';
  for (let i = 0; i < 6; i++) {
    const rx = 120 + i * 205 + Math.sin(view.t * 0.24 + i * 1.9) * 26;
    ctx.beginPath();
    ctx.moveTo(rx, WATER_Y);
    ctx.lineTo(rx + 42, WATER_Y);
    ctx.lineTo(rx + 132, WATER_Y + 260);
    ctx.lineTo(rx + 52, WATER_Y + 260);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();

  // Depth shelves: soft bands the player can learn to read.
  ctx.fillStyle = 'rgba(255,255,255,0.045)';
  ctx.fillRect(0, 428, W, 3);
  ctx.fillRect(0, 538, W, 3);
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.fillRect(0, 538, W, H - 538);

  // Lake bed, rocks and swaying weed.
  ctx.fillStyle = mix('#8a7a55', '#3d4356', pal.dusk);
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, H - 34);
  ctx.quadraticCurveTo(340, H - 58, 700, H - 38);
  ctx.quadraticCurveTo(1020, H - 62, W, H - 40);
  ctx.lineTo(W, H);
  ctx.closePath(); ctx.fill();
  for (const r of ROCKS) {
    ctx.fillStyle = r.tone > 0.5 ? 'rgba(96,104,112,0.9)' : 'rgba(74,84,94,0.9)';
    ctx.beginPath();
    ctx.ellipse(r.x, H - 26, r.w / 2, r.h / 2, 0, Math.PI, 6.29);
    ctx.fill();
  }
  ctx.lineCap = 'round';
  for (const p of PLANTS) {
    const sway = Math.sin(view.t * 1.15 + p.lean) * 9;
    ctx.strokeStyle = p.tone > 0.45 ? 'rgba(64,138,92,0.75)' : 'rgba(44,110,84,0.75)';
    ctx.lineWidth = 4;
    for (let blade = -1; blade <= 1; blade++) {
      ctx.beginPath();
      ctx.moveTo(p.x + blade * 6, H - 30);
      ctx.quadraticCurveTo(p.x + blade * 9 + sway * 0.4, H - 30 - p.h * 0.55, p.x + blade * 12 + sway, H - 30 - p.h);
      ctx.stroke();
    }
  }

  // Surface sparkle and gentle wavelets.
  ctx.lineWidth = 2;
  for (const s of SPARKLES) {
    const a = 0.12 + 0.4 * Math.max(0, Math.sin(view.t * 2.1 + s.p));
    ctx.strokeStyle = `rgba(255,250,230,${a})`;
    const drift = Math.sin(view.t * 0.5 + s.p) * 7;
    ctx.beginPath();
    ctx.moveTo(s.x + drift, s.y);
    ctx.lineTo(s.x + drift + s.w, s.y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 16) {
    const y = WATER_Y + Math.sin(x * 0.045 + view.t * 2.4) * 1.7;
    if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Lily pads with one shy flower, off to the right.
  const pads = [[1035, 334, 21], [1108, 350, 16], [968, 358, 13], [1165, 330, 18]];
  for (const [px, py, pr] of pads) {
    const bob = Math.sin(view.t * 1.6 + px) * 1.6;
    ctx.fillStyle = '#3f7d4e';
    ctx.beginPath();
    ctx.moveTo(px, py + bob);
    ctx.arc(px, py + bob, pr, 0.5, 5.9);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(28,80,44,0.8)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(px, py + bob); ctx.lineTo(px + pr * 0.8, py + bob - pr * 0.35); ctx.stroke();
  }
  ctx.fillStyle = '#f4a7c3';
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i - 2) * 0.55;
    ctx.beginPath();
    ctx.ellipse(1108 + Math.cos(a) * 7, 340 + Math.sin(a) * 7, 6, 9, a + Math.PI / 2, 0, 6.29);
    ctx.fill();
  }
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath(); ctx.arc(1108, 340, 4, 0, 6.29); ctx.fill();

  // Ripples left by bobbers, jumps and rain.
  for (const r of view.ripples) {
    const age = r.age / r.life;
    ctx.strokeStyle = `rgba(255,255,255,${0.55 * (1 - age)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, 6 + age * r.size, (6 + age * r.size) * 0.26, 0, 0, 6.29);
    ctx.stroke();
  }

  // Warm drizzle.
  if (view.weather.id === 'drizzle') {
    ctx.strokeStyle = 'rgba(220,238,250,0.5)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < 90; i++) {
      const rx = (i * 149 + view.t * 260) % W;
      const ry = (i * 83 + view.t * 620) % (WATER_Y + 60);
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 4, ry + 13);
    }
    ctx.stroke();
  }
}

export function drawFishShape(ctx, x, y, size, dir, species, t, alpha = 1, struggle = 0) {
  const wag = Math.sin(t * (7 + struggle * 9) + x * 0.05) * (0.16 + struggle * 0.3);
  const len = size * (species.long ? 1.45 : 1);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.rotate(Math.sin(t * 3 + x * 0.03) * 0.05 + struggle * Math.sin(t * 13) * 0.16);
  ctx.globalAlpha = alpha;

  // Tail.
  ctx.fillStyle = species.fin;
  ctx.beginPath();
  ctx.moveTo(-len * 0.42, 0);
  ctx.lineTo(-len * 0.72, -size * 0.34 + wag * size);
  ctx.lineTo(-len * 0.64, wag * size * 0.4);
  ctx.lineTo(-len * 0.72, size * 0.34 + wag * size);
  ctx.closePath(); ctx.fill();

  // Body.
  const bodyGrad = ctx.createLinearGradient(0, -size * 0.4, 0, size * 0.4);
  bodyGrad.addColorStop(0, species.body);
  bodyGrad.addColorStop(0.62, species.body);
  bodyGrad.addColorStop(1, species.belly);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-len * 0.48, 0);
  ctx.quadraticCurveTo(-len * 0.1, -size * 0.46, len * 0.3, -size * 0.3);
  ctx.quadraticCurveTo(len * 0.52, -size * 0.1, len * 0.54, 0);
  ctx.quadraticCurveTo(len * 0.52, size * 0.12, len * 0.28, size * 0.32);
  ctx.quadraticCurveTo(-len * 0.12, size * 0.46, -len * 0.48, 0);
  ctx.closePath(); ctx.fill();

  // Pattern, clipped to the body.
  ctx.save();
  ctx.clip();
  if (species.pattern === 'bands') {
    ctx.fillStyle = 'rgba(30,50,60,0.4)';
    for (let i = 0; i < 4; i++) ctx.fillRect(-len * 0.3 + i * len * 0.19, -size * 0.5, len * 0.075, size);
  } else if (species.pattern === 'stripe' || species.stripe) {
    ctx.fillStyle = species.stripe || 'rgba(35,55,35,0.55)';
    ctx.beginPath();
    ctx.ellipse(0, size * 0.02, len * 0.52, size * 0.13, 0, 0, 6.29);
    ctx.fill();
  } else if (species.pattern === 'speckle' || species.pattern === 'spots') {
    ctx.fillStyle = species.pattern === 'spots' ? 'rgba(240,246,220,0.75)' : 'rgba(40,60,45,0.55)';
    const rng = mulberry(species.id.length * 977 + 13);
    for (let i = 0; i < 26; i++) {
      ctx.beginPath();
      ctx.arc((rng() - 0.5) * len * 0.9, (rng() - 0.5) * size * 0.62, 1.6 + rng() * 2.4, 0, 6.29);
      ctx.fill();
    }
  } else if (species.pattern === 'patches') {
    ctx.fillStyle = '#e86a3c';
    ctx.beginPath(); ctx.ellipse(-len * 0.18, -size * 0.14, len * 0.2, size * 0.24, 0.4, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.ellipse(len * 0.24, size * 0.16, len * 0.15, size * 0.18, -0.3, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#3c3c44';
    ctx.beginPath(); ctx.ellipse(len * 0.02, -size * 0.26, len * 0.1, size * 0.13, 0.2, 0, 6.29); ctx.fill();
  } else if (species.pattern === 'plates') {
    ctx.strokeStyle = 'rgba(120,90,30,0.65)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(-len * 0.4 + i * len * 0.15, -size * 0.3);
      ctx.lineTo(-len * 0.34 + i * len * 0.15, size * 0.3);
      ctx.stroke();
    }
  } else if (species.pattern === 'moon') {
    ctx.fillStyle = 'rgba(255,244,200,0.9)';
    ctx.beginPath(); ctx.arc(-len * 0.05, -size * 0.08, size * 0.17, 0, 6.29); ctx.fill();
    ctx.fillStyle = species.body;
    ctx.beginPath(); ctx.arc(len * 0.02, -size * 0.14, size * 0.14, 0, 6.29); ctx.fill();
  }
  ctx.restore();

  // Dorsal and side fins.
  ctx.fillStyle = species.fin;
  ctx.beginPath();
  ctx.moveTo(-len * 0.16, -size * 0.34);
  ctx.quadraticCurveTo(len * 0.05, -size * 0.62, len * 0.22, -size * 0.3);
  ctx.quadraticCurveTo(0, -size * 0.22, -len * 0.16, -size * 0.34);
  ctx.fill();
  ctx.save();
  ctx.translate(len * 0.14, size * 0.16);
  ctx.rotate(0.7 + wag * 1.4);
  ctx.beginPath();
  ctx.ellipse(0, size * 0.14, size * 0.09, size * 0.2, 0, 0, 6.29);
  ctx.fill();
  ctx.restore();

  // Gill, eye, mouth — and whiskers for the catfish.
  ctx.strokeStyle = 'rgba(30,45,55,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(len * 0.3, 0, size * 0.24, -1.1, 1.1);
  ctx.stroke();
  ctx.fillStyle = '#16222c';
  ctx.beginPath(); ctx.arc(len * 0.38, -size * 0.1, Math.max(2.2, size * 0.055), 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath(); ctx.arc(len * 0.4, -size * 0.13, Math.max(0.9, size * 0.02), 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(30,45,55,0.6)';
  ctx.beginPath();
  ctx.moveTo(len * 0.54, size * 0.03);
  ctx.quadraticCurveTo(len * 0.46, size * 0.1, len * 0.4, size * 0.08);
  ctx.stroke();
  if (species.pattern === 'whiskers') {
    ctx.strokeStyle = 'rgba(40,52,64,0.8)';
    ctx.lineWidth = 1.8;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(len * 0.5, size * 0.05 * s);
      ctx.quadraticCurveTo(len * 0.72, size * 0.22 * s, len * 0.86, size * 0.3 * s + wag * size * 0.3);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// The dock, its clutter, and the angler. Returns the rod tip so the line can
// be strung from exactly the right place.
export function drawDockAndAngler(ctx, view) {
  const pal = view.palette;
  // Posts going down into the water.
  ctx.fillStyle = '#5d4630';
  for (const px of [52, 168, 318]) ctx.fillRect(px, DOCK_Y, 15, 128);
  ctx.fillStyle = 'rgba(40,28,18,0.55)';
  for (const px of [52, 168, 318]) ctx.fillRect(px, WATER_Y + 26, 15, 102);

  // Deck planks.
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = i % 2 ? '#8a6844' : '#966f47';
    ctx.fillRect(18 + i * 47, DOCK_Y - 9, 45, 11);
  }
  ctx.fillStyle = '#6d5136';
  ctx.fillRect(14, DOCK_Y + 2, 338, 7);
  ctx.strokeStyle = 'rgba(70,48,28,0.7)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    ctx.moveTo(24 + i * 47, DOCK_Y - 4);
    ctx.lineTo(56 + i * 47, DOCK_Y - 4);
    ctx.stroke();
  }

  // A hand-painted sign on the end post.
  ctx.save();
  ctx.translate(330, DOCK_Y - 66);
  ctx.rotate(-0.045);
  ctx.fillStyle = '#7a5a38';
  roundRect(ctx, -52, -17, 104, 34, 5); ctx.fill();
  ctx.strokeStyle = '#543d24'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#f7ead0';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('QUIET CAST', 0, 1);
  ctx.restore();
  ctx.fillStyle = '#5d4630';
  ctx.fillRect(326, DOCK_Y - 50, 8, 44);

  // Bucket with today's keepers peeking out, tackle box, lantern.
  ctx.fillStyle = '#7d8a94';
  ctx.beginPath();
  ctx.moveTo(96, DOCK_Y - 34); ctx.lineTo(140, DOCK_Y - 34);
  ctx.lineTo(134, DOCK_Y - 8); ctx.lineTo(102, DOCK_Y - 8);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#98a6b0';
  ctx.fillRect(94, DOCK_Y - 38, 48, 6);
  if (view.bucketFish > 0) {
    ctx.fillStyle = '#5d8a4a';
    for (let i = 0; i < Math.min(3, view.bucketFish); i++) {
      ctx.save();
      ctx.translate(108 + i * 11, DOCK_Y - 40);
      ctx.rotate(-0.5 + i * 0.42 + Math.sin(view.t * 6 + i) * 0.14);
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(-7, -15); ctx.lineTo(4, -11); ctx.lineTo(8, -17);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }
  ctx.fillStyle = '#b0483e';
  roundRect(ctx, 158, DOCK_Y - 30, 52, 22, 4); ctx.fill();
  ctx.fillStyle = '#8c362f';
  ctx.fillRect(158, DOCK_Y - 22, 52, 4);
  ctx.strokeStyle = '#6e2a24'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(184, DOCK_Y - 30, 11, Math.PI, 6.29); ctx.stroke();

  const lanternGlow = 0.25 + pal.dusk * 0.75;
  const glow = ctx.createRadialGradient(66, DOCK_Y - 52, 2, 66, DOCK_Y - 52, 58);
  glow.addColorStop(0, `rgba(255,196,96,${0.55 * lanternGlow})`);
  glow.addColorStop(1, 'rgba(255,196,96,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(4, DOCK_Y - 114, 124, 124);
  ctx.fillStyle = '#33404c';
  roundRect(ctx, 56, DOCK_Y - 70, 20, 30, 4); ctx.fill();
  ctx.fillStyle = `rgba(255,205,110,${0.45 + lanternGlow * 0.55})`;
  roundRect(ctx, 60, DOCK_Y - 64, 12, 18, 3); ctx.fill();
  ctx.strokeStyle = '#33404c'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(66, DOCK_Y - 70, 8, Math.PI, 6.29); ctx.stroke();
  ctx.fillRect(62, DOCK_Y - 40, 8, 32);

  // ---- The angler ----
  const ax = ANGLER_X, ay = DOCK_Y - 9;
  const lean = view.lean || 0;
  const breathe = Math.sin(view.t * 1.7) * 1.2;
  ctx.save();
  ctx.translate(ax, ay);
  // Shadow on the planks.
  ctx.fillStyle = 'rgba(40,26,14,0.3)';
  ctx.beginPath(); ctx.ellipse(4, 3, 34, 6, 0, 0, 6.29); ctx.fill();
  // Boots and legs.
  ctx.fillStyle = '#4a4238';
  ctx.fillRect(-13, -46, 11, 42);
  ctx.fillRect(4, -46, 11, 42);
  ctx.fillStyle = '#2e2a24';
  roundRect(ctx, -17, -8, 20, 8, 3); ctx.fill();
  roundRect(ctx, 2, -8, 21, 8, 3); ctx.fill();
  // Jacket, leaning into the cast or the fight.
  ctx.save();
  ctx.translate(0, -46);
  ctx.rotate(lean);
  const jacket = ctx.createLinearGradient(0, -58, 0, 4);
  jacket.addColorStop(0, '#2e7d74');
  jacket.addColorStop(1, '#1f5c55');
  ctx.fillStyle = jacket;
  roundRect(ctx, -17, -58 + breathe * 0.3, 35, 60, 12); ctx.fill();
  ctx.fillStyle = '#e8b64c';
  ctx.fillRect(-17, -22, 35, 6); // belt of the fishing vest
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, -12, -48, 11, 15, 3); ctx.fill();
  roundRect(ctx, 3, -48, 11, 15, 3); ctx.fill();
  // Head and straw hat.
  ctx.fillStyle = '#eebd93';
  ctx.beginPath(); ctx.arc(3, -70 + breathe * 0.3, 13, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#7a4a2b';
  ctx.beginPath(); ctx.arc(8, -66, 6.5, 0.15, 2.6); ctx.fill(); // beard
  ctx.fillStyle = '#e3c078';
  ctx.beginPath(); ctx.ellipse(3, -79 + breathe * 0.3, 23, 6, -0.06, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.ellipse(3, -84 + breathe * 0.3, 13, 8, 0, Math.PI, 6.29); ctx.fill();
  ctx.fillStyle = '#b0483e';
  ctx.fillRect(-10, -83 + breathe * 0.3, 26, 4);
  ctx.restore();
  ctx.restore();

  // Rod: handle in both hands, tip bending under load.
  const handX = ax + 22 + lean * 42;
  const handY = ay - 84 + breathe * 0.3;
  const angle = view.rodAngle;
  const rodLen = 218;
  const straightTipX = handX + Math.cos(angle) * rodLen;
  const straightTipY = handY + Math.sin(angle) * rodLen;
  const bend = view.rodBend || 0;
  const tipX = straightTipX - Math.sin(angle) * bend * 46 + bend * 14;
  const tipY = straightTipY + Math.cos(angle) * bend * 30 + bend * 26;
  const midX = handX + Math.cos(angle) * rodLen * 0.55 - Math.sin(angle) * bend * 12;
  const midY = handY + Math.sin(angle) * rodLen * 0.55 + Math.cos(angle) * bend * 9;

  // Arms reaching to the handle.
  ctx.strokeStyle = '#25665e';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(ax + 12, ay - 92);
  ctx.quadraticCurveTo(ax + 26, ay - 78, handX + 6, handY + 4);
  ctx.stroke();
  ctx.strokeStyle = '#2e7d74';
  ctx.beginPath();
  ctx.moveTo(ax + 6, ay - 88);
  ctx.quadraticCurveTo(ax + 20, ay - 70, handX - 8, handY + 10);
  ctx.stroke();
  ctx.fillStyle = '#eebd93';
  ctx.beginPath(); ctx.arc(handX + 5, handY + 3, 6, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(handX - 8, handY + 10, 6, 0, 6.29); ctx.fill();

  // Cork handle, reel, blank and guides.
  ctx.strokeStyle = '#8a6844';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(handX - Math.cos(angle) * 26, handY - Math.sin(angle) * 26);
  ctx.lineTo(handX + Math.cos(angle) * 34, handY + Math.sin(angle) * 34);
  ctx.stroke();
  ctx.fillStyle = '#c8ccd2';
  ctx.beginPath(); ctx.arc(handX + 12, handY + 13, 8, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#6d767f'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(handX + 12, handY + 13, 8, 0, 6.29); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(handX + 12, handY + 13);
  ctx.lineTo(handX + 12 + Math.cos(view.t * (view.reeling ? 14 : 0)) * 11, handY + 13 + Math.sin(view.t * (view.reeling ? 14 : 0)) * 11);
  ctx.stroke();

  const blank = ctx.createLinearGradient(handX, handY, tipX, tipY);
  blank.addColorStop(0, '#5a4030');
  blank.addColorStop(1, '#2e2119');
  ctx.strokeStyle = blank;
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(handX + Math.cos(angle) * 30, handY + Math.sin(angle) * 30);
  ctx.quadraticCurveTo(midX, midY, tipX, tipY);
  ctx.stroke();
  ctx.fillStyle = '#d8dde2';
  for (const f of [0.45, 0.68, 0.87, 1]) {
    const gx = (1 - f) * (1 - f) * (handX + Math.cos(angle) * 30) + 2 * (1 - f) * f * midX + f * f * tipX;
    const gy = (1 - f) * (1 - f) * (handY + Math.sin(angle) * 30) + 2 * (1 - f) * f * midY + f * f * tipY;
    ctx.beginPath(); ctx.arc(gx, gy, 3.2 - f * 1.1, 0, 6.29); ctx.fill();
  }
  return { x: tipX, y: tipY, handX, handY };
}

export function drawForegroundReeds(ctx, view) {
  ctx.lineCap = 'round';
  const clumps = [[8, 1], [34, 0.8], [1246, 1], [1272, 0.85], [1196, 0.6]];
  for (const [cx, s] of clumps) {
    for (let i = 0; i < 7; i++) {
      const lean = Math.sin(view.t * 1.3 + cx + i * 1.4) * (5 + view.weather.wind * 7);
      const hgt = (92 + (i % 4) * 26) * s;
      ctx.strokeStyle = i % 2 ? 'rgba(52,104,64,0.95)' : 'rgba(66,126,76,0.95)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cx + (i - 3) * 7, H + 4);
      ctx.quadraticCurveTo(cx + (i - 3) * 9 + lean * 0.4, H - hgt * 0.55, cx + (i - 3) * 12 + lean, H - hgt);
      ctx.stroke();
      if (i % 3 === 0) { // cattail head
        ctx.fillStyle = '#6d4a2c';
        ctx.save();
        ctx.translate(cx + (i - 3) * 12 + lean, H - hgt);
        ctx.rotate(lean * 0.012);
        roundRect(ctx, -4, -6, 8, 30, 4); ctx.fill();
        ctx.restore();
      }
    }
  }
}
