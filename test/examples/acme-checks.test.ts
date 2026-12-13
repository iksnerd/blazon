import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeAll } from 'vitest';
import { loadConfig } from '../../src/core/config/index.js';
import { compileBlazonData } from '../../src/core/index.js';
import type { BlazonData } from '../../src/types/index.js';
import { acmeChecksProject } from '../support/acme-checks';

// The tracked Acme fixture (test/fixtures/acme-checks): what the tests on a derived brand check, on a brand that is in the repository.
// test/examples/derived-reference.test.ts holds the same kind of cases for the Slack example, which only a maintainer has.

let root = '';
let data: BlazonData;
beforeAll(async () => {
  root = acmeChecksProject();
  data = await compileBlazonData(await loadConfig(root), root);
});

const token = (p: string) => data.tokens.items.find((t) => t.path === p)!;

describe('the Acme fixture', () => {
  it('has the two findings of the one logo file that still needs review, and no others', () => {
    expect(data.findings.map((f) => `${f.severity} ${f.code} ${f.path}`).sort()).toEqual(['warning page-review-pending 02-logo.md', 'warning review-pending logos/acme-black']);
  });

  it('holds the palette with its print values, and a role that aliases a color', () => {
    expect(['cobalt', 'navy'].map((c) => token(`color.brand.${c}`).value)).toEqual(['#2F5BEA', '#16224D']);
    expect(token('color.brand.navy').blazon.print).toEqual({ cmyk: [100, 92, 38, 36], pms: '2766 C' });
    expect(token('text.primary').aliasOf).toBe('color.neutral.ink');
    expect(token('text.primary').value).toBe('#121826');
  });

  it('keeps the accent color out of text', () => {
    expect(token('color.accent.coral').blazon.usage).toEqual({ deny: ['text'] });
  });

  it('sets a type style in px from the token, with its tracking', () => {
    expect(token('type.h1').value).toBe("700 40px/1.1 'Acme Display', 'Helvetica Neue', Arial, sans-serif");
    expect(token('type.h1').parts).toMatchObject({ fontSize: '40px', letterSpacing: '-0.01em' });
  });

  it('says the brand book cannot load the display family, which is commercial', () => {
    expect(token('font.family.display').blazon.webFont).toBe(false);
    expect(token('font.family.body').blazon.webFont).toBeUndefined();
  });

  it('expects only the four sections it lists, and holds each', () => {
    expect(data.docs.map((d) => d.sections)).toEqual([['intro'], ['logo'], ['color'], ['typography']]);
    expect(data.findings.filter((f) => f.code.startsWith('section-'))).toEqual([]);
  });

  it('uses the small mark below 30px, and the mark it names is a logo of the brand', () => {
    const rule = JSON.parse(fs.readFileSync(path.join(root, 'assets/logos/acme-black.json'), 'utf-8')).replacedBelow;
    expect(rule).toEqual({ width: { value: 30, unit: 'px' }, by: 'logos/acme-mark' });
    expect(data.assets.logos.map((a) => `logos/${a.name}`)).toContain(rule.by);
  });
});
