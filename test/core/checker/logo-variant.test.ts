// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { logoSurfaceFindings } from '../../../src/core/checker/logo-surfaces.js';
import { logoVariantFor } from '../../../src/core/logo/judge.js';
import { isDarkPage, logoForPage } from '../../../src/viewer/lib/brand';
import type { BlazonData, LogoSet } from '../../../src/types/index.js';

// One rule picks the logo variant for the background of a context: the book draws it and `blazon check` judges it.

const both: LogoSet = { onLight: 'data:light', onDark: 'data:dark' };
const lightOnly: LogoSet = { onLight: 'data:light' };
const page = (theme: BlazonData['theme'], logo: LogoSet): BlazonData =>
  ({ theme, logo, tokens: { modifiers: [{ name: 'surface', contexts: ['app', 'landing'], default: 'app' }] } }) as unknown as BlazonData;

describe('logoVariantFor', () => {
  it('is onLight on a light background and onDark on a dark one', () => {
    expect(logoVariantFor({ background: '#ffffff' })).toBe('onLight');
    expect(logoVariantFor({ background: '#1a1a1a' })).toBe('onDark');
  });
  it('trusts the text paired with the background over its own color', () => {
    expect(logoVariantFor({ background: '#808080', text: '#ffffff' })).toBe('onDark');
    expect(logoVariantFor({ background: '#808080', text: '#000000' })).toBe('onLight');
  });
  it('is onLight when the brand maps no background', () => {
    expect(logoVariantFor({})).toBe('onLight');
  });
});

describe('the book and the check agree', () => {
  const themes: BlazonData['theme'][] = [{ background: '#ffffff' }, { background: '#1a1a1a' }, { background: '#808080', text: '#fff' }, { background: '#f4f4f0', text: '#111' }];
  it.each(themes.map((theme) => [JSON.stringify(theme), theme] as const))('draws the variant the check judges for %s', (_name, theme) => {
    const variant = logoVariantFor(theme);
    expect(logoForPage(page(theme, both), 'light')).toBe(both[variant]);
    expect(isDarkPage(page(theme, both), 'light')).toBe(variant === 'onDark');
  });

  it('judges the variant the book draws on a dark background: the dark-ink logo is not measured there', () => {
    const ink = (fill: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg"><rect fill="${fill}"/></svg>`)}`;
    // onLight draws the background's own color; the book shows onDark on it, so there is nothing to say
    expect(logoSurfaceFindings({ onLight: ink('#1a1a1a'), onDark: ink('#ffffff') }, { background: '#1a1a1a' }, {}, [])).toEqual([]);
    expect(logoSurfaceFindings({ onLight: ink('#ffffff'), onDark: ink('#1a1a1a') }, { background: '#1a1a1a' }, {}, [])).toHaveLength(1);
  });
});

describe('logo-variant-missing', () => {
  it('warns when the variant a dark background asks for is not configured, naming the one the book falls back to', () => {
    const found = logoSurfaceFindings(lightOnly, { background: '#1a1a1a' }, {}, []);
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ code: 'logo-variant-missing', severity: 'warning', path: 'logo.onDark' });
    expect(found[0]!.message).toMatch(/background[^]*#1a1a1a[^]*logo\.onDark[^]*logo\.onLight/);
  });
  it('is silent when the brand has both variants and every background is light', () => {
    expect(logoSurfaceFindings(both, { background: '#ffffff' }, {}, [])).toEqual([]);
  });
  it('is silent for a light background on a brand with one variant', () => {
    expect(logoSurfaceFindings(lightOnly, { background: '#ffffff' }, {}, [])).toEqual([]);
  });
  it('is silent for the inverse and the accent, which the book draws in the default theme without a second logo', () => {
    expect(logoSurfaceFindings(lightOnly, { background: '#ffffff', inverse: '#111111', accent: '#222222' }, {}, [])).toEqual([]);
  });
  it('is silent where the brand forbids the logo on that background', () => {
    const token = { path: 'color.paper', blazon: { logo: { deny: ['onDark'], reason: 'none made' } } } as never;
    expect(logoSurfaceFindings(lightOnly, { background: '#1a1a1a' }, { background: 'color.paper' }, [token])).toEqual([]);
  });
});
