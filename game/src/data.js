// Quiet Cast field guide: every species, bait, rod and sky the lake can offer.
// Depth is 0 (surface shallows), 1 (mid water) or 2 (the deep shelf).
// "hours" is the part of the day a species feeds hardest: dawn, day, dusk or any.

export const SPECIES = [
  { id: 'bluegill', name: 'Bluegill',        depth: 0, rarity: 1, kg: [0.1, 0.6],  coins: 6,   fight: 0.35, hours: 'day',  baits: ['worm', 'cricket'],          body: '#4d8fc4', belly: '#cfe6f2', fin: '#2c5f8a', pattern: 'bands' },
  { id: 'perch',    name: 'Yellow Perch',    depth: 0, rarity: 1, kg: [0.2, 0.9],  coins: 9,   fight: 0.45, hours: 'day',  baits: ['worm', 'spinner'],          body: '#d9a83c', belly: '#f7e3ae', fin: '#c46a2b', pattern: 'bands' },
  { id: 'trout',    name: 'Rainbow Trout',   depth: 1, rarity: 2, kg: [0.5, 2.4],  coins: 22,  fight: 0.75, hours: 'dawn', baits: ['cricket', 'spinner'],       body: '#7fb069', belly: '#f2d8cf', fin: '#527a45', pattern: 'speckle', stripe: '#e58bb1' },
  { id: 'bass',     name: 'Largemouth Bass', depth: 1, rarity: 2, kg: [0.8, 3.6],  coins: 30,  fight: 0.95, hours: 'dusk', baits: ['spinner', 'worm'],          body: '#5d8a4a', belly: '#e6eec9', fin: '#3c5c30', pattern: 'stripe' },
  { id: 'catfish',  name: 'Channel Catfish', depth: 2, rarity: 2, kg: [1.2, 5.5],  coins: 38,  fight: 1.05, hours: 'dusk', baits: ['worm', 'dough'],            body: '#5b6b7d', belly: '#c9d4dd', fin: '#3d4a59', pattern: 'whiskers' },
  { id: 'walleye',  name: 'Walleye',         depth: 2, rarity: 3, kg: [0.9, 4.2],  coins: 55,  fight: 1.0,  hours: 'dawn', baits: ['glowgrub', 'spinner'],      body: '#a89a5a', belly: '#efe6c4', fin: '#77693a', pattern: 'speckle' },
  { id: 'pike',     name: 'Northern Pike',   depth: 1, rarity: 3, kg: [1.5, 6.8],  coins: 72,  fight: 1.35, hours: 'day',  baits: ['spinner', 'glowgrub'],      body: '#4a7a5c', belly: '#dfe8c8', fin: '#c46a2b', pattern: 'spots', long: true },
  { id: 'koi',      name: 'Ember Koi',       depth: 0, rarity: 4, kg: [0.7, 2.8],  coins: 130, fight: 0.9,  hours: 'dusk', baits: ['dough'],                    body: '#f2ede2', belly: '#ffffff', fin: '#e8ddc8', pattern: 'patches' },
  { id: 'sturgeon', name: 'Golden Sturgeon', depth: 2, rarity: 5, kg: [4.0, 14.0], coins: 260, fight: 1.7,  hours: 'dawn', baits: ['glowgrub', 'dough'],        body: '#c9a24a', belly: '#f0dcab', fin: '#96742c', pattern: 'plates', long: true },
  { id: 'mooncarp', name: 'Moon Carp',       depth: 2, rarity: 5, kg: [2.5, 9.0],  coins: 320, fight: 1.5,  hours: 'dusk', baits: ['dough', 'glowgrub'],        body: '#b9c6e4', belly: '#eef2fb', fin: '#7d90bd', pattern: 'moon' },
];

export const BAITS = [
  { id: 'worm',     name: 'Garden Worm',  price: 2,  blurb: 'Honest. Everything nibbles it.',        pull: 1.0,  rare: 0.0 },
  { id: 'cricket',  name: 'Cricket',      price: 4,  blurb: 'Lively on the surface, trout love it.', pull: 1.25, rare: 0.05 },
  { id: 'spinner',  name: 'Spinner Lure', price: 9,  blurb: 'Flash and thump for hunters.',          pull: 1.4,  rare: 0.12 },
  { id: 'glowgrub', name: 'Glow Grub',    price: 14, blurb: 'A lantern for the deep shelf.',         pull: 1.35, rare: 0.22 },
  { id: 'dough',    name: 'Royal Dough',  price: 20, blurb: 'Honey, anise, and a little luck.',      pull: 1.5,  rare: 0.34 },
];

export const RODS = [
  { id: 'bamboo',   name: 'Bamboo Rod',     price: 0,   power: 1.0,  line: 1.0,  blurb: 'Grandad’s. Bends like a reed.' },
  { id: 'graphite', name: 'Graphite Rod',   price: 120, power: 1.35, line: 1.25, blurb: 'Casts farther, reels quicker.' },
  { id: 'carbon',   name: 'Carbon Pro',     price: 320, power: 1.7,  line: 1.55, blurb: 'Feather-light, stubborn as oak.' },
  { id: 'moonlit',  name: 'Moonlit Rod',    price: 700, power: 2.1,  line: 1.9,  blurb: 'Silvered willow. Fish dream of it.' },
];

export const WEATHERS = [
  { id: 'clear',    name: 'Clear & calm',  bite: 1.0,  wind: 0.2 },
  { id: 'breeze',   name: 'Soft breeze',   bite: 1.15, wind: 0.7 },
  { id: 'overcast', name: 'Overcast',      bite: 1.3,  wind: 0.4 },
  { id: 'drizzle',  name: 'Warm drizzle',  bite: 1.45, wind: 0.5 },
  { id: 'golden',   name: 'Golden hour',   bite: 1.35, wind: 0.25 },
];

export const DEPTH_NAMES = ['the shallows', 'mid water', 'the deep shelf'];
export const RARITY_WORDS = ['', 'common', 'uncommon', 'rare', 'very rare', 'legendary'];

export function speciesById(id) { return SPECIES.find((s) => s.id === id); }
export function baitById(id) { return BAITS.find((b) => b.id === id); }

// Weighted pick for a fish that has decided to look at the bait. Depth match and
// the right hour matter most; rare species stay rare unless the bait is fancy.
export function rollSpecies(depth, hour, bait, rng) {
  const part = hour < 9 ? 'dawn' : hour > 17 ? 'dusk' : 'day';
  let total = 0;
  const weights = SPECIES.map((s) => {
    let w = Math.pow(0.42, s.rarity - 1) * 100;
    w *= s.depth === depth ? 3.2 : Math.abs(s.depth - depth) === 1 ? 0.55 : 0.08;
    if (s.hours === part) w *= 1.9;
    if (s.baits.includes(bait.id)) w *= 2.1;
    if (s.rarity >= 4) w *= 0.25 + bait.rare * 2.4;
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

export function rollWeight(species, rng) {
  const t = Math.pow(rng(), 1.6); // most fish are modest, a few are stories
  return species.kg[0] + t * (species.kg[1] - species.kg[0]);
}

export function valueOf(species, kg) {
  const span = species.kg[1] - species.kg[0];
  const quality = span > 0 ? (kg - species.kg[0]) / span : 0;
  return Math.max(1, Math.round(species.coins * (0.55 + quality * 1.15)));
}
