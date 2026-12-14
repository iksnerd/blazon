// Pure and deterministic: no I/O, clock, or Math.random. Same (shot, seed) gives the same ten shots.
const RANGE = {
  polish: [0, 1],
  intensity: [0, 2],
  angle: [-80, 80],
  dolly: [0, 2],
  keyEnergy: [0, 8],
  rimEnergy: [0, 8],
};
const JITTER = { polish: 0.06, intensity: 0.08, angle: 6, dolly: 0.15, keyEnergy: 0.2, rimEnergy: 0.3 };
const MATERIALS = ['brand', 'chrome', 'brushed', 'gold', 'glass', 'neon', 'porcelain', 'obsidian', 'pearl', 'titanium'];
const RIGS = ['classic', 'softbox', 'split', 'halo'];

// Curated looks. Colors are deliberately absent: background/accent keep coming from
// brand defaults, then preset, then explicit overrides, so brand palettes stay intact.
// Neon reads the resolved accent in Godot.
const RECIPES = [
  ['Chrome studio', { material: 'chrome', lighting: 'softbox', polish: 0.9, intensity: 1.05, angle: -38, dolly: 0.8, keyEnergy: 1.5, rimEnergy: 2.4 }],
  ['Brushed split', { material: 'brushed', lighting: 'split', polish: 0.6, intensity: 1, angle: 24, dolly: 0.5, keyEnergy: 1.2, rimEnergy: 3 }],
  ['Liquid gold', { material: 'gold', lighting: 'halo', polish: 0.8, intensity: 1.1, angle: -52, dolly: 1.2, keyEnergy: 1.4, rimEnergy: 3.4 }],
  ['Glass halo', { material: 'glass', lighting: 'halo', polish: 0.85, intensity: 1.15, angle: 34, dolly: 1.0, keyEnergy: 1.0, rimEnergy: 4 }],
  ['Neon split', { material: 'neon', lighting: 'split', polish: 0.7, intensity: 1.3, angle: -24, dolly: 0.6, keyEnergy: 0.9, rimEnergy: 3.8 }],
  ['Brand classic', { material: 'brand', lighting: 'classic', polish: 0.72, intensity: 1, angle: -64, dolly: 1.6, keyEnergy: 1.65, rimEnergy: 3.2 }],
  ['Porcelain', { material: 'porcelain', lighting: 'softbox', polish: 0.62, intensity: 1, angle: -35, dolly: 0.75, keyEnergy: 1.05, rimEnergy: 1.8 }],
  ['Obsidian', { material: 'obsidian', lighting: 'split', polish: 0.94, intensity: 1.2, angle: 38, dolly: 1.1, keyEnergy: 1.45, rimEnergy: 3.8 }],
  ['Pearl', { material: 'pearl', lighting: 'halo', polish: 0.72, intensity: 1.15, angle: -46, dolly: 1.25, keyEnergy: 1.65, rimEnergy: 2.1 }],
  ['Titanium', { material: 'titanium', lighting: 'softbox', polish: 0.8, intensity: 1.15, angle: 32, dolly: 0.95, keyEnergy: 1.4, rimEnergy: 2.7 }],
];

/** Each finish by its material, as its recipe stands before the seed moves it: what the plugin's `finish` option applies. */
export const FINISHES = Object.freeze(Object.fromEntries(RECIPES.map(([label, recipe]) => [recipe.material, Object.freeze({ label, ...recipe })])));

/** Labels parallel to the array returned by generateVariations. */
export const VARIATION_LABELS = Object.freeze(RECIPES.map(([label]) => label));

function rng(seed) {
  // mulberry32
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (key, v) => Number(Math.min(RANGE[key][1], Math.max(RANGE[key][0], v)).toFixed(key === 'angle' ? 0 : 2));

function deepFreeze(o) {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const v of Object.values(o)) deepFreeze(v);
  }
  return o;
}

export function generateVariations(shot, seed = 0) {
  if (!shot || typeof shot !== 'object' || Array.isArray(shot)) throw new TypeError('shot must be an object');
  if (!Number.isInteger(seed) || seed < 0 || seed > 2147483647) throw new RangeError('seed must be an integer in [0, 2147483647]');
  const explicit = shot.overrides && typeof shot.overrides === 'object' ? shot.overrides : {};
  const random = rng(seed);
  return RECIPES.map(([, recipe]) => {
    const generated = { material: recipe.material, lighting: recipe.lighting };
    for (const key of Object.keys(RANGE)) {
      // fixed key order keeps draws independent of explicit overrides
      generated[key] = clamp(key, recipe[key] + (random() * 2 - 1) * JITTER[key]);
    }
    // Sparse explicit overrides always win; untouched keys stay unset.
    const next = structuredClone({ ...shot, overrides: { ...generated, ...explicit } });
    return deepFreeze(next);
  });
}

export const _constraints = { RANGE, MATERIALS, RIGS };
