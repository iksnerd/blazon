import { describe, it, expect } from 'vitest';
import { readBrand } from '../../../src/shipped/devtools/brand.js';
import { darkContext, parseOptions, SLOTS } from '../../../src/shipped/devtools/options.js';
import { NAME } from '../../../src/shipped/devtools/request.js';

// blazon.devtools options: each wrong option is one option-invalid finding and is left at its default, token paths are checked against
// the brand's color tokens, and the optional ANSI slots are filled in from the ones given.

const color = (path: string, value: string) => ({ path, type: 'color', value, resolvedValue: value });
const brand = (over: object = {}) =>
  readBrand({
    format: 'blazon-brand',
    version: 2,
    brand: { title: 'Acme Tools' },
    tokens: [color('bg', '#FFFFFF'), color('fg', '#111111'), color('red', '#B00020'), color('accent', '#0055CC'), { path: 'space.1', type: 'dimension', value: '4px', resolvedValue: { value: 4, unit: 'px' } }],
    contexts: [{ modifier: 'theme', context: 'dark', tokens: [color('bg', '#000000')] }],
    ...over,
  });
const ANSI = { background: 'bg', foreground: 'fg', black: 'fg', red: 'red', green: 'fg', yellow: 'fg', blue: 'accent', magenta: 'fg', cyan: 'fg', white: 'bg' };
const parse = (raw: unknown, b = brand()) => parseOptions(raw, b);
const codes = (raw: unknown) => parse(raw).findings.map((f) => f.code);

describe('parseOptions', () => {
  it('defaults: all four outputs, the title as a slug, 4.5, nothing else', () => {
    const { options, findings } = parse({});
    expect(findings).toEqual([]);
    expect(options).toEqual({ outputs: ['terminal', 'cli', 'banner', 'badges'], name: 'acme-tools', minContrast: 4.5 });
    expect(parse({}, brand({ brand: {} })).options.name).toBe('brand');
  });

  it('keeps outputs in the fixed order and refuses an unknown one', () => {
    expect(parse({ outputs: ['badges', 'terminal'] }).options.outputs).toEqual(['terminal', 'badges']);
    const wrong = parse({ outputs: ['terminal', 'zsh'] });
    expect(wrong.findings.map((f) => f.code)).toEqual([`${NAME}/option-invalid`]);
    expect(wrong.findings[0]!.message).toContain('"zsh"');
    expect(wrong.options.outputs).toHaveLength(4);
    expect(codes({ outputs: [] })).toEqual([`${NAME}/option-invalid`]);
  });

  it('refuses an unknown option, a name that is not a file name, a dark context the brand lacks and a minContrast outside 1..21', () => {
    for (const raw of [{ colour: 1 }, { name: 'Acme' }, { name: '../x' }, { name: '' }, { dark: 'night' }, { dark: 3 }, { minContrast: 0.5 }, { minContrast: 22 }, { minContrast: '4.5' }])
      expect(codes(raw), JSON.stringify(raw)).toEqual([`${NAME}/option-invalid`]);
    expect(parse({ name: 'acme-cli', dark: 'dark', minContrast: 7 }).options).toMatchObject({ name: 'acme-cli', dark: 'dark', minContrast: 7 });
    expect(codes('nope')).toEqual([`${NAME}/option-invalid`]);
  });

  it('fills cursor and selection from foreground, and each bright slot from its base slot', () => {
    const { options, findings } = parse({ ansi: { ...ANSI, brightRed: 'accent' } });
    expect(findings).toEqual([]);
    expect(Object.keys(options.ansi!)).toEqual([...SLOTS]);
    expect(options.ansi).toMatchObject({ cursor: 'fg', selection: 'fg', brightRed: 'accent', brightBlue: 'accent', brightBlack: 'fg', brightWhite: 'bg' });
  });

  it('refuses ansi that misses a required slot, names an unknown slot, or names a token that is not a color', () => {
    const { background: _, ...noBackground } = ANSI;
    for (const ansi of [noBackground, { ...ANSI, orange: 'red' }, { ...ANSI, red: 'space.1' }, { ...ANSI, red: 'missing' }, { ...ANSI, red: 7 }, 'bg']) {
      const { findings, options, rejected } = parse({ ansi });
      expect(findings.map((f) => f.code), JSON.stringify(ansi)).toEqual([`${NAME}/option-invalid`]);
      expect(options.ansi).toBeUndefined();
      expect(rejected.has('ansi')).toBe(true);
    }
  });

  it('reads banner with the default size and refuses a tagline that is empty or too long', () => {
    expect(parse({ banner: { tagline: 'Acme, in your terminal' } }).options.banner).toEqual({ tagline: 'Acme, in your terminal', width: 1280, height: 320 });
    expect(parse({ banner: { tagline: 'x', width: 640, height: 160 } }).options.banner).toEqual({ tagline: 'x', width: 640, height: 160 });
    for (const banner of [{ tagline: '' }, { tagline: 'x'.repeat(121) }, {}, { tagline: 'x', width: 0 }, { tagline: 'x', width: 1.5 }, { tagline: 'x', logo: 'a' }]) {
      const { findings, rejected } = parse({ banner });
      expect(findings.map((f) => f.code), JSON.stringify(banner)).toEqual([`${NAME}/option-invalid`]);
      expect(rejected.has('banner')).toBe(true);
    }
  });

  it('reads badges, and refuses a bad id, a repeated id, text out of range, a color that is not a color token, and more than 20', () => {
    const badges = [{ id: 'license', label: 'license', message: 'MIT' }, { id: 'mcp', label: 'MCP', message: 'server', color: 'accent' }];
    expect(parse({ badges }).options.badges).toEqual(badges);
    expect(parse({ badges: [] }).findings).toEqual([]);
    expect(parse({ badges: [] }).options.badges).toBeUndefined();
    expect(parse({ badges: [] }).rejected.has('badges')).toBe(false);
    const one = { id: 'a', label: 'a', message: 'b' };
    for (const list of [[{ ...one, id: 'A' }], [one, one], [{ ...one, label: '' }], [{ ...one, message: 'm'.repeat(41) }], [{ ...one, color: 'space.1' }], Array.from({ length: 21 }, (_, i) => ({ ...one, id: `b${i}` }))]) {
      const { findings, options } = parse({ badges: list });
      expect(findings.map((f) => f.code), JSON.stringify(list).slice(0, 60)).toEqual([`${NAME}/option-invalid`]);
      expect(options.badges).toBeUndefined();
    }
  });
});

describe('darkContext', () => {
  it('is the option, else the context named dark, else none', () => {
    expect(darkContext(parse({}).options, brand())).toBe('dark');
    expect(darkContext(parse({}).options, brand({ contexts: [] }))).toBeUndefined();
    const two = brand({ contexts: [{ modifier: 'theme', context: 'dark', tokens: [] }, { modifier: 'theme', context: 'dim', tokens: [] }] });
    expect(darkContext(parseOptions({ dark: 'dim' }, two).options, two)).toBe('dim');
  });
});
