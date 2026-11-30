import { describe, it, expect } from 'vitest';
import { cliFiles, paletteGo, paletteJson, paletteTs } from '../../../src/shipped/devtools/cli.js';
import type { Palette, Variant } from '../../../src/shipped/devtools/ansi.js';
import { SLOTS } from '../../../src/shipped/devtools/options.js';

// The CLI palette in JSON, TypeScript and Go: slots in the fixed order, the dark variant only when there is one. Go's layout is the one
// gofmt gives, checked here by its column, and by gofmt itself by hand.

const palette = (hex: string): Palette => Object.fromEntries(SLOTS.map((slot) => [slot, hex])) as Palette;
const light: Variant = { name: 'light', palette: { ...palette('#111111'), background: '#FFFFFF' } };
const dark: Variant = { name: 'dark', palette: { ...palette('#EEEEEE'), background: '#000000' } };

describe('paletteJson', () => {
  it('holds light and dark, slots in the fixed order', () => {
    const json = JSON.parse(paletteJson([light, dark]));
    expect(Object.keys(json)).toEqual(['light', 'dark']);
    expect(Object.keys(json.light)).toEqual([...SLOTS]);
    expect(json.dark.background).toBe('#000000');
    expect(Object.keys(JSON.parse(paletteJson([light])))).toEqual(['light']);
  });
});

describe('paletteTs', () => {
  it('exports light and dark as const and the Slot type', () => {
    const text = paletteTs([light, dark]);
    expect(text).toContain("export const light = {\n  black: '#111111',");
    expect(text).toContain("  background: '#000000',\n");
    expect(text).toContain('} as const;\n\nexport const dark = {');
    expect(text.endsWith('export type Slot = keyof typeof light;\n')).toBe(true);
    expect(paletteTs([light])).not.toContain('dark');
  });
});

describe('paletteGo', () => {
  it('is package palette with Slots, Light and Dark, the values in one column', () => {
    const text = paletteGo([light, dark]);
    expect(text).toMatch(/^\/\/ Package palette .*\npackage palette\n/);
    expect(text).toContain('var Slots = []string{\n\t"black",\n');
    expect(text).toContain('var Light = map[string]string{\n\t"black":         "#111111",\n');
    expect(text).toContain('\t"brightMagenta": "#EEEEEE",\n');
    const columns = new Set([...text.matchAll(/^\t("[a-zA-Z]+": +)"#/gm)].map((m) => m[1]!.length));
    expect([...columns]).toEqual([17]);
    expect(paletteGo([light])).not.toContain('Dark');
  });
});

describe('cliFiles', () => {
  it('writes the three files under cli/', () => {
    expect([...cliFiles([light]).keys()]).toEqual(['cli/palette.go', 'cli/palette.json', 'cli/palette.ts']);
  });
});
