import { tempProject } from './project.js';

const LOGO = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>';

/** The resolver files of Acme's brand: `theme` (light, dark) and `product` (web, mobile, landing). */
export const COMBINATIONS_FILES = {
  'logo.svg': LOGO,
  'tokens/base.json': {
    color: {
      $type: 'color',
      $extensions: { 'dev.blazon': { pairs: [{ fg: '{color.ink}', bg: '{color.paper}', min: 'AA' }] } },
      ink: { $value: '#111111' },
      paper: { $value: '#ffffff' },
      accent: { $value: '#0055ff' },
      // Mobile points this at the accent: in dark and mobile together it is the dark accent
      cta: { $value: '#ff0000' },
    },
  },
  'tokens/theme/dark.json': { color: { ink: { $value: '#eeeeee' }, paper: { $value: '#000000' }, accent: { $value: '#66aaff' } } },
  'tokens/product/mobile.json': { color: { cta: { $value: '{color.accent}' } } },
  'tokens/product/landing.json': { color: { paper: { $value: '#fafafa' } } },
  'blazon.resolver.json': {
    version: '2025.10',
    sets: { base: { sources: [{ $ref: 'tokens/base.json' }] } },
    modifiers: {
      theme: { contexts: { light: [], dark: [{ $ref: 'tokens/theme/dark.json' }] }, default: 'light' },
      product: { contexts: { web: [], mobile: [{ $ref: 'tokens/product/mobile.json' }], landing: [{ $ref: 'tokens/product/landing.json' }] }, default: 'web' },
    },
    resolutionOrder: [{ $ref: '#/sets/base' }, { $ref: '#/modifiers/theme' }, { $ref: '#/modifiers/product' }],
  },
};

/** Acme's brand with `theme` and `product` declared as a combination in blazon.json. */
export function combinationsProject(config: Record<string, unknown> = { combinations: [['theme', 'product']] }): string {
  return tempProject({ 'blazon.json': config, ...COMBINATIONS_FILES });
}
