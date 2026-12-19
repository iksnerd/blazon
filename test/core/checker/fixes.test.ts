import { describe, it, expect } from 'vitest';
import { fixFor } from '../../../src/core/checker/fixes.js';

// A finding says what is wrong; its fix says what to do about it, in one sentence an agent can act on without the manual.

describe('fixFor', () => {
  it.each([
    ['token-file-invalid', 'JSON'],
    ['alias-unresolved', 'alias'],
    ['alias-circular', 'loop'],
    ['token-value-invalid', '$type'],
    ['contrast-insufficient', 'colors'],
    ['directive-invalid', 'directive'],
    ['config-invalid', 'blazon.json'],
    ['page-frontmatter-invalid', 'YAML'],
    ['plugin-failed', 'manual'],
  ])('gives %s a one-sentence fix that mentions %s', (code, word) => {
    const fix = fixFor(code)!;
    expect(fix).toContain(word);
    expect(fix.split('\n')).toHaveLength(1);
    expect(fix.endsWith('.')).toBe(true);
  });

  it("tells a plugin-failed reader to approve variables in the entry's env and where to copy the list from", () => {
    const fix = fixFor('plugin-failed')!;
    expect(fix).toContain('`env`');
    expect(fix).toContain('README');
  });

  it('gives nothing for a code with no fix to give', () => {
    expect(fixFor('asset-local-missing')).toBeUndefined();
    expect(fixFor('no-such-code')).toBeUndefined();
  });
});
