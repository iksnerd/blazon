import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT_DIR } from '../../support/spec.js';

// Nothing the motion plugin draws may be the example brand's: every color, name and size comes from brand.json. Seam: the plugin's source text.

const DIR = path.join(ROOT_DIR, 'src/shipped/motion');

/** What may stay in the source, as the exact trimmed code line that holds it, and why. */
const ALLOWED: Record<string, string> = {
  'logoInk = declared ?? (isDark ? [255, 255, 255] : [0, 0, 0]);': 'the documented default ink of a logo whose sidecar declares none: white on dark, black on light',
};

const codeLines = (file: string) =>
  fs
    .readFileSync(path.join(DIR, file), 'utf-8')
    .split('\n')
    .map((text, index) => ({ file, line: index + 1, text: text.trim() }))
    // Prose in comments may name anything; what is drawn is in the code
    .filter(({ text }) => text !== '' && !/^(\/\/|\/\*|\*)/.test(text));

const FORBIDDEN: [string, RegExp][] = [
  ['a hex color', /#[0-9a-fA-F]{3,8}\b/],
  ['a color as a list of channels', /\[\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\]/],
  ['a color function with numbers in it', /\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\(\s*[\d.]/],
  ['the name of the example brand', /\bacme\b/i],
];

describe('the motion plugin source', () => {
  it('has no hard-coded color or brand name, except the documented defaults', () => {
    const offending = fs
      .readdirSync(DIR)
      .filter((file) => file.endsWith('.ts'))
      .flatMap(codeLines)
      .flatMap(({ file, line, text }) => FORBIDDEN.filter(([, pattern]) => pattern.test(text) && !Object.keys(ALLOWED).some((allowed) => text.includes(allowed))).map(([what]) => `src/shipped/motion/${file}:${line} has ${what}: ${text}`));
    expect(offending).toEqual([]);
  });

  it('lists only exceptions that are still in the source', () => {
    const lines = fs.readdirSync(DIR).filter((file) => file.endsWith('.ts')).flatMap(codeLines);
    for (const allowed of Object.keys(ALLOWED)) expect(lines.some(({ text }) => text.includes(allowed)), `the exception "${allowed}" is no longer in the source`).toBe(true);
  });
});
