// Lantern Lake — a complete dawn fishing game.
// Cast with a power meter, read the bite, fight the fish on a tension
// meter, sell the day at the shop and fill the collection log.

import { SPECIES, BAITS, GEAR, QUESTS, PHASES, WEATHERS, RARITY, speciesById, baitById } from './fish-data.js';
import {
  W, H, HORIZON, DOCK_Y, paletteAt, drawSkyAndLand, drawWater, drawFishShadow,
  drawFish, drawDockAndAngler, drawLineAndBobber, drawWeather, roundRect, rodTip,
} from './lake-art.js';
import {
  ensureAudio, sfxCast, sfxSplash, sfxNibble, sfxBite, sfxHook, sfxReelClick,
  sfxSnap, sfxCoin, sfxCatch, sfxQuest,
} from './audio.js';
import {
  marketMultiplier, todaysMarketBoard, trophyRecord, achievementBadges, weatherForecast,
} from './market.js';
import {
  sizeRankFor, bestSizeGrade, dailyTournamentBoard, comboFeverTier,
  rodSkinCollection, equippedRodSkin,
} from './tournament.js';

const canvas = document.getElementById('lake');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const SEED = parseInt(params.get('seed') || '7', 10) || 7;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(SEED * 2654435761);
const rand = (lo, hi) => lo + rng() * (hi - lo);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, f) => a + (b - a) * f;

const G = {
  t: 0, phaseT: 0.06, weather: 'clear', frozen: false,
  state: 'title', // title idle charging casting waiting bite reeling caught
  rodBend: 0, lean: 0, rodLift: 0,
  lineTo: null, lineSag: 70, bobberVisible: false, bobberDip: 0,
  power: 0, powerDir: 1, castTarget: null, castFlight: 0, castFrom: null,
  waitTimer: 0, nibbleTimer: 0, biteWindow: 0, biteFish: null, perfect: false,
  fish: null, fishDist: 0, tension: 0, stamina: 1, surge: 0, surgeTimer: 0,
  snapTimer: 0, leapPhase: 0, holding: false, reelClickTimer: 0,
  coins: 120, caughtToday: 0, earnedToday: 0, combo: 0, bestCombo: 0,
  todayCatch: {}, dayNumber: 1,
  bait: 'worm', baitStock: { worm: 12, grub: 4, lure: 2, paste: 1 },
  gearTier: { rod: 0, line: 0, lantern: 0 },
  log: {}, questsDone: {}, questProgress: { 'q-catch': 0, 'q-rare': 0, 'q-earn': 0 },
  shopOpen: false, logOpen: false, toast: null, toastTimer: 0,
  lastCatch: null, shadows: [], particles: [], buttons: [],
  dayLength: 420, weatherTimer: 70, message: '',
};

for (let i = 0; i < 7; i++) {
  G.shadows.push({
    x: rand(520, 1220), y: rand(HORIZON + 46, H - 90),
    len: rand(46, 118), dir: rng() > 0.5 ? 1 : -1, speed: rand(9, 26),
  });
}

function phase() {
  const idx = Math.min(3, Math.floor(G.phaseT * 4));
  return PHASES[idx];
}
function gearTier(gearId) {
  const gear = GEAR.find((g) => g.id === gearId);
  return gear.tiers[G.gearTier[gearId]];
}
function toast(text, color) {
  G.toast = { text, color: color || '#ffe9a3' };
  G.toastTimer = 3.2;
}
function splash(x, y, count, power) {
  for (let i = 0; i < count; i++) {
    G.particles.push({
      x, y, vx: rand(-1, 1) * 130 * (power || 1), vy: rand(-260, -70) * (power || 1),
      r: rand(2, 5.5), life: rand(0.45, 0.95), maxLife: 0.95, kind: 'drop',
      color: 'rgba(220,245,255,.95)',
    });
  }
}
function sparkles(x, y, count, color) {
  for (let i = 0; i < count; i++) {
    G.particles.push({
      x: x + rand(-190, 190), y: y + rand(-130, 130),
      vx: rand(-24, 24), vy: rand(-46, -8), r: rand(2.5, 6),
      life: rand(0.9, 2.2), maxLife: 2.2, kind: 'spark', color: color || '#ffd54a',
    });
  }
}

// ---------- fish selection ----------
function pickSpecies(castDist) {
  const ph = phase().id;
  const farBonus = clamp(castDist / 620, 0, 1);
  let total = 0;
  const weights = SPECIES.map((sp) => {
    let w = { common: 100, rare: 34, epic: 11, legendary: 2.4 }[sp.rarity];
    if (!sp.phases.includes(ph)) w *= 0.1;
    if (sp.bait === G.bait) w *= 2.7;
    if (sp.rarity !== 'common') w *= 0.55 + farBonus * 1.5;
    if (G.weather === 'rain' && sp.rarity !== 'common') w *= 1.5;
    if (ph === 'dusk') w *= 1 + gearTier('lantern').duskBonus * (sp.rarity === 'common' ? 0.2 : 0.9);
    if (G.combo >= 3 && sp.rarity === 'legendary') w *= 2.2;
    total += w;
    return w;
  });
  let roll = rng() * total;
  for (let i = 0; i < SPECIES.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return SPECIES[i];
  }
  return SPECIES[0];
}

function rollCatch(sp) {
  const f = Math.pow(rng(), 1.6);
  const kg = sp.minKg + (sp.maxKg - sp.minKg) * f;
  const lenCm = Math.round(14 + Math.cbrt(kg) * 26 + rand(-2, 2));
  // The dock market pays today's swinging price for the species.
  const mul = marketMultiplier(sp, G.dayNumber);
  let coins = Math.round(sp.value * (0.6 + 1.15 * f) * mul);
  if (G.perfect) coins = Math.round(coins * 1.25);
  // Trophy-size fish and combo fever both pay a visible bonus.
  const rank = sizeRankFor(sp, kg);
  coins = Math.round(coins * (1 + rank.bonusPct / 100));
  const fever = comboFeverTier(G.combo);
  if (fever) coins = Math.round(coins * (1 + fever.bonusPct / 100));
  return {
    species: sp, kg, lenCm, coins, perfect: G.perfect, isNew: !G.log[sp.id],
    marketPct: Math.round((mul - 1) * 100), rank, fever,
  };
}

// ---------- state transitions ----------
function startCharge() {
  if (G.baitStock[G.bait] <= 0) {
    toast(`Out of ${baitById(G.bait).name}! Buy more in the shop (B).`, '#ffb0a0');
    return;
  }
  G.state = 'charging';
  G.power = 0; G.powerDir = 1;
  ensureAudio();
}
function releaseCast() {
  const reach = 300 + gearTier('rod').castBonus;
  const dist = 130 + (G.power / 100) * reach;
  const targetX = clamp(500 + dist, 540, 1215);
  const targetY = HORIZON + 66 + (G.power / 100) * 150 + rand(-8, 14);
  G.castTarget = { x: targetX, y: targetY, dist };
  G.castFrom = rodTip(G);
  G.castFlight = 0;
  G.state = 'casting';
  G.baitStock[G.bait]--;
  sfxCast();
}
function landBobber() {
  G.state = 'waiting';
  G.bobberVisible = true;
  G.lineTo = { ...G.castTarget };
  G.lineSag = 90;
  splash(G.castTarget.x, G.castTarget.y + 6, 16, 0.7);
  sfxSplash(false);
  const weather = WEATHERS.find((w) => w.id === G.weather);
  let wait = rand(2.2, 5.2) / weather.biteMul;
  G.biteFish = pickSpecies(G.castTarget.dist);
  if (G.biteFish.bait === G.bait) wait *= 0.55;
  G.waitTimer = wait;
  G.nibbleTimer = rand(0.8, 1.6);
}
function startBite() {
  G.state = 'bite';
  G.biteWindow = 0.95;
  G.bobberDip = 16;
  splash(G.lineTo.x, G.lineTo.y + 4, 22, 0.9);
  sfxBite();
}
function hookFish() {
  const elapsed = 0.95 - G.biteWindow;
  G.perfect = elapsed < 0.34;
  G.fish = G.biteFish;
  G.state = 'reeling';
  G.bobberVisible = false;
  G.fishDist = clamp(G.castTarget.dist * 0.92, 180, 560);
  G.tension = G.perfect ? 42 : 55;
  G.stamina = 1;
  G.surge = 0; G.surgeTimer = rand(1.2, 2.4);
  G.snapTimer = 0; G.leapPhase = 0;
  sfxHook(G.perfect);
  if (G.perfect) toast('PERFECT HOOK! +25% value', '#ffd54a');
}
function loseFish(reason) {
  G.state = 'idle';
  G.fish = null; G.lineTo = null; G.bobberVisible = false;
  G.combo = 0;
  toast(reason, '#ffb0a0');
  if (reason.includes('snapped')) sfxSnap();
}
function landCatch() {
  const caught = rollCatch(G.fish);
  G.lastCatch = caught;
  G.state = 'caught';
  G.fish = null; G.lineTo = null;
  G.coins += caught.coins;
  G.caughtToday++;
  G.earnedToday += caught.coins;
  G.combo++;
  G.bestCombo = Math.max(G.bestCombo, G.combo);
  const entry = G.log[caught.species.id] || { count: 0, bestKg: 0 };
  entry.count++;
  entry.bestKg = Math.max(entry.bestKg, caught.kg);
  G.log[caught.species.id] = entry;
  G.todayCatch[caught.species.id] = (G.todayCatch[caught.species.id] || 0) + 1;
  G.questProgress['q-catch']++;
  if (caught.species.rarity !== 'common') G.questProgress['q-rare']++;
  G.questProgress['q-earn'] += caught.coins;
  for (const q of QUESTS) {
    if (!G.questsDone[q.id] && G.questProgress[q.id] >= q.goal) {
      G.questsDone[q.id] = true;
      G.coins += q.reward;
      toast(`Quest complete: ${q.name} +${q.reward} coins`, '#a8ffc9');
      sfxQuest();
    }
  }
  splash(470, DOCK_Y - 6, 30, 1.1);
  sparkles(640, 330, caught.species.rarity === 'legendary' ? 90 : 34,
    RARITY[caught.species.rarity].color);
  sfxCatch(caught.species.rarity === 'legendary');
  sfxCoin();
  saveGame();
}
function saveGame() {
  if (SHOT) return;
  try {
    localStorage.setItem('lantern-lake-save', JSON.stringify({
      coins: G.coins, gearTier: G.gearTier, baitStock: G.baitStock, log: G.log,
    }));
  } catch (e) { /* storage unavailable */ }
}
function loadGame() {
  if (SHOT) return;
  try {
    const raw = localStorage.getItem('lantern-lake-save');
    if (!raw) return;
    const data = JSON.parse(raw);
    G.coins = data.coins ?? G.coins;
    G.gearTier = data.gearTier ?? G.gearTier;
    G.baitStock = data.baitStock ?? G.baitStock;
    G.log = data.log ?? G.log;
  } catch (e) { /* fresh start */ }
}

// ---------- update ----------
function update(dt) {
  G.t += dt;
  const prevPhaseT = G.phaseT;
  G.phaseT = (G.phaseT + dt / G.dayLength) % 1;
  if (G.phaseT < prevPhaseT) {
    // A new day: market prices swing again, the basket empties.
    G.dayNumber++;
    G.caughtToday = 0; G.earnedToday = 0; G.todayCatch = {};
    G.questsDone = {}; G.questProgress = { 'q-catch': 0, 'q-rare': 0, 'q-earn': 0 };
    toast(`🌅 Day ${G.dayNumber} — fresh market prices on the board!`, '#ffd98a');
  }
  G.weatherTimer -= dt;
  if (G.weatherTimer <= 0) {
    G.weatherTimer = rand(55, 110);
    G.weather = WEATHERS[Math.floor(rng() * WEATHERS.length)].id;
    toast(`Weather turns: ${WEATHERS.find((w) => w.id === G.weather).label}`, '#cfe8ff');
  }
  if (G.toastTimer > 0) G.toastTimer -= dt;

  for (const s of G.shadows) {
    s.x += s.dir * s.speed * dt;
    if (s.x > 1260) { s.dir = -1; }
    if (s.x < 480) { s.dir = 1; }
  }
  G.particles = G.particles.filter((p) => {
    p.life -= dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.kind === 'drop') p.vy += 620 * dt;
    return p.life > 0;
  });

  const targetBend = G.state === 'charging' ? 0.25 + G.power / 160
    : G.state === 'reeling' ? 0.35 + G.tension / 130
    : G.state === 'casting' ? 0.1 : 0.06;
  G.rodBend = lerp(G.rodBend, targetBend, dt * 7);
  G.lean = lerp(G.lean, G.state === 'reeling' ? -0.7 : G.state === 'charging' ? -0.4 : 0.15, dt * 5);
  G.rodLift = lerp(G.rodLift, G.state === 'caught' ? 1 : 0, dt * 6);

  if (G.state === 'charging') {
    G.power += G.powerDir * dt * 95;
    if (G.power >= 100) { G.power = 100; G.powerDir = -1; }
    if (G.power <= 0) { G.power = 0; G.powerDir = 1; }
  } else if (G.state === 'casting') {
    G.castFlight += dt * 1.55;
    const f = Math.min(1, G.castFlight);
    const from = G.castFrom; const to = G.castTarget;
    const x = lerp(from.x, to.x, f);
    const y = lerp(from.y, to.y, f) - Math.sin(f * Math.PI) * (150 + G.power * 1.1);
    G.lineTo = { x, y };
    G.lineSag = 26;
    if (f >= 1) landBobber();
  } else if (G.state === 'waiting') {
    G.bobberDip = lerp(G.bobberDip, Math.sin(G.t * 3.2) * 3, dt * 6);
    G.nibbleTimer -= dt;
    if (G.nibbleTimer <= 0 && G.waitTimer > 0.7) {
      G.nibbleTimer = rand(0.9, 2.0);
      G.bobberDip = 9;
      splash(G.lineTo.x, G.lineTo.y + 8, 5, 0.4);
      sfxNibble();
    }
    G.waitTimer -= dt;
    if (G.waitTimer <= 0) startBite();
  } else if (G.state === 'bite') {
    G.bobberDip = 18 + Math.sin(G.t * 26) * 4;
    G.biteWindow -= dt;
    if (G.biteWindow <= 0) loseFish('It slipped the hook… watch for the plunge!');
  } else if (G.state === 'reeling') {
    updateReeling(dt);
  }
}

function updateReeling(dt) {
  const fight = G.fish.fight;
  G.surgeTimer -= dt;
  if (G.surgeTimer <= 0) {
    G.surge = G.surge > 0 ? 0 : rand(0.7, 1.4);
    G.surgeTimer = G.surge > 0 ? rand(0.7, 1.5) : rand(1.1, 2.6) - fight * 0.08;
    if (G.surge > 0) splash(fishScreenPos().x, fishScreenPos().y + 26, 14, 0.9);
  }
  const reelPower = 46 + gearTier('rod').reelBonus * 40;
  if (G.holding) {
    G.fishDist -= reelPower * dt * (G.stamina < 0.35 ? 1.35 : 1);
    G.tension += (16 + fight * 2.6 + G.surge * 30) * dt;
    G.reelClickTimer -= dt;
    if (G.reelClickTimer <= 0) { G.reelClickTimer = 0.09; sfxReelClick(); }
    if (G.tension >= 35 && G.tension <= 78) G.stamina -= dt * (0.055 + fight * 0.004);
    else G.stamina -= dt * 0.02;
  } else {
    G.tension -= 34 * dt;
    G.fishDist += (10 + fight * 2.2 + G.surge * 34) * dt * (0.4 + G.stamina);
    G.stamina = Math.min(1, G.stamina + dt * 0.012);
  }
  G.tension = clamp(G.tension, 0, 112);
  G.leapPhase += dt * (G.surge > 0 ? 1.5 : 0.55);
  const snapLimit = 100 + gearTier('line').snapBonus;
  if (G.tension >= snapLimit) {
    G.snapTimer += dt;
    if (G.snapTimer > 0.55) { loseFish('The line snapped! Ease off during surges.'); return; }
  } else G.snapTimer = Math.max(0, G.snapTimer - dt * 2);
  if (G.fishDist > 640) { loseFish('It ran too far and shook free…'); return; }
  if (G.fishDist <= 46 || G.stamina <= 0) landCatch();
}

function fishScreenPos() {
  const x = 492 + G.fishDist;
  const leap = Math.max(0, Math.sin(G.leapPhase * Math.PI * 2));
  const y = HORIZON + 118 + Math.sin(G.t * 2.4) * 8 - leap * leap * 128;
  return { x, y, leap };
}

// ---------- drawing helpers ----------
function label(text, x, y, size, color, align, weight) {
  ctx.font = `${weight || 700} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(8,20,34,.55)';
  ctx.fillText(text, x + 2, y + 2);
  ctx.fillStyle = color || '#ffffff';
  ctx.fillText(text, x, y);
}
function pill(x, y, w, h, fill) {
  ctx.fillStyle = fill || 'rgba(10,28,46,.72)';
  roundRect(ctx, x, y, w, h, h / 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,138,.5)'; ctx.lineWidth = 1.6;
  roundRect(ctx, x, y, w, h, h / 2); ctx.stroke();
}
function button(x, y, w, h, text, action, opts) {
  const o = opts || {};
  ctx.fillStyle = o.fill || 'rgba(16,44,70,.88)';
  roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = o.stroke || 'rgba(255,217,138,.65)'; ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 12); ctx.stroke();
  label(text, x + w / 2, y + h / 2 + 1, o.size || 19, o.color || '#ffe9a3', 'center', 800);
  if (!o.disabled) G.buttons.push({ x, y, w, h, action });
}
function panel(x, y, w, h, title) {
  ctx.fillStyle = 'rgba(9,26,44,.92)';
  roundRect(ctx, x, y, w, h, 18); ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,110,.8)'; ctx.lineWidth = 2.6;
  roundRect(ctx, x, y, w, h, 18); ctx.stroke();
  ctx.fillStyle = 'rgba(255,205,110,.14)';
  roundRect(ctx, x, y, w, 54, 18); ctx.fill();
  ctx.fillRect(x, y + 36, w, 18);
  label(title, x + 24, y + 28, 27, '#ffd98a', 'left', 900);
}

function drawHud() {
  const ph = phase();
  const weather = WEATHERS.find((w) => w.id === G.weather);
  pill(16, 14, 190, 54);
  label(`🪙 ${G.coins}`, 38, 42, 30, '#ffd54a', 'left', 900);
  pill(218, 14, 222, 54);
  label(`🎣 Caught ${G.caughtToday}`, 240, 42, 27, '#ffffff', 'left', 900);
  pill(452, 14, 268, 54);
  label(`${ph.icon} ${ph.label}  ${weather.icon} ${weather.label}`, 474, 42, 26, '#cfe8ff', 'left', 900);
  const fever = comboFeverTier(G.combo);
  if (fever) {
    const pulse = 0.82 + Math.sin(G.t * 6) * 0.18;
    ctx.globalAlpha = pulse;
    pill(732, 14, 280, 54, 'rgba(150,44,8,.94)');
    ctx.globalAlpha = 1;
    label(`${fever.icon} ${fever.name} +${fever.bonusPct}%`, 752, 42, 23, '#ffe9a3', 'left', 900);
  } else if (G.combo >= 2) {
    pill(732, 14, 196, 54, 'rgba(120,52,10,.88)');
    label(`🔥 Combo ×${G.combo}`, 754, 42, 26, '#ffb347', 'left', 900);
  }
  // Day progress arc of the sun.
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(1152, 62, 44, Math.PI, 0); ctx.stroke();
  const sunA = Math.PI + G.phaseT * Math.PI;
  ctx.fillStyle = '#ffd54a';
  ctx.beginPath();
  ctx.arc(1152 + Math.cos(sunA) * 44, 62 + Math.sin(sunA) * 44, 8, 0, Math.PI * 2);
  ctx.fill();
  label('day', 1152, 76, 15, '#cfe8ff', 'center', 700);

  // Quest tracker (hidden while reeling or while panels are open,
  // so it never collides with the tension meter or shop/log).
  if (G.state !== 'reeling' && G.state !== 'charging' && G.state !== 'caught' && !G.shopOpen && !G.logOpen) {
    const qx = 16; const qy = 82;
  ctx.fillStyle = 'rgba(9,26,44,.66)';
  roundRect(ctx, qx, qy, 360, 118, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,138,.4)'; ctx.lineWidth = 1.6;
  roundRect(ctx, qx, qy, 360, 118, 14); ctx.stroke();
  label('📜 Today’s quests', qx + 16, qy + 20, 19, '#ffd98a');
  QUESTS.forEach((q, i) => {
    const done = G.questsDone[q.id];
    const prog = Math.min(G.questProgress[q.id], q.goal);
    label(`${done ? '✅' : '▫️'} ${q.name}: ${prog}/${q.goal}`,
      qx + 16, qy + 50 + i * 26, 17.5, done ? '#a8ffc9' : '#eaf4ff', 'left', 600);
    label(`+${q.reward}🪙`, qx + 346, qy + 50 + i * 26, 16, '#ffd54a', 'right', 700);
  });
  }

  // Bait selector bottom-left.
  BAITS.forEach((bait, i) => {
    const x = 18 + i * 118; const y = H - 86;
    const active = G.bait === bait.id;
    ctx.fillStyle = active ? 'rgba(146,92,20,.92)' : 'rgba(10,28,46,.78)';
    roundRect(ctx, x, y, 108, 68, 13); ctx.fill();
    ctx.strokeStyle = active ? '#ffd54a' : 'rgba(255,255,255,.3)';
    ctx.lineWidth = active ? 3 : 1.6;
    roundRect(ctx, x, y, 108, 68, 13); ctx.stroke();
    label(`${bait.icon} ×${G.baitStock[bait.id]}`, x + 54, y + 22, 21, '#ffffff', 'center', 800);
    label(bait.name, x + 54, y + 48, 15, active ? '#ffe9a3' : '#cfe8ff', 'center', 700);
    G.buttons.push({ x, y, w: 108, h: 68, action: () => { G.bait = bait.id; } });
  });
  if (!G.shopOpen && !G.logOpen) {
    label(`Rod: ${gearTier('rod').name} · Line: ${gearTier('line').name}`,
      18, H - 104, 17, '#ffe9a3', 'left', 700);
  }

  button(W - 356, H - 86, 104, 56, '🛒 Shop', () => { G.shopOpen = !G.shopOpen; G.logOpen = G.shopOpen; }, { size: 20 });
  button(W - 240, H - 86, 104, 56, '📖 Log', () => { G.logOpen = !G.logOpen; if (!G.logOpen) G.shopOpen = false; }, { size: 20 });
  button(W - 124, H - 86, 106, 56, '❓ Help', () => { G.state = G.state === 'title' ? 'idle' : 'title'; }, { size: 20 });

  if (G.toast && G.toastTimer > 0) {
    ctx.globalAlpha = clamp(G.toastTimer, 0, 1);
    pill(W / 2 - 300, 84, 600, 48, 'rgba(30,24,8,.88)');
    label(G.toast.text, W / 2, 109, 22, G.toast.color, 'center', 800);
    ctx.globalAlpha = 1;
  }
}

// The day's basket, always on screen: species caught today with
// counts and the coins they earned — what the day was worth so far.
function drawTodayPanel() {
  if (G.shopOpen || G.logOpen || G.state === 'title' || G.state === 'caught') return;
  const entries = Object.entries(G.todayCatch)
    .map(([id, count]) => ({ sp: speciesById(id), count }))
    .filter((e) => e.sp)
    .sort((a, b) => b.count - a.count)
    .slice(0, 4);
  const x = 886; const y = 96; const w = 282;
  const h = 74 + Math.max(1, entries.length) * 34;
  ctx.fillStyle = 'rgba(9,26,44,.78)';
  roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,138,.65)'; ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 16); ctx.stroke();
  label('🧺 Today’s catch', x + 18, y + 26, 22, '#ffd98a', 'left', 900);
  label(`Day ${G.dayNumber}`, x + w - 18, y + 26, 18, '#cfe8ff', 'right', 800);
  if (!entries.length) {
    label('Basket empty — cast!', x + 18, y + 62, 19, '#eaf4ff', 'left', 700);
  }
  entries.forEach((e, i) => {
    const cy = y + 62 + i * 34;
    drawFish(ctx, e.sp, x + 54, cy, 48, 0, { t: G.t, phase: i * 1.7 });
    label(`${e.sp.name} ×${e.count}`, x + 92, cy, 19, '#ffffff', 'left', 800);
  });
  label(`🪙 +${G.earnedToday} earned today`, x + 18, y + h - 20, 20, '#ffd54a', 'left', 900);
}

// Dock forecast chip under the quest tracker / today panel.
function drawForecastChip() {
  if (G.shopOpen || G.logOpen || G.state === 'title' || G.state === 'reeling' || G.state === 'caught') return;
  const fc = weatherForecast(G.phaseT, G.weather);
  const text = `🔭 Next: ${fc.nextPhase} · ${fc.waking.join(' + ') || 'calm fish'} wake`;
  const wdt = Math.max(360, text.length * 10.6);
  pill(1262 - wdt, 318, wdt, 42, 'rgba(10,28,46,.72)');
  label(text, 1262 - wdt / 2, 340, 18.5, '#cfe8ff', 'center', 800);
}

// Daily tournament leaderboard: rival anglers vs your earned-today,
// pinned left while reeling so the stakes are always in frame.
function drawTournamentPanel() {
  if (G.shopOpen || G.logOpen || G.state === 'title' || G.state === 'caught') return;
  if (G.state !== 'reeling' && G.state !== 'charging') return;
  const board = dailyTournamentBoard(G.dayNumber, G.earnedToday, G.caughtToday);
  const x = 16; const y = 82; const w = 336; const h = 92 + board.rows.length * 30;
  ctx.fillStyle = 'rgba(9,26,44,.8)';
  roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,213,74,.75)'; ctx.lineWidth = 2.2;
  roundRect(ctx, x, y, w, h, 16); ctx.stroke();
  label('🏆 Tournament', x + 18, y + 26, 22, '#ffd54a', 'left', 900);
  label(`prize ${board.prize}🪙`, x + w - 18, y + 26, 18, '#ffe9a3', 'right', 800);
  board.rows.forEach((row, i) => {
    const cy = y + 58 + i * 30;
    if (row.isPlayer) {
      ctx.fillStyle = 'rgba(255,213,74,.2)';
      roundRect(ctx, x + 10, cy - 14, w - 20, 28, 9); ctx.fill();
    }
    const medal = ['🥇', '🥈', '🥉'][i] || `${row.place}.`;
    const shortName = row.name.replace(' of the Reeds', '').replace(' Quickcast', '').replace('Old ', '');
    label(`${medal} ${row.icon} ${shortName}`, x + 20, cy, 18,
      row.isPlayer ? '#ffd54a' : '#eaf4ff', 'left', row.isPlayer ? 900 : 700);
    label(`${row.earned}🪙`, x + w - 18, cy, 18,
      row.isPlayer ? '#ffd54a' : '#9fc3dd', 'right', 800);
  });
  label(board.leading ? '👑 You lead the lake today!'
    : `🎯 ${board.gapToLeader}🪙 behind the leader`,
  x + 18, y + h - 18, 18, board.leading ? '#a8ffc9' : '#ffb347', 'left', 900);
}

// Scrolling fish-market ticker along the waterline: today's hot and
// cold species with their price swings, like a dockside stock board.
function drawMarketTicker() {
  if (G.shopOpen || G.logOpen || G.state === 'title' || G.state === 'caught') return;
  const board = todaysMarketBoard(G.dayNumber);
  const parts = board.hot.map((r) => `${r.species.name} ▲+${r.pct}%`);
  parts.push(`${board.cold.species.name} ▼${board.cold.pct}%`);
  const text = `📈 MARKET  ${parts.join('   ·   ')}   ·   S-rank size pays +50%   ·   `;
  const wdt = 560;
  const x = W / 2 - wdt / 2; const y = 606;
  ctx.save();
  ctx.fillStyle = 'rgba(8,22,38,.78)';
  roundRect(ctx, x, y, wdt, 34, 17); ctx.fill();
  ctx.strokeStyle = 'rgba(168,255,201,.5)'; ctx.lineWidth = 1.6;
  roundRect(ctx, x, y, wdt, 34, 17); ctx.stroke();
  ctx.beginPath(); roundRect(ctx, x + 8, y, wdt - 16, 34, 17); ctx.clip();
  ctx.font = '800 17px "Segoe UI", system-ui, sans-serif';
  const tw = ctx.measureText(text).width;
  const off = (G.t * 55) % tw;
  label(text, x + 14 - off, y + 18, 17, '#a8ffc9', 'left', 800);
  label(text, x + 14 - off + tw, y + 18, 17, '#a8ffc9', 'left', 800);
  ctx.restore();
}

function drawPrompt() {
  if (G.shopOpen || G.logOpen) return;
  const prompts = {
    idle: 'Hold CLICK or SPACE to charge your cast',
    charging: 'Release to cast — farther water, rarer fish!',
    casting: '…',
    waiting: 'Wait for the plunge… nibbles are just teasing',
    bite: 'NOW! Click / SPACE to hook!',
    reeling: G.surge > 0 ? '⚠️ SURGE! Ease off or the line snaps!' : 'HOLD to reel · keep tension in the green',
    caught: 'Click / SPACE to keep fishing',
  };
  const text = prompts[G.state];
  if (!text) return;
  const wdt = Math.max(430, text.length * 12.4);
  pill(W / 2 - wdt / 2, H - 148, wdt, 50, G.state === 'bite' ? 'rgba(146,32,20,.92)' : 'rgba(10,28,46,.78)');
  label(text, W / 2, H - 122, 24, G.state === 'bite' ? '#ffffff' : '#ffe9a3', 'center', 900);
}

function drawPowerMeter() {
  if (G.state !== 'charging') return;
  const x = 470; const y = 196; const w = 340; const h = 30;
  label('CAST POWER', x + w / 2, y - 24, 20, '#ffffff', 'center', 900);
  ctx.fillStyle = 'rgba(8,20,34,.8)';
  roundRect(ctx, x, y, w, h, 15); ctx.fill();
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#57c785'); grad.addColorStop(0.6, '#ffd54a'); grad.addColorStop(1, '#ff7043');
  ctx.fillStyle = grad;
  roundRect(ctx, x + 3, y + 3, (w - 6) * (G.power / 100), h - 6, 12); ctx.fill();
  ctx.strokeStyle = '#ffe9a3'; ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 15); ctx.stroke();
  // Predicted arc dots.
  const reach = 300 + gearTier('rod').castBonus;
  const dist = 130 + (G.power / 100) * reach;
  const tx = clamp(500 + dist, 540, 1215);
  const ty = HORIZON + 66 + (G.power / 100) * 150;
  const tip = rodTip(G);
  ctx.fillStyle = '#ffd54a';
  ctx.strokeStyle = 'rgba(90,55,0,.85)'; ctx.lineWidth = 1.6;
  for (let i = 1; i < 16; i++) {
    const f = i / 16;
    const px = lerp(tip.x, tx, f);
    const py = lerp(tip.y, ty, f) - Math.sin(f * Math.PI) * (150 + G.power * 1.1);
    ctx.beginPath(); ctx.arc(px, py, 4.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,213,74,.9)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(tx, ty + 8, 30, 10, 0, 0, Math.PI * 2); ctx.stroke();
}

function drawTensionMeter() {
  if (G.state !== 'reeling' || !G.fish) return;
  const x = 1212; const y = 292; const h = 300; const w = 42;
  label('TENSION', x + w / 2, y - 20, 16, '#ffffff', 'center', 900);
  ctx.fillStyle = 'rgba(8,20,34,.85)';
  roundRect(ctx, x, y, w, h, 14); ctx.fill();
  const zoneY = (v) => y + h - (v / 112) * h;
  ctx.fillStyle = 'rgba(87,199,133,.85)';
  ctx.fillRect(x + 5, zoneY(78), w - 10, zoneY(35) - zoneY(78));
  ctx.fillStyle = 'rgba(255,213,74,.8)';
  ctx.fillRect(x + 5, zoneY(100), w - 10, zoneY(78) - zoneY(100));
  ctx.fillStyle = 'rgba(255,82,60,.9)';
  ctx.fillRect(x + 5, y + 5, w - 10, zoneY(100) - y - 5);
  const fillH = (clamp(G.tension, 0, 112) / 112) * (h - 10);
  ctx.fillStyle = G.tension > 92 ? '#ff3b26' : '#ffffff';
  roundRect(ctx, x + 9, y + h - 5 - fillH, w - 18, fillH, 8); ctx.fill();
  ctx.strokeStyle = '#ffe9a3'; ctx.lineWidth = 2.4;
  roundRect(ctx, x, y, w, h, 14); ctx.stroke();
  if (G.snapTimer > 0) label('⚠️', x + w / 2, y - 74, 30, '#ff7043', 'center', 900);

  // Fish plate: name, rarity, stamina.
  const sp = G.fish;
  const pw = 460; const px = W / 2 - pw / 2; const py = 140;
  ctx.fillStyle = 'rgba(9,26,44,.82)';
  roundRect(ctx, px, py, pw, 84, 16); ctx.fill();
  ctx.strokeStyle = RARITY[sp.rarity].color; ctx.lineWidth = 2.6;
  roundRect(ctx, px, py, pw, 84, 16); ctx.stroke();
  label(`${sp.name}`, W / 2, py + 26, 29, '#ffffff', 'center', 900);
  label(`${RARITY[sp.rarity].label} · fight ${'●'.repeat(Math.ceil(sp.fight / 2))}${'○'.repeat(5 - Math.ceil(sp.fight / 2))}`,
    W / 2, py + 54, 18, RARITY[sp.rarity].color, 'center', 800);
  ctx.fillStyle = 'rgba(255,255,255,.22)';
  roundRect(ctx, px + 30, py + 66, pw - 60, 10, 5); ctx.fill();
  ctx.fillStyle = '#57c785';
  roundRect(ctx, px + 30, py + 66, (pw - 60) * clamp(G.stamina, 0, 1), 10, 5); ctx.fill();
}

function drawShop() {
  if (!G.shopOpen) return;
  const x = 56; const y = 96; const w = 556; const h = 596;
  panel(x, y, w, h, '🛒 Dockside Shop');
  label(`🪙 ${G.coins} · today +${G.earnedToday}`, x + w - 24, y + 28, 19, '#ffd54a', 'right', 800);
  let cy = y + 78;
  for (const gear of GEAR) {
    const tierIdx = G.gearTier[gear.id];
    const current = gear.tiers[tierIdx];
    const next = gear.tiers[tierIdx + 1];
    label(`${gear.icon} ${gear.name}`, x + 24, cy + 14, 22, '#ffffff', 'left', 900);
    label(`✅ ${current.name}`, x + 150, cy + 14, 19, '#a8ffc9', 'left', 800);
    if (next) {
      const afford = G.coins >= next.price;
      button(x + w - 218, cy - 8, 194, 46, `${next.name} · ${next.price}🪙`, () => {
        if (G.coins < next.price) { toast('Not enough coins yet.', '#ffb0a0'); return; }
        G.coins -= next.price;
        G.gearTier[gear.id]++;
        sfxCoin(); saveGame();
        toast(`${next.name} equipped!`, '#a8ffc9');
      }, { size: 16, fill: afford ? 'rgba(30,90,50,.92)' : 'rgba(60,60,70,.85)', color: afford ? '#d8ffe2' : '#9fb2c4' });
    } else {
      label('MAX ★', x + w - 24, cy + 14, 20, '#ffd54a', 'right', 900);
    }
    cy += 54;
  }
  cy += 4;
  label('Bait (click to buy 5)', x + 24, cy, 22, '#ffffff', 'left', 900);
  cy += 30;
  for (const bait of BAITS) {
    const price5 = bait.price * 5;
    label(`${bait.icon} ${bait.name} ×${G.baitStock[bait.id]}`, x + 24, cy + 16, 20, '#ffffff', 'left', 800);
    label(bait.blurb, x + 24, cy + 42, 15.5, '#9fc3dd', 'left', 600);
    const afford = G.coins >= price5;
    button(x + w - 150, cy, 126, 46, `+5 · ${price5}🪙`, () => {
      if (G.coins < price5) { toast('Not enough coins yet.', '#ffb0a0'); return; }
      G.coins -= price5;
      G.baitStock[bait.id] += 5;
      sfxCoin(); saveGame();
    }, { size: 17, fill: afford ? 'rgba(30,90,50,.92)' : 'rgba(60,60,70,.85)', color: afford ? '#d8ffe2' : '#9fb2c4' });
    cy += 52;
  }
  // Daily market board: which species pay a premium today.
  const board = todaysMarketBoard(G.dayNumber);
  const by = y + h - 86;
  ctx.fillStyle = 'rgba(255,205,110,.12)';
  roundRect(ctx, x + 18, by, w - 36, 70, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,110,.55)'; ctx.lineWidth = 1.8;
  roundRect(ctx, x + 18, by, w - 36, 70, 14); ctx.stroke();
  label(`📈 Fish market · Day ${G.dayNumber}`, x + 36, by + 22, 20, '#ffd98a', 'left', 900);
  const hotText = board.hot.slice(0, 2)
    .map((r) => `${r.species.name} ▲+${r.pct}%`)
    .join('  ·  ');
  label(hotText, x + 36, by + 50, 18, '#a8ffc9', 'left', 800);
  label(`${board.cold.species.name} ▼${board.cold.pct}%`, x + w - 36, by + 22, 17, '#ffb0a0', 'right', 800);
}

function drawLog() {
  if (!G.logOpen) return;
  const x = 640; const y = 96; const w = 584; const h = 596;
  panel(x, y, w, h, '📖 Collection Log');
  const found = SPECIES.filter((sp) => G.log[sp.id]).length;
  label(`${found}/${SPECIES.length} species`, x + w - 24, y + 28, 20, '#ffd54a', 'right', 800);
  const cols = 2;
  const cellW = (w - 48) / cols;
  const cellH = 62;
  SPECIES.forEach((sp, i) => {
    const cx = x + 24 + (i % cols) * cellW;
    const cy = y + 70 + Math.floor(i / cols) * cellH;
    const entry = G.log[sp.id];
    ctx.fillStyle = entry ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.28)';
    roundRect(ctx, cx + 4, cy, cellW - 8, cellH - 8, 12); ctx.fill();
    ctx.strokeStyle = entry ? RARITY[sp.rarity].color : 'rgba(255,255,255,.16)';
    ctx.lineWidth = 1.8;
    roundRect(ctx, cx + 4, cy, cellW - 8, cellH - 8, 12); ctx.stroke();
    if (entry) {
      drawFish(ctx, sp, cx + 52, cy + 27, 56, 0, { t: G.t, phase: i });
      label(sp.name, cx + 94, cy + 19, 16, '#ffffff', 'left', 800);
      label(`×${entry.count} · best ${entry.bestKg.toFixed(1)} kg`, cx + 94, cy + 41, 14.5, RARITY[sp.rarity].color, 'left', 700);
      // Size-rank medal for the best specimen of this species.
      const grade = bestSizeGrade(sp, entry);
      if (grade) {
        ctx.fillStyle = grade.color;
        ctx.beginPath(); ctx.arc(cx + cellW - 24, cy + 27, 14, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(20,30,45,.65)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(cx + cellW - 24, cy + 27, 14, 0, Math.PI * 2); ctx.stroke();
        label(grade.grade, cx + cellW - 24, cy + 28, 17, '#1c2a3a', 'center', 900);
      }
    } else {
      ctx.save();
      ctx.globalAlpha = 0.5;
      drawFish(ctx, { ...sp, body: '#22384f', belly: '#22384f', fin: '#1a2c40', stripe: '#22384f', pattern: 'plain', whiskers: false, lure: false },
        cx + 58, cy + 27, 62, 0, { t: G.t, phase: i });
      ctx.restore();
      label('???', cx + 104, cy + 19, 18, '#8fa9bf', 'left', 800);
      label(`${RARITY[sp.rarity].label} · ${sp.phases.join('/')}`, cx + 104, cy + 41, 15, '#6f8aa3', 'left', 700);
    }
  });
  // Trophy wall + achievement badges under the species grid.
  const trophy = trophyRecord(G.log);
  if (trophy) {
    label(`🏆 ${trophy.species.name} · ${trophy.kg.toFixed(2)} kg`,
      x + 24, y + h - 24, 17, '#ffd54a', 'left', 900);
  }
  const badges = achievementBadges(G.log, G);
  badges.forEach((b, i) => {
    const bx = x + w - 40 - (badges.length - 1 - i) * 34;
    ctx.globalAlpha = b.unlocked ? 1 : 0.28;
    ctx.fillStyle = b.unlocked ? 'rgba(255,205,110,.22)' : 'rgba(255,255,255,.06)';
    ctx.beginPath(); ctx.arc(bx, y + h - 22, 15, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = b.unlocked ? '#ffd54a' : 'rgba(255,255,255,.3)';
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(bx, y + h - 22, 15, 0, Math.PI * 2); ctx.stroke();
    label(b.icon, bx, y + h - 21, 16, '#ffffff', 'center', 800);
    ctx.globalAlpha = 1;
  });
  // Rod-skin collection strip: unlocked skins glow, locked show goal.
  const skins = rodSkinCollection(G.log, G.bestCombo);
  const equipped = equippedRodSkin(G.log, G.bestCombo);
  label(`🎨 Rod skins · equipped: ${equipped.icon} ${equipped.name} · ${G.caughtToday} fish · ×${G.bestCombo} combo`,
    x + 24, y + h - 84, 16.5, '#cfe8ff', 'left', 800);
  skins.forEach((skin, i) => {
    const sx = x + 24 + i * 138;
    ctx.globalAlpha = skin.unlocked ? 1 : 0.42;
    ctx.fillStyle = skin.id === equipped.id ? 'rgba(255,213,74,.24)' : 'rgba(255,255,255,.07)';
    roundRect(ctx, sx, y + h - 72, 128, 28, 10); ctx.fill();
    ctx.strokeStyle = skin.unlocked ? skin.blank : 'rgba(255,255,255,.25)';
    ctx.lineWidth = 2.4;
    roundRect(ctx, sx, y + h - 72, 128, 28, 10); ctx.stroke();
    label(`${skin.icon} ${skin.unlocked ? skin.name : skin.unlock}`,
      sx + 64, y + h - 57, 13, '#ffffff', 'center', 800);
    ctx.globalAlpha = 1;
  });
}

function drawCatchCard() {
  if (G.state !== 'caught' || !G.lastCatch) return;
  const c = G.lastCatch;
  const sp = c.species;
  ctx.fillStyle = 'rgba(6,16,30,.45)';
  ctx.fillRect(0, 0, W, H);
  const w = 620; const h = 440; const x = W / 2 - w / 2; const y = 150;
  ctx.fillStyle = 'rgba(10,30,52,.96)';
  roundRect(ctx, x, y, w, h, 24); ctx.fill();
  ctx.strokeStyle = RARITY[sp.rarity].color; ctx.lineWidth = 4;
  roundRect(ctx, x, y, w, h, 24); ctx.stroke();
  label(c.isNew ? '✨ NEW SPECIES! ✨' : '🎣 CAUGHT!', W / 2, y + 44, 30, RARITY[sp.rarity].color, 'center', 900);
  // Size-rank medal pinned to the card corner.
  const rank = c.rank || sizeRankFor(sp, c.kg);
  ctx.fillStyle = rank.color;
  ctx.beginPath(); ctx.arc(x + w - 58, y + 58, 40, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.arc(x + w - 58, y + 58, 40, 0, Math.PI * 2); ctx.stroke();
  label(rank.grade, x + w - 58, y + 52, 44, '#1c2a3a', 'center', 900);
  label('SIZE', x + w - 58, y + 80, 14, '#1c2a3a', 'center', 900);
  // Celebration rays behind the fish.
  ctx.save();
  ctx.translate(W / 2, y + 168);
  ctx.rotate(G.t * 0.12);
  ctx.fillStyle = 'rgba(255,220,140,.13)';
  for (let i = 0; i < 12; i++) {
    ctx.rotate(Math.PI / 6);
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(300, -26); ctx.lineTo(300, 26);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  drawFish(ctx, sp, W / 2 + 16, y + 170, 348, Math.sin(G.t * 2) * 0.05,
    { t: G.t, glow: RARITY[sp.rarity].glow });
  label(sp.name, W / 2, y + 282, 42, '#ffffff', 'center', 900);
  label(`${RARITY[sp.rarity].label}${c.perfect ? ' · PERFECT HOOK' : ''}`,
    W / 2, y + 320, 21, RARITY[sp.rarity].color, 'center', 800);
  label(`⚖️ ${c.kg.toFixed(2)} kg    📏 ${c.lenCm} cm    🪙 +${c.coins} coins`,
    W / 2, y + 362, 26, '#ffe9a3', 'center', 900);
  const pct = c.marketPct || 0;
  const feverText = c.fever ? ` · ${c.fever.icon} ${c.fever.name} +${c.fever.bonusPct}%` : '';
  label(`📈 Market ${pct >= 0 ? '▲+' : '▼'}${pct}% · ${rank.label}${rank.bonusPct ? ` +${rank.bonusPct}%` : ''}${feverText}`,
    W / 2, y + 402, 19, pct >= 0 ? '#a8ffc9' : '#ffb0a0', 'center', 800);
  label(`Catch #${G.caughtToday} today · combo ×${G.combo} · log ${Object.keys(G.log).length}/${SPECIES.length} species`,
    W / 2, y + 428, 17, '#cfe8ff', 'center', 800);
}

function drawTitle() {
  if (G.state !== 'title') return;
  ctx.fillStyle = 'rgba(6,16,30,.38)';
  ctx.fillRect(0, 0, W, H);
  label('🏮 LANTERN LAKE 🏮', W / 2, 196, 84, '#ffd98a', 'center', 900);
  label('Dawn fishing on a misty mountain lake', W / 2, 256, 30, '#ffffff', 'center', 700);
  const lines = [
    '🖱️ Hold & release CLICK / SPACE — charge and cast (farther = rarer)',
    '❗ Click the instant the bobber plunges — perfect hooks pay +25%',
    '🎣 HOLD to reel, ease off on surges — keep tension in the green',
    '🛒 B shop & log · 1-4 choose bait · fish change with phase & weather',
    '📈 Daily fish market: prices swing — sell the hot species!',
    '👑 Legendaries bite at dawn and dusk for Royal Paste…',
  ];
  lines.forEach((line, i) => label(line, W / 2, 330 + i * 42, 24, '#eaf4ff', 'center', 700));
  button(W / 2 - 170, 572, 340, 68, '🎣 Start Fishing', () => { G.state = 'idle'; ensureAudio(); },
    { size: 28, fill: 'rgba(146,92,20,.95)', color: '#ffffff' });
}

function drawHookedFish() {
  if (G.state !== 'reeling' || !G.fish) return;
  const pos = fishScreenPos();
  const sp = G.fish;
  const len = 216 + sp.fight * 20;
  // A second, smaller fish leaps beside the hooked one, chasing the
  // same bait — the lake is alive, not a solo stage.
  const mateLeap = Math.max(0, Math.sin((G.leapPhase + 0.12) * Math.PI * 2));
  if (mateLeap > 0.3) {
    const mate = speciesById(sp.id === 'misttrout' ? 'perch' : 'misttrout');
    const mx = pos.x + 238;
    const my = HORIZON + 118 - mateLeap * mateLeap * 92;
    drawFish(ctx, mate, mx, my, 118, -0.8 + mateLeap * 1.1,
      { t: G.t, flip: true, phase: 2.4 });
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(mx, HORIZON + 128, 44 + mateLeap * 20, 11, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // A third fish porpoises on the far side, spray trailing its arc.
  const thirdLeap = Math.max(0, Math.sin(G.leapPhase * Math.PI * 2 + 5.5));
  if (thirdLeap > 0.35) {
    const third = speciesById(sp.id === 'copper' ? 'sunfish' : 'copper');
    const tx = pos.x - 252;
    const ty = HORIZON + 122 - thirdLeap * thirdLeap * 104;
    drawFish(ctx, third, tx, ty, 132, -0.9 + thirdLeap * 1.2,
      { t: G.t, phase: 4.1, glow: 'rgba(255,190,110,.35)' });
    ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(tx, HORIZON + 132, 52 + thirdLeap * 22, 12, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(230,250,255,.9)';
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI;
      ctx.beginPath();
      ctx.arc(tx + Math.cos(a) * 58, HORIZON + 128 - Math.sin(a) * 44 * thirdLeap,
        2.4 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (pos.leap > 0.25) {
    const angle = -0.85 + pos.leap * 1.15;
    drawFish(ctx, sp, pos.x, pos.y, len, angle,
      { t: G.t, flip: true, glow: RARITY[sp.rarity].glow });
    // Double splash crown + droplet arcs under the leap.
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.ellipse(pos.x, HORIZON + 130, 84 + pos.leap * 38, 18, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(200,238,255,.6)'; ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(pos.x, HORIZON + 136, 118 + pos.leap * 44, 23, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(230,250,255,.95)';
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI;
      const dx = Math.cos(a) * (52 + (i % 5) * 13);
      const dy = -Math.sin(a) * (30 + (i % 4) * 17) * pos.leap;
      ctx.beginPath();
      ctx.arc(pos.x + dx, HORIZON + 126 + dy, 2.6 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    drawFishShadow(ctx, pos.x, pos.y + 34, len * 1.05, -1, G.t);
    ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y + 16, 52 + Math.sin(G.t * 7) * 8, 12, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  G.lineTo = { x: pos.x - len * 0.32, y: pos.y - (pos.leap > 0.25 ? 6 : -14) };
  G.lineSag = G.tension > 70 ? 4 : 34;
  // The red-and-white bobber rides the line right at the fish's jaw —
  // the hookup reads instantly even at thumbnail size.
  const bx = G.lineTo.x - 36; const by = G.lineTo.y - 38;
  ctx.fillStyle = '#e23b2e';
  ctx.beginPath(); ctx.arc(bx, by, 13, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(bx, by, 13, 0, Math.PI); ctx.fill();
  ctx.strokeStyle = 'rgba(20,40,60,.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(bx, by, 13, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffd54a';
  ctx.fillRect(bx - 2.4, by - 27, 4.8, 15);
  ctx.beginPath(); ctx.arc(bx, by - 30, 5.4, 0, Math.PI * 2); ctx.fill();
}

function drawParticles() {
  for (const p of G.particles) {
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    if (p.kind === 'spark') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(G.t * 2 + p.x);
      ctx.fillRect(-p.r, -p.r * 0.32, p.r * 2, p.r * 0.64);
      ctx.fillRect(-p.r * 0.32, -p.r, p.r * 0.64, p.r * 2);
      ctx.restore();
    } else {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawBiteMarker() {
  if (G.state !== 'bite' || !G.lineTo) return;
  const x = G.lineTo.x; const y = G.lineTo.y - 74 + Math.sin(G.t * 18) * 5;
  ctx.fillStyle = '#ff3b26';
  ctx.beginPath(); ctx.arc(x, y, 27, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.arc(x, y, 27, 0, Math.PI * 2); ctx.stroke();
  label('!', x, y + 2, 40, '#ffffff', 'center', 900);
}

function render() {
  G.buttons = [];
  const pal = paletteAt(G.phaseT);
  drawSkyAndLand(ctx, G, pal);
  drawWater(ctx, G, pal);
  for (const s of G.shadows) drawFishShadow(ctx, s.x, s.y, s.len, s.dir, G.t);
  drawDockAndAngler(ctx, G, pal);
  drawHookedFish();
  drawLineAndBobber(ctx, G);
  drawParticles();
  drawWeather(ctx, G);
  drawPowerMeter();
  drawBiteMarker();
  drawHud();
  drawTodayPanel();
  drawTournamentPanel();
  drawMarketTicker();
  drawForecastChip();
  drawTensionMeter();
  drawPrompt();
  drawShop();
  drawLog();
  drawCatchCard();
  drawTitle();
}

// ---------- input ----------
function canvasPos(evt) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (evt.clientX - rect.left) * (W / rect.width),
    y: (evt.clientY - rect.top) * (H / rect.height),
  };
}
function press() {
  ensureAudio();
  if (G.shopOpen || G.logOpen) return;
  if (G.state === 'idle') startCharge();
  else if (G.state === 'bite') hookFish();
  else if (G.state === 'reeling') G.holding = true;
  else if (G.state === 'caught') G.state = 'idle';
}
function release() {
  if (G.state === 'charging') releaseCast();
  G.holding = false;
}
canvas.addEventListener('pointerdown', (evt) => {
  const pos = canvasPos(evt);
  for (const b of G.buttons) {
    if (pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h) {
      ensureAudio();
      b.action();
      return;
    }
  }
  press();
});
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointerleave', () => { G.holding = false; });
window.addEventListener('keydown', (evt) => {
  if (evt.repeat) return;
  const key = evt.key.toLowerCase();
  if (key === ' ' || key === 'enter') { evt.preventDefault(); press(); }
  else if (key === 'b') { G.shopOpen = !G.shopOpen; G.logOpen = G.shopOpen; }
  else if (key === 'l') { G.logOpen = !G.logOpen; if (!G.logOpen) G.shopOpen = false; }
  else if (key === 'escape') { G.shopOpen = false; G.logOpen = false; }
  else if (['1', '2', '3', '4'].includes(key)) G.bait = BAITS[Number(key) - 1].id;
});
window.addEventListener('keyup', (evt) => {
  if (evt.key === ' ' || evt.key === 'Enter') release();
});

// ---------- screenshot staging ----------
function stageShot(name) {
  G.frozen = true;
  G.state = 'idle';
  G.coins = 342; G.caughtToday = 7; G.earnedToday = 286; G.combo = 6; G.bestCombo = 6;
  G.questProgress = { 'q-catch': 7, 'q-rare': 1, 'q-earn': 286 };
  G.gearTier = { rod: 1, line: 1, lantern: 1 };
  G.baitStock = { worm: 9, grub: 6, lure: 4, paste: 3 };
  for (const id of ['minnow', 'perch', 'sunfish', 'reedpike', 'copper', 'misttrout', 'stormbass', 'velvet', 'ember', 'glass', 'lanterneel']) {
    G.log[id] = { count: 1 + (id.length % 3), bestKg: 1.2 + (id.length % 5) * 0.7 };
  }
  G.todayCatch = { perch: 3, stormbass: 1, misttrout: 2, copper: 1 };
  // A busy lake: extra fish shadows cruising the cast zone.
  for (let i = 0; i < 7; i++) {
    G.shadows.push({
      x: 560 + i * 96, y: HORIZON + 70 + (i % 3) * 64,
      len: 62 + (i % 4) * 22, dir: i % 2 ? -1 : 1, speed: 0,
    });
  }
  if (name === 'reel') {
    G.t = 12.4; G.phaseT = 0.07; G.weather = 'clear';
    G.state = 'reeling';
    G.fish = speciesById('stormbass');
    G.fishDist = 330; G.tension = 63; G.stamina = 0.58; G.surge = 0;
    G.leapPhase = 0.25; // leap peak
    G.rodBend = 0.85; G.lean = -0.7;
    const pos = fishScreenPos();
    const rainbow = ['#ff8a7a', '#ffb347', '#ffd54a', '#8ae08a', '#6fd3ff', '#c792ff'];
    for (let i = 0; i < 130; i++) {
      const arc = (i % 26) / 26;
      G.particles.push({
        x: pos.x - 150 + arc * 300 + rand(-16, 16),
        y: HORIZON + 128 - Math.sin(arc * Math.PI) * rand(60, 150),
        vx: 0, vy: 0, r: rand(2, 6.5), life: 1, maxLife: 1, kind: 'drop',
        color: i % 3 === 0 ? rainbow[i % rainbow.length] : 'rgba(225,248,255,.95)',
      });
    }
    sparkles(pos.x, pos.y - 40, 40, '#ffe9a3');
    for (const p of G.particles) { p.life = Math.max(p.life, 1.6); p.maxLife = 1.6; }
    toast('PERFECT HOOK! +25% value', '#ffd54a');
    G.toastTimer = 3;
  } else if (name === 'cast') {
    G.t = 8.2; G.phaseT = 0.38; G.weather = 'clear';
    G.state = 'charging';
    G.power = 78; G.rodBend = 0.72; G.lean = -0.4;
    G.bait = 'lure';
  } else if (name === 'shop') {
    G.t = 20.6; G.phaseT = 0.66; G.weather = 'fog';
    G.shopOpen = true; G.logOpen = true;
    G.coins = 512;
  } else if (name === 'legend') {
    G.t = 26.8; G.phaseT = 0.78; G.weather = 'clear';
    G.state = 'caught';
    G.caughtToday = 12; G.combo = 6; G.bestCombo = 6; G.earnedToday = 1136;
    G.questProgress = { 'q-catch': 8, 'q-rare': 2, 'q-earn': 400 };
    G.questsDone = { 'q-catch': true, 'q-rare': true, 'q-earn': true };
    G.coins = 1192;
    G.log.sunmirror = { count: 1, bestKg: 7.84 };
    G.lastCatch = {
      species: speciesById('sunmirror'), kg: 7.84, lenCm: 81,
      coins: 850, perfect: true, isNew: true, marketPct: 42,
      rank: sizeRankFor(speciesById('sunmirror'), 7.84),
      fever: comboFeverTier(6),
    };
    G.todayCatch = { perch: 4, stormbass: 2, misttrout: 3, sunmirror: 1, copper: 2 };
    G.rodLift = 1;
    sparkles(640, 330, 130, '#ffd54a');
    for (const p of G.particles) { p.life = 2; p.maxLife = 2; }
  }
}

loadGame();
if (SHOT) stageShot(SHOT);

let lastTs = performance.now();
function frame(ts) {
  const dt = Math.min(0.05, (ts - lastTs) / 1000);
  lastTs = ts;
  if (!G.frozen) update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
