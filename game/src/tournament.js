// Lantern Lake tournament desk: size ranks, the daily NPC leaderboard,
// combo-fever tiers and the rod-skin collection. Pure data + rules —
// main.js paints what these return.

import { SPECIES } from './fish-data.js';

// Every catch is graded against its species' size ceiling:
// S = trophy class, then A / B / C. S and A pay a coin bonus.
export function sizeRankFor(species, kg) {
  const f = (kg - species.minKg) / Math.max(0.01, species.maxKg - species.minKg);
  if (f >= 0.82) return { grade: 'S', color: '#ffd54a', bonusPct: 50, label: 'S · TROPHY SIZE' };
  if (f >= 0.58) return { grade: 'A', color: '#c792ff', bonusPct: 25, label: 'A · BIG ONE' };
  if (f >= 0.32) return { grade: 'B', color: '#6fd3ff', bonusPct: 10, label: 'B · SOLID' };
  return { grade: 'C', color: '#9fc3dd', bonusPct: 0, label: 'C · KEEPER' };
}

// Best size grade a log entry has earned, for the collection badges.
export function bestSizeGrade(species, entry) {
  if (!entry) return null;
  return sizeRankFor(species, entry.bestKg);
}

// Rival anglers who fish the same lake. Their daily hauls are seeded
// by the day number, so the board is stable within a day and fresh
// every morning; the player's earned-today slots into the ranking.
const RIVALS = [
  { name: 'Old Fenwick', icon: '🧙', skill: 1.25 },
  { name: 'Mira of the Reeds', icon: '🌾', skill: 1.1 },
  { name: 'Captain Brine', icon: '⚓', skill: 0.95 },
  { name: 'Pippa Quickcast', icon: '🎯', skill: 0.8 },
  { name: 'Granny Noodle', icon: '🍜', skill: 0.62 },
];

function daySeed(dayNumber, salt) {
  let a = (dayNumber * 2654435761 + salt * 40503) >>> 0;
  a ^= a >> 13; a = Math.imul(a, 0x5bd1e995); a ^= a >> 15;
  return (a >>> 0) / 4294967296;
}

export function dailyTournamentBoard(dayNumber, playerEarned, playerCaught) {
  const rows = RIVALS.map((r, i) => {
    const haul = Math.round((150 + daySeed(dayNumber, i + 1) * 420) * r.skill);
    const fish = 3 + Math.floor(daySeed(dayNumber, i + 11) * 9);
    return { name: r.name, icon: r.icon, earned: haul, caught: fish, isPlayer: false };
  });
  rows.push({
    name: 'YOU', icon: '🏮', earned: playerEarned, caught: playerCaught, isPlayer: true,
  });
  rows.sort((a, b) => b.earned - a.earned);
  rows.forEach((row, i) => { row.place = i + 1; });
  const player = rows.find((r) => r.isPlayer);
  const leader = rows[0];
  return {
    rows,
    playerPlace: player.place,
    prize: 300,
    gapToLeader: Math.max(0, leader.earned - playerEarned),
    leading: player.place === 1,
  };
}

// Combo streaks ignite fever tiers: extra coin value and a hotter HUD.
export function comboFeverTier(combo) {
  if (combo >= 8) return { name: 'INFERNO FEVER', icon: '🌋', bonusPct: 60, color: '#ff5a3c' };
  if (combo >= 6) return { name: 'BLAZE FEVER', icon: '🔥', bonusPct: 40, color: '#ff8a3c' };
  if (combo >= 4) return { name: 'FEVER', icon: '✨', bonusPct: 25, color: '#ffb347' };
  return null;
}

// Cosmetic rod skins unlocked by lifetime milestones; the equipped
// skin recolours the rod blank and grip on the dock.
export const ROD_SKINS = [
  { id: 'willow', name: 'Willow Classic', icon: '🌿', blank: '#5d3a1e', grip: '#8a5f36', unlock: 'Starter rod' },
  { id: 'ember', name: 'Ember Stripe', icon: '🔥', blank: '#a63d1e', grip: '#5e201b', unlock: 'Combo ×5' },
  { id: 'frost', name: 'Frost Glass', icon: '❄️', blank: '#7fb8d9', grip: '#33506e', unlock: '10 species logged' },
  { id: 'gilded', name: 'Gilded Legend', icon: '👑', blank: '#d9a521', grip: '#6e4f10', unlock: 'Land a legendary' },
];

export function rodSkinCollection(log, bestCombo) {
  const found = SPECIES.filter((sp) => log[sp.id]).length;
  const legendary = SPECIES.some((sp) => sp.rarity === 'legendary' && log[sp.id]);
  const unlocked = {
    willow: true,
    ember: bestCombo >= 5,
    frost: found >= 10,
    gilded: legendary,
  };
  return ROD_SKINS.map((skin) => ({ ...skin, unlocked: !!unlocked[skin.id] }));
}

export function equippedRodSkin(log, bestCombo) {
  const skins = rodSkinCollection(log, bestCombo);
  return [...skins].reverse().find((s) => s.unlocked) || skins[0];
}
