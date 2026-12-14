// Quiet Cast — one angler, one dock, one long day on the lake.
// Cast with aim and power, choose a depth, watch for the bite, then play the
// fish against a tension meter. Sell the day's catch, buy better bait and
// rods, fill the journal, and do it again tomorrow at dawn.

import { SPECIES, BAITS, RODS, WEATHERS, DEPTH_NAMES, RARITY_WORDS, speciesById, baitById, rollSpecies, rollWeight, valueOf } from './data.js';
import { LakeAudio } from './audio.js';
import { W, H, WATER_Y, paletteFor, drawBackdrop, drawWater, drawFishShape, drawDockAndAngler, drawForegroundReeds, roundRect } from './scene.js';

const canvas = document.getElementById('lake');
const ctx = canvas.getContext('2d');
const audio = new LakeAudio();
const DEPTH_Y = [384, 484, 598];
const DAY_START = 6.1;
const DAY_END = 20.0;
const DAY_SECONDS = 360; // a full dawn-to-dusk day in six real minutes

const shotParam = new URLSearchParams(location.search).get('shot');
const G = {
  screen: 'title',          // title | play | shop | journal | summary
  phase: 'idle',            // idle | charging | casting | waiting | bite | reeling | caught | recover
  overlay: null,            // help | pause | null
  t: 0, day: 1, hour: DAY_START, weather: WEATHERS[0], weatherSegment: 0,
  coins: 46, dayWorth: 0, catchesToday: 0, totalCatches: 0,
  baitInv: { worm: 15, cricket: 3, spinner: 1, glowgrub: 0, dough: 0 },
  baitId: 'worm', rodIdx: 0, rodsOwned: [true, false, false, false],
  journal: {}, bestCatch: null, dayBest: null,
  aimAngle: -0.72, power: 0, powerDir: 1, rodSwing: 0,
  bobber: { x: 0, y: 0, vx: 0, vy: 0, depth: 1, dip: 0 },
  fish: [], ripples: [], particles: [], floaters: [], buttons: [],
  interest: null, waitTimer: 0, nibbleTimer: 0, nibblesLeft: 0, biteTimer: 0,
  hooked: null, lastCatch: null, toast: null, phaseTimer: 0,
  pendingSummary: false, muted: false, shotMode: Boolean(shotParam), frames: 0,
};
const mouse = { x: 800, y: 260, down: false };
const keys = new Set();
let rngState = (Date.now() % 2147483647) || 12345;
function rng() { rngState = (rngState * 16807) % 2147483647; return (rngState - 1) / 2147483646; }
function rand(a, b) { return a + rng() * (b - a); }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function lerp(a, b, t) { return a + (b - a) * t; }

// ---------------------------------------------------------------- ambient fish
function spawnAmbientFish(species, x) {
  const kg = rollWeight(species, rng);
  return {
    species, kg, x: x ?? rand(420, 1240),
    y: DEPTH_Y[species.depth] + rand(-34, 34),
    dir: rng() > 0.5 ? 1 : -1,
    speed: rand(14, 34) * (species.rarity >= 4 ? 0.7 : 1),
    size: 34 + Math.min(52, kg * 7),
    alpha: species.rarity >= 4 ? 0.82 : 0.58,
    role: 'ambient', wobble: rand(0, 6.28),
  };
}
function stockLake() {
  G.fish = [];
  const commons = SPECIES.filter((s) => s.rarity <= 3);
  for (let i = 0; i < 13; i++) G.fish.push(spawnAmbientFish(commons[Math.floor(rng() * commons.length)]));
  // One shy rarity cruises the deep shelf, if you are patient.
  if (rng() > 0.45) G.fish.push(spawnAmbientFish(SPECIES[7 + Math.floor(rng() * 3)], rand(800, 1180)));
}
function updateAmbientFish(dt) {
  for (const f of G.fish) {
    if (f.role === 'interested' && G.interest === f) {
      const tx = G.bobber.x + 34, ty = DEPTH_Y[G.bobber.depth];
      const dx = tx - f.x, dy = ty - f.y;
      const dist = Math.hypot(dx, dy) || 1;
      const speed = dist > 90 ? 105 : 42;
      f.x += (dx / dist) * speed * dt;
      f.y += (dy / dist) * speed * dt + Math.sin(G.t * 3 + f.wobble) * 6 * dt;
      f.dir = dx >= 0 ? 1 : -1;
      if (dist < 46) f.dir = -1; // nose to the bait, facing the dock
    } else if (f.role === 'fleeing') {
      f.x += f.dir * 230 * dt;
      f.y += Math.sin(G.t * 9 + f.wobble) * 26 * dt;
      if (f.x < 330 || f.x > 1330) f.role = 'gone';
    } else {
      f.x += f.dir * f.speed * dt;
      f.y += Math.sin(G.t * 0.9 + f.wobble) * 7 * dt;
      const homeY = DEPTH_Y[f.species.depth];
      f.y += clamp(homeY - f.y, -1, 1) * 4 * dt;
      if (f.x > 1300) { f.x = 1300; f.dir = -1; }
      if (f.x < 372) { f.x = 372; f.dir = 1; }
    }
  }
  G.fish = G.fish.filter((f) => f.role !== 'gone');
  while (G.fish.filter((f) => f.role === 'ambient').length < 12) {
    const commons = SPECIES.filter((s) => s.rarity <= 3);
    G.fish.push(spawnAmbientFish(commons[Math.floor(rng() * commons.length)], rng() > 0.5 ? 380 : 1260));
  }
}

// ------------------------------------------------------------------- helpers
function toast(text, sub = '', seconds = 2.6) {
  G.toast = { text, sub, until: G.t + seconds };
}
function addRipple(x, y, size = 46, life = 1.5) {
  G.ripples.push({ x, y, size, life, age: 0 });
}
function splashParticles(x, y, count = 16, power = 1) {
  for (let i = 0; i < count; i++) {
    G.particles.push({
      x, y, vx: rand(-70, 70) * power, vy: rand(-190, -60) * power,
      life: rand(0.35, 0.8), age: 0, r: rand(1.6, 3.6), colour: 'rgba(235,248,255,',
    });
  }
}
function sparkleParticles(x, y, count = 22) {
  for (let i = 0; i < count; i++) {
    const a = rand(0, 6.28), sp = rand(24, 120);
    G.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 34,
      life: rand(0.5, 1.1), age: 0, r: rand(1.8, 3.8), colour: 'rgba(255,214,106,',
    });
  }
}
function clockText(hour) {
  const h = Math.floor(hour), m = Math.floor((hour - h) * 60);
  return `${h}:${String(m).padStart(2, '0')}`;
}
function currentRod() { return RODS[G.rodIdx]; }
function currentBait() { return baitById(G.baitId); }
function totalBait() { return Object.values(G.baitInv).reduce((a, b) => a + b, 0); }
function speciesSeen() { return Object.keys(G.journal).length; }

function saveProgress() {
  if (G.shotMode) return;
  try {
    localStorage.setItem('quiet-cast', JSON.stringify({
      coins: G.coins, day: G.day, journal: G.journal, baitInv: G.baitInv,
      baitId: G.baitId, rodIdx: G.rodIdx, rodsOwned: G.rodsOwned,
      totalCatches: G.totalCatches, bestCatch: G.bestCatch,
    }));
  } catch { /* a lake without memory is still a lake */ }
}
function loadProgress() {
  if (G.shotMode) return;
  try {
    const raw = localStorage.getItem('quiet-cast');
    if (!raw) return;
    const s = JSON.parse(raw);
    Object.assign(G, {
      coins: s.coins ?? G.coins, day: s.day ?? 1, journal: s.journal ?? {},
      baitInv: { ...G.baitInv, ...(s.baitInv ?? {}) }, baitId: s.baitId ?? 'worm',
      rodIdx: s.rodIdx ?? 0, rodsOwned: s.rodsOwned ?? G.rodsOwned,
      totalCatches: s.totalCatches ?? 0, bestCatch: s.bestCatch ?? null,
    });
  } catch { /* start fresh at dawn */ }
}

// ------------------------------------------------------------------ day flow
function startDay() {
  G.hour = DAY_START;
  G.dayWorth = 0;
  G.catchesToday = 0;
  G.dayBest = null;
  G.pendingSummary = false;
  G.phase = 'idle';
  G.hooked = null;
  G.interest = null;
  G.weather = WEATHERS[Math.floor(rng() * 4)];
  G.weatherSegment = 0;
  stockLake();
  G.screen = 'play';
  toast(`Day ${G.day} — first light`, `${G.weather.name}. The lake is yours until dusk.`, 3.2);
}
function endDay() {
  G.screen = 'summary';
  G.phase = 'idle';
  G.interest = null;
  G.hooked = null;
  audio.duskBell();
  saveProgress();
}
function advanceClock(dt) {
  if (G.shotMode || G.screen !== 'play') return;
  G.hour += dt * ((DAY_END - DAY_START) / DAY_SECONDS);
  const segment = Math.floor((G.hour - DAY_START) / 2.8);
  if (segment !== G.weatherSegment && G.hour < DAY_END) {
    G.weatherSegment = segment;
    const golden = G.hour > 17.4;
    G.weather = golden ? WEATHERS[4] : WEATHERS[Math.floor(rng() * 4)];
    toast('The sky changes', `${G.weather.name} — ${G.weather.bite > 1.2 ? 'fish feed boldly now.' : 'a quiet spell.'}`, 2.8);
  }
  if (G.hour >= DAY_END) {
    G.hour = DAY_END;
    if (['idle', 'waiting', 'charging'].includes(G.phase)) endDay();
    else G.pendingSummary = true;
  }
}

// -------------------------------------------------------------------- casting
function beginCharge() {
  if (G.phase !== 'idle') return;
  if (totalBait() <= 0) {
    toast('Out of bait', 'Visit the shop (B) — the tackle tin is empty.', 3);
    audio.denied();
    return;
  }
  if (G.baitInv[G.baitId] <= 0) {
    G.baitId = BAITS.find((b) => G.baitInv[b.id] > 0).id;
    toast(`Switched to ${currentBait().name}`, '', 1.8);
  }
  G.phase = 'charging';
  G.power = 0;
  G.powerDir = 1;
}
function releaseCast() {
  if (G.phase !== 'charging') return;
  G.baitInv[G.baitId] -= 1;
  const rod = currentRod();
  const handX = 292, handY = 203;
  const tipX = handX + Math.cos(G.aimAngle) * 218;
  const tipY = handY + Math.sin(G.aimAngle) * 218;
  const speed = 330 + G.power * 560 * (0.82 + rod.power * 0.18);
  G.bobber.x = tipX;
  G.bobber.y = tipY;
  G.bobber.vx = Math.cos(G.aimAngle) * speed;
  G.bobber.vy = Math.sin(G.aimAngle) * speed;
  G.phase = 'casting';
  G.rodSwing = 1;
  audio.castWhoosh();
  saveProgress();
}
function landBobber() {
  G.bobber.y = WATER_Y + 3;
  G.phase = 'waiting';
  addRipple(G.bobber.x, WATER_Y + 5, 62, 1.7);
  addRipple(G.bobber.x, WATER_Y + 5, 34, 1.2);
  splashParticles(G.bobber.x, WATER_Y, 15, 0.85);
  audio.splash();
  scheduleInterest();
}
function scheduleInterest() {
  G.interest = null;
  const bait = currentBait();
  G.waitTimer = rand(2.6, 6.4) / (bait.pull * G.weather.bite);
  G.nibblesLeft = 1 + Math.floor(rng() * 3);
}
function attractFish() {
  const species = rollSpecies(G.bobber.depth, G.hour, currentBait(), rng);
  const fish = spawnAmbientFish(species, clamp(G.bobber.x + rand(190, 330), 430, 1260));
  fish.role = 'interested';
  fish.alpha = 0.92;
  G.fish.push(fish);
  G.interest = fish;
  G.nibbleTimer = rand(1.1, 1.9);
}
function scareInterest(stealBait) {
  if (G.interest) { G.interest.role = 'fleeing'; G.interest.dir = 1; G.interest = null; }
  if (stealBait) {
    toast('It stole the bait!', 'Hook the moment the bobber plunges.', 2.6);
    G.phase = 'recover';
    G.phaseTimer = 1.3;
  } else {
    scheduleInterest();
  }
}

// -------------------------------------------------------------------- hooking
function tryHook() {
  if (G.phase === 'bite') {
    const species = G.interest ? G.interest.species : rollSpecies(G.bobber.depth, G.hour, currentBait(), rng);
    const kg = rollWeight(species, rng);
    if (G.interest) { G.fish = G.fish.filter((f) => f !== G.interest); G.interest = null; }
    G.hooked = {
      species, kg,
      dist: clamp(G.bobber.x - 352, 190, 830),
      startDist: clamp(G.bobber.x - 352, 190, 830),
      tension: 46, slack: 0, surge: 0, surgeTimer: rand(1.2, 2.6),
      y: DEPTH_Y[G.bobber.depth], jump: 0, jumpTimer: rand(2.5, 5),
      reelClick: 0, strainTimer: 0,
    };
    G.phase = 'reeling';
    splashParticles(G.bobber.x, WATER_Y, 24, 1.2);
    addRipple(G.bobber.x, WATER_Y + 5, 84, 1.8);
    audio.hook();
    toast('Fish on!', 'Hold to reel. Keep the tension in the green.', 2.2);
  } else if (G.phase === 'waiting') {
    // Struck at a nibble: the fish bolts and the wait begins again.
    if (G.interest) {
      toast('Too soon!', 'That was only a nibble — wait for the plunge.', 2.4);
      audio.plip();
      scareInterest(false);
    } else {
      toast('Nothing there yet', 'Watch the bobber. Patience catches fish.', 1.8);
    }
  }
}
function loseFish(reason) {
  const name = G.hooked ? G.hooked.species.name : 'fish';
  G.hooked = null;
  G.phase = 'recover';
  G.phaseTimer = 1.6;
  if (reason === 'snap') {
    toast('The line snapped!', `The ${name} keeps your ${currentBait().name.toLowerCase()}. Ease off in the red.`, 3.2);
    audio.snap();
  } else if (reason === 'slack') {
    toast('It shook the hook', `Too much slack — the ${name} is gone.`, 3.2);
    audio.escape();
  } else {
    toast('It ran for the reeds', `The ${name} outran your reel.`, 3.2);
    audio.escape();
  }
  if (G.pendingSummary) { G.pendingSummary = false; setTimeout(endDay, 900); }
}
function landFish() {
  const { species, kg } = G.hooked;
  const coins = valueOf(species, kg);
  G.coins += coins;
  G.dayWorth += coins;
  G.catchesToday += 1;
  G.totalCatches += 1;
  const entry = G.journal[species.id] ?? { count: 0, best: 0, coins: 0 };
  const isRecord = kg > entry.best;
  entry.count += 1;
  entry.best = Math.max(entry.best, kg);
  entry.coins += coins;
  G.journal[species.id] = entry;
  G.lastCatch = { species, kg, coins, isRecord, count: entry.count, best: entry.best };
  if (!G.dayBest || coins > G.dayBest.coins) G.dayBest = G.lastCatch;
  if (!G.bestCatch || coins > G.bestCatch.coins) G.bestCatch = { speciesId: species.id, kg, coins };
  G.hooked = null;
  G.phase = 'caught';
  G.phaseTimer = 4.2;
  splashParticles(372, WATER_Y, 30, 1.35);
  sparkleParticles(640, 300, species.rarity >= 4 ? 44 : 22);
  G.floaters.push({ x: 640, y: 238, text: `+${coins} coins`, age: 0, life: 2.2 });
  audio.catchFanfare(species.rarity);
  setTimeout(() => audio.coin(), 260);
  saveProgress();
}
function updateReeling(dt) {
  const h = G.hooked;
  if (!h) return;
  if (G.shotMode) return; // staged screenshot: hold the fight at its best moment
  const rod = currentRod();
  const holding = mouse.down || keys.has(' ');
  h.surgeTimer -= dt;
  if (h.surgeTimer <= 0) {
    h.surge = rand(0.7, 1.5) * h.species.fight;
    h.surgeTimer = rand(1.6, 3.4);
    if (h.surge > 1.05) toast('It surges!', 'Let it run — ease off the reel.', 1.3);
  }
  h.surge = Math.max(0, h.surge - dt * 0.85);

  if (holding) {
    const inGreen = h.tension >= 34 && h.tension <= 82;
    h.dist -= 104 * rod.power * (inGreen ? 1.22 : 0.78) * dt;
    h.tension += (24 * h.species.fight / rod.line + h.surge * 17) * dt;
    h.reelClick -= dt;
    if (h.reelClick <= 0) { audio.reelClick(); h.reelClick = 0.09; }
  } else {
    h.tension -= 40 * dt;
    h.dist += (10 + h.surge * 46 * h.species.fight) * dt;
  }
  h.tension += h.surge * 9 * dt;
  h.tension = clamp(h.tension, 0, 108);

  if (h.tension < 14) h.slack += dt; else h.slack = Math.max(0, h.slack - dt * 1.6);
  if (h.tension > 86) {
    h.strainTimer -= dt;
    if (h.strainTimer <= 0) { audio.strain(); h.strainTimer = 0.34; }
  }

  const progress = 1 - h.dist / h.startDist;
  const targetY = lerp(DEPTH_Y[h.species.depth], WATER_Y + 44, clamp(progress, 0, 1));
  h.y += (targetY - h.y) * Math.min(1, dt * 1.7);
  h.jumpTimer -= dt;
  if (h.jumpTimer <= 0 && progress > 0.45 && h.jump <= 0) {
    h.jump = 0.62;
    h.jumpTimer = rand(2.8, 5.5);
    splashParticles(352 + h.dist, WATER_Y, 18, 1.1);
    addRipple(352 + h.dist, WATER_Y + 5, 70, 1.5);
    audio.splash(true);
  }
  if (h.jump > 0) h.jump -= dt;

  if (G.shotMode) return;
  if (h.tension >= 100) loseFish('snap');
  else if (h.slack > 2.6) loseFish('slack');
  else if (h.dist > 920) loseFish('run');
  else if (h.dist <= 6) landFish();
}

// ---------------------------------------------------------------------- update
function update(dt) {
  G.t += dt;
  G.frames += 1;
  updateAmbientFish(dt);
  for (const r of G.ripples) r.age += dt;
  G.ripples = G.ripples.filter((r) => r.age < r.life);
  for (const p of G.particles) {
    p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 520 * dt;
  }
  G.particles = G.particles.filter((p) => p.age < p.life);
  for (const f of G.floaters) { f.age += dt; f.y -= 34 * dt; }
  G.floaters = G.floaters.filter((f) => f.age < f.life);
  if (G.overlay) return;
  advanceClock(dt);

  // Aim follows the mouse (or arrow keys) while the line is in hand.
  if (G.phase === 'idle' || G.phase === 'charging') {
    if (keys.has('arrowup')) G.aimAngle = clamp(G.aimAngle - dt * 0.9, -1.18, -0.18);
    if (keys.has('arrowdown')) G.aimAngle = clamp(G.aimAngle + dt * 0.9, -1.18, -0.18);
  }
  G.rodSwing = Math.max(0, G.rodSwing - dt * 2.4);

  switch (G.phase) {
    case 'charging':
      G.power += G.powerDir * dt * 1.15;
      if (G.power >= 1) { G.power = 1; G.powerDir = -1; }
      if (G.power <= 0) { G.power = 0; G.powerDir = 1; }
      break;
    case 'casting': {
      G.bobber.vy += 640 * dt;
      G.bobber.x += G.bobber.vx * dt;
      G.bobber.y += G.bobber.vy * dt;
      if (G.bobber.x > 1246) { G.bobber.x = 1246; G.bobber.vx = 0; }
      if (G.bobber.y >= WATER_Y + 3 && G.bobber.vy > 0) landBobber();
      break;
    }
    case 'waiting': {
      G.bobber.dip = Math.max(0, G.bobber.dip - dt * 26);
      if (!G.interest) {
        G.waitTimer -= dt;
        if (G.waitTimer <= 0 && !G.shotMode) attractFish();
      } else if (!G.shotMode) {
        const near = Math.abs(G.interest.x - (G.bobber.x + 34)) < 78;
        if (near) {
          G.nibbleTimer -= dt;
          if (G.nibbleTimer <= 0) {
            if (G.nibblesLeft > 0) {
              G.nibblesLeft -= 1;
              G.bobber.dip = 9;
              addRipple(G.bobber.x, WATER_Y + 5, 30, 1.1);
              audio.nibble();
              G.nibbleTimer = rand(0.85, 1.7);
            } else {
              G.phase = 'bite';
              G.biteTimer = 0.95;
              G.bobber.dip = 22;
              splashParticles(G.bobber.x, WATER_Y, 12, 0.8);
              addRipple(G.bobber.x, WATER_Y + 5, 52, 1.4);
              audio.bite();
            }
          }
        }
      }
      break;
    }
    case 'bite':
      G.bobber.dip = 20 + Math.sin(G.t * 22) * 3;
      if (!G.shotMode) {
        G.biteTimer -= dt;
        if (G.biteTimer <= 0) scareInterest(rng() > 0.35);
      }
      break;
    case 'reeling':
      updateReeling(dt);
      break;
    case 'caught':
    case 'recover':
      if (!G.shotMode) {
        G.phaseTimer -= dt;
        if (G.phaseTimer <= 0) {
          G.phase = 'idle';
          if (G.pendingSummary) { G.pendingSummary = false; endDay(); }
        }
      }
      break;
    default:
      break;
  }
  if (G.frames === 34) window.__shotReady = true;
}

// --------------------------------------------------------------------- drawing
function text(str, x, y, { size = 17, colour = '#f4ecd9', align = 'left', weight = 'normal', font = 'Georgia, serif', alpha = 1 } = {}) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(8,18,28,0.55)';
  ctx.shadowBlur = 3;
  ctx.shadowOffsetY = 1;
  ctx.fillText(str, x, y);
  ctx.restore();
}
function panel(x, y, w, h, alpha = 0.88) {
  ctx.save();
  ctx.fillStyle = `rgba(16,30,44,${alpha})`;
  roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(232,201,138,0.55)';
  ctx.lineWidth = 1.6; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.09)';
  roundRect(ctx, x + 5, y + 5, w - 10, h - 10, 12); ctx.stroke();
  ctx.restore();
}
function button(x, y, w, h, label, action, { primary = false, disabled = false, size = 16 } = {}) {
  const hover = !disabled && mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h;
  ctx.save();
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  if (disabled) { grad.addColorStop(0, '#4a5560'); grad.addColorStop(1, '#39434c'); }
  else if (primary) { grad.addColorStop(0, hover ? '#f0c96a' : '#e0b44e'); grad.addColorStop(1, hover ? '#d9a83c' : '#c2922f'); }
  else { grad.addColorStop(0, hover ? '#33536e' : '#27455e'); grad.addColorStop(1, hover ? '#27455e' : '#1d364c'); }
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = primary ? 'rgba(120,84,20,0.8)' : 'rgba(190,216,235,0.4)';
  ctx.lineWidth = 1.4; ctx.stroke();
  ctx.restore();
  text(label, x + w / 2, y + h / 2 + 1, {
    size, align: 'center', weight: 'bold',
    colour: disabled ? '#9fb0bc' : primary ? '#3d2c0c' : '#eaf3fa',
  });
  if (!disabled) G.buttons.push({ x, y, w, h, action });
}
function coinIcon(x, y, r = 9) {
  ctx.save();
  const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r);
  grad.addColorStop(0, '#ffe9a8'); grad.addColorStop(1, '#d9a83c');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#a87c24'; ctx.lineWidth = 1.6; ctx.stroke();
  text('c', x, y + 1, { size: r * 1.15, align: 'center', weight: 'bold', colour: '#7a5a14' });
  ctx.restore();
}
function rarityStars(x, y, rarity, align = 'left') {
  const str = '★'.repeat(rarity) + '☆'.repeat(5 - rarity);
  text(str, x, y, { size: 15, align, colour: rarity >= 4 ? '#ffd76a' : '#cfe0ec' });
}

function rodPose() {
  // Returns rod angle, bend and angler lean for the current phase.
  switch (G.phase) {
    case 'charging': return { angle: G.aimAngle - 0.34 * G.power, bend: G.power * 0.55, lean: -0.06 * G.power };
    case 'casting': return { angle: G.aimAngle + (1 - G.rodSwing) * 0.5, bend: G.rodSwing * 0.4, lean: 0.08 };
    case 'waiting': case 'bite': return { angle: -0.58, bend: G.phase === 'bite' ? 0.3 : 0.08, lean: 0.03 };
    case 'reeling': {
      const t = G.hooked ? G.hooked.tension / 100 : 0.4;
      return { angle: -0.72 + t * 0.24, bend: 0.25 + t * 0.95, lean: 0.05 + t * 0.1 };
    }
    case 'caught': return { angle: -1.05, bend: 0.12, lean: -0.03 };
    default: return { angle: G.aimAngle, bend: 0.04, lean: 0 };
  }
}

function drawLineAndBobber(tip) {
  ctx.save();
  ctx.strokeStyle = 'rgba(245,250,252,0.88)';
  ctx.lineWidth = 1.7;
  if (G.phase === 'casting' || G.phase === 'waiting' || G.phase === 'bite') {
    const bx = G.bobber.x, by = G.bobber.y + (G.phase === 'casting' ? 0 : G.bobber.dip);
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + bx) / 2, Math.min(tip.y, by) - 26, bx, by - 8);
    ctx.stroke();
    if (G.phase !== 'casting') {
      // Leader down to the bait at the chosen depth.
      const baitY = DEPTH_Y[G.bobber.depth];
      ctx.strokeStyle = 'rgba(245,250,252,0.5)';
      ctx.setLineDash([4, 5]);
      ctx.beginPath(); ctx.moveTo(bx, by + 6); ctx.lineTo(bx, baitY); ctx.stroke();
      ctx.setLineDash([]);
      drawBait(bx, baitY);
    }
    drawBobber(bx, by);
  } else if (G.phase === 'reeling' && G.hooked) {
    const h = G.hooked;
    const fx = 352 + h.dist;
    const jumpY = h.jump > 0 ? Math.sin((0.62 - h.jump) / 0.62 * Math.PI) * 74 : 0;
    const fy = h.y - jumpY;
    const strain = h.tension / 100;
    ctx.strokeStyle = strain > 0.86 ? 'rgba(255,120,100,0.95)' : 'rgba(245,250,252,0.92)';
    ctx.lineWidth = 1.6 + strain * 1.1;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + fx) / 2, Math.min(tip.y, fy) - 12 + (1 - strain) * 46, fx + 26, fy - 4);
    ctx.stroke();
  } else if (G.phase === 'idle' || G.phase === 'charging') {
    // Dotted cast preview: where will this power land?
    const rod = currentRod();
    const speed = 330 + (G.phase === 'charging' ? G.power : 0.55) * 560 * (0.82 + rod.power * 0.18);
    let px = tip.x, py = tip.y;
    let vx = Math.cos(G.aimAngle) * speed, vy = Math.sin(G.aimAngle) * speed;
    ctx.fillStyle = 'rgba(255,246,220,0.75)';
    for (let i = 0; i < 42; i++) {
      vy += 640 * 0.045; px += vx * 0.045; py += vy * 0.045;
      if (py > WATER_Y) break;
      if (i % 2 === 0) { ctx.beginPath(); ctx.arc(px, py, 2.6, 0, 6.29); ctx.fill(); }
    }
    if (py >= WATER_Y - 4) {
      ctx.strokeStyle = 'rgba(255,246,220,0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(px, WATER_Y + 5, 17, 5, 0, 0, 6.29); ctx.stroke();
    }
    // Line dangling from the tip with the bait ready.
    ctx.strokeStyle = 'rgba(245,250,252,0.8)';
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo(tip.x + 6, tip.y + 30, tip.x + 3, tip.y + 52);
    ctx.stroke();
    drawBait(tip.x + 3, tip.y + 56);
  }
  ctx.restore();
}
function drawBobber(x, y) {
  ctx.save();
  ctx.translate(x, y + Math.sin(G.t * 2.6 + x) * 1.6);
  ctx.fillStyle = '#e8e2d4';
  ctx.beginPath(); ctx.arc(0, 0, 9, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#d64541';
  ctx.beginPath(); ctx.arc(0, -1, 9, Math.PI, 6.29); ctx.fill();
  ctx.fillRect(-1.6, -19, 3.2, 11);
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath(); ctx.arc(0, -20, 3.4, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(90,40,30,0.5)';
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(0, 0, 9, 0, 6.29); ctx.stroke();
  ctx.restore();
}
function drawBait(x, y) {
  const bait = currentBait();
  ctx.save();
  ctx.translate(x, y + Math.sin(G.t * 3.1 + x) * 2);
  if (bait.id === 'worm' || bait.id === 'glowgrub') {
    ctx.strokeStyle = bait.id === 'glowgrub' ? '#b8f28a' : '#c97b8a';
    if (bait.id === 'glowgrub') { ctx.shadowColor = '#a8ff7a'; ctx.shadowBlur = 13; }
    ctx.lineWidth = 4.4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-7, -3);
    ctx.quadraticCurveTo(0, 5, 7, -2);
    ctx.stroke();
  } else if (bait.id === 'cricket') {
    ctx.fillStyle = '#6d8a3c';
    ctx.beginPath(); ctx.ellipse(0, 0, 8, 4.6, -0.3, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#4d6628'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(-5, 3); ctx.lineTo(-11, 9); ctx.moveTo(3, 4); ctx.lineTo(0, 10); ctx.stroke();
  } else if (bait.id === 'spinner') {
    ctx.fillStyle = '#e8c85a';
    ctx.save(); ctx.rotate(G.t * 9);
    ctx.beginPath(); ctx.ellipse(0, -6, 4, 8, 0, 0, 6.29); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#d64541';
    ctx.beginPath(); ctx.arc(0, 5, 4.4, 0, 6.29); ctx.fill();
  } else {
    ctx.fillStyle = '#f0d9a8';
    ctx.beginPath(); ctx.arc(0, 0, 7, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#d9a83c';
    ctx.beginPath(); ctx.arc(-2, -2, 2, 0, 6.29); ctx.fill();
  }
  ctx.restore();
}

function drawHookedFish() {
  const h = G.hooked;
  if (!h) return;
  const jumpY = h.jump > 0 ? Math.sin((0.62 - h.jump) / 0.62 * Math.PI) * 74 : 0;
  const x = 352 + h.dist;
  const y = h.y - jumpY + Math.sin(G.t * 6) * 4;
  const size = 46 + Math.min(58, h.kg * 8);
  drawFishShape(ctx, x, y, size, -1, h.species, G.t, 1, 0.55 + h.surge * 0.4);
  // Name tag while it fights.
  const label = `${h.species.name} · ${h.kg.toFixed(2)} kg`;
  ctx.font = 'bold 15px Georgia, serif';
  const w = ctx.measureText(label).width + 26;
  panel(clamp(x - w / 2, 356, W - w - 14), clamp(y - size - 46, 84, H - 90), w, 32, 0.78);
  text(label, clamp(x, 356 + w / 2, W - w / 2 - 14), clamp(y - size - 29, 101, H - 73), { size: 15, align: 'center', weight: 'bold', colour: '#ffe9b8' });
}

function drawHud() {
  // Top bar: day, clock, weather, money, the day's worth so far.
  panel(14, 12, 838, 56, 0.82);
  text(`Day ${G.day}`, 34, 40, { size: 21, weight: 'bold', colour: '#ffe9b8' });
  // Sun arc clock.
  const arcX = 128, arcY = 48;
  ctx.strokeStyle = 'rgba(255,233,184,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(arcX, arcY, 27, Math.PI, 6.29); ctx.stroke();
  const sunT = (G.hour - DAY_START) / (DAY_END - DAY_START);
  const sunA = Math.PI + clamp(sunT, 0, 1) * Math.PI;
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(arcX + Math.cos(sunA) * 27, arcY + Math.sin(sunA) * 27, 5.5, 0, 6.29);
  ctx.fill();
  text(clockText(G.hour), 172, 40, { size: 20, weight: 'bold' });
  text(G.weather.name, 238, 40, { size: 16, colour: '#bcd6e8' });
  coinIcon(404, 40, 10);
  text(`${G.coins}`, 422, 40, { size: 20, weight: 'bold', colour: '#ffe9b8' });
  text(`Caught today ${G.catchesToday}`, 492, 40, { size: 16.5 });
  text(`Day worth ${G.dayWorth}c`, 656, 40, { size: 16.5, colour: '#a8e6b0' });

  button(866, 12, 104, 56, 'Shop  B', () => { G.screen = 'shop'; });
  button(980, 12, 118, 56, 'Journal  J', () => { G.screen = 'journal'; });
  button(1108, 12, 74, 56, 'Help', () => { G.overlay = 'help'; });
  button(1192, 12, 74, 56, G.muted ? 'Muted' : 'Sound', () => { audio.wake(); G.muted = audio.toggleMute(); });

  // Tackle strip, bottom left: equipped bait and rod.
  panel(14, H - 62, 404, 50, 0.8);
  const bait = currentBait();
  drawBait(44, H - 37);
  text(`${bait.name} ×${G.baitInv[G.baitId]}`, 62, H - 44, { size: 16, weight: 'bold' });
  text(`${currentRod().name} · Q/E switch bait`, 62, H - 24, { size: 13.5, colour: '#bcd6e8' });
  text(`Species ${speciesSeen()}/${SPECIES.length}`, 404, H - 37, { size: 14.5, align: 'right', colour: '#ffe9b8' });

  drawContextHint();
}
function drawContextHint() {
  let hint = '';
  if (G.screen === 'play') {
    if (G.phase === 'idle') hint = 'Aim with the mouse · hold CLICK or SPACE to charge your cast';
    else if (G.phase === 'charging') hint = 'Release to cast — fuller power, farther water';
    else if (G.phase === 'waiting') hint = 'W / S sets bait depth · strike only when the bobber plunges!';
    else if (G.phase === 'bite') hint = 'NOW! Click or press SPACE to hook it!';
    else if (G.phase === 'reeling') hint = ''; // the tension panel carries the instruction
    else if (G.phase === 'caught') hint = 'Click or press SPACE to cast again';
  }
  if (!hint) return;
  ctx.font = '16px Georgia, serif';
  const w = ctx.measureText(hint).width + 40;
  panel(W / 2 - w / 2 + 90, H - 62, w, 50, G.phase === 'bite' ? 0.94 : 0.78);
  text(hint, W / 2 + 90, H - 37, {
    size: 16, align: 'center', weight: G.phase === 'bite' ? 'bold' : 'normal',
    colour: G.phase === 'bite' ? '#ffd76a' : '#eaf3fa',
  });
}
function drawPowerMeter() {
  if (G.phase !== 'charging' && G.phase !== 'idle') return;
  const x = 356, y = 120, hgt = 190;
  panel(x - 14, y - 34, 58, hgt + 74, 0.8);
  text('CAST', x + 15, y - 18, { size: 13, align: 'center', weight: 'bold', colour: '#ffe9b8' });
  const grad = ctx.createLinearGradient(0, y + hgt, 0, y);
  grad.addColorStop(0, '#5da85d'); grad.addColorStop(0.65, '#e8c85a'); grad.addColorStop(1, '#d64541');
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, x, y, 30, hgt, 8); ctx.fill();
  const fill = (G.phase === 'charging' ? G.power : 0) * hgt;
  ctx.save();
  roundRect(ctx, x, y, 30, hgt, 8); ctx.clip();
  ctx.fillStyle = grad;
  ctx.fillRect(x, y + hgt - fill, 30, fill);
  ctx.restore();
  text(G.phase === 'charging' ? `${Math.round(G.power * 100)}%` : 'hold', x + 15, y + hgt + 20, { size: 14, align: 'center', weight: 'bold' });
}
function drawDepthGauge() {
  if (!['waiting', 'bite'].includes(G.phase)) return;
  const x = W - 168, y = 150;
  panel(x - 14, y - 36, 154, 252, 0.82);
  text('BAIT DEPTH', x + 63, y - 18, { size: 13.5, align: 'center', weight: 'bold', colour: '#ffe9b8' });
  const labels = ['Shallows', 'Mid water', 'Deep shelf'];
  const notes = ['bluegill · koi', 'trout · bass · pike', 'catfish · sturgeon'];
  for (let i = 0; i < 3; i++) {
    const by = y + i * 66;
    const active = G.bobber.depth === i;
    ctx.fillStyle = active ? 'rgba(232,201,138,0.28)' : 'rgba(255,255,255,0.07)';
    roundRect(ctx, x, by, 126, 58, 9); ctx.fill();
    if (active) { ctx.strokeStyle = '#e8c98a'; ctx.lineWidth = 1.8; ctx.stroke(); }
    text(labels[i], x + 63, by + 19, { size: 15.5, align: 'center', weight: 'bold', colour: active ? '#ffe9b8' : '#d7e6f0' });
    text(notes[i], x + 63, by + 40, { size: 11.5, align: 'center', colour: '#a9c2d4' });
    G.buttons.push({ x, y: by, w: 126, h: 58, action: () => setDepth(i) });
  }
  text('W / S to change', x + 63, y + 208, { size: 12.5, align: 'center', colour: '#a9c2d4' });
}
function setDepth(depth) {
  if (G.bobber.depth === depth) return;
  G.bobber.depth = depth;
  toast(`Bait in ${DEPTH_NAMES[depth]}`, '', 1.4);
  audio.plip();
  if (G.interest && G.interest.species.depth !== depth) scareInterest(false);
  else if (!G.interest) scheduleInterest();
}
function drawTensionMeter() {
  if (G.phase !== 'reeling' || !G.hooked) return;
  const h = G.hooked;
  const x = 470, y = H - 128, w = 520;
  panel(x - 18, y - 40, w + 36, 104, 0.88);
  text('LINE TENSION', x, y - 20, { size: 14, weight: 'bold', colour: '#ffe9b8' });
  const holding = mouse.down || keys.has(' ');
  text(holding ? 'REELING…' : 'letting it run', x + w, y - 20, { size: 14, align: 'right', colour: holding ? '#a8e6b0' : '#bcd6e8' });
  // Zones: slack, green, danger.
  const zones = [[0, 14, '#5b7d99'], [14, 34, '#7fae6d'], [34, 82, '#4da85d'], [82, 100, '#d64541']];
  for (const [a, b, colour] of zones) {
    ctx.fillStyle = colour;
    ctx.fillRect(x + (a / 100) * w, y, ((b - a) / 100) * w, 24);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1.4;
  roundRect(ctx, x, y, w, 24, 6); ctx.stroke();
  const tx = x + clamp(h.tension, 0, 100) / 100 * w;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(tx, y - 8); ctx.lineTo(tx - 8, y - 20); ctx.lineTo(tx + 8, y - 20);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(tx - 2, y - 4, 4, 32);
  text('slack', x + 34, y + 40, { size: 12.5, align: 'center', colour: '#a9c2d4' });
  text('sweet spot — reel here', x + w * 0.58, y + 40, { size: 13, align: 'center', colour: '#a8e6b0' });
  text('SNAP!', x + w - 34, y + 40, { size: 12.5, align: 'center', weight: 'bold', colour: '#ff9a8a' });
  if (h.slack > 0.7) {
    text(`⚠ slack line — it will shake free in ${Math.max(0, 2.6 - h.slack).toFixed(1)}s`, x + w / 2, y + 58, { size: 14, align: 'center', weight: 'bold', colour: '#ffd76a' });
  }
  // Distance-to-dock progress.
  const prog = clamp(1 - h.dist / h.startDist, 0, 1);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  roundRect(ctx, x, y + 66, w, 9, 5); ctx.fill();
  ctx.fillStyle = '#e8c98a';
  roundRect(ctx, x, y + 66, Math.max(9, w * prog), 9, 5); ctx.fill();
  text('dock', x, y + 88, { size: 11.5, colour: '#a9c2d4' });
  text(`${Math.max(0, Math.round(h.dist / 9))} m out`, x + w, y + 88, { size: 11.5, align: 'right', colour: '#a9c2d4' });
}
function drawBiteMarker() {
  if (G.phase !== 'bite') return;
  const x = G.bobber.x, y = WATER_Y - 64 + Math.sin(G.t * 14) * 5;
  ctx.save();
  ctx.fillStyle = '#ffd76a';
  ctx.strokeStyle = '#8a5f10';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(x, y, 21, 0, 6.29); ctx.fill(); ctx.stroke();
  text('!', x, y + 1, { size: 27, align: 'center', weight: 'bold', colour: '#5c3d08' });
  ctx.restore();
}
function drawToast() {
  if (!G.toast || G.t > G.toast.until) return;
  const remain = G.toast.until - G.t;
  const alpha = clamp(remain / 0.4, 0, 1);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = 'bold 25px Georgia, serif';
  const w = Math.max(ctx.measureText(G.toast.text).width, G.toast.sub ? ctx.measureText(G.toast.sub).width * 0.72 : 0) + 56;
  panel(W / 2 - w / 2, 84, w, G.toast.sub ? 76 : 54, 0.86);
  text(G.toast.text, W / 2, G.toast.sub ? 110 : 111, { size: 25, align: 'center', weight: 'bold', colour: '#ffe9b8' });
  if (G.toast.sub) text(G.toast.sub, W / 2, 140, { size: 15.5, align: 'center', colour: '#cfe0ec' });
  ctx.restore();
}
function drawCaughtCard() {
  if (G.phase !== 'caught' || !G.lastCatch) return;
  const c = G.lastCatch;
  const flop = Math.sin(G.t * 7) * 0.14;
  ctx.save();
  ctx.translate(648, 252);
  ctx.rotate(flop);
  drawFishShape(ctx, 0, 0, 92 + Math.min(46, c.kg * 6), 1, c.species, G.t, 1, 0.7);
  ctx.restore();
  const x = 452, y = 356, w = 452, h = 196;
  panel(x, y, w, h, 0.93);
  text(c.isRecord && c.count > 1 ? '★ New personal best! ★' : 'Caught and counted!', x + w / 2, y + 32, { size: 21, align: 'center', weight: 'bold', colour: '#ffd76a' });
  text(c.species.name, x + w / 2, y + 68, { size: 33, align: 'center', weight: 'bold' });
  rarityStars(x + w / 2, y + 98, c.species.rarity, 'center');
  text(`${c.kg.toFixed(2)} kg · ${RARITY_WORDS[c.species.rarity]} · from ${DEPTH_NAMES[c.species.depth]}`, x + w / 2, y + 124, { size: 16, align: 'center', colour: '#cfe0ec' });
  coinIcon(x + w / 2 - 74, y + 156, 11);
  text(`+${c.coins} coins`, x + w / 2 - 56, y + 156, { size: 21, weight: 'bold', colour: '#ffe9b8' });
  text(`today: ${G.catchesToday} fish · ${G.dayWorth}c`, x + w / 2 + 58, y + 156, { size: 15.5, colour: '#a8e6b0' });
  text(`Journal: ${c.species.name} ×${c.count} · best ${c.best.toFixed(2)} kg`, x + w / 2, y + 182, { size: 13.5, align: 'center', colour: '#a9c2d4' });
}
function drawFloatersAndParticles() {
  for (const p of G.particles) {
    ctx.fillStyle = `${p.colour}${clamp(1 - p.age / p.life, 0, 1)})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.29); ctx.fill();
  }
  for (const f of G.floaters) {
    text(f.text, f.x, f.y, { size: 27, align: 'center', weight: 'bold', colour: '#ffd76a', alpha: clamp(1 - f.age / f.life, 0, 1) });
  }
}

// --------------------------------------------------------------------- screens
function drawTitle() {
  ctx.fillStyle = 'rgba(10,22,36,0.34)';
  ctx.fillRect(0, 0, W, H);
  text('QUIET CAST', W / 2, 138, { size: 86, align: 'center', weight: 'bold', colour: '#fdf6e0' });
  text('a dawn-to-dusk fishing day', W / 2, 196, { size: 27, align: 'center', colour: '#ffe9b8' });
  text('Aim · cast · choose a depth · strike at the plunge · play the tension', W / 2, 238, { size: 17.5, align: 'center', colour: '#d7e6f0' });
  const panelY = 428;
  panel(W / 2 - 300, panelY, 600, 218, 0.9);
  text('Ten species cruise three depths of one small lake.', W / 2, panelY + 36, { size: 17, align: 'center' });
  text('Sell the day’s catch, buy finer bait and rods,', W / 2, panelY + 64, { size: 17, align: 'center' });
  text('and fill the journal before the light goes.', W / 2, panelY + 92, { size: 17, align: 'center' });
  if (G.totalCatches > 0) {
    text(`Day ${G.day} · ${G.coins} coins · ${G.totalCatches} fish landed · ${speciesSeen()}/${SPECIES.length} species known`, W / 2, panelY + 126, { size: 15, align: 'center', colour: '#a8e6b0' });
  }
  button(W / 2 - 150, panelY + 140, 300, 56, G.totalCatches > 0 ? `▶  Begin day ${G.day}` : '▶  Start fishing', () => { audio.wake(); startDay(); }, { primary: true, size: 20 });
  button(W / 2 + 168, panelY + 140, 118, 56, 'How to play', () => { G.overlay = 'help'; }, { size: 15 });
  text('Keyboard + mouse · sound on for birdsong · progress saves on this device', W / 2, H - 26, { size: 14, align: 'center', colour: '#bcd6e8' });
}

function drawShop() {
  ctx.fillStyle = 'rgba(8,18,30,0.55)';
  ctx.fillRect(0, 0, W, H);
  const x = 150, y = 62, w = 980, h = 596;
  panel(x, y, w, h, 0.96);
  text('The Tackle Tin — bait & rods', x + 36, y + 42, { size: 30, weight: 'bold', colour: '#ffe9b8' });
  coinIcon(x + w - 168, y + 42, 12);
  text(`${G.coins} coins`, x + w - 148, y + 42, { size: 22, weight: 'bold', colour: '#ffe9b8' });
  text(`Today so far: ${G.catchesToday} fish caught · worth ${G.dayWorth}c · journal ${speciesSeen()}/${SPECIES.length} species`, x + 36, y + 76, { size: 16, colour: '#a8e6b0' });

  text('BAIT', x + 36, y + 116, { size: 16, weight: 'bold', colour: '#8fb8d4' });
  BAITS.forEach((bait, i) => {
    const ry = y + 138 + i * 62;
    const equipped = G.baitId === bait.id;
    ctx.fillStyle = equipped ? 'rgba(232,201,138,0.16)' : 'rgba(255,255,255,0.05)';
    roundRect(ctx, x + 28, ry, 540, 54, 10); ctx.fill();
    if (equipped) { ctx.strokeStyle = '#e8c98a'; ctx.lineWidth = 1.6; ctx.stroke(); }
    const saved = G.baitId;
    G.baitId = bait.id;
    drawBait(x + 62, ry + 27);
    G.baitId = saved;
    text(`${bait.name}  ×${G.baitInv[bait.id]}`, x + 92, ry + 19, { size: 17.5, weight: 'bold' });
    text(bait.blurb, x + 92, ry + 40, { size: 13.5, colour: '#a9c2d4' });
    button(x + 392, ry + 9, 82, 36, `Buy ${bait.price}c`, () => buyBait(bait), { disabled: G.coins < bait.price, size: 14.5 });
    button(x + 482, ry + 9, 76, 36, equipped ? 'In use' : 'Use', () => { G.baitId = bait.id; audio.plip(); }, { disabled: equipped || G.baitInv[bait.id] <= 0, size: 14.5 });
  });
  if (totalBait() === 0 && G.coins < 2) {
    button(x + 28, y + 452, 540, 42, 'A kind stranger leaves you 5 worms (free)', () => { G.baitInv.worm += 5; G.baitId = 'worm'; audio.buy(); }, { primary: true, size: 15 });
  }

  text('RODS', x + 606, y + 116, { size: 16, weight: 'bold', colour: '#8fb8d4' });
  RODS.forEach((rod, i) => {
    const ry = y + 138 + i * 78;
    const equipped = G.rodIdx === i;
    ctx.fillStyle = equipped ? 'rgba(232,201,138,0.16)' : 'rgba(255,255,255,0.05)';
    roundRect(ctx, x + 598, ry, 354, 70, 10); ctx.fill();
    if (equipped) { ctx.strokeStyle = '#e8c98a'; ctx.lineWidth = 1.6; ctx.stroke(); }
    // Little rod glyph, longer and brighter as rods improve.
    ctx.strokeStyle = ['#8a6844', '#7d8a94', '#c8ccd2', '#e8e4f2'][i];
    ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + 796, ry + 58);
    ctx.quadraticCurveTo(x + 820, ry + 30, x + 836, ry + 12 - i * 2);
    ctx.stroke();
    text(rod.name, x + 618, ry + 20, { size: 17.5, weight: 'bold' });
    text(rod.blurb, x + 618, ry + 42, { size: 13, colour: '#a9c2d4' });
    text(`power ${rod.power.toFixed(2)}× · line ${rod.line.toFixed(2)}×`, x + 618, ry + 60, { size: 12.5, colour: '#8fb8d4' });
    if (!G.rodsOwned[i]) {
      button(x + 842, ry + 16, 96, 38, `${rod.price}c`, () => buyRod(i), { disabled: G.coins < rod.price, primary: G.coins >= rod.price, size: 15 });
    } else {
      button(x + 842, ry + 16, 96, 38, equipped ? 'In hand' : 'Equip', () => { G.rodIdx = i; audio.plip(); saveProgress(); }, { disabled: equipped, size: 15 });
    }
  });

  button(x + w / 2 - 130, y + h - 66, 260, 48, 'Back to the water', () => { G.screen = G.hour >= DAY_END ? 'summary' : 'play'; }, { primary: true, size: 17 });
}
function buyBait(bait) {
  if (G.coins < bait.price) { audio.denied(); return; }
  G.coins -= bait.price;
  G.baitInv[bait.id] += 1;
  if (G.baitInv[G.baitId] <= 0) G.baitId = bait.id;
  audio.buy();
  saveProgress();
}
function buyRod(i) {
  const rod = RODS[i];
  if (G.coins < rod.price || G.rodsOwned[i]) { audio.denied(); return; }
  G.coins -= rod.price;
  G.rodsOwned[i] = true;
  G.rodIdx = i;
  toast(`${rod.name} in hand`, rod.blurb, 2.6);
  audio.buy();
  saveProgress();
}

function drawJournal() {
  ctx.fillStyle = 'rgba(8,18,30,0.55)';
  ctx.fillRect(0, 0, W, H);
  const x = 110, y = 52, w = 1060, h = 616;
  panel(x, y, w, h, 0.96);
  text('Catch Journal', x + 36, y + 42, { size: 31, weight: 'bold', colour: '#ffe9b8' });
  text(`${speciesSeen()} of ${SPECIES.length} species known · ${G.totalCatches} fish landed all-time`, x + w - 36, y + 42, { size: 16.5, align: 'right', colour: '#bcd6e8' });
  if (G.lastCatch) {
    const c = G.lastCatch;
    ctx.fillStyle = 'rgba(120,200,130,0.16)';
    roundRect(ctx, x + 28, y + 66, w - 56, 44, 10); ctx.fill();
    text(`✓ Counted today: ${c.species.name} ${c.kg.toFixed(2)} kg (+${c.coins}c) — ${G.catchesToday} fish, day worth ${G.dayWorth}c`, x + w / 2, y + 88, { size: 17, align: 'center', weight: 'bold', colour: '#a8e6b0' });
  }
  SPECIES.forEach((species, i) => {
    const col = i % 5, row = Math.floor(i / 5);
    const cx = x + 28 + col * 204, cy = y + 126 + row * 196;
    const entry = G.journal[species.id];
    ctx.fillStyle = entry ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.025)';
    roundRect(ctx, cx, cy, 192, 182, 12); ctx.fill();
    ctx.strokeStyle = entry && species.rarity >= 4 ? 'rgba(255,215,106,0.65)' : 'rgba(255,255,255,0.1)';
    ctx.lineWidth = 1.4; ctx.stroke();
    if (entry) {
      drawFishShape(ctx, cx + 96, cy + 52, 52, 1, species, G.t + i, 1, 0);
      text(species.name, cx + 96, cy + 98, { size: 16.5, align: 'center', weight: 'bold' });
      rarityStars(cx + 96, cy + 120, species.rarity, 'center');
      text(`×${entry.count} caught · best ${entry.best.toFixed(2)} kg`, cx + 96, cy + 144, { size: 13.5, align: 'center', colour: '#cfe0ec' });
      text(`earned ${entry.coins}c · ${DEPTH_NAMES[species.depth]}`, cx + 96, cy + 164, { size: 13, align: 'center', colour: '#a9c2d4' });
    } else {
      drawFishShape(ctx, cx + 96, cy + 52, 52, 1, { ...species, body: '#26384a', belly: '#26384a', fin: '#1d2c3c', pattern: 'none', stripe: null }, 0, 0.9, 0);
      text('? ? ?', cx + 96, cy + 98, { size: 17, align: 'center', weight: 'bold', colour: '#7d95a8' });
      rarityStars(cx + 96, cy + 120, species.rarity, 'center');
      text(`undiscovered · ${RARITY_WORDS[species.rarity]}`, cx + 96, cy + 144, { size: 13.5, align: 'center', colour: '#7d95a8' });
      text(`try ${DEPTH_NAMES[species.depth]}`, cx + 96, cy + 164, { size: 13, align: 'center', colour: '#7d95a8' });
    }
  });
  text(`Today: ${G.catchesToday} fish · day worth ${G.dayWorth}c · purse ${G.coins}c`, x + 36, y + h - 34, { size: 16.5, colour: '#ffe9b8' });
  button(x + w - 296, y + h - 58, 260, 46, 'Back to the water', () => { G.screen = G.hour >= DAY_END ? 'summary' : 'play'; }, { primary: true, size: 16.5 });
}

function drawSummary() {
  ctx.fillStyle = 'rgba(16,18,40,0.42)';
  ctx.fillRect(0, 0, W, H);
  const x = W / 2 - 330, y = 92, w = 660, h = 512;
  panel(x, y, w, h, 0.95);
  text(`Day ${G.day} — dusk settles`, W / 2, y + 48, { size: 34, align: 'center', weight: 'bold', colour: '#ffe9b8' });
  text('The lantern is lit. Here is what the day was worth.', W / 2, y + 86, { size: 16.5, align: 'center', colour: '#cfe0ec' });
  const rows = [
    ['Fish caught today', `${G.catchesToday}`],
    ['Value of today’s catch', `${G.dayWorth} coins`],
    ['Best fish today', G.dayBest ? `${G.dayBest.species.name} · ${G.dayBest.kg.toFixed(2)} kg (+${G.dayBest.coins}c)` : 'the one that got away'],
    ['Purse', `${G.coins} coins`],
    ['Journal', `${speciesSeen()} of ${SPECIES.length} species · ${G.totalCatches} landed all-time`],
    ['Tackle', `${currentRod().name} · ${totalBait()} bait left`],
  ];
  rows.forEach(([label, value], i) => {
    const ry = y + 132 + i * 44;
    if (i % 2 === 0) { ctx.fillStyle = 'rgba(255,255,255,0.05)'; roundRect(ctx, x + 36, ry - 19, w - 72, 38, 8); ctx.fill(); }
    text(label, x + 54, ry, { size: 17, colour: '#bcd6e8' });
    text(value, x + w - 54, ry, { size: 17.5, align: 'right', weight: 'bold', colour: '#fdf6e0' });
  });
  if (G.dayBest) {
    drawFishShape(ctx, W / 2, y + 428, 54, 1, G.dayBest.species, G.t, 1, 0.25);
  }
  button(W / 2 - 268, y + h - 66, 252, 50, 'Tackle shop', () => { G.screen = 'shop'; }, { size: 17 });
  button(W / 2 + 16, y + h - 66, 252, 50, `▶  Dawn of day ${G.day + 1}`, () => {
    G.day += 1;
    G.baitInv.worm += 4;
    startDay();
    toast(`Day ${G.day} — first light`, 'Four garden worms, on the house. Tight lines!', 3.2);
    saveProgress();
  }, { primary: true, size: 17 });
}

function drawHelp() {
  ctx.fillStyle = 'rgba(8,18,30,0.62)';
  ctx.fillRect(0, 0, W, H);
  const x = W / 2 - 400, y = 70, w = 800, h = 580;
  panel(x, y, w, h, 0.97);
  text('How to fish Quiet Cast', W / 2, y + 44, { size: 30, align: 'center', weight: 'bold', colour: '#ffe9b8' });
  const lines = [
    ['Aim', 'Move the mouse (or ↑ / ↓). The dotted arc previews the cast.'],
    ['Cast', 'Hold CLICK or SPACE to charge power, release to cast.'],
    ['Depth', 'W / S (or click the gauge) sinks the bait: shallows, mid, deep.'],
    ['Bait', 'Q / E cycles bait. Species favour depths, hours and baits.'],
    ['The bite', 'Nibbles dip the bobber. Strike ONLY on the plunge + “!”.'],
    ['Hook', 'Click or SPACE the instant it plunges — too soon scares it.'],
    ['Reel', 'Hold CLICK / SPACE to reel. Keep tension in the green.'],
    ['Surges', 'Release while it runs or the line snaps in the red.'],
    ['Slack', 'Let tension sit near zero and it shakes the hook free.'],
    ['The day', 'Dawn to dusk in ~6 minutes. Weather shifts; dusk bites hard.'],
    ['Shop / log', 'B opens the tackle tin, J the journal. Spend the day’s worth.'],
    ['Keys', 'P pause · H help · M mute · Esc closes panels.'],
  ];
  lines.forEach(([label, body], i) => {
    const ry = y + 92 + i * 36;
    text(label, x + 56, ry, { size: 16.5, weight: 'bold', colour: '#ffd76a' });
    text(body, x + 176, ry, { size: 16, colour: '#eaf3fa' });
  });
  button(W / 2 - 120, y + h - 66, 240, 48, 'Back to the lake', () => { G.overlay = null; }, { primary: true, size: 17 });
}
function drawPause() {
  ctx.fillStyle = 'rgba(8,18,30,0.55)';
  ctx.fillRect(0, 0, W, H);
  panel(W / 2 - 230, 238, 460, 230, 0.96);
  text('Paused', W / 2, 292, { size: 36, align: 'center', weight: 'bold', colour: '#ffe9b8' });
  text('The lake waits. The fish pretend not to notice.', W / 2, 330, { size: 15.5, align: 'center', colour: '#cfe0ec' });
  button(W / 2 - 130, 362, 260, 50, '▶  Keep fishing', () => { G.overlay = null; }, { primary: true, size: 17 });
  button(W / 2 - 130, 424, 260, 44, 'How to play', () => { G.overlay = 'help'; }, { size: 15.5 });
}

// ---------------------------------------------------------------------- render
function render() {
  G.buttons = [];
  const view = {
    t: G.t, hour: G.hour, weather: G.weather,
    palette: paletteFor(G.hour), ripples: G.ripples,
    bucketFish: G.catchesToday, reeling: G.phase === 'reeling' && (mouse.down || keys.has(' ')),
    ...rodPose(),
  };
  view.rodAngle = view.angle;
  view.rodBend = view.bend;
  drawBackdrop(ctx, view);
  drawWater(ctx, view);
  // Ambient fish under the surface, then the dock and angler above it.
  for (const f of G.fish) {
    drawFishShape(ctx, f.x, f.y, f.size, f.dir, f.species, G.t + f.wobble, f.alpha, f.role === 'fleeing' ? 0.7 : 0);
  }
  drawHookedFish();
  const tip = drawDockAndAngler(ctx, view);
  if (G.screen !== 'title') drawLineAndBobber(tip);
  else {
    // On the title screen the line rests in the water, waiting.
    ctx.strokeStyle = 'rgba(245,250,252,0.75)';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo(tip.x + 190, tip.y - 30, 760, WATER_Y + 2);
    ctx.stroke();
    drawBobber(760, WATER_Y + 3);
  }
  drawForegroundReeds(ctx, view);
  drawFloatersAndParticles();

  if (G.screen === 'title') drawTitle();
  else {
    drawHud();
    if (G.screen === 'play') {
      drawPowerMeter();
      drawDepthGauge();
      drawTensionMeter();
      drawBiteMarker();
      drawCaughtCard();
    } else if (G.screen === 'shop') drawShop();
    else if (G.screen === 'journal') drawJournal();
    else if (G.screen === 'summary') drawSummary();
  }
  drawToast();
  if (G.overlay === 'help') drawHelp();
  else if (G.overlay === 'pause') drawPause();
}

// ----------------------------------------------------------------------- input
function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width * W,
    y: (event.clientY - rect.top) / rect.height * H,
  };
}
function pressAction() {
  audio.wake();
  if (G.overlay) return;
  if (G.screen !== 'play') return;
  if (G.phase === 'idle') beginCharge();
  else if (G.phase === 'waiting' || G.phase === 'bite') tryHook();
  else if (G.phase === 'caught') { G.phase = 'idle'; if (G.pendingSummary) { G.pendingSummary = false; endDay(); } }
}
function releaseAction() {
  if (G.screen === 'play' && G.phase === 'charging') releaseCast();
}
canvas.addEventListener('pointermove', (event) => {
  const p = canvasPoint(event);
  mouse.x = p.x; mouse.y = p.y;
  if ((G.phase === 'idle' || G.phase === 'charging') && G.screen === 'play') {
    const angle = Math.atan2(p.y - 203, Math.max(60, p.x - 292));
    G.aimAngle = clamp(angle, -1.18, -0.18);
  }
});
canvas.addEventListener('pointerdown', (event) => {
  const p = canvasPoint(event);
  mouse.x = p.x; mouse.y = p.y; mouse.down = true;
  canvas.setPointerCapture(event.pointerId);
  const hit = [...G.buttons].reverse().find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  if (hit) { audio.wake(); hit.action(); mouse.down = false; return; }
  pressAction();
});
canvas.addEventListener('pointerup', () => { mouse.down = false; releaseAction(); });
canvas.addEventListener('pointercancel', () => { mouse.down = false; });

function cycleBait(dir) {
  const owned = BAITS.filter((b) => G.baitInv[b.id] > 0);
  if (!owned.length) { toast('Out of bait', 'Visit the shop (B).', 2.4); return; }
  const idx = owned.findIndex((b) => b.id === G.baitId);
  const next = owned[(idx + dir + owned.length) % owned.length];
  G.baitId = next.id;
  toast(`${next.name} ×${G.baitInv[next.id]}`, next.blurb, 1.8);
  audio.plip();
}
window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if ([' ', 'arrowup', 'arrowdown'].includes(key)) event.preventDefault();
  if (event.repeat) return;
  keys.add(key);
  audio.wake();
  if (key === 'm') { G.muted = audio.toggleMute(); return; }
  if (key === 'h') { G.overlay = G.overlay === 'help' ? null : 'help'; return; }
  if (key === 'escape') {
    if (G.overlay) G.overlay = null;
    else if (G.screen === 'shop' || G.screen === 'journal') G.screen = G.hour >= DAY_END ? 'summary' : 'play';
    return;
  }
  if (G.overlay) return;
  if (G.screen === 'title' && (key === 'enter' || key === ' ')) { startDay(); return; }
  if (key === 'p' && G.screen === 'play') { G.overlay = 'pause'; return; }
  if (key === 'b' && ['play', 'shop', 'journal', 'summary'].includes(G.screen)) { G.screen = G.screen === 'shop' ? 'play' : 'shop'; return; }
  if (key === 'j' && ['play', 'shop', 'journal'].includes(G.screen)) { G.screen = G.screen === 'journal' ? 'play' : 'journal'; return; }
  if (G.screen !== 'play') return;
  if (key === ' ') pressAction();
  else if (key === 'q') cycleBait(-1);
  else if (key === 'e') cycleBait(1);
  else if (key === 'w' && ['waiting', 'bite'].includes(G.phase)) setDepth(clamp(G.bobber.depth - 1, 0, 2));
  else if (key === 's' && ['waiting', 'bite'].includes(G.phase)) setDepth(clamp(G.bobber.depth + 1, 0, 2));
  else if (key === 'enter' && G.phase === 'idle') beginCharge();
});
window.addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase();
  keys.delete(key);
  if (key === ' ') releaseAction();
});

// ---------------------------------------------------------- screenshot staging
function seedJournalForShots() {
  G.journal = {
    bluegill: { count: 4, best: 0.52, coins: 31 },
    perch: { count: 3, best: 0.81, coins: 34 },
    trout: { count: 3, best: 1.84, coins: 96 },
    bass: { count: 2, best: 2.9, coins: 74 },
    catfish: { count: 1, best: 3.4, coins: 52 },
    walleye: { count: 1, best: 2.2, coins: 61 },
    pike: { count: 1, best: 4.6, coins: 88 },
  };
  G.coins = 236;
  G.dayWorth = 184;
  G.catchesToday = 7;
  G.totalCatches = 15;
  G.baitInv = { worm: 9, cricket: 5, spinner: 3, glowgrub: 2, dough: 1 };
  G.baitId = 'spinner';
  G.rodIdx = 1;
  G.rodsOwned = [true, true, false, false];
}
function stageShot(name) {
  seedJournalForShots();
  stockLake();
  G.screen = 'play';
  if (name === 'cover') {
    G.hour = 18.35;
    G.weather = WEATHERS[4];
    G.phase = 'reeling';
    const species = speciesById('trout');
    G.hooked = {
      species, kg: 1.84, dist: 430, startDist: 760, tension: 63, slack: 0,
      surge: 0.35, surgeTimer: 9, y: 372, jump: 0, jumpTimer: 9, reelClick: 0, strainTimer: 0,
    };
    toast('Fish on! Rainbow Trout', 'Keep the tension in the green…', 99);
  } else if (name === 'cast') {
    G.hour = 7.45;
    G.weather = WEATHERS[1];
    G.phase = 'waiting';
    G.bobber.x = 862;
    G.bobber.y = WATER_Y + 3;
    G.bobber.depth = 1;
    G.bobber.dip = 7;
    const bass = spawnAmbientFish(speciesById('bass'), 918);
    bass.y = DEPTH_Y[1]; bass.dir = -1; bass.role = 'interested'; bass.alpha = 0.95; bass.size = 62;
    G.fish.push(bass);
    G.interest = bass;
    addRipple(862, WATER_Y + 5, 44, 99);
    toast('Something is circling the bait…', 'Nibbles first — strike only on the plunge', 99);
  } else if (name === 'log') {
    G.hour = 16.8;
    G.weather = WEATHERS[2];
    G.screen = 'journal';
    const species = speciesById('trout');
    G.lastCatch = { species, kg: 1.84, coins: 34, isRecord: true, count: 3, best: 1.84 };
  } else if (name === 'shop') {
    G.hour = 17.6;
    G.weather = WEATHERS[4];
    G.screen = 'shop';
  } else if (name === 'title') {
    G.hour = 6.6;
    G.screen = 'title';
  }
}

// ------------------------------------------------------------------------ boot
loadProgress();
stockLake();
if (shotParam) stageShot(shotParam);
let lastTime = performance.now();
function frame(now) {
  const dt = clamp((now - lastTime) / 1000, 0, 0.05);
  lastTime = now;
  update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
