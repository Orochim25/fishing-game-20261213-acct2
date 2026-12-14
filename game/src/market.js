// Lantern Lake market & honours: daily fish-market prices that swing
// with the day, a trophy record for the biggest catch, achievement
// badges, and a simple weather forecast for the dock board.

import { SPECIES, RARITY } from './fish-data.js';

// Deterministic daily swing per species: -30% .. +55%, seeded by the
// day number and the species id so every player sees the same board.
function dayHash(dayNumber, text) {
  let h = (dayNumber * 2654435761) >>> 0;
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 2246822519) >>> 0;
    h = (h ^ (h >>> 13)) >>> 0;
  }
  return (h % 10000) / 10000;
}

export function marketMultiplier(species, dayNumber) {
  const roll = dayHash(dayNumber, species.id);
  const rarityBoost = { common: 0, rare: 0.08, epic: 0.16, legendary: 0.25 }[species.rarity];
  return 0.7 + roll * 0.85 + rarityBoost;
}

export function marketPrice(species, dayNumber) {
  return Math.round(species.value * marketMultiplier(species, dayNumber));
}

// The dock board: the three hottest and the coldest species today.
export function todaysMarketBoard(dayNumber) {
  const rows = SPECIES.map((sp) => {
    const mul = marketMultiplier(sp, dayNumber);
    return { species: sp, mul, pct: Math.round((mul - 1) * 100), price: marketPrice(sp, dayNumber) };
  });
  rows.sort((a, b) => b.mul - a.mul);
  return { hot: rows.slice(0, 3), cold: rows[rows.length - 1], rows };
}

// Biggest fish ever logged, for the trophy wall.
export function trophyRecord(log) {
  let best = null;
  for (const sp of SPECIES) {
    const entry = log[sp.id];
    if (entry && (!best || entry.bestKg > best.kg)) {
      best = { species: sp, kg: entry.bestKg, count: entry.count };
    }
  }
  return best;
}

export const ACHIEVEMENTS = [
  { id: 'first-cast', icon: '🎣', name: 'First Catch', test: (s) => s.totalCaught >= 1 },
  { id: 'haul-25', icon: '🧺', name: 'Full Basket', test: (s) => s.totalCaught >= 25 },
  { id: 'rare-5', icon: '💎', name: 'Rare Hunter', test: (s) => s.rareCaught >= 5 },
  { id: 'combo-5', icon: '🔥', name: 'On Fire ×5', test: (s) => s.bestCombo >= 5 },
  { id: 'rich-1000', icon: '👑', name: 'Lake Tycoon', test: (s) => s.earnedToday >= 1000 },
  { id: 'legend', icon: '🌟', name: 'Legend Keeper', test: (s) => s.hasLegendary },
  { id: 'collector-10', icon: '📚', name: 'Collector 10', test: (s) => s.speciesFound >= 10 },
  { id: 'trophy-7', icon: '🏆', name: 'Trophy 7kg+', test: (s) => s.trophyKg >= 7 },
];

export function achievementBadges(log, stats) {
  const speciesFound = SPECIES.filter((sp) => log[sp.id]).length;
  const totalCaught = SPECIES.reduce((sum, sp) => sum + (log[sp.id]?.count || 0), 0);
  const rareCaught = SPECIES
    .filter((sp) => sp.rarity !== 'common')
    .reduce((sum, sp) => sum + (log[sp.id]?.count || 0), 0);
  const hasLegendary = SPECIES.some((sp) => sp.rarity === 'legendary' && log[sp.id]);
  const trophy = trophyRecord(log);
  const facts = {
    speciesFound, totalCaught, rareCaught, hasLegendary,
    bestCombo: stats.bestCombo || 0,
    earnedToday: stats.earnedToday || 0,
    trophyKg: trophy ? trophy.kg : 0,
  };
  return ACHIEVEMENTS.map((a) => ({ ...a, unlocked: a.test(facts) }));
}

// Dock forecast: what the next phase brings and which fish wake up.
export function weatherForecast(phaseT, weatherId) {
  const phases = ['dawn', 'noon', 'sunset', 'dusk'];
  const idx = Math.min(3, Math.floor(phaseT * 4));
  const next = phases[(idx + 1) % 4];
  const waking = SPECIES
    .filter((sp) => sp.phases.includes(next) && sp.rarity !== 'common')
    .slice(0, 2)
    .map((sp) => sp.name);
  const skyNote = {
    clear: 'clear skies, steady bites',
    rain: 'rain — rare fish stir',
    fog: 'fog — quiet water, bold fish',
  }[weatherId] || 'calm water';
  return { nextPhase: next, waking, skyNote };
}

export function rarityChip(rarity) {
  return RARITY[rarity].label;
}
