import { describe, it, expect } from 'vitest';
import { isDarkPage, logoForPage } from '../../src/viewer/lib/brand';
import type { BlazonData } from '../../src/types/index.js';

// The logo is picked from the background the reader sees, not from the light/dark switch: a context of another modifier can darken a light theme.

const brand = (background: string | undefined, logo: BlazonData['logo'] = { onLight: 'light.svg', onDark: 'dark.svg' }, modifiers: string[] = []) =>
  ({ theme: { background }, logo, tokens: { modifiers: modifiers.map((name) => ({ name, contexts: ['light', 'dark'], default: 'light' })) } }) as unknown as BlazonData;

describe('logoForPage', () => {
  it('gives onLight on a light background and onDark on a dark one', () => {
    expect(logoForPage(brand('#ffffff'), 'light')).toBe('light.svg');
    expect(logoForPage(brand('#101010'), 'light')).toBe('dark.svg');
  });

  it('gives onDark for a light theme whose chosen context darkens the background', () => {
    expect(logoForPage(brand('#1a1a1a', undefined, ['theme', 'surface']), 'light')).toBe('dark.svg');
  });

  it('gives onLight for a dark theme whose background is light', () => {
    expect(logoForPage(brand('#fafafa', undefined, ['theme']), 'dark')).toBe('light.svg');
  });

  it('follows the mode when the brand maps no background', () => {
    expect(logoForPage(brand(undefined), 'light')).toBe('light.svg');
    expect(logoForPage(brand(undefined), 'dark')).toBe('dark.svg');
  });

  it('follows dark mode without a theme modifier, where the viewer paints its own dark page', () => {
    expect(logoForPage(brand('#ffffff'), 'dark')).toBe('dark.svg');
  });

  it('keeps the mode choice for a brand with one variant', () => {
    const lightOnly = { onLight: 'light.svg' };
    expect(logoForPage(brand('#101010', lightOnly), 'light')).toBe('light.svg');
    expect(logoForPage(brand('#ffffff', lightOnly), 'dark')).toBeUndefined();
  });
});

describe('isDarkPage', () => {
  it("judges the background by the check's rule: white reaching 3:1 on it", () => {
    expect(isDarkPage(brand('#aaaaaa'), 'light')).toBe(false);
    expect(isDarkPage(brand('#808080'), 'light')).toBe(true);
  });
});
