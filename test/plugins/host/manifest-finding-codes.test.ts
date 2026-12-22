import { describe, it, expect } from 'vitest';
import { decodeManifest } from '../../../src/plugins/wire/manifest.js';
import { BLAZON_CORE_PROFILE } from '../../../src/plugins/wire/profile.js';

// RFC 0005 section 3.8, `finding_codes`: optional help text. It never decides whether a manifest loads.

const decode = (finding_codes?: unknown) => decodeManifest(JSON.stringify({ v: 2, roles: ['check'], ...(finding_codes !== undefined && { finding_codes }) }), BLAZON_CORE_PROFILE);

describe('the finding_codes of a manifest', () => {
  it('are read, with the fix only where there is one', () => {
    const list = [
      { code: 'heading-font', summary: 'A heading is not set in the brand font', fix: 'Set type.heading to the brand font' },
      { code: 'no-headings', summary: 'The brand has no heading', extra: 'ignored' },
    ];
    expect(decode(list).findingCodes).toEqual([list[0], { code: 'no-headings', summary: 'The brand has no heading' }]);
  });

  it('are absent from a manifest without them', () => {
    expect(decode()).not.toHaveProperty('findingCodes');
  });

  it.each([['a string'], [7], [{ code: 'a' }], [null]])('load as a manifest without them when the field is %j', (value) => {
    expect(decode(value)).not.toHaveProperty('findingCodes');
  });

  it('leave out each entry that is not right and keep the rest, the first of two for one code', () => {
    const codes = decode([
      'heading-font',
      null,
      { summary: 'no code' },
      { code: 'No Such', summary: 'a code is lowercase letters, digits and hyphens' },
      { code: 'acme.a/heading-font', summary: 'the code is written without the plugin name' },
      { code: 'no-summary' },
      { code: 'empty', summary: '  ' },
      { code: 'escape', summary: 'clears the screen \u001b[2J' },
      { code: 'long', summary: 'x'.repeat(301) },
      { code: 'kept', summary: 'first', fix: 'bad \u0007 fix' },
      { code: 'kept', summary: 'second' },
    ]).findingCodes;
    expect(codes).toEqual([{ code: 'kept', summary: 'first' }]);
  });
});
