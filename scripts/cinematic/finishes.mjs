export const materials = ['brand', 'chrome', 'brushed', 'gold', 'glass', 'neon', 'porcelain', 'obsidian', 'pearl', 'titanium'];
export const rigs = ['classic', 'softbox', 'split', 'halo'];
export function finishOptions(config) {
  const result = {};
  for (const [key, choices] of Object.entries({ material: materials, lighting: rigs })) {
    const value = Object.hasOwn(config, key) ? config[key] : choices[0];
    if (!choices.includes(value)) throw new Error(key + ' must be one of ' + choices.join(', '));
    result[key] = value;
  }
  for (const [key, initial] of Object.entries({ polish: 0.72, intensity: 1 })) {
    const value = Object.hasOwn(config, key) ? config[key] : initial;
    const max = key === 'polish' ? 1 : 2;
    if (!Number.isFinite(value) || value < 0 || value > max) throw new Error(key + ' must be in [0,' + max + ']');
    result[key] = value;
  }
  return result;
}
