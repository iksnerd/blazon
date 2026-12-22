import fs from 'node:fs';
import path from 'node:path';
import type { Parsed } from './answers.js';
import { readJson, writeJson } from './vocabulary.js';

// The `surface` modifier `blazon init` writes for a product with a web and a mobile app (manual chapter 4, "Surfaces"). Web is
// the default and needs no file; the mobile context holds only what it changes. It changes form, not color, so it goes before
// `theme` in the resolution order and follows the light or dark choice.

const DOCUMENT = 'blazon.resolver.json';
const MOBILE_FILE = 'tokens/surface/mobile.json';

/** `web,mobile` or `web`; the value is whether there is a mobile surface to set up. */
export function parseSurfaces(text: string): Parsed<boolean> {
  const names = text
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean);
  const isValid = names.includes('web') && names.every((name) => name === 'web' || name === 'mobile');
  return isValid ? { value: names.includes('mobile') } : { hint: 'Give web,mobile: web is the base, and mobile is the surface that differs from it.' };
}

/** A smaller heading of the starter's scale, in full: a typography value cannot be overridden one property at a time. */
const heading = (sizePx: number, lineHeight: number): Record<string, unknown> => ({
  $value: {
    fontFamily: '{font.family.display}',
    fontSize: { value: sizePx, unit: 'px' },
    fontWeight: '{font.weight.bold}',
    letterSpacing: { value: 0, unit: 'em' },
    lineHeight,
  },
});

const MOBILE_TOKENS = {
  type: {
    $type: 'typography',
    display: heading(40, 1.1),
    h1: heading(32, 1.2),
    h2: heading(24, 1.333),
  },
};

/** Writes the mobile override file and the `surface` modifier, only into a resolver document this run of init wrote. */
export function addMobileSurface(destDir: string, created: Set<string>): { set: string[]; hints: string[] } {
  if (!created.has(DOCUMENT)) return { set: [], hints: [`${DOCUMENT} already existed, so it was kept as it was (mobile surface not added)`] };
  if (fs.existsSync(path.join(destDir, MOBILE_FILE))) return { set: [], hints: [`${MOBILE_FILE} already existed, so the mobile surface was not added`] };
  const resolver = readJson(path.join(destDir, DOCUMENT)) as { modifiers: Record<string, unknown>; resolutionOrder: { $ref: string }[] };
  fs.mkdirSync(path.join(destDir, path.dirname(MOBILE_FILE)), { recursive: true });
  writeJson(path.join(destDir, MOBILE_FILE), MOBILE_TOKENS);
  resolver.modifiers['surface'] = {
    description: 'Web is the default. Mobile holds only what it changes.',
    contexts: { web: [], mobile: [{ $ref: MOBILE_FILE }] },
    default: 'web',
  };
  const theme = resolver.resolutionOrder.findIndex((item) => item.$ref === '#/modifiers/theme');
  resolver.resolutionOrder.splice(theme === -1 ? resolver.resolutionOrder.length : theme, 0, { $ref: '#/modifiers/surface' });
  writeJson(path.join(destDir, DOCUMENT), resolver);
  return { set: [`mobile surface (${MOBILE_FILE}, the surface modifier in ${DOCUMENT})`], hints: [`Set in ${MOBILE_FILE} what the mobile app does differently`] };
}
