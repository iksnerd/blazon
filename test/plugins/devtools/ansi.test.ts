import { describe, it, expect } from 'vitest';
import { readBrand, readColor, roleColor } from '../../../src/shipped/devtools/brand.js';
import { contrastFindings, paletteOf, ratioOf, variantsOf, type Palette } from '../../../src/shipped/devtools/ansi.js';
import { parseOptions } from '../../../src/shipped/devtools/options.js';
import { NAME } from '../../../src/shipped/devtools/request.js';

// The palette of each variant: a semantic token that the dark context overrides gives the dark value, alpha is flattened over the
// background, and the text slots are held to minContrast (brightBlack to 3:1).

const color = (path: string, value: string) => ({ path, type: 'color', value, resolvedValue: value });
const brand = readBrand({
  format: 'blazon-brand',
  version: 2,
  brand: { title: 'Acme' },
  theme: { roles: { accent: '#0055CC', background: '#FFFFFF' }, tokens: { accent: 'accent', background: 'bg' } },
  tokens: [color('bg', '#FFFFFF'), color('fg', '#111111'), color('red', 'oklch(0.5 0.2 25)'), color('accent', '#0055CC'), color('glass', 'rgb(0 0 0 / 0.5)'), color('pale', '#EEEEEE')],
  // brand.json lists a context as its changes only: bg, fg and accent differ in dark, red does not
  contexts: [{ modifier: 'theme', context: 'dark', tokens: [color('bg', '#000000'), color('fg', '#F0F0F0'), color('accent', '#66AAFF')] }],
});
const ANSI = { background: 'bg', foreground: 'fg', black: 'fg', red: 'red', green: 'fg', yellow: 'fg', blue: 'accent', magenta: 'fg', cyan: 'fg', white: 'bg', brightBlack: 'glass' };
const ansi = parseOptions({ ansi: ANSI }, brand).options.ansi!;

describe('reading colors', () => {
  it('reads hex, rgb with alpha and oklch as sRGB', () => {
    expect(readColor('#0055cc')).toEqual({ r: 0, g: 85, b: 204, a: 1 });
    expect(readColor('rgb(0 0 0 / 0.5)')).toEqual({ r: 0, g: 0, b: 0, a: 0.5 });
    expect(readColor('oklch(0.5 0.2 25)')).toBeDefined();
    expect(readColor('var(--x)')).toBeUndefined();
  });

  it('reads a theme role through its token in the dark context, and the role value when it names no token', () => {
    expect(roleColor(brand, 'accent')).toEqual({ r: 0, g: 85, b: 204, a: 1 });
    expect(roleColor(brand, 'accent', 'dark')).toEqual({ r: 102, g: 170, b: 255, a: 1 });
    expect(roleColor(brand, 'inverse')).toBeUndefined();
  });
});

describe('paletteOf', () => {
  it('writes every slot as #RRGGBB, the light values in the default context', () => {
    const light = paletteOf(brand, ansi, 'light');
    expect(Object.values(light).every((hex) => /^#[0-9A-F]{6}$/.test(hex))).toBe(true);
    expect(light).toMatchObject({ background: '#FFFFFF', foreground: '#111111', blue: '#0055CC', brightBlue: '#0055CC', cursor: '#111111', selection: '#111111' });
  });

  it('takes the dark context value of a token it changes, and the default of one it does not', () => {
    const [light, dark] = variantsOf(brand, ansi, 'dark');
    expect(dark!.name).toBe('dark');
    expect(dark!.palette).toMatchObject({ background: '#000000', foreground: '#F0F0F0', blue: '#66AAFF', red: light!.palette.red });
    expect(variantsOf(brand, ansi, undefined).map((v) => v.name)).toEqual(['light']);
  });

  it('flattens a color with alpha over the variant background', () => {
    expect(paletteOf(brand, ansi, 'light').brightBlack).toBe('#808080');
    expect(paletteOf(brand, ansi, 'dark', 'dark').brightBlack).toBe('#000000');
  });
});

describe('contrastFindings', () => {
  const base = paletteOf(brand, ansi, 'light');
  it('names slot, variant and ratio of each text slot under minContrast', () => {
    const palette: Palette = { ...base, red: '#EEEEEE', brightRed: '#EEEEEE' };
    const findings = contrastFindings([{ name: 'light', palette }], 4.5);
    expect(findings.map((f) => [f.code, f.severity, f.path])).toEqual([
      [`${NAME}/ansi-contrast`, 'warning', 'options.ansi.red'],
      [`${NAME}/ansi-contrast`, 'warning', 'options.ansi.brightRed'],
    ]);
    expect(findings[0]!.message).toContain('light background');
    expect(findings[0]!.message).toContain(`${ratioOf('#EEEEEE', '#FFFFFF').toFixed(2)}:1`);
  });

  it('does not check black, white, brightBlack against minContrast, holds brightBlack to 3:1, and follows minContrast', () => {
    const palette: Palette = { ...base, black: '#FFFFFF', white: '#FFFFFF', brightWhite: '#FFFFFF', brightBlack: '#AAAAAA' };
    expect(contrastFindings([{ name: 'light', palette }], 4.5).map((f) => f.path)).toEqual(['options.ansi.brightBlack']);
    expect(contrastFindings([{ name: 'light', palette: base }], 21).length).toBeGreaterThan(0);
    expect(contrastFindings([{ name: 'dark', palette: { ...base, foreground: '#FEFEFE' } }], 1).map((f) => f.message)).toEqual([]);
  });
});
