import fs from 'node:fs';

// The looks the Studio can switch between without a restart: a plain turntable and the three preset files beside this one.
// A look is a preset without its two colors, so a switch keeps the palette on screen.

const preset = (name) => {
  const { accent: _accent, background: _background, ...rest } = JSON.parse(fs.readFileSync(new URL('./' + name + '.json', import.meta.url), 'utf8'));
  return Object.freeze(rest);
};

export const LOOKS = Object.freeze({ turntable: Object.freeze({}), genesis: preset('genesis'), prism: preset('prism'), monolith: preset('monolith') });
export const LOOK_NAMES = Object.keys(LOOKS);

// Only editable controls cross back from the Godot project. Keep the original HDR path.
export function studioEdits(base, edited) {
  const values = { ...base };
  for (const key of ['enabled', 'exposure', 'yaw', 'drift', 'floor', 'floorY', 'shadow', 'reflection', 'focus']) {
    if (edited?.[key] !== undefined) values[key] = edited[key];
  }
  return values;
}

/** What a switch keeps from the settings the session was opened with: the palette, the theme, the particle seed and the environment. */
const KEPT = ['accent', 'background', 'theme', 'seed', 'studio'];

/**
 * The settings for `name`, to prepare the current artwork again. `base` is what the session was opened with and `edited`
 * what the editor holds: the look replaces every shot value, and the frame rate, the resolution, the colors picked in
 * the editor and the Studio light switch carry over.
 */
export function lookSettings(base, name, edited = {}) {
  if (!Object.hasOwn(LOOKS, name)) throw new Error('Choose ' + LOOK_NAMES.join(', '));
  const result = {};
  for (const key of KEPT) if (base[key] !== undefined) result[key] = structuredClone(base[key]);
  Object.assign(result, LOOKS[name]);
  for (const key of ['fps', 'resolution', 'quality', 'lightYaw', 'lightPitch', 'softboxWidth', 'accent', 'background']) if (edited[key] !== undefined) result[key] = edited[key];
  if (edited.studio) result.studio = studioEdits(result.studio, edited.studio);
  return result;
}

/** The look a set of resolved settings shows, by the same rule that titles the editor. */
export const lookOf = (settings) => (settings.particles ? 'genesis' : settings.mist ? 'monolith' : settings.iridescence ? 'prism' : 'turntable');
