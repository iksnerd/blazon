import { tempProject } from './project.js';

const LOGO = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>';

/**
 * A brand with two resolver modifiers: `theme` (light, dark) and `surface` (app, landing). The landing surface turns the paper dark, so
 * `color.ink` on `color.paper` is allowed in the default tokens and denied on the landing surface.
 */
export function surfaceProject(): string {
  return tempProject({
    'blazon.json': {},
    'logo.svg': LOGO,
    'tokens/base.json': {
      color: {
        $type: 'color',
        $extensions: { 'dev.blazon': { pairs: [{ fg: '{color.ink}', bg: '{color.paper}', min: 'AA' }] } },
        ink: { $value: '#111111' },
        paper: { $value: '#ffffff' },
      },
      text: { $type: 'color', body: { $value: '{color.ink}' } },
    },
    'tokens/dark.json': { color: { ink: { $value: '#eeeeee' }, paper: { $value: '#000000' } } },
    'tokens/landing.json': { color: { paper: { $value: '#1a1a1a' } } },
    'blazon.resolver.json': {
      version: '2025.10',
      sets: { base: { sources: [{ $ref: 'tokens/base.json' }] } },
      modifiers: {
        theme: { contexts: { light: [], dark: [{ $ref: 'tokens/dark.json' }] }, default: 'light' },
        surface: { contexts: { app: [], landing: [{ $ref: 'tokens/landing.json' }] }, default: 'app' },
      },
      resolutionOrder: [{ $ref: '#/sets/base' }, { $ref: '#/modifiers/theme' }, { $ref: '#/modifiers/surface' }],
    },
  });
}
