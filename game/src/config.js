// BRINEWICK — config.js
// Every tunable number, palette swatch, cost table and the seeded RNG live here.
// No other module hard-codes a balance number; they all read from this file.

export const VIEW_W = 1280;
export const VIEW_H = 800;
export const WORLD_W = 2600;
export const WORLD_H = 1800;
export const DAY_LENGTH = 150; // seconds per full day/night cycle

// Warm dark outline used on every drawn object (Neon fix #1: no flat vector look).
export const INK = '#1e1916';

export const PALETTE = {
  daySky: '#7fd4c9',
  daySand: '#e8dcc0',
  dayKelp: '#e8862e',
  dayKelpGlow: '#ffb347',
  duskSky: '#c97b4a',
  nightSky: '#141a3a',
  nightSand: '#4a4460',
  waterShallow: '#5fb8ad',
  waterDeep: '#2e7f8f',
  copper: '#b87333',
  copperDark: '#7a4a1f',
  brass: '#d9a441',
  brassLight: '#f2c96b',
  bone: '#f4ead2',
  coral: '#e4572e',
  cyanGlow: '#59e6d2',
  magenta: '#d94f70',
};

export const PHASES = ['DAWN', 'DAY', 'DUSK', 'NIGHT'];
export const WEATHERS = ['CLEAR', 'SQUALL', 'FOG'];

// One resource, one job: Glow-Kelp is food AND fire AND ward material.
export const RESOURCES = {
  driftwood: { name: 'Driftwood', color: '#8a6b4a', icon: 'wood' },
  saltshard: { name: 'Saltshard', color: '#eef3f6', icon: 'crystal' },
  glowkelp: { name: 'Glow-Kelp', color: '#ff9a2e', icon: 'kelp' },
  shellplate: { name: 'Shellplate', color: '#c96f4a', icon: 'shell' },
  crabmeat: { name: 'Crabmeat', color: '#e4572e', icon: 'meat' },
  stew: { name: 'Kelp-Stew', color: '#ffb347', icon: 'stew' },
  torch: { name: 'Wick-Torch', color: '#f2c96b', icon: 'torch' },
};

export const CRAFT = {
  harpoon: { name: 'Barbed Harpoon', cost: { driftwood: 2, saltshard: 2, shellplate: 1 } },
  torch: { name: 'Wick-Torch', cost: { driftwood: 1, glowkelp: 1 } },
  stew: { name: 'Kelp-Stew', cost: { glowkelp: 1, crabmeat: 1 }, needsBrazier: true },
};

export const STRUCTURES = {
  brazier: { name: 'Tide-Brazier', cost: { driftwood: 3, glowkelp: 2 }, hp: 120, radius: 190 },
  barricade: { name: 'Salt-Barricade', cost: { driftwood: 2, saltshard: 2 }, hp: 160, radius: 46 },
  ward: { name: 'Prism-Ward', cost: { saltshard: 3, shellplate: 1, glowkelp: 2 }, hp: 90, radius: 230 },
  trap: { name: 'Tide-Trap', cost: { driftwood: 2, shellplate: 1 }, hp: 80, radius: 40 },
};

export const CREATURES = {
  crab: { name: 'Mire-Crab', hp: 55, speed: 62, damage: 12, color: '#c96f4a', day: true },
  ray: { name: 'Gloom-Ray', hp: 40, speed: 96, damage: 16, color: '#2e4a6b', night: true },
  hulk: { name: 'Brine-Hulk', hp: 190, speed: 34, damage: 26, color: '#5a6b8f', night: true },
};

export const PLAYER = {
  maxHp: 100,
  maxHunger: 100,
  speed: 178,
  dashSpeed: 520,
  dashTime: 0.16,
  dashCooldown: 1.1,
  reach: 92,
  swingArc: 1.9,
  swingTime: 0.28,
  harpoonDamage: 26,
  harpoonThrowDamage: 34,
};

// Deterministic RNG (mulberry32) so ?shot=...&seed=7 renders the same frame.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pickRng(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }
export function rangeRng(rng, lo, hi) { return lo + rng() * (hi - lo); }
export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function dist(ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); }
export function angleTo(ax, ay, bx, by) { return Math.atan2(by - ay, bx - ax); }

// Parse ?shot=cover&seed=7 from the page URL.
export function readShotParams() {
  const q = new URLSearchParams(window.location.search);
  const shot = q.get('shot');
  const seed = Number.parseInt(q.get('seed') || '7', 10);
  return { shot: shot || null, seed: Number.isFinite(seed) ? seed : 7 };
}
