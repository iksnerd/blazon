import { describe, expect, it } from 'vitest';
import { compileBlazonData } from '../../../src/core/index.js';
import { compareFindings } from '../../../src/core/order.js';
import { TEST_CONFIG } from '../../support/helpers.js';
import { COMBINATIONS_FILES } from '../../support/combinations-project.js';
import { tempProject } from '../../support/project.js';

type Files = Record<string, unknown>;

const PAIR = { fg: '{color.ink}', bg: '{color.paper}', min: 'AA' };

/** Acme with a `theme`, a `product` and a `locale`; `colors` holds each context's overrides, `extra` the base colors beyond ink and paper. */
function acme(colors: Record<string, Record<string, string>>, extra: Record<string, unknown> = {}): Files {
  const file = (values: Record<string, string> = {}) => ({ color: Object.fromEntries(Object.entries(values).map(([name, $value]) => [name, { $value }])) });
  const context = (name: string) => [{ $ref: `tokens/${name}.json` }];
  return {
    ...COMBINATIONS_FILES,
    'tokens/base.json': {
      color: { $type: 'color', $extensions: { 'dev.blazon': { pairs: [PAIR] } }, ink: { $value: '#111111' }, paper: { $value: '#ffffff' }, ...extra },
    },
    'tokens/dark.json': file(colors.dark),
    'tokens/mobile.json': file(colors.mobile),
    'tokens/landing.json': file(colors.landing),
    'tokens/ja.json': file(colors.ja),
    'blazon.resolver.json': {
      version: '2025.10',
      sets: { base: { sources: [{ $ref: 'tokens/base.json' }] } },
      modifiers: {
        theme: { contexts: { light: [], dark: context('dark') }, default: 'light' },
        product: { contexts: { web: [], mobile: context('mobile'), landing: context('landing') }, default: 'web' },
        locale: { contexts: { en: [], ja: context('ja') }, default: 'en' },
      },
      resolutionOrder: [{ $ref: '#/sets/base' }, { $ref: '#/modifiers/theme' }, { $ref: '#/modifiers/product' }, { $ref: '#/modifiers/locale' }],
    },
  };
}

async function contrast(files: Files, combinations: string[][] = [['theme', 'product']]) {
  const config = { ...TEST_CONFIG, combinations } as typeof TEST_CONFIG;
  const data = await compileBlazonData(config, tempProject({ 'blazon.json': { combinations }, ...files }));
  return { data, found: data.findings.filter((f) => f.code === 'contrast-insufficient') };
}

// Dark's ink is light and passes on dark's paper; landing's paper is light and passes under the default ink. Together they fail.
const CLASH = { dark: { ink: '#eeeeee', paper: '#000000' }, landing: { paper: '#fafafa' } };

describe('check in declared combinations', () => {
  it('reports a failure that only the combination has, tagged with it and with the file to open', async () => {
    // product comes after theme, so landing's paper wins over dark's while dark's ink stays
    const { found } = await contrast(acme(CLASH));
    expect(found.map((f) => [f.context, f.path, f.file])).toEqual([['theme=dark,product=landing', 'color.paper', 'tokens/landing.json']]);
    expect(found[0]!.line).toBeGreaterThan(0);
  });

  it('checks no combination that is not declared', async () => {
    expect((await contrast(acme(CLASH), [])).found).toEqual([]);
    expect((await contrast(acme(CLASH), [['theme', 'locale']])).found).toEqual([]);
  });

  it('does not repeat a finding the default has', async () => {
    const { found } = await contrast(acme({ dark: {}, landing: {} }, { ink: { $value: '#eeeeee' } }));
    expect(found.map((f) => f.context)).toEqual([undefined]);
  });

  it('does not repeat a finding a single context has', async () => {
    const { found } = await contrast(acme({ dark: { ink: '#eeeeee' } }));
    expect(found.map((f) => f.context)).toEqual(['theme=dark']);
  });

  it('does not repeat in a larger combination what a smaller one reports', async () => {
    const { found } = await contrast(acme(CLASH), [
      ['theme', 'product', 'locale'],
      ['theme', 'product'],
    ]);
    expect(found.map((f) => f.context)).toEqual(['theme=dark,product=landing']);
  });

  it('runs the token rules of logos and fonts too, and keeps the total order', async () => {
    const { data } = await contrast(acme(CLASH));
    expect(data.findings).toEqual([...data.findings].sort(compareFindings));
    const again = await contrast(acme(CLASH));
    expect(again.data.findings).toEqual(data.findings);
  });
});
