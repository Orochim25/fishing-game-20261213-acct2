// Lantern Lake species catalogue, baits, gear and quests.
// Every fish is original: name, shape profile, colours and pattern.

export const RARITY = {
  common:    { label: 'Common',    color: '#b8c7d9', glow: 'rgba(184,199,217,.0)' },
  rare:      { label: 'Rare',      color: '#4fc3f7', glow: 'rgba(79,195,247,.55)' },
  epic:      { label: 'Epic',      color: '#c792ff', glow: 'rgba(199,146,255,.6)' },
  legendary: { label: 'Legendary', color: '#ffd54a', glow: 'rgba(255,213,74,.8)' },
};

// shape: body profile key used by the fish painter.
// phases: day phases where the species bites (dawn/noon/sunset/dusk).
// bait: favourite bait id (bites much faster), fight: 1 gentle .. 10 brutal.
export const SPECIES = [
  { id: 'minnow',   name: 'Dawn Minnow',    rarity: 'common', shape: 'slim',   body: '#9fd8e8', belly: '#e8f7fb', fin: '#5aa7c4', pattern: 'stripe', stripe: '#3d7ea6',
    minKg: 0.1, maxKg: 0.6, value: 6,   fight: 1, phases: ['dawn', 'noon', 'sunset', 'dusk'], bait: 'worm' },
  { id: 'perch',    name: 'Pebble Perch',   rarity: 'common', shape: 'round',  body: '#a8c686', belly: '#eef3d8', fin: '#e08a4c', pattern: 'bands',  stripe: '#5d7d43',
    minKg: 0.3, maxKg: 1.4, value: 12,  fight: 2, phases: ['dawn', 'noon', 'sunset'], bait: 'worm' },
  { id: 'sunfish',  name: 'Amber Sunfish',  rarity: 'common', shape: 'disc',   body: '#f2b04e', belly: '#ffe3ae', fin: '#d96f32', pattern: 'spots',  stripe: '#b85a24',
    minKg: 0.2, maxKg: 1.1, value: 14,  fight: 2, phases: ['noon', 'sunset'], bait: 'grub' },
  { id: 'reedpike', name: 'Reed Pike',      rarity: 'common', shape: 'long',   body: '#6fae7e', belly: '#dcecc9', fin: '#49785a', pattern: 'spots',  stripe: '#33543f',
    minKg: 0.8, maxKg: 3.2, value: 22,  fight: 4, phases: ['dawn', 'sunset', 'dusk'], bait: 'lure' },
  { id: 'copper',   name: 'Copper Carp',    rarity: 'common', shape: 'round',  body: '#c47b4a', belly: '#f0c9a0', fin: '#96532c', pattern: 'scales', stripe: '#8a4a26',
    minKg: 1.0, maxKg: 4.5, value: 26,  fight: 4, phases: ['noon', 'sunset', 'dusk'], bait: 'paste' },
  { id: 'misttrout',name: 'Mist Trout',     rarity: 'rare',   shape: 'slim',   body: '#8fb6c9', belly: '#eef6f8', fin: '#e58aa5', pattern: 'spots',  stripe: '#4a6d80',
    minKg: 0.7, maxKg: 3.8, value: 48,  fight: 5, phases: ['dawn', 'dusk'], bait: 'grub' },
  { id: 'velvet',   name: 'Velvet Catfish', rarity: 'rare',   shape: 'long',   body: '#5d5a8a', belly: '#b9b4d6', fin: '#3f3c63', pattern: 'plain',  stripe: '#3f3c63', whiskers: true,
    minKg: 1.5, maxKg: 6.5, value: 62,  fight: 6, phases: ['sunset', 'dusk'], bait: 'paste' },
  { id: 'lanterneel',name: 'Lantern Eel',   rarity: 'rare',   shape: 'eel',    body: '#3e7d74', belly: '#cfe8c9', fin: '#2b5750', pattern: 'glowdots', stripe: '#ffe9a3',
    minKg: 0.9, maxKg: 4.2, value: 74,  fight: 6, phases: ['dusk'], bait: 'grub' },
  { id: 'stormbass',name: 'Storm Bass',     rarity: 'rare',   shape: 'round',  body: '#4a6fa5', belly: '#d7e5f2', fin: '#2e4a73', pattern: 'stripe', stripe: '#22385c',
    minKg: 1.2, maxKg: 5.6, value: 88,  fight: 7, phases: ['dawn', 'noon', 'sunset'], bait: 'lure' },
  { id: 'glass',    name: 'Glass Salmon',   rarity: 'epic',   shape: 'slim',   body: '#bfe6ef', belly: '#ffffff', fin: '#7fc4d8', pattern: 'scales', stripe: '#8fd0e4',
    minKg: 2.0, maxKg: 7.5, value: 160, fight: 8, phases: ['dawn'], bait: 'lure' },
  { id: 'ember',    name: 'Ember Tetra',    rarity: 'epic',   shape: 'disc',   body: '#e4572e', belly: '#ffd9a0', fin: '#b23a1d', pattern: 'bands',  stripe: '#7e2812',
    minKg: 0.4, maxKg: 1.8, value: 190, fight: 7, phases: ['sunset'], bait: 'grub' },
  { id: 'moonsturgeon', name: 'Moon Sturgeon', rarity: 'epic', shape: 'long', body: '#7d8ca3', belly: '#e6ecf4', fin: '#55647c', pattern: 'plates', stripe: '#46536b',
    minKg: 4.0, maxKg: 12.0, value: 260, fight: 9, phases: ['dusk', 'dawn'], bait: 'paste' },
  { id: 'sunmirror',name: 'Sunmirror Carp', rarity: 'legendary', shape: 'round', body: '#f6c945', belly: '#fff3c4', fin: '#e08a1e', pattern: 'scales', stripe: '#c97b12',
    minKg: 3.0, maxKg: 9.0, value: 850, fight: 9, phases: ['dawn', 'sunset'], bait: 'paste' },
  { id: 'abyss',    name: 'Abyss Lanternfish', rarity: 'legendary', shape: 'disc', body: '#2c3e70', belly: '#7d94c9', fin: '#1d2a4f', pattern: 'glowdots', stripe: '#9be7ff', lure: true,
    minKg: 1.0, maxKg: 4.0, value: 980, fight: 10, phases: ['dusk'], bait: 'grub' },
];

export const BAITS = [
  { id: 'worm',  name: 'Earthworm',   price: 2,  icon: '🪱', blurb: 'Reliable. Common fish love it.' },
  { id: 'grub',  name: 'Glow Grub',   price: 6,  icon: '✨', blurb: 'Glows at dusk. Rare fish notice.' },
  { id: 'lure',  name: 'Silver Lure', price: 10, icon: '🪝', blurb: 'Flashy. Predators strike fast.' },
  { id: 'paste', name: 'Royal Paste', price: 16, icon: '👑', blurb: 'Fit for legendary carp.' },
];

export const GEAR = [
  { id: 'rod',     name: 'Rod',     icon: '🎣',
    tiers: [
      { name: 'Bamboo Rod',    price: 0,   castBonus: 0,   reelBonus: 0 },
      { name: 'Willow Rod',    price: 120, castBonus: 90,  reelBonus: 0.25 },
      { name: 'Carbon Rod',    price: 340, castBonus: 180, reelBonus: 0.55 },
      { name: 'Lantern Rod',   price: 800, castBonus: 280, reelBonus: 0.9 },
    ] },
  { id: 'line',    name: 'Line',    icon: '🧵',
    tiers: [
      { name: 'Twine Line',    price: 0,   snapBonus: 0 },
      { name: 'Braided Line',  price: 100, snapBonus: 14 },
      { name: 'Silk Line',     price: 300, snapBonus: 28 },
      { name: 'Moonthread',    price: 720, snapBonus: 45 },
    ] },
  { id: 'lantern', name: 'Lantern', icon: '🏮',
    tiers: [
      { name: 'Paper Lantern', price: 0,   duskBonus: 0 },
      { name: 'Brass Lantern', price: 160, duskBonus: 0.5 },
      { name: 'Firefly Lantern', price: 420, duskBonus: 1.1 },
    ] },
];

export const QUESTS = [
  { id: 'q-catch',  name: 'Morning Haul',   goal: 8,  unit: 'fish caught',   reward: 80 },
  { id: 'q-rare',   name: 'Rare Sighting',  goal: 2,  unit: 'rare+ fish',    reward: 150 },
  { id: 'q-earn',   name: 'Worth the Day',  goal: 400, unit: 'coins earned', reward: 200 },
];

export const PHASES = [
  { id: 'dawn',   label: 'Dawn',   icon: '🌅' },
  { id: 'noon',   label: 'Noon',   icon: '☀️' },
  { id: 'sunset', label: 'Sunset', icon: '🌇' },
  { id: 'dusk',   label: 'Dusk',   icon: '🌙' },
];

export const WEATHERS = [
  { id: 'clear', label: 'Clear', icon: '🌤️', biteMul: 1.0 },
  { id: 'rain',  label: 'Rain',  icon: '🌧️', biteMul: 1.45 },
  { id: 'fog',   label: 'Fog',   icon: '🌫️', biteMul: 1.25 },
];

export function speciesById(id) { return SPECIES.find((s) => s.id === id); }
export function baitById(id) { return BAITS.find((b) => b.id === id); }
