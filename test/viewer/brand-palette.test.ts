// @vitest-environment jsdom
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, afterEach } from 'vitest';
import { brandPalette } from '../../src/core/palette';
import { contrastBetween } from '../../src/viewer/lib/theme/color';
import { applyTheme } from '../../src/viewer/lib/theme/theme';
import { isDarkBackground, isDarkPage, logoForPage, pageLogo } from '../../src/viewer/lib/brand';
import type { BlazonData, LogoSet } from '../../src/types/index.js';

// The book has to read for any brand: a yellow one, a navy dark one, a one-color black one, a dark-first one, and a theme block with holes.

const ratio = (fg: string | undefined, bg: string | undefined) => contrastBetween(fg!, bg!)!;
const data = (theme: Record<string, string>, logo?: LogoSet) => ({ theme, logo, fonts: [], title: 'Acme', tokens: {} }) as unknown as BlazonData;
const sheet = () => document.querySelector('style[data-blazon-palette]')?.textContent ?? '';
const ink = (fill: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg"><rect fill="${fill}"/></svg>`)}`;

afterEach(() => {
  document.head.innerHTML = '';
  document.documentElement.removeAttribute('style');
  document.documentElement.removeAttribute('data-dark-first');
});

describe('text on the accent', () => {
  it('falls back to the best ink when the brand names none that reads, and keeps one that does', () => {
    expect(brandPalette({ accent: '#FFD400', accentText: '#FFFFFF' }).roles.accentText).toBe('#000');
    expect(brandPalette({ accent: '#FFD400' }).roles.accentText).toBe('#000');
    expect(brandPalette({ accent: '#10204A', accentText: '#F5E9C8' }).roles.accentText).toBe('#F5E9C8');
  });

  it('is not left on the root as the brand wrote it when it does not read', () => {
    applyTheme(data({ accent: '#FFD400', accentText: '#FFFFFF' }));
    expect(document.documentElement.style.getPropertyValue('--blazon-accent-text')).toBe('');
    expect(sheet()).toContain('--blazon-accent-text: #000;');
  });
});

describe('the accent for marks: the bar, the rule, the ring', () => {
  it('reaches 3:1 on the light page for a yellow brand', () => {
    const { accentUi } = brandPalette({ background: '#FFFFFF', text: '#111111', accent: '#FFD400' });
    expect(ratio(accentUi.light, '#FFFFFF')).toBeGreaterThanOrEqual(3);
  });

  it('keeps a one-color black brand visible on the dark page', () => {
    const { accentUi } = brandPalette({ background: '#FFFFFF', text: '#000000', accent: '#000000' });
    expect(accentUi.light).toBeUndefined();
    expect(ratio(accentUi.dark, '#000000')).toBeGreaterThanOrEqual(3);
  });

  it('is judged on the dark theme of a brand that has one', () => {
    const { accentUi } = brandPalette({ background: '#0B1B3A', text: '#FFFFFF', accent: '#14306B' }, true);
    expect(ratio(accentUi.dark, '#0B1B3A')).toBeGreaterThanOrEqual(3);
  });
});

describe('a theme block with holes', () => {
  it('never puts black text or a light default on a dark page', () => {
    const { roles } = brandPalette({ background: '#0B1B3A' });
    expect(roles.text).toBe('#fff');
    expect(ratio(roles.muted, roles.background)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(roles.text, roles.canvas)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(roles.border, roles.background)).toBeLessThan(3);
    expect(ratio(roles.inverseText, roles.inverse)).toBeGreaterThanOrEqual(4.5);
  });

  it('gives a page behind a light text color', () => {
    expect(brandPalette({ text: '#F5F5F5' }).roles.background).toBe('#000');
  });

  it('replaces a canvas and a muted that stayed light under a dark theme', () => {
    const { roles } = brandPalette({ background: '#101010', text: '#FAFAFA', canvas: '#F2F2F2', muted: '#333333' }, true);
    expect(ratio(roles.text, roles.canvas)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(roles.muted, roles.background)).toBeGreaterThanOrEqual(4.5);
  });

  it('fills nothing for a brand that maps no page color', () => {
    expect(brandPalette({}).roles).toEqual({});
  });
});

describe('a dark-first brand', () => {
  it('is marked, so dark mode is painted from its own roles and not inverted to light', () => {
    applyTheme(data({ background: '#0E0E10', text: '#F4F4F4', inverse: '#FFFFFF', inverseText: '#000000' }));
    expect(document.documentElement.hasAttribute('data-dark-first')).toBe(true);
    applyTheme(data({ background: '#FFFFFF', text: '#000000' }));
    expect(document.documentElement.hasAttribute('data-dark-first')).toBe(false);
  });

  it('takes the onDark logo in both modes', () => {
    const brand = data({ background: '#0E0E10', inverse: '#FFFFFF', inverseText: '#000000' }, { onLight: 'light.svg', onDark: 'dark.svg' });
    expect(logoForPage(brand, 'light')).toBe('dark.svg');
    expect(logoForPage(brand, 'dark')).toBe('dark.svg');
  });

  it('is dark when only its text color says so', () => {
    expect(isDarkPage(data({ text: '#FFFFFF' }), 'light')).toBe(true);
  });
});

describe('a logo with one variant', () => {
  const light = { background: '#FFFFFF', text: '#000000' };

  it('stays in the other mode, on a plate of the ground it was drawn for', () => {
    const brand = data(light, { onLight: ink('#000000') });
    expect(pageLogo(brand, 'light')).toEqual({ src: ink('#000000'), plate: undefined });
    expect(pageLogo(brand, 'dark')).toEqual({ src: ink('#000000'), plate: 'light' });
  });

  it('takes no plate where its own colors are seen', () => {
    expect(pageLogo(data(light, { onLight: ink('#FF5A1F') }), 'dark').plate).toBeUndefined();
  });

  it('takes a plate on a dark-first page that hides it, when the file cannot be read for its colors', () => {
    expect(pageLogo(data({ background: '#0E0E10' }, { onLight: 'logo.png' }), 'light').plate).toBe('light');
  });

  it('leaves a brand with both variants as it was', () => {
    expect(pageLogo(data(light, { onLight: 'light.svg', onDark: 'dark.svg' }), 'dark')).toEqual({ src: 'dark.svg' });
  });
});

describe('the ground of the accent', () => {
  it('is judged by the accent itself when the named text does not read on it', () => {
    expect(isDarkBackground('#FFD400', '#FFFFFF')).toBe(false);
  });
});

describe('the stylesheet', () => {
  const css = fs.readFileSync(path.resolve(process.cwd(), 'src/viewer/index.css'), 'utf8');

  it("paints a brand's dark theme, and a dark-first brand, with the brand's canvas, muted and border", () => {
    const block = css.match(/\.dark\[data-mode-themed\],\s*\.dark\[data-dark-first\] \{([^}]*)\}/)![1]!;
    for (const [dark, role] of [
      ['bg', 'bg'],
      ['fg', 'text'],
      ['canvas', 'canvas'],
      ['muted', 'muted'],
      ['border', 'border'],
    ]) {
      expect(block).toContain(`--dark-${dark}: var(--blazon-${role});`);
    }
  });

  it('keeps an extreme radius off the containers', () => {
    expect(css).toContain('--radius: min(var(--blazon-radius, 0.625rem), 1rem);');
  });
});
