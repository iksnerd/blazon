import { describe, it, expect } from 'vitest';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from '../../support/spawn';
import { readBrand as readBrandRaw } from '../../../src/shipped/platform-tokens/brand.js';
import { readColor } from '../../../src/shipped/platform-tokens/colors.js';
import { readDimension, dp } from '../../../src/shipped/platform-tokens/dimensions.js';
import { readDuration } from '../../../src/shipped/platform-tokens/motion.js';
import { nameTokens } from '../../../src/shipped/platform-tokens/names.js';
import { parseOptions } from '../../../src/shipped/platform-tokens/options.js';
import { planTokens } from '../../../src/shipped/platform-tokens/plan.js';
import { androidFiles } from '../../../src/shipped/platform-tokens/android.js';
import { iosFiles } from '../../../src/shipped/platform-tokens/ios.js';
import { composeFiles } from '../../../src/shipped/platform-tokens/compose.js';
import { NAME } from '../../../src/shipped/platform-tokens/request.js';
import { ROOT_DIR } from '../support/spec.js';
import { tempDir } from '../../support/project';

// A brand.json always carries its format and version (RFC 0001); a fixture that is only a piece of one gets them here
const readBrand = (brand: object) => readBrandRaw({ format: 'blazon-brand', version: 2, ...brand });

// blazon.platform-tokens, the plugin blazon ships to write a brand's colors and dimensions as native files for Android, iOS and Jetpack
// Compose. Seams: the pure parts (names, colors, dimensions, the options, which context is dark, what the plan holds, the text of each
// writer), and the entry, run as blazon runs it, whose files are read. The files are compiled with the platform tools by hand, not here.

const ENTRY = path.join(ROOT_DIR, 'src/shipped/platform-tokens/main.ts');
const TSX = pathToFileURL(path.join(ROOT_DIR, 'node_modules/tsx/dist/esm/index.mjs')).href;


const color = (p: string, value: string, extra: object = {}) => ({ path: p, type: 'color', value, resolvedValue: value, ...extra });
const dim = (p: string, value: number, unit = 'px') => ({ path: p, type: 'dimension', value: `${value}${unit}`, resolvedValue: { value, unit } });

const brandOf = (over: object = {}) => ({
  format: 'blazon-brand',
  version: 2,
  brand: { title: 'Acme' },
  tokens: [
    color('color.brand.primary', '#FF5A1F'),
    color('color.surface.background', '#F2F0EB', { aliasOf: 'color.base.bone' }),
    color('text.primary', '#1E1F21'),
    color('color.overlay', 'rgb(0 0 0 / 0.5)'),
    dim('space.4', 4),
    dim('size.line', 1.5, 'rem'),
    { path: 'type.body', type: 'number', value: '1', resolvedValue: 1 },
    { path: 'type.title', type: 'number', value: '2', resolvedValue: 2 },
    { path: 'shadow.card', type: 'shadow', value: '0 1px #000', resolvedValue: {} },
  ],
  modifiers: [{ name: 'theme', default: 'light', contexts: ['light', 'dark'] }],
  contexts: [
    {
      modifier: 'theme',
      context: 'dark',
      selector: '[data-theme="dark"]',
      tokens: [color('color.surface.background', '#1E1F21'), color('color.brand.primary', '#FF5A1F'), color('text.primary', '#F2F0EB')],
    },
  ],
  ...over,
});

const plan = (brand: object = brandOf(), options: object = {}) => {
  const read = readBrand(brand);
  const { options: parsed } = parseOptions(options, read.contextNames);
  return planTokens(read, parsed);
};

describe('names', () => {
  const names = (paths: string[], style: 'android' | 'swift' | 'kotlin', kind: 'color' | 'dimension' = 'color', prefix = '') => nameTokens(paths, style, kind, prefix).map((n) => n.name);

  it('makes snake case for Android, with the prefix first', () => {
    expect(names(['color.brand.primary', 'color.onSignal', 'color.hue.yellow.500'], 'android')).toEqual(['color_brand_primary', 'color_hue_yellow_500', 'color_on_signal']);
    expect(names(['color.brand'], 'android', 'color', 'Acme9')).toEqual(['acme9_color_brand']);
    expect(names(['4xl'], 'android', 'dimension')).toEqual(['n_4xl']);
    expect(names(['color.brand-primary', 'color.brand primary'], 'android').every((n) => /^[a-z][a-z0-9_]*$/.test(n))).toBe(true);
  });

  it('makes lowerCamel for Swift and Kotlin, and drops the color segment the namespace already says', () => {
    for (const style of ['swift', 'kotlin'] as const) {
      expect(names(['color.brand.primary', 'text.onSignal', 'color.hue.yellow.500'], style)).toEqual(['brandPrimary', 'hueYellow500', 'textOnSignal']);
      expect(names(['color'], style)).toEqual(['color']);
    }
    expect(names(['space.4', 'radius.hairline'], 'swift', 'dimension')).toEqual(['radiusHairline', 'space4']);
  });

  it('gives a name that starts with a digit an underscore, in Swift and Kotlin', () => {
    expect(names(['4xl'], 'swift', 'dimension')).toEqual(['_4xl']);
    expect(names(['2.xl'], 'kotlin', 'dimension')).toEqual(['_2Xl']);
  });

  it('sorts by path, and gives a name that collides after conversion a number, with the reason', () => {
    const named = nameTokens(['color.brandPrimary', 'color.brand.primary', 'color.brand_primary'], 'swift', 'color', '');
    expect(named.map((n) => [n.path, n.name])).toEqual([
      ['color.brand.primary', 'brandPrimary'],
      ['color.brandPrimary', 'brandPrimary2'],
      ['color.brand_primary', 'brandPrimary3'],
    ]);
    expect(named[0]!.note).toBeUndefined();
    expect(named[1]!.note).toEqual({ why: 'collision', with: 'color.brand.primary' });
    expect(nameTokens(['color.a.b', 'color.aB'], 'android', 'color', '').map((n) => n.name)).toEqual(['color_a_b', 'color_a_b_2']);
  });

  it('gives a reserved word a suffix, in each language, and never drops a token', () => {
    expect(nameTokens(['default', 'in'], 'swift', 'dimension', '').map((n) => [n.name, n.note?.why])).toEqual([
      ['defaultToken', 'reserved'],
      ['inToken', 'reserved'],
    ]);
    expect(nameTokens(['fun'], 'kotlin', 'dimension', '')[0]!.name).toBe('funToken');
    expect(nameTokens(['class'], 'android', 'dimension', '')[0]!.name).toBe('class_token');
    expect(nameTokens(['fun'], 'swift', 'dimension', '')[0]!.name).toBe('fun');
    // a suffixed word that takes another token's name is numbered
    expect(nameTokens(['default', 'defaultToken'], 'swift', 'dimension', '').map((n) => n.name)).toEqual(['defaultToken', 'defaultToken2']);
  });
});

describe('colors', () => {
  it('reads hex, rgb, hsl, oklch and names as sRGB bytes with alpha', () => {
    expect(readColor('#FF5A1F')).toEqual({ color: { red: 255, green: 90, blue: 31, alpha: 255 }, clamped: false });
    expect(readColor('#abc')!.color).toEqual({ red: 170, green: 187, blue: 204, alpha: 255 });
    expect(readColor('#11223380')!.color).toEqual({ red: 17, green: 34, blue: 51, alpha: 128 });
    expect(readColor('rgb(255 90 31 / 0.5)')!.color).toEqual({ red: 255, green: 90, blue: 31, alpha: 128 });
    expect(readColor('hsl(210 50% 40%)')!.color).toEqual({ red: 51, green: 102, blue: 153, alpha: 255 });
    expect(readColor('oklch(0.3 0.01 250 / 0.9)')!.color).toEqual({ red: 42, green: 46, blue: 51, alpha: 230 });
    expect(readColor('rebeccapurple')!.color).toEqual({ red: 102, green: 51, blue: 153, alpha: 255 });
    expect(readColor('transparent')!.color.alpha).toBe(0);
  });

  it('clamps a color outside sRGB and says so', () => {
    const wide = readColor('oklch(0.7 0.3 150)')!;
    expect(wide.clamped).toBe(true);
    expect(wide.color).toEqual({ red: 0, green: 203, blue: 0, alpha: 255 });
    expect(readColor('color(display-p3 1 0 0)')).toMatchObject({ clamped: true, color: { red: 255, green: 0, blue: 0 } });
    expect(readColor('rgb(255 0 0)')!.clamped).toBe(false);
  });

  it('cannot read what is not a color', () => {
    for (const odd of ['var(--x)', 'linear-gradient(red, blue)', 'currentcolor', '', 'nope', 3, undefined, null, {}]) expect(readColor(odd), String(odd)).toBeUndefined();
  });
});

describe('dimensions', () => {
  it('maps px to dp 1:1 and rem to 16 dp', () => {
    expect(readDimension({ value: 24, unit: 'px' }, '24px')).toBe(24);
    expect(readDimension({ value: 1.5, unit: 'rem' }, '1.5rem')).toBe(24);
    expect(readDimension({ value: 0.0625, unit: 'rem' }, undefined)).toBe(1);
    expect(readDimension(undefined, '12px')).toBe(12);
    expect(readDimension(undefined, '0.5rem')).toBe(8);
    expect(readDimension(0, 0)).toBe(0);
  });

  it('cannot read another unit or a calculation', () => {
    for (const odd of [{ value: 2, unit: 'em' }, { value: 2, unit: '%' }, 'calc(1px + 2px)', { value: 'a', unit: 'px' }, null]) expect(readDimension(odd, undefined)).toBeUndefined();
  });

  it('writes a number without float noise', () => {
    expect(dp(1.5)).toBe('1.5');
    expect(dp(0.1 * 3)).toBe('0.3');
    expect(dp(16)).toBe('16');
    expect(dp(-4)).toBe('-4');
  });
});

describe('options', () => {
  const known = new Set(['dark', 'night']);

  it('has defaults: all three platforms, no dark name, no prefix', () => {
    expect(parseOptions({}, known)).toEqual({ options: { platforms: ['android', 'ios', 'compose'], prefix: '' }, findings: [] });
  });

  it('names the platform that is wrong', () => {
    const { options, findings } = parseOptions({ platforms: ['android', 'bogus', 7] }, known);
    expect(options.platforms).toEqual(['android', 'ios', 'compose']);
    expect(findings.map((f) => f.message)).toEqual(['platforms must be a non-empty list of android, ios, compose, not "bogus", 7']);
  });

  it('takes good ones, in the platforms\' own order', () => {
    expect(parseOptions({ platforms: ['compose', 'android', 'compose'], dark: 'night', prefix: 'Acme9' }, known)).toEqual({
      options: { platforms: ['android', 'compose'], dark: 'night', prefix: 'Acme9' },
      findings: [],
    });
  });

  it('reports each wrong option as option-invalid and keeps the default for it', () => {
    const { options, findings } = parseOptions({ bogus: 1, platforms: ['web'], dark: 'dim', prefix: 'a_b' }, known);
    expect(findings.map((f) => f.code)).toEqual(Array(4).fill(`${NAME}/option-invalid`));
    expect(findings.every((f) => f.severity === 'error' && f.path === 'options')).toBe(true);
    expect(options).toEqual({ platforms: ['android', 'ios', 'compose'], prefix: '' });
    for (const bad of [{ platforms: [] }, { platforms: 'ios' }, { dark: 3 }, { prefix: 3 }, { prefix: '9a' }]) expect(parseOptions(bad, known).findings, JSON.stringify(bad)).toHaveLength(1);
    expect(parseOptions([], known).findings).toHaveLength(1);
  });
});

describe('the brand', () => {
  it('reads tokens and the contexts, and trusts none of it', () => {
    const read = readBrand(brandOf());
    expect(read.tokens).toHaveLength(9);
    expect([...read.contextNames]).toEqual(['dark']);
    expect(() => readBrandRaw(null)).toThrow(/not a blazon brand/);
    expect(readBrand({ tokens: [3, { path: 4 }, { path: 'a' }], contexts: [{ context: 'dark' }, 7] }).tokens.map((t) => t.path)).toEqual(['a']);
  });
});

describe('the plan', () => {
  it('writes aliases by their resolved value under their own names, in path order', () => {
    const { colors, dimensions } = plan();
    expect(colors.map((c) => [c.path, c.android, c.swift, c.kotlin])).toEqual([
      ['color.brand.primary', 'color_brand_primary', 'brandPrimary', 'brandPrimary'],
      ['color.overlay', 'color_overlay', 'overlay', 'overlay'],
      ['color.surface.background', 'color_surface_background', 'surfaceBackground', 'surfaceBackground'],
      ['text.primary', 'text_primary', 'textPrimary', 'textPrimary'],
    ]);
    expect(colors[2]!.light).toEqual({ red: 242, green: 240, blue: 235, alpha: 255 });
    expect(dimensions.map((d) => [d.android, d.swift, d.dp])).toEqual([
      ['size_line', 'sizeLine', 24],
      ['space_4', 'space4', 4],
    ]);
  });

  it('skips every other type with one finding that names the types and counts', () => {
    const { findings } = plan();
    const skipped = findings.filter((f) => f.code === `${NAME}/tokens-skipped`);
    expect(skipped).toHaveLength(1);
    expect(skipped[0]!.severity).toBe('info');
    expect(skipped[0]!.message).toContain('number (2)');
    expect(skipped[0]!.message).toContain('shadow (1)');
  });

  it('takes the one context named dark, and keeps the tokens that differ in it', () => {
    const p = plan();
    expect(p.dark).toBe('dark');
    expect(p.colors.filter((c) => c.dark).map((c) => [c.path, c.dark])).toEqual([
      ['color.surface.background', { red: 30, green: 31, blue: 33, alpha: 255 }],
      ['text.primary', { red: 242, green: 240, blue: 235, alpha: 255 }],
    ]);
    expect(p.findings.filter((f) => f.code.includes('dark'))).toEqual([]);
  });

  it('writes light only, and no finding, for a brand with no dark context', () => {
    const p = plan(brandOf({ modifiers: [], contexts: [] }));
    expect(p.dark).toBeUndefined();
    expect(p.colors.some((c) => c.dark)).toBe(false);
    expect(p.findings.map((f) => f.code)).toEqual([`${NAME}/tokens-skipped`]);
  });

  it('ignores a context that is not dark, unless the option names it', () => {
    const other = brandOf({ contexts: [{ modifier: 'theme', context: 'night', selector: '', tokens: [color('text.primary', '#FFFFFF')] }] });
    expect(plan(other).dark).toBeUndefined();
    const p = plan(other, { dark: 'night' });
    expect(p.dark).toBe('night');
    expect(p.colors.find((c) => c.path === 'text.primary')!.dark).toEqual({ red: 255, green: 255, blue: 255, alpha: 255 });
  });

  it('says so when two modifiers each have a dark context, and writes light only', () => {
    const two = brandOf({
      contexts: [
        { modifier: 'theme', context: 'dark', selector: '', tokens: [color('text.primary', '#FFFFFF')] },
        { modifier: 'contrast', context: 'dark', selector: '', tokens: [color('text.primary', '#000000')] },
      ],
    });
    const p = plan(two);
    expect(p.dark).toBeUndefined();
    expect(p.findings.map((f) => f.code)).toContain(`${NAME}/dark-ambiguous`);
  });

  it('says when the dark context changes no color, when it has a color the light set lacks, and when it changes a dimension', () => {
    const same = plan(brandOf({ contexts: [{ modifier: 'theme', context: 'dark', selector: '', tokens: [color('text.primary', '#1E1F21')] }] }));
    expect(same.findings.map((f) => f.code)).toContain(`${NAME}/dark-empty`);
    const extra = plan(brandOf({ contexts: [{ modifier: 'theme', context: 'dark', selector: '', tokens: [color('color.new', '#000000'), dim('space.4', 8), color('text.primary', '#FFFFFF')] }] }));
    expect(extra.findings.filter((f) => f.code.includes('dark')).map((f) => f.code)).toEqual([`${NAME}/dark-unmatched`, `${NAME}/dark-dimensions-ignored`]);
    expect(extra.dimensions.find((d) => d.path === 'space.4')!.dp).toBe(4);
  });

  it('reports a color that cannot be read, once, and one outside sRGB, and still writes the rest', () => {
    const odd = brandOf({ contexts: [], tokens: [color('color.a', 'var(--a)'), color('color.b', 'oklch(0.7 0.3 150)'), color('color.c', '#000'), dim('space.x', 2, 'em')] });
    const p = plan(odd);
    expect(p.colors.map((c) => c.path)).toEqual(['color.b', 'color.c']);
    expect(p.findings.map((f) => [f.code, f.path])).toEqual([
      [`${NAME}/color-unreadable`, 'color.a'],
      [`${NAME}/color-out-of-gamut`, 'color.b'],
      [`${NAME}/dimension-unreadable`, 'space.x'],
    ]);
    expect(p.findings.every((f) => f.severity === 'warning')).toBe(true);
  });

  it('says when a name collided or was a reserved word', () => {
    const p = plan(brandOf({ tokens: [color('color.brand.primary', '#000'), color('color.brandPrimary', '#111'), dim('default', 1)] }));
    const collisions = p.findings.filter((f) => f.code === `${NAME}/name-collision`);
    expect(collisions.map((f) => f.path)).toEqual(['color.brandPrimary', 'color.brandPrimary', 'color.brandPrimary']);
    expect(collisions.map((f) => /Android|Swift|Kotlin/.exec(f.message)![0])).toEqual(['Android', 'Swift', 'Kotlin']);
    expect(p.colors.map((c) => c.swift)).toEqual(['brandPrimary', 'brandPrimary2']);
    expect(p.findings.filter((f) => f.code === `${NAME}/name-reserved`).map((f) => f.path)).toEqual(['default', 'default']);
  });

  it('says there is nothing to write for a brand with no color or dimension', () => {
    expect(plan(brandOf({ tokens: [], contexts: [] })).findings.map((f) => f.code)).toEqual([`${NAME}/no-tokens`]);
  });
});

describe('border tokens', () => {
  // A border is a DTCG composite; brand.json has its colour already resolved to a hex string. Only the width is written, as a dimension
  const border = (p: string, width: unknown, style: unknown = 'solid') => ({
    path: p,
    type: 'border',
    value: '2px solid #1E1F21',
    resolvedValue: { color: '#1E1F21', ...(width !== undefined && { width }), style },
  });
  const withBorders = (...borders: object[]) => brandOf({ tokens: [...(brandOf().tokens as object[]), ...borders] });
  const px = (n: number, unit = 'px') => ({ value: n, unit });
  const filesOf = (p: ReturnType<typeof plan>) => Object.fromEntries([...androidFiles(p), ...iosFiles(p), ...composeFiles(p)]);

  it('writes the width as a dimension named <path>.width, in dp, and leaves the colour out', () => {
    const p = plan(withBorders(border('border.rule', px(2)), border('border.hairline', px(1)), border('border.big', px(0.5, 'rem'))));
    const got = Object.fromEntries(p.dimensions.map((d) => [d.path, d]));
    expect(got['border.rule.width']).toMatchObject({ dp: 2, android: 'border_rule_width', swift: 'borderRuleWidth', kotlin: 'borderRuleWidth' });
    expect(got['border.hairline.width']!.dp).toBe(1);
    expect(got['border.big.width']!.dp).toBe(8);
    expect(p.colors.map((c) => c.path)).not.toContain('border.rule');
    expect(p.findings.filter((f) => f.code === `${NAME}/tokens-skipped`)[0]!.message).not.toContain('border (');
  });

  it('is written to every output, under the prefix', () => {
    const p = plan(withBorders(border('border.rule', px(2))), { prefix: 'Acme' });
    expect(androidFiles(p).get('android/values/dimens.xml')).toContain('<dimen name="acme_border_rule_width">2dp</dimen>');
    expect(iosFiles(p).get('ios/AcmeTokens.swift')).toContain('public static let borderRuleWidth: CGFloat = 2');
    expect(composeFiles(p).get('compose/Dimens.kt')).toContain('val borderRuleWidth: Dp = 2.dp');
  });

  it('matches include and exclude by the border token path, not .width', () => {
    const b = withBorders(border('border.rule', px(2)), border('border.hairline', px(1)));
    expect(plan(b, { include: ['border.rule'] }).dimensions.map((d) => d.path)).toEqual(['border.rule.width']);
    expect(plan(b, { exclude: ['border'] }).dimensions.map((d) => d.path)).toEqual(['size.line', 'space.4']);
    expect(plan(b, { include: ['border.rule.width'] }).findings.map((f) => f.code)).not.toContain(`${NAME}/border-style-dropped`);
    expect(plan(b, { include: ['border.rule.width'] }).dimensions.map((d) => d.path)).toEqual([]);
  });

  it('says once per token which style was not carried, and still writes the width', () => {
    const p = plan(withBorders(border('border.rule', px(2)), border('border.dash', px(1), 'dashed'), border('border.dot', px(1), 'dotted')));
    const dropped = p.findings.filter((f) => f.code === `${NAME}/border-style-dropped`);
    expect(dropped.map((f) => f.path)).toEqual(['border.dash', 'border.dot']);
    expect(dropped.every((f) => f.severity === 'info')).toBe(true);
    expect(dropped[0]!.message).toContain('dashed');
    expect(p.dimensions.map((d) => d.path)).toContain('border.dash.width');
  });

  it('warns about a width it cannot read and skips the token', () => {
    const p = plan(withBorders(border('border.none', undefined), border('border.nan', 'thick'), border('border.em', px(1, 'em')), border('border.rule', px(2))));
    const bad = p.findings.filter((f) => f.code === `${NAME}/dimension-unreadable`);
    expect(bad.map((f) => f.path)).toEqual(['border.em', 'border.nan', 'border.none']);
    expect(bad.every((f) => f.severity === 'warning' && f.message.includes(f.path))).toBe(true);
    expect(p.dimensions.map((d) => d.path)).toEqual(['border.rule.width', 'size.line', 'space.4']);
  });

  it('does not crash on a border whose value is not a composite', () => {
    const odd = [
      { path: 'border.str', type: 'border', value: '3px', resolvedValue: '3px' },
      { path: 'border.dim', type: 'border', value: '4px', resolvedValue: px(4) },
      { path: 'border.null', type: 'border', value: null, resolvedValue: null },
      { path: 'border.list', type: 'border', value: [], resolvedValue: [] },
    ];
    const p = plan(withBorders(...odd));
    expect(p.dimensions.filter((d) => d.path.startsWith('border.')).map((d) => [d.path, d.dp])).toEqual([
      ['border.dim.width', 4],
      ['border.str.width', 3],
    ]);
  });

  it('counts a border the dark context gives another width with the changed dimensions', () => {
    const b = withBorders(border('border.rule', px(2)));
    (b.contexts as { tokens: object[] }[])[0]!.tokens.push(border('border.rule', px(3)));
    expect(plan(b).findings.find((f) => f.code === `${NAME}/dark-dimensions-ignored`)!.message).toContain('1 dimension token');
  });

  it('leaves every output byte-identical for a brand with no border token', () => {
    const base = filesOf(plan(brandOf()));
    expect(filesOf(plan(withBorders(border('border.rule', px(2))), { exclude: ['border'] }))).toEqual(base);
    expect(filesOf(plan(withBorders(border('border.rule', px(2)))))['android/values/dimens.xml']).toContain('<dimen name="border_rule_width">2dp</dimen>');
  });
});

describe('the Android files', () => {
  const files = androidFiles(plan());

  it('writes colors.xml with #RRGGBB, or #AARRGGBB when there is alpha', () => {
    expect([...files.keys()]).toEqual(['android/values/colors.xml', 'android/values-night/colors.xml', 'android/values/dimens.xml']);
    expect(files.get('android/values/colors.xml')).toBe(`<?xml version="1.0" encoding="utf-8"?>
<!-- Written by blazon.platform-tokens from brand.json. Do not edit: build again instead. -->
<resources>
    <color name="color_brand_primary">#FF5A1F</color>
    <color name="color_overlay">#80000000</color>
    <color name="color_surface_background">#F2F0EB</color>
    <color name="text_primary">#1E1F21</color>
</resources>
`);
  });

  it('writes values-night/colors.xml with only the colors the dark context changes', () => {
    const night = files.get('android/values-night/colors.xml')!;
    expect(night).toContain('<color name="color_surface_background">#1E1F21</color>');
    expect(night).toContain('<color name="text_primary">#F2F0EB</color>');
    expect(night).not.toContain('color_brand_primary');
  });

  it('writes dimens.xml in dp, and says how px and rem map', () => {
    const dimens = files.get('android/values/dimens.xml')!;
    expect(dimens).toContain('px tokens are dp 1:1; rem tokens are 16 dp to the rem');
    expect(dimens).toContain('<dimen name="size_line">24dp</dimen>');
    expect(dimens).toContain('<dimen name="space_4">4dp</dimen>');
  });

  it('writes no night file and no dimens.xml when there is nothing for them', () => {
    const light = androidFiles(plan(brandOf({ contexts: [], tokens: [color('color.a', '#000')] })));
    expect([...light.keys()]).toEqual(['android/values/colors.xml']);
  });

  it('puts the prefix on every name', () => {
    expect(androidFiles(plan(brandOf(), { prefix: 'acme' })).get('android/values/colors.xml')).toContain('<color name="acme_color_brand_primary">');
  });
});

describe('the iOS files', () => {
  const files = iosFiles(plan());
  const swift = files.get('ios/BlazonTokens.swift')!;

  it('writes the catalog with a colorset for each color, light and dark', () => {
    expect([...files.keys()]).toEqual([
      'ios/Colors.xcassets/Contents.json',
      'ios/Colors.xcassets/brandPrimary.colorset/Contents.json',
      'ios/Colors.xcassets/overlay.colorset/Contents.json',
      'ios/Colors.xcassets/surfaceBackground.colorset/Contents.json',
      'ios/Colors.xcassets/textPrimary.colorset/Contents.json',
      'ios/BlazonTokens.swift',
    ]);
    expect(JSON.parse(files.get('ios/Colors.xcassets/Contents.json')!)).toEqual({ info: { author: 'blazon', version: 1 } });
    const light = JSON.parse(files.get('ios/Colors.xcassets/brandPrimary.colorset/Contents.json')!);
    expect(light.colors).toEqual([{ idiom: 'universal', color: { 'color-space': 'srgb', components: { red: '0xFF', green: '0x5A', blue: '0x1F', alpha: '1.000' } } }]);
    const dark = JSON.parse(files.get('ios/Colors.xcassets/surfaceBackground.colorset/Contents.json')!);
    expect(dark.colors).toHaveLength(2);
    expect(dark.colors[1]).toEqual({
      idiom: 'universal',
      appearances: [{ appearance: 'luminosity', value: 'dark' }],
      color: { 'color-space': 'srgb', components: { red: '0x1E', green: '0x1F', blue: '0x21', alpha: '1.000' } },
    });
    expect(JSON.parse(files.get('ios/Colors.xcassets/overlay.colorset/Contents.json')!).colors[0].color.components.alpha).toBe('0.502');
  });

  it('writes enums of SwiftUI Colors and CGFloat dimensions', () => {
    expect(swift).toContain('public enum BlazonColors {');
    expect(swift).toContain('public static let brandPrimary = Color(.sRGB, red: 0xFF / 255, green: 0x5A / 255, blue: 0x1F / 255, opacity: 1)');
    expect(swift).toContain('public static let overlay = Color(.sRGB, red: 0x00 / 255, green: 0x00 / 255, blue: 0x00 / 255, opacity: 0x80 / 255)');
    expect(swift).toContain('public enum BlazonDimensions {');
    expect(swift).toContain('public static let space4: CGFloat = 4');
    expect(swift).toContain('public static let sizeLine: CGFloat = 24');
  });

  it('writes a color that differs in dark through the dynamic helper it defines', () => {
    expect(swift).toContain('public static let surfaceBackground = Color(blazonLight: BlazonRGBA(red: 0xF2 / 255, green: 0xF0 / 255, blue: 0xEB / 255, alpha: 1), dark: BlazonRGBA(red: 0x1E / 255, green: 0x1F / 255, blue: 0x21 / 255, alpha: 1))');
    expect(swift).toContain('fileprivate init(blazonLight light: BlazonRGBA, dark: BlazonRGBA)');
    expect(swift).toContain('#if canImport(UIKit)');
  });

  it('leaves the helper out when no color has a dark value', () => {
    const light = iosFiles(plan(brandOf({ contexts: [] }))).get('ios/BlazonTokens.swift')!;
    expect(light).not.toContain('BlazonRGBA');
    expect(light).not.toContain('UIKit');
  });

  it('names the enums and the Swift file after the prefix, and the colorsets too', () => {
    const prefixed = iosFiles(plan(brandOf(), { prefix: 'Acme' }));
    expect([...prefixed.keys()]).toEqual([
      'ios/Colors.xcassets/Contents.json',
      'ios/Colors.xcassets/acmeBrandPrimary.colorset/Contents.json',
      'ios/Colors.xcassets/acmeOverlay.colorset/Contents.json',
      'ios/Colors.xcassets/acmeSurfaceBackground.colorset/Contents.json',
      'ios/Colors.xcassets/acmeTextPrimary.colorset/Contents.json',
      'ios/AcmeTokens.swift',
    ]);
    const named = prefixed.get('ios/AcmeTokens.swift')!;
    expect(named).toContain('public enum AcmeColors {');
    expect(named).toContain('public enum AcmeDimensions {');
    expect(named).toContain('public static let brandPrimary =');
    expect(iosFiles(plan(brandOf(), { prefix: 'acme' })).has('ios/AcmeTokens.swift')).toBe(true);
  });

  it('with no prefix writes the names it always wrote', () => {
    expect(iosFiles(plan(brandOf(), { prefix: '' }))).toEqual(files);
  });
});

describe('the Compose files', () => {
  const files = composeFiles(plan());

  it('writes BlazonColors with 0xAARRGGBB and BlazonDarkColors with every color, dark where the dark context sets one', () => {
    expect([...files.keys()]).toEqual(['compose/Colors.kt', 'compose/Dimens.kt']);
    expect(files.get('compose/Colors.kt')).toBe(`// Written by blazon.platform-tokens from brand.json. Do not edit: build again instead.
package blazon.tokens

import androidx.compose.ui.graphics.Color

object BlazonColors {
    val brandPrimary = Color(0xFFFF5A1F)
    val overlay = Color(0x80000000)
    val surfaceBackground = Color(0xFFF2F0EB)
    val textPrimary = Color(0xFF1E1F21)
}

/** Every color for the dark appearance: the dark context's value where it sets one, else the value in BlazonColors. Swap the whole object. */
object BlazonDarkColors {
    val brandPrimary = Color(0xFFFF5A1F)
    val overlay = Color(0x80000000)
    val surfaceBackground = Color(0xFF1E1F21)
    val textPrimary = Color(0xFFF2F0EB)
}
`);
  });

  it('writes Dimens.kt in Dp', () => {
    expect(files.get('compose/Dimens.kt')).toBe(`// Written by blazon.platform-tokens from brand.json. Do not edit: build again instead.
package blazon.tokens

import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

// px tokens are dp 1:1; rem tokens are 16 dp to the rem.
object BlazonDimens {
    val sizeLine: Dp = 24.dp
    val space4: Dp = 4.dp
}
`);
  });

  it('has no BlazonDarkColors without a dark context', () => {
    expect(composeFiles(plan(brandOf({ contexts: [] }))).get('compose/Colors.kt')).not.toContain('BlazonDarkColors');
  });
});

describe('include and exclude', () => {
  const tree = (over: object) =>
    brandOf({
      tokens: [
        color('color.brand.primary', '#FF5A1F'),
        color('color.surface.background', '#F2F0EB'),
        dim('breakpoint.md', 768),
        dim('breakpoint.lg', 1024),
        dim('breakpoints.x', 5),
        dim('component.button.website.height', 48),
        dim('component.button.webapp.height', 40),
        dim('space.4', 4),
      ],
      contexts: [{ modifier: 'theme', context: 'dark', selector: '', tokens: [color('color.surface.background', '#1E1F21'), dim('breakpoint.md', 800)] }],
      ...over,
    });
  const paths = (options: object) => {
    const p = plan(tree({}), options);
    return { colors: p.colors.map((c) => c.path), dimensions: p.dimensions.map((d) => d.path), findings: p.findings };
  };
  const parse = (options: object) => parseOptions(options, new Set(['dark']));

  it('keeps everything with neither option', () => {
    expect(paths({}).dimensions).toHaveLength(6);
    expect(paths({}).colors).toHaveLength(2);
    expect(parse({}).options).toEqual({ platforms: ['android', 'ios', 'compose'], prefix: '' });
  });

  it('exclude removes a token, and everything under a group, by whole segments', () => {
    const { dimensions, colors } = paths({ exclude: ['breakpoint', 'component.button.website'] });
    expect(dimensions).toEqual(['breakpoints.x', 'component.button.webapp.height', 'space.4']);
    expect(colors).toHaveLength(2);
  });

  it('a prefix stops at the segment: breakpoint does not match breakpoints.x', () => {
    expect(paths({ exclude: ['breakpoint'] }).dimensions).toContain('breakpoints.x');
    expect(paths({ include: ['breakpoint'] }).dimensions).toEqual(['breakpoint.lg', 'breakpoint.md']);
    expect(paths({ exclude: ['breakpoint.md'] }).dimensions).toContain('breakpoint.lg');
    expect(paths({ exclude: ['space.4'] }).dimensions).not.toContain('space.4');
  });

  it('include keeps only the matching tokens, colours and dimensions alike', () => {
    const { dimensions, colors } = paths({ include: ['color.brand', 'space'] });
    expect(colors).toEqual(['color.brand.primary']);
    expect(dimensions).toEqual(['space.4']);
  });

  it('exclude applies after include', () => {
    expect(paths({ include: ['component.button'], exclude: ['component.button.website'] }).dimensions).toEqual(['component.button.webapp.height']);
  });

  it('applies to the dark context too, with no dark-unmatched finding for a token left out', () => {
    const p = paths({ exclude: ['color.surface', 'breakpoint'] });
    expect(p.colors).toEqual(['color.brand.primary']);
    expect(p.findings.map((f) => f.code)).toEqual([`${NAME}/dark-empty`]);
  });

  it('says in an info finding which entry matched no token, so a typo shows', () => {
    const { findings } = paths({ include: ['spaec', 'space'], exclude: ['breakpoin'] });
    const unmatched = findings.filter((f) => f.code === `${NAME}/filter-unmatched`);
    expect(unmatched.map((f) => [f.severity, f.path])).toEqual([
      ['info', 'options.include'],
      ['info', 'options.exclude'],
    ]);
    expect(unmatched[0]!.message).toContain('"spaec"');
    expect(unmatched[1]!.message).toContain('"breakpoin"');
    expect(findings.some((f) => f.code === `${NAME}/option-invalid`)).toBe(false);
  });

  it('writes the filtered tokens to every output', () => {
    const p = plan(tree({}), { exclude: ['breakpoint', 'breakpoints', 'component'] });
    expect(androidFiles(p).get('android/values/dimens.xml')).not.toContain('breakpoint');
    expect(composeFiles(p).get('compose/Dimens.kt')).not.toContain('breakpoint');
    expect(iosFiles(p).get('ios/BlazonTokens.swift')).not.toContain('breakpoint');
  });

  it('validates: lists of non-empty dot paths, a stated maximum', () => {
    const bad: object[] = [
      { include: 'breakpoint' },
      { include: [] },
      { exclude: [] },
      { exclude: [3] },
      { exclude: [''] },
      { exclude: ['a..b'] },
      { exclude: ['a.'] },
      { include: ['.a'] },
      { exclude: ['a.*'] },
      { exclude: ['{a.b}'] },
      { exclude: ['a b'] },
      { include: ['$type'] },
      { exclude: Array.from({ length: 101 }, (_, i) => `t${i}`) },
    ];
    for (const options of bad) {
      const { findings, options: parsed } = parse(options);
      expect(findings.map((f) => f.code), JSON.stringify(options).slice(0, 40)).toEqual([`${NAME}/option-invalid`]);
      expect(parsed.include).toBeUndefined();
      expect(parsed.exclude).toBeUndefined();
    }
    expect(parse({ exclude: Array.from({ length: 100 }, (_, i) => `t${i}`) }).findings).toEqual([]);
    expect(parse({ include: ['color.brand-primary', 'size.2xl', 'a_b'] }).findings).toEqual([]);
  });
});

describe('the entry', () => {
  const site = tempDir('blazon-platform-tokens-site-');
  fs.writeFileSync(path.join(site, 'index.html'), '<!doctype html>');

  function run(options: object, brand: object = brandOf(), withSite = true) {
    const out = tempDir('blazon-platform-tokens-out-');
    const input = JSON.stringify({ v: 2, type: 'build', ...(withSite && { site_dir: site }), out_dir: out, brand, options });
    const ran = spawnSync(process.execPath, ['--import', TSX, ENTRY], { input, encoding: 'utf-8', env: { PATH: '/usr/bin:/bin', HOME: os.homedir() } });
    const files: Record<string, string> = {};
    const walk = (dir: string) => {
      for (const item of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
        if (item.isDirectory()) walk(path.join(dir, item.name));
        else files[path.relative(out, path.join(dir, item.name))] = fs.readFileSync(path.join(dir, item.name), 'utf-8');
      }
    };
    walk(out);
    return { status: ran.status, answer: ran.status === 0 ? JSON.parse(ran.stdout) : ran.stdout, files };
  }

  it('needs no site_dir: it writes the same files without one, as blazon tokens asks', () => {
    const without = run({}, brandOf(), false);
    expect(without.status).toBe(0);
    expect(without.files).toEqual(run({}).files);
    expect(Object.keys(without.files).length).toBeGreaterThan(0);
  });

  it('refuses a build request of version 1', () => {
    const out = tempDir('blazon-platform-tokens-out-');
    const ran = spawnSync(process.execPath, ['--import', TSX, ENTRY], { input: JSON.stringify({ v: 1, type: 'build', out_dir: out, brand: brandOf(), options: {} }), encoding: 'utf-8', env: { PATH: '/usr/bin:/bin', HOME: os.homedir() } });
    expect(ran.status).toBe(2);
    expect(ran.stdout.split('\n')[0]).toBe('the request is version 1; this plugin speaks version 2');
  });

  it('writes the three platforms and a README.txt that says where each goes', () => {
    const { status, answer, files } = run({});
    expect(status).toBe(0);
    expect(answer.findings.map((f: { code: string }) => f.code)).toEqual([`${NAME}/tokens-skipped`]);
    expect(Object.keys(files)).toEqual([
      'README.txt',
      'android/values/colors.xml',
      'android/values/dimens.xml',
      'android/values-night/colors.xml',
      'compose/Colors.kt',
      'compose/Dimens.kt',
      'ios/BlazonTokens.swift',
      'ios/Colors.xcassets/Contents.json',
      'ios/Colors.xcassets/brandPrimary.colorset/Contents.json',
      'ios/Colors.xcassets/overlay.colorset/Contents.json',
      'ios/Colors.xcassets/surfaceBackground.colorset/Contents.json',
      'ios/Colors.xcassets/textPrimary.colorset/Contents.json',
    ]);
    expect(files['README.txt']).toMatch(/^android\/ .*src\/main\/res/m);
    expect(files['README.txt']).toMatch(/^ios\/ /m);
    expect(files['README.txt']).toMatch(/^compose\/ /m);
  });

  it('writes the same bytes for the same brand', () => {
    expect(run({}).files).toEqual(run({}).files);
  });

  it('with a prefix names the Swift file and colorsets, and says so in README.txt', () => {
    const { files } = run({ prefix: 'Acme' });
    expect(Object.keys(files)).toContain('ios/AcmeTokens.swift');
    expect(Object.keys(files)).toContain('ios/Colors.xcassets/acmeBrandPrimary.colorset/Contents.json');
    expect(Object.keys(files)).not.toContain('ios/BlazonTokens.swift');
    expect(files['README.txt']).toContain('add AcmeTokens.swift and Colors.xcassets');
    expect(files['compose/Colors.kt']).toContain('package blazon.tokens');
  });

  it('writes only the platforms asked for', () => {
    const { files } = run({ platforms: ['ios'] });
    expect(Object.keys(files).every((file) => file === 'README.txt' || file.startsWith('ios/'))).toBe(true);
    expect(files['README.txt']).not.toContain('android/');
  });

  it('answers a wrong option with a finding and exit 0, and writes the rest', () => {
    const { status, answer, files } = run({ platforms: ['web'] });
    expect(status).toBe(0);
    expect(answer.findings.map((f: { code: string }) => f.code)).toContain(`${NAME}/option-invalid`);
    expect(Object.keys(files)).toContain('android/values/colors.xml');
  });
});

// The `context` option: a named context (modifier=name) is the main set of the files, as `blazon get --context` reads it. The fixture is Acme's
// brand with a `surface` modifier (web is the default, app changes the nav height and the brand color, and leaves a token out) next to the theme.
describe('the context option', () => {
  const surfaceBrand = () =>
    brandOf({
      tokens: [
        color('color.brand.primary', '#FF5A1F'),
        color('color.surface.background', '#F2F0EB'),
        color('text.primary', '#1E1F21'),
        dim('layout.nav', 96),
        dim('layout.sidebar', 240),
        dim('space.4', 4),
      ],
      modifiers: [
        { name: 'theme', default: 'light', contexts: ['light', 'dark'] },
        { name: 'surface', default: 'web', contexts: ['web', 'app'] },
      ],
      contexts: [
        { modifier: 'theme', context: 'dark', selector: '', tokens: [color('color.surface.background', '#1E1F21'), color('text.primary', '#F2F0EB')] },
        {
          modifier: 'surface',
          context: 'app',
          selector: '',
          tokens: [dim('layout.nav', 123), color('color.brand.primary', '#E04A10')],
          removed: ['layout.sidebar'],
        },
      ],
    });
  const files = (options: object, brand: object = surfaceBrand()) => {
    const read = readBrand(brand);
    const { options: parsed } = parseOptions(options, read.contextNames);
    const made = planTokens(read, parsed);
    return { plan: made, android: androidFiles(made), compose: composeFiles(made), ios: iosFiles(made) };
  };

  it('writes the named context as the main files', () => {
    const { android, compose } = files({ context: 'surface=app' });
    expect(android.get('android/values/dimens.xml')).toContain('<dimen name="layout_nav">123dp</dimen>');
    expect(android.get('android/values/dimens.xml')).not.toContain('96dp');
    expect(android.get('android/values/colors.xml')).toContain('#E04A10');
    expect(compose.get('compose/Dimens.kt')).toContain('123.dp');
  });

  it('leaves out a token the context removes', () => {
    expect(files({}).android.get('android/values/dimens.xml')).toContain('layout_sidebar');
    expect(files({ context: 'surface=app' }).android.get('android/values/dimens.xml')).not.toContain('layout_sidebar');
  });

  it('writes the same bytes as before without the option, and for the default context', () => {
    const none = files({});
    expect(none.android.get('android/values/dimens.xml')).toContain('96dp');
    const web = files({ context: 'surface=web' });
    for (const platform of ['android', 'compose', 'ios'] as const) expect([...web[platform]]).toEqual([...none[platform]]);
  });

  it('keeps the dark overlay on the named context', () => {
    const { plan: made, android } = files({ context: 'surface=app' });
    expect(made.dark).toBe('dark');
    expect(android.get('android/values-night/colors.xml')).toContain('#1E1F21');
    // brand.primary is not changed by dark, so night falls back to the app color
    expect(android.get('android/values-night/colors.xml')).not.toContain('brand_primary');
  });

  it('refuses a context the brand does not have, naming the pairs', () => {
    expect(() => files({ context: 'surface=kiosk' })).toThrow(/no context "surface=kiosk".*"theme=light", "theme=dark", "surface=web", "surface=app"/);
    expect(() => files({ context: 'channel=app' })).toThrow(/no context "channel=app".*"surface=app"/);
    expect(() => files({ context: 'surface' })).toThrow(/modifier=name/);
    expect(() => files({ context: 3 })).toThrow(/modifier=name/);
  });

  it('refuses a context of the same modifier as the dark context', () => {
    expect(() => files({ context: 'theme=dark' })).toThrow(/theme.*dark/);
    expect(() => files({ context: 'theme=light' })).toThrow(/theme/);
    expect(files({ context: 'theme=light', dark: 'app' }).plan.dark).toBe('app');
  });

  it('through the entry: exit 2 with the reason and nothing written for a wrong context, the app values for a right one', () => {
    const out = tempDir('blazon-platform-tokens-ctx-');
    const ask = (options: object) =>
      spawnSync(process.execPath, ['--import', TSX, ENTRY], { input: JSON.stringify({ v: 2, type: 'build', out_dir: out, brand: surfaceBrand(), options }), encoding: 'utf-8', env: { PATH: '/usr/bin:/bin', HOME: os.homedir() } });
    const bad = ask({ context: 'surface=kiosk' });
    expect(bad.status).toBe(2);
    expect(bad.stdout.split('\n')[0]).toMatch(/no context "surface=kiosk"/);
    expect(fs.readdirSync(out)).toEqual([]);
    expect(ask({ context: 'surface=app' }).status).toBe(0);
    expect(fs.readFileSync(path.join(out, 'android/values/dimens.xml'), 'utf-8')).toContain('123dp');
  });
});

// Typography: typography, fontFamily and fontWeight tokens as text styles for Android views, Compose and SwiftUI. Fixture: Acme's type scale.
describe('typography', () => {
  const family = (p: string, names: string[]) => ({ path: p, type: 'fontFamily', value: names.join(', '), resolvedValue: names });
  const weight = (p: string, value: number | string) => ({ path: p, type: 'fontWeight', value, resolvedValue: value });
  const text = (p: string, resolvedValue: object) => ({ path: p, type: 'typography', value: '', resolvedValue });
  const px = (value: number) => ({ value, unit: 'px' });
  const DISPLAY = ['Acme Display', 'Arial Narrow', 'sans-serif'];
  const BODY = ['Acme Sans', 'system-ui', 'sans-serif'];

  const typeBrand = (extra: object[] = [], over: object = {}) =>
    brandOf({
      tokens: [
        color('color.brand.primary', '#FF5A1F'),
        family('font.family.display', DISPLAY),
        family('font.family.body', BODY),
        weight('font.weight.regular', 400),
        weight('font.weight.bold', 'bold'),
        text('type.display', { fontFamily: DISPLAY, fontSize: px(96), fontWeight: 800, letterSpacing: { value: -0.01, unit: 'em' }, lineHeight: 0.917 }),
        text('type.body', { fontFamily: BODY, fontSize: { value: 1, unit: 'rem' }, fontWeight: 400, letterSpacing: px(0.5), lineHeight: 1.5 }),
        text('type.code', { fontFamily: ['Acme Mono', 'monospace'], fontSize: px(14) }),
        ...extra,
      ],
      contexts: [],
      ...over,
    });
  const made = (brand: object = typeBrand(), options: object = {}) => {
    const read = readBrand(brand);
    const { options: parsed } = parseOptions(options, read.contextNames);
    const p = planTokens(read, parsed);
    return { plan: p, android: androidFiles(p), compose: composeFiles(p), ios: iosFiles(p) };
  };

  it('plans a text style in sp, with the line height as the multiplier times the size', () => {
    const { plan: p } = made();
    const display = p.types.find((t) => t.path === 'type.display')!;
    expect(display).toMatchObject({ size: 96, weight: 800, lineHeight: 88.032, spacing: { em: -0.01 }, android: 'type_display', swift: 'typeDisplay', kotlin: 'typeDisplay' });
    const body = p.types.find((t) => t.path === 'type.body')!;
    expect(body).toMatchObject({ size: 16, lineHeight: 24, spacing: { px: 0.5 } });
    expect(p.findings.map((f) => f.code)).not.toContain(`${NAME}/tokens-skipped`);
  });

  it('maps a weight to the nearest hundred, from a number or a name', () => {
    const { plan: p } = made(typeBrand([weight('font.weight.odd', 450), weight('font.weight.max', 1000)]));
    expect(p.weights.map((w) => [w.path, w.weight])).toEqual([
      ['font.weight.bold', 700],
      ['font.weight.max', 900],
      ['font.weight.odd', 500],
      ['font.weight.regular', 400],
    ]);
  });

  it('names a family by its first non-generic name and reuses a fontFamily token for it', () => {
    const { plan: p } = made();
    expect(p.families.map((f) => [f.path, f.name, f.generic])).toEqual([
      ['font.family.body', 'Acme Sans', 'system-ui'],
      ['font.family.display', 'Acme Display', 'sans-serif'],
      ['type.code.fontFamily', 'Acme Mono', 'monospace'],
    ]);
    expect(p.types.find((t) => t.path === 'type.code')!.family!.path).toBe('type.code.fontFamily');
    expect(p.types.find((t) => t.path === 'type.display')!.family!.path).toBe('font.family.display');
  });

  it('writes Android styles in sp, with the weight, the spacing in em and the line height in sp', () => {
    const xml = made().android.get('android/values/typography.xml')!;
    expect(xml).toContain('<string name="font_family_display">Acme Display</string>');
    expect(xml).toContain('<integer name="font_weight_bold">700</integer>');
    expect(xml).toContain('<style name="type_display">');
    expect(xml).toContain('<item name="android:textSize">96sp</item>');
    expect(xml).toContain('<item name="android:lineHeight">88.032sp</item>');
    expect(xml).toContain('<item name="android:textFontWeight">800</item>');
    expect(xml).toContain('<item name="android:letterSpacing">-0.01</item>');
    // 0.5 px on a 16 sp text is 0.03125 em, written to four places
    expect(xml).toContain('<item name="android:letterSpacing">0.0313</item>');
    expect(xml).not.toContain('dp');
  });

  it('writes Compose TextStyles with sp, em, FontWeight and a FontFamily the app fills', () => {
    const kt = made().compose.get('compose/Typography.kt')!;
    expect(kt).toContain('const val fontFamilyDisplay = "Acme Display"');
    expect(kt).toContain('var fontFamilyDisplay: FontFamily = FontFamily.SansSerif');
    expect(kt).toContain('var typeCodeFontFamily: FontFamily = FontFamily.Monospace');
    expect(kt).toContain('val fontWeightBold = FontWeight.W700');
    expect(kt).toContain('object BlazonTypography {');
    expect(kt).toContain('val typeDisplay: TextStyle get() = TextStyle(');
    expect(kt).toContain('fontFamily = BlazonFonts.fontFamilyDisplay,');
    expect(kt).toContain('fontSize = 96.sp,');
    expect(kt).toContain('fontWeight = FontWeight.W800,');
    expect(kt).toContain('letterSpacing = (-0.01).em,');
    expect(kt).toContain('lineHeight = 88.032.sp,');
    expect(kt).toContain('letterSpacing = 0.5.sp,');
    expect(kt).toContain('import androidx.compose.ui.unit.em');
  });

  it('writes SwiftUI styles: a font, a size, kerning in points and the line height', () => {
    const swift = made().ios.get('ios/BlazonTokens.swift')!;
    expect(swift).toContain('public struct BlazonTextStyle {');
    expect(swift).toContain('public static let fontFamilyDisplay = "Acme Display"');
    expect(swift).toContain('public static let fontWeightBold: Font.Weight = .bold');
    expect(swift).toContain('public static let typeDisplay = BlazonTextStyle(font: Font.custom(BlazonFontNames.fontFamilyDisplay, size: 96).weight(.heavy), size: 96, kerning: -0.96, lineHeight: 88.032)');
    expect(swift).toContain('size: 16, kerning: 0.5, lineHeight: 24)');
    expect(swift).toContain('public static let typeCode = BlazonTextStyle(font: Font.custom(BlazonFontNames.typeCodeFontFamily, size: 14), size: 14, kerning: 0, lineHeight: nil)');
    expect(swift).toContain('public func blazonTextStyle(_ style: BlazonTextStyle) -> Text');
  });

  it('uses the system design for a family that is only a generic name', () => {
    const swift = made(typeBrand([text('type.sys', { fontFamily: ['monospace'], fontSize: px(12), fontWeight: 600 })])).ios.get('ios/BlazonTokens.swift')!;
    expect(swift).toContain('Font.system(size: 12, weight: .semibold, design: .monospaced)');
  });

  it('leaves a token that cannot be converted out, with a warning, and writes the rest', () => {
    const { plan: p, compose } = made(
      typeBrand([
        text('type.nosize', { fontWeight: 400 }),
        text('type.alias', { fontSize: '{font.size.missing}' }),
        text('type.unit', { fontSize: px(12), letterSpacing: { value: 1, unit: 'cm' } }),
        text('type.weight', { fontSize: px(12), fontWeight: 'wobbly' }),
        { path: 'type.notobject', type: 'typography', value: '', resolvedValue: '12px Inter' },
      ]),
    );
    const bad = p.findings.filter((f) => f.code === `${NAME}/typography-unreadable`);
    expect(bad.map((f) => f.path)).toEqual(['type.alias', 'type.nosize', 'type.notobject', 'type.unit', 'type.weight']);
    expect(bad.every((f) => f.severity === 'warning')).toBe(true);
    expect(bad[0]!.message).toContain('font.size.missing');
    expect(p.types.map((t) => t.path)).toEqual(['type.body', 'type.code', 'type.display']);
    expect(compose.get('compose/Typography.kt')).toContain('typeDisplay');
  });

  it('applies include, exclude and the prefix to typography tokens', () => {
    const { plan: p, compose, android } = made(typeBrand(), { include: ['type'], exclude: ['type.code'], prefix: 'Acme' });
    expect(p.types.map((t) => t.path)).toEqual(['type.body', 'type.display']);
    expect(p.weights).toEqual([]);
    // the fontFamily tokens are not included, so the family is named after the style that uses it
    expect(p.families.map((f) => f.path)).toEqual(['type.body.fontFamily', 'type.display.fontFamily']);
    expect(compose.get('compose/Typography.kt')).toContain('object AcmeTypography {');
    expect(android.get('android/values/typography.xml')).toContain('<style name="acme_type_display">');
  });

  it('writes the typography of a named context', () => {
    const brand = typeBrand([], {
      modifiers: [{ name: 'surface', default: 'web', contexts: ['web', 'app'] }],
      contexts: [{ modifier: 'surface', context: 'app', selector: '', tokens: [text('type.body', { fontFamily: BODY, fontSize: px(18), lineHeight: 1.5 })] }],
    });
    expect(made(brand, { context: 'surface=app' }).plan.types.find((t) => t.path === 'type.body')).toMatchObject({ size: 18, lineHeight: 27 });
    expect(made(brand).plan.types.find((t) => t.path === 'type.body')).toMatchObject({ size: 16 });
  });

  it('writes no typography file for a brand with no typography token, and the same bytes as before', () => {
    const none = made(brandOf({ tokens: [color('color.brand.primary', '#FF5A1F'), dim('space.4', 4)], contexts: [] }));
    expect([...none.android.keys(), ...none.compose.keys(), ...none.ios.keys()].filter((f) => /ypograph/.test(f))).toEqual([]);
    expect(none.ios.get('ios/BlazonTokens.swift')).not.toContain('TextStyle');
    expect(none.compose.get('compose/Colors.kt')).not.toContain('FontFamily');
  });
});

// Motion: gradient, duration and cubicBezier tokens as a gradient drawable, a Brush and a LinearGradient, durations in each platform's unit, and
// easing curves as an interpolator, a CubicBezierEasing and a timingCurve. Fixture: Acme's hero gradient and motion scale.
describe('gradients and motion', () => {
  const stop = (c: string, position: number) => ({ color: c, position });
  const gradient = (p: string, resolvedValue: unknown) => ({ path: p, type: 'gradient', value: 'linear-gradient(...)', resolvedValue });
  const duration = (p: string, resolvedValue: unknown) => ({ path: p, type: 'duration', value: '', resolvedValue });
  const bezier = (p: string, resolvedValue: unknown) => ({ path: p, type: 'cubicBezier', value: '', resolvedValue });

  const motionBrand = (extra: object[] = [], over: object = {}) =>
    brandOf({
      tokens: [
        color('color.brand.primary', '#FF5A1F'),
        gradient('gradient.hero', [stop('#FF5A1F', 0), stop('rgb(0 0 0 / 0.5)', 0.6), stop('#1E1F21', 1)]),
        duration('motion.duration.move', { value: 200, unit: 'ms' }),
        duration('motion.duration.slow', '0.3s'),
        bezier('motion.easing.standard', [0.42, 0, 0.58, 1]),
        ...extra,
      ],
      contexts: [],
      ...over,
    });
  const made = (brand: object = motionBrand(), options: object = {}) => {
    const read = readBrand(brand);
    const { options: parsed } = parseOptions(options, read.contextNames);
    const p = planTokens(read, parsed);
    return { plan: p, android: androidFiles(p), compose: composeFiles(p), ios: iosFiles(p) };
  };

  it('plans stops with alpha, durations in ms and a curve, and no longer skips them', () => {
    const { plan: p } = made();
    expect(p.gradients).toHaveLength(1);
    expect(p.gradients[0]).toMatchObject({ path: 'gradient.hero', android: 'gradient_hero', swift: 'gradientHero', kotlin: 'gradientHero' });
    expect(p.gradients[0]!.stops.map((s) => [s.position, s.color.alpha])).toEqual([
      [0, 255],
      [0.6, 128],
      [1, 255],
    ]);
    expect(p.durations.map((d) => [d.path, d.ms])).toEqual([
      ['motion.duration.move', 200],
      ['motion.duration.slow', 300],
    ]);
    expect(p.easings[0]).toMatchObject({ points: [0.42, 0, 0.58, 1], android: 'motion_easing_standard', swift: 'motionEasingStandard' });
    expect(p.findings.map((f) => f.code)).not.toContain(`${NAME}/tokens-skipped`);
  });

  it('writes Android: a left to right gradient drawable with alpha, durations as integers and a pathInterpolator', () => {
    const { android } = made();
    const drawable = android.get('android/drawable/gradient_hero.xml')!;
    expect(drawable).toContain('<gradient android:type="linear" android:angle="0">');
    expect(drawable).toContain('<item android:offset="0" android:color="#FF5A1F" />');
    expect(drawable).toContain('<item android:offset="0.6" android:color="#80000000" />');
    expect(drawable).toContain('<item android:offset="1" android:color="#1E1F21" />');
    const xml = android.get('android/values/motion.xml')!;
    expect(xml).toContain('<integer name="motion_duration_move">200</integer>');
    expect(xml).toContain('<integer name="motion_duration_slow">300</integer>');
    const curve = android.get('android/interpolator/motion_easing_standard.xml')!;
    expect(curve).toContain('<pathInterpolator xmlns:android="http://schemas.android.com/apk/res/android"');
    expect(curve).toContain('android:controlX1="0.42"');
    expect(curve).toContain('android:controlY2="1" />');
  });

  it('writes Compose: a horizontal Brush with colorStops, Int millis and CubicBezierEasing', () => {
    const { compose } = made();
    const gradients = compose.get('compose/Gradients.kt')!;
    expect(gradients).toContain('object BlazonGradients {');
    expect(gradients).toContain('val gradientHero: Brush = Brush.horizontalGradient(');
    expect(gradients).toContain('colorStops = arrayOf(0f to Color(0xFFFF5A1F), 0.6f to Color(0x80000000), 1f to Color(0xFF1E1F21)),');
    const motion = compose.get('compose/Motion.kt')!;
    expect(motion).toContain('object BlazonMotion {');
    expect(motion).toContain('const val motionDurationMove: Int = 200');
    expect(motion).toContain('const val motionDurationSlow: Int = 300');
    expect(motion).toContain('val motionEasingStandard = CubicBezierEasing(0.42f, 0f, 0.58f, 1f)');
    expect(motion).toContain('import androidx.compose.animation.core.CubicBezierEasing');
  });

  it('writes Swift: a leading to trailing LinearGradient, seconds and a timingCurve', () => {
    const swift = made().ios.get('ios/BlazonTokens.swift')!;
    expect(swift).toContain('public enum BlazonGradients {');
    expect(swift).toContain('public static let gradientHero = LinearGradient(gradient: Gradient(stops: [Gradient.Stop(color: Color(.sRGB, red: 0xFF / 255');
    expect(swift).toContain('location: 0.6)');
    expect(swift).toContain('opacity: 0x80 / 255)');
    expect(swift).toContain('startPoint: .leading, endPoint: .trailing)');
    expect(swift).toContain('public static let motionDurationMove: TimeInterval = 0.2');
    expect(swift).toContain('public static let motionDurationSlow: TimeInterval = 0.3');
    expect(swift).toContain('Animation.timingCurve(c0x, c0y, c1x, c1y, duration: duration)');
    expect(swift).toContain('public static let motionEasingStandard = BlazonEasing(c0x: 0.42, c0y: 0, c1x: 0.58, c1y: 1)');
  });

  it('reads a duration in s as seconds and ms, and refuses another unit or a negative', () => {
    expect(readDuration({ value: 0.25, unit: 's' })).toBe(250);
    expect(readDuration('1.5s')).toBe(1500);
    expect(readDuration('120ms')).toBe(120);
    expect(readDuration({ value: 2, unit: 'min' })).toBeUndefined();
    expect(readDuration('calc(1s + 2s)')).toBeUndefined();
    expect(readDuration({ value: -1, unit: 'ms' })).toBeUndefined();
  });

  it('leaves a token that cannot be read out, with a warning, and writes the rest', () => {
    const { plan: p, android } = made(
      motionBrand([
        gradient('gradient.one', [stop('#000', 0)]),
        gradient('gradient.notcolor', [stop('var(--x)', 0), stop('#fff', 1)]),
        gradient('gradient.nopos', [stop('#000', 0), { color: '#fff' }]),
        gradient('gradient.notarray', 'linear-gradient(#000, #fff)'),
        duration('motion.duration.bad', { value: 2, unit: 'min' }),
        duration('motion.duration.neg', '-5ms'),
        bezier('motion.easing.css', 'ease-in-out'),
        bezier('motion.easing.three', [0, 0, 1]),
        bezier('motion.easing.x', [1.2, 0, 0.5, 1]),
        bezier('motion.easing.nan', [0, null, 0.5, 1]),
      ]),
    );
    const gradients = p.findings.filter((f) => f.code === `${NAME}/gradient-unreadable`);
    expect(gradients.map((f) => f.path)).toEqual(['gradient.nopos', 'gradient.notarray', 'gradient.notcolor', 'gradient.one']);
    expect(gradients.every((f) => f.severity === 'warning')).toBe(true);
    expect(gradients.find((f) => f.path === 'gradient.nopos')!.message).toContain('stop 2');
    const motion = p.findings.filter((f) => f.code === `${NAME}/motion-unreadable`);
    expect(motion.map((f) => f.path)).toEqual(['motion.duration.bad', 'motion.duration.neg', 'motion.easing.css', 'motion.easing.nan', 'motion.easing.three', 'motion.easing.x']);
    expect(p.gradients.map((g) => g.path)).toEqual(['gradient.hero']);
    expect(p.durations).toHaveLength(2);
    expect(p.easings).toHaveLength(1);
    expect([...android.keys()].filter((f) => f.startsWith('android/drawable/'))).toEqual(['android/drawable/gradient_hero.xml']);
  });

  it('holds a stop position to 0 to 1 and in order, and flags a stop outside sRGB', () => {
    const { plan: p } = made(motionBrand([gradient('gradient.odd', [stop('#000', -1), stop('oklch(0.7 0.4 150)', 0.5), stop('#fff', 0.2), stop('#fff', 3)])]));
    expect(p.gradients.find((g) => g.path === 'gradient.odd')!.stops.map((s) => s.position)).toEqual([0, 0.5, 0.5, 1]);
    expect(p.findings.filter((f) => f.code === `${NAME}/color-out-of-gamut`).map((f) => f.path)).toEqual(['gradient.odd']);
  });

  it('applies include, exclude and the prefix to these tokens', () => {
    const { plan: p, android, compose, ios } = made(motionBrand(), { include: ['gradient', 'motion'], exclude: ['motion.duration.slow'], prefix: 'Acme' });
    expect(p.durations.map((d) => d.path)).toEqual(['motion.duration.move']);
    expect(android.has('android/drawable/acme_gradient_hero.xml')).toBe(true);
    expect(android.has('android/interpolator/acme_motion_easing_standard.xml')).toBe(true);
    expect(android.get('android/values/motion.xml')).toContain('name="acme_motion_duration_move"');
    expect(compose.get('compose/Gradients.kt')).toContain('object AcmeGradients {');
    expect(compose.get('compose/Motion.kt')).toContain('object AcmeMotion {');
    expect(ios.get('ios/AcmeTokens.swift')).toContain('public enum AcmeGradients {');
    expect(ios.get('ios/AcmeTokens.swift')).toContain('public struct AcmeEasing {');
    expect(made(motionBrand(), { include: ['color'] }).plan.gradients).toEqual([]);
  });

  it('writes the gradient and motion of a named context, so a context can change a gradient', () => {
    const brand = motionBrand([], {
      modifiers: [{ name: 'surface', default: 'web', contexts: ['web', 'app'] }],
      contexts: [
        {
          modifier: 'surface',
          context: 'app',
          selector: '',
          tokens: [gradient('gradient.hero', [stop('#112233', 0), stop('#445566', 1)]), duration('motion.duration.move', { value: 0.35, unit: 's' })],
        },
      ],
    });
    const app = made(brand, { context: 'surface=app' });
    expect(app.plan.gradients[0]!.stops).toHaveLength(2);
    expect(app.android.get('android/drawable/gradient_hero.xml')).toContain('#112233');
    expect(app.plan.durations.find((d) => d.path === 'motion.duration.move')!.ms).toBe(350);
    expect(made(brand).plan.gradients[0]!.stops).toHaveLength(3);
    expect(made(brand).android.get('android/drawable/gradient_hero.xml')).not.toContain('#112233');
  });

  it('names a duration and a weight in one Android namespace, so an <integer> never repeats', () => {
    const { plan: p } = made(motionBrand([{ path: 'font.weight.x', type: 'fontWeight', value: 400, resolvedValue: 400 }, duration('font.weight_x', '1s')]));
    const names = [...p.weights, ...p.durations].map((item) => item.android);
    expect(new Set(names).size).toBe(names.length);
  });

  it('leaves what is still skipped in the tokens-skipped finding, and only that', () => {
    const { plan: p } = made(motionBrand([{ path: 'shadow.card', type: 'shadow', value: '0 1px #000', resolvedValue: {} }, { path: 'motion.t', type: 'transition', value: '', resolvedValue: {} }, { path: 'n.one', type: 'number', value: '1', resolvedValue: 1 }]));
    const skipped = p.findings.filter((f) => f.code === `${NAME}/tokens-skipped`);
    expect(skipped).toHaveLength(1);
    expect(skipped[0]!.message).toContain('3 tokens not written');
    expect(skipped[0]!.message).toContain('Skipped types: number (1), shadow (1), transition (1)');
  });

  it('writes none of these files, and the same bytes as before, for a brand with none of these tokens', () => {
    const none = made(brandOf({ tokens: [color('color.brand.primary', '#FF5A1F'), dim('space.4', 4)], contexts: [] }));
    const names = [...none.android.keys(), ...none.compose.keys(), ...none.ios.keys()];
    expect(names.filter((f) => /drawable|interpolator|motion|Motion|Gradients/.test(f))).toEqual([]);
    const swift = none.ios.get('ios/BlazonTokens.swift')!;
    expect(swift).not.toMatch(/Gradient|Easing|Duration|TimeInterval/);
    // the whole Swift file, as written before gradients and motion
    expect(swift).toBe(
      [
        '// Written by blazon.platform-tokens from brand.json. Do not edit: build again instead.',
        'import SwiftUI',
        '',
        'public enum BlazonColors {',
        '    public static let brandPrimary = Color(.sRGB, red: 0xFF / 255, green: 0x5A / 255, blue: 0x1F / 255, opacity: 1)',
        '}',
        '',
        '// px tokens are points 1:1; rem tokens are 16 points to the rem.',
        'public enum BlazonDimensions {',
        '    public static let space4: CGFloat = 4',
        '}',
        '',
      ].join('\n'),
    );
  });

  it('adds the new folders and files to the README.txt line of the platform, and nothing else', () => {
    const run = (tokens: object[]) => {
      const out = tempDir('blazon-platform-tokens-out-');
      const ran = spawnSync(process.execPath, ['--import', TSX, ENTRY], {
        input: JSON.stringify({ v: 2, type: 'build', out_dir: out, brand: { format: 'blazon-brand', version: 2, brand: { title: 'Acme' }, tokens, modifiers: [], contexts: [] }, options: {} }),
        encoding: 'utf-8',
        env: { PATH: '/usr/bin:/bin', HOME: os.homedir() },
      });
      expect(ran.status).toBe(0);
      return fs.readFileSync(path.join(out, 'README.txt'), 'utf-8');
    };
    const plain = run([color('color.brand.primary', '#FF5A1F')]);
    expect(plain).toContain("android/ copy values/ (and values-night/, if there is one) into your module's src/main/res/, beside any file of the same name");
    expect(plain).toContain('compose/ copy Colors.kt and Dimens.kt into');
    const motion = run([color('color.brand.primary', '#FF5A1F'), gradient('gradient.hero', [stop('#000', 0), stop('#fff', 1)]), bezier('motion.e', [0, 0, 1, 1]), duration('motion.d', '1s')]);
    expect(motion).toContain('android/ copy values/ (and values-night/, if there is one), drawable/ and interpolator/ into');
    expect(motion).toContain('compose/ copy Colors.kt, Dimens.kt, Gradients.kt and Motion.kt into');
  });
});

// The README says the Swift file type-checks for macOS 10.15 and iOS 13. This runs the macOS half where swiftc exists, on a brand with colors, a dark
// color, dimensions, a weight and text styles in a named family and a generic one; the machine without swiftc skips it.
const hasSwiftc = spawnSync('swiftc', ['--version'], { encoding: 'utf-8' }).status === 0;
describe.skipIf(!hasSwiftc)('the Swift file', () => {
  const swiftFor = () => {
    const px = (value: number) => ({ value, unit: 'px' });
    const names = ['Acme Display', 'Arial Narrow', 'sans-serif'];
    const brand = brandOf({
      tokens: [
        color('color.brand.primary', '#FF5A1F'),
        dim('space.4', 4),
        { path: 'font.family.display', type: 'fontFamily', value: '', resolvedValue: names },
        { path: 'font.weight.bold', type: 'fontWeight', value: 700, resolvedValue: 700 },
        { path: 'type.display', type: 'typography', value: '', resolvedValue: { fontFamily: names, fontSize: px(96), fontWeight: 800, letterSpacing: { value: -0.01, unit: 'em' }, lineHeight: 0.917 } },
        { path: 'type.code', type: 'typography', value: '', resolvedValue: { fontFamily: ['monospace'], fontSize: px(12), fontWeight: 600, letterSpacing: px(1) } },
        { path: 'type.plain', type: 'typography', value: '', resolvedValue: { fontSize: px(12) } },
        { path: 'gradient.hero', type: 'gradient', value: '', resolvedValue: [{ color: '#FF5A1F', position: 0 }, { color: 'rgb(0 0 0 / 0.5)', position: 0.6 }, { color: '#1E1F21', position: 1 }] },
        { path: 'motion.duration.move', type: 'duration', value: '', resolvedValue: { value: 200, unit: 'ms' } },
        { path: 'motion.easing.standard', type: 'cubicBezier', value: '', resolvedValue: [0.42, 0, 0.58, 1] },
      ],
    });
    const read = readBrand(brand);
    const swift = iosFiles(planTokens(read, parseOptions({}, read.contextNames).options)).get('ios/BlazonTokens.swift')!;
    const file = path.join(tempDir('blazon-platform-tokens-swift-'), 'BlazonTokens.swift');
    fs.writeFileSync(file, swift);
    return file;
  };
  const arch = os.arch() === 'x64' ? 'x86_64' : 'arm64';

  // a newer Xcode drops the macOS 10.15 standard library (the CI runner's does), so the test is skipped where swiftc cannot build for it
  const macTarget = `${arch}-apple-macos10.15`;
  const probe = path.join(tempDir('blazon-platform-tokens-swift-probe-'), 'Probe.swift');
  fs.writeFileSync(probe, 'let probe = 1\n');
  const macOk = spawnSync('swiftc', ['-typecheck', '-target', macTarget, probe], { encoding: 'utf-8' }).status === 0;
  it.skipIf(!macOk)('type-checks for macOS 10.15 with text styles, gradients and motion', () => {
    const ran = spawnSync('swiftc', ['-typecheck', '-target', macTarget, swiftFor()], { encoding: 'utf-8' });
    expect(ran.stderr).toBe('');
    expect(ran.status).toBe(0);
  });

  // iOS 13 needs the iOS simulator SDK, which a machine with only the command line tools lacks; the test is skipped there
  const sdk = spawnSync('xcrun', ['--sdk', 'iphonesimulator', '--show-sdk-path'], { encoding: 'utf-8' });
  it.skipIf(sdk.status !== 0)('type-checks for iOS 13', () => {
    const ran = spawnSync('swiftc', ['-typecheck', '-sdk', sdk.stdout.trim(), '-target', `${arch}-apple-ios13.0-simulator`, swiftFor()], { encoding: 'utf-8' });
    expect(ran.stderr).toBe('');
    expect(ran.status).toBe(0);
  });
});
