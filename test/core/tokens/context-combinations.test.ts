import { describe, expect, it } from 'vitest';
import { formatCssTokens } from '../../../src/core/tokens/formatters/css.js';
import { compileBlazonData } from '../../../src/core/index.js';
import { inContext } from '../../../src/core/read/index.js';
import { TEST_CONFIG } from '../../support/helpers.js';
import { combinationsProject } from '../../support/combinations-project.js';

const compile = (combinations?: unknown) =>
  compileBlazonData({ ...TEST_CONFIG, ...(combinations !== undefined && { combinations }) } as typeof TEST_CONFIG, combinationsProject({}));

describe('combinations of resolver contexts', () => {
  it('compiles one block per tuple of non-default contexts, selected by both attributes', async () => {
    const data = await compile([['theme', 'product']]);
    expect(data.findings.filter((f) => f.severity === 'error')).toEqual([]);
    expect((data.tokens.combinations ?? []).map((c) => c.selector)).toEqual(['[data-theme="dark"][data-product="mobile"]', '[data-theme="dark"][data-product="landing"]']);
  });

  it('holds only the tokens that differ from what the single blocks give together', async () => {
    const data = await compile([['theme', 'product']]);
    const mobile = data.tokens.combinations!.find((c) => c.selector.endsWith('[data-product="mobile"]'))!;
    // dark and mobile each set colors, but only cta depends on both: it is the dark accent, where the mobile block alone says the light one
    expect(mobile.tokens.map((t) => [t.path, t.value])).toEqual([['color.cta', '#66aaff']]);
    const css = formatCssTokens(data.tokens);
    expect(css).toContain('/* theme: dark + product: mobile */\n[data-theme="dark"][data-product="mobile"] {\n  --color-cta: #66aaff;\n}');
  });

  it('writes the combination blocks after every single-context block', async () => {
    const css = formatCssTokens((await compile([['theme', 'product']])).tokens);
    expect(css.lastIndexOf('/* product: landing */')).toBeLessThan(css.indexOf('/* theme: dark + product: mobile */'));
  });

  it("uses each modifier's own contextSelectors entry", async () => {
    const data = await compileBlazonData(
      { ...TEST_CONFIG, combinations: [['theme', 'product']], contextSelectors: { product: '.is-{context}' } } as typeof TEST_CONFIG,
      combinationsProject({}),
    );
    expect(data.tokens.combinations![0]!.selector).toBe('[data-theme="dark"].is-mobile');
  });

  it('changes nothing for a brand that declares none', async () => {
    const data = await compile();
    expect(data.tokens.combinations).toBeUndefined();
    expect(formatCssTokens(data.tokens)).not.toContain('data-theme="dark"][data-product');
  });

  it('answers a read in the combination, and refuses one that is not declared', async () => {
    const declared = await compile([['theme', 'product']]);
    const refs = [
      { modifier: 'theme', name: 'dark' },
      { modifier: 'product', name: 'mobile' },
    ];
    expect(inContext(declared, refs).tokens.byPath.get('color.cta')?.value).toBe('#66aaff');
    expect(inContext(declared, [{ modifier: 'theme', name: 'light' }, refs[1]!]).tokens.byPath.get('color.cta')?.value).toBe('#0055ff');
    const undeclared = await compile();
    expect(() => inContext(undeclared, refs)).toThrow(/no combination "theme=dark,product=mobile".*declares none/);
  });
});

describe('combinations in blazon.json', () => {
  const errors = async (combinations: unknown) =>
    (await compile(combinations)).findings.filter((f) => f.code === 'config-invalid').map((f) => ({ path: f.path, message: f.message }));

  it.each([
    ['not a list', 'theme', 'combinations must be a list of lists'],
    ['an entry that is not a list', ['theme'], 'combinations[0] must be a list of modifier names'],
    ['a list of one', [['theme']], 'combinations[0] names one modifier; a combination needs at least two'],
    ['an empty list', [[]], 'combinations[0] names no modifier; a combination needs at least two'],
    ['a repeated modifier', [['theme', 'theme']], 'combinations[0] names modifier "theme" twice'],
  ])('refuses %s', async (_name, value, message) => {
    const found = await errors(value);
    expect(found).toHaveLength(1);
    expect(found[0]!.message).toContain(message);
  });

  it('refuses a modifier the resolver does not have, on the entry that names it', async () => {
    const found = await errors([
      ['theme', 'product'],
      ['theme', 'locale'],
    ]);
    expect(found).toEqual([
      { path: 'combinations[1]', message: expect.stringContaining('names "locale", which is not a modifier of the resolver. The modifiers are "theme", "product"') },
    ]);
  });
});
