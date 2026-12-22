// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { injectBlazonData } from '../../src/server/data-script.js';
import { applyTheme } from '../../src/viewer/lib/theme/theme';
import { effectiveData, withMode } from '../../src/viewer/lib/theme/contexts';
import { THEME_VARS } from '../../src/core/theme-variables';
import type { BlazonData, BrandTheme } from '../../src/types/index.js';

const VIEWER_HTML = '<!DOCTYPE html><html><head><link rel="icon" href="data:," /><link rel="stylesheet" href="./assets/index.css" /></head><body></body></html>';

const THEME: Required<BrandTheme> = {
  background: '#fafafa',
  canvas: '#eeeeee',
  text: '#111111',
  muted: '#555555',
  border: '#cccccc',
  accent: '#ff5a1f',
  accentText: '#ffffff',
  inverse: '#121212',
  inverseText: '#f2f0eb',
  fontDisplay: "'Big Shoulders Display', sans-serif",
  fontBody: '"IBM Plex Sans", sans-serif',
  fontMono: 'ui-monospace, monospace',
  radius: '2px',
  buttonRadius: '999px',
  accentGradient: 'linear-gradient(90deg, #ff5a1f, rgb(255, 0, 0))',
  displayWeight: '800',
  bodyWeight: '400',
  displayTracking: '-0.01em',
  labelTracking: '0.08em',
  captionSize: '12px',
  sectionGap: '3rem',
  motionDuration: '120ms',
  motionEasing: 'cubic-bezier(0.2, 0, 0, 1)',
};

function brand(overrides: Partial<BlazonData> = {}): BlazonData {
  return {
    title: 'Acme',
    fonts: [],
    findings: [],
    theme: THEME,
    tokens: { items: [], groupMeta: [] },
    assets: { logos: [], icons: [], custom: {}, all: [] },
    ...overrides,
  } as unknown as BlazonData;
}

/** A brand whose dark theme changes the page and its text. */
function themedBrand(): BlazonData {
  return brand({
    themeTokens: { background: 'surface', text: 'ink' },
    tokens: {
      items: [
        { path: 'surface', value: THEME.background },
        { path: 'ink', value: THEME.text },
      ],
      groupMeta: [],
      modifiers: [{ name: 'theme', default: 'light', contexts: ['light', 'dark'] }],
      contexts: [
        {
          modifier: 'theme',
          context: 'dark',
          tokens: [
            { path: 'surface', value: '#0b0b0b' },
            { path: 'ink', value: '#efefef' },
          ],
        },
      ],
    },
  } as unknown as Partial<BlazonData>);
}

const docOf = (data: BlazonData) => new DOMParser().parseFromString(injectBlazonData(VIEWER_HTML, data), 'text/html');

const iconsOf = (doc: Document) => [...doc.querySelectorAll('link[rel="icon"]')].map((link) => link.getAttribute('href') ?? '');

const themeColors = (doc: Document) =>
  Object.fromEntries([...doc.querySelectorAll('meta[name="theme-color"]')].map((meta) => [meta.getAttribute('media'), meta.getAttribute('content')]));

/** Puts the page's head in this document and runs its inline mode script, as a browser does while parsing. */
function load(data: BlazonData): HTMLElement {
  document.head.innerHTML = docOf(data).head.innerHTML;
  new Function(document.querySelector('script[data-blazon-first-paint]')!.textContent!)();
  return document.documentElement;
}

/** Every --blazon-* variable the stylesheets and the root's own style give the root. */
function paintedVariables(root: HTMLElement): Record<string, string> {
  const style = getComputedStyle(root);
  const derived = ['accent-ui', 'link-light', 'link-dark', 'surface-light', 'surface-light-text', 'surface-dark', 'surface-dark-text', 'edge-light'];
  const names = [...Object.values(THEME_VARS), ...derived.map((name) => `--blazon-${name}`)];
  return Object.fromEntries(names.map((name) => [name, style.getPropertyValue(name).trim()]));
}

/** What applyTheme() leaves on the root for a brand: what the first paint has to agree with. */
function viewerVariables(root: HTMLElement, data: BlazonData): Record<string, string> {
  applyTheme(data);
  return paintedVariables(root);
}

afterEach(() => {
  document.head.innerHTML = '';
  document.documentElement.removeAttribute('class');
  document.documentElement.removeAttribute('style');
  document.documentElement.removeAttribute('data-mode-themed');
  document.documentElement.removeAttribute('data-dark-first');
  localStorage.clear();
  vi.unstubAllGlobals();
});

const systemPrefersDark = (dark: boolean) => vi.stubGlobal('matchMedia', () => ({ matches: dark }));

describe('the favicon of a built page', () => {
  const mark = { id: 'logos/mark', url: 'brand-assets/logos/mark.svg', mediaType: 'image/svg+xml', meta: { lockup: 'mark' } };
  const withLogos = (...logos: unknown[]) => brand({ assets: { logos, icons: [], custom: {}, all: logos } } as unknown as Partial<BlazonData>);

  it("is the brand's logo mark, in place of the blank one", () => {
    expect(iconsOf(docOf(withLogos(mark)))).toEqual(['brand-assets/logos/mark.svg']);
  });

  it('passes over a mark drawn for a dark background, which a light tab would hide', () => {
    const forDark = { ...mark, id: 'logos/mark-white', url: 'brand-assets/logos/mark-white.svg', meta: { lockup: 'mark', background: 'dark' } };
    expect(iconsOf(docOf(withLogos(forDark, mark)))).toEqual(['brand-assets/logos/mark.svg']);
  });

  it('prefers the mark that is the configured logo', () => {
    const other = { ...mark, id: 'logos/a-mark', url: 'brand-assets/logos/a-mark.svg' };
    const data = withLogos(other, mark);
    expect(iconsOf(docOf({ ...data, logo: { onLight: 'data:,x', onLightAsset: 'logos/mark' } }))).toEqual(['brand-assets/logos/mark.svg']);
  });

  it("is a tile in the accent with the brand's initial when there is no mark", () => {
    const [href] = iconsOf(docOf(brand({ title: '«acme»' })));
    const tile = decodeURIComponent(href!.replace('data:image/svg+xml,', ''));
    expect(tile).toContain('fill="#ff5a1f"');
    expect(tile).toContain('fill="#ffffff"');
    expect(tile).toContain('>A</text>');
  });

  it('keeps a hostile title and accent out of the tile', () => {
    const data = brand({ title: '<script>', theme: { accent: '"/><script>alert(1)</script>' } });
    const [href] = iconsOf(docOf(data));
    const tile = decodeURIComponent(href!.replace('data:image/svg+xml,', ''));
    expect(tile).not.toContain('<script');
    expect(tile).toContain('>S</text>');
  });
});

describe('the theme-color of a built page', () => {
  it("is the page's ground in light and the inverse in dark", () => {
    expect(themeColors(docOf(brand()))).toEqual({ '(prefers-color-scheme: light)': '#fafafa', '(prefers-color-scheme: dark)': '#121212' });
  });

  it("is the dark theme's ground where the brand has a dark theme", () => {
    expect(themeColors(docOf(themedBrand()))).toEqual({ '(prefers-color-scheme: light)': '#fafafa', '(prefers-color-scheme: dark)': '#0b0b0b' });
  });

  it('is left out for a ground that is not one color', () => {
    expect(themeColors(docOf(brand({ theme: { background: 'linear-gradient(red, blue)' } })))).toEqual({});
  });
});

describe('the first paint of a built page', () => {
  it('has the variables the viewer sets once it runs', () => {
    systemPrefersDark(false);
    const root = load(brand());
    const painted = paintedVariables(root);
    expect(Object.values(THEME_VARS).filter((name) => painted[name])).toHaveLength(Object.keys(THEME).length);
    expect(painted).toEqual(viewerVariables(root, brand()));
  });

  it.each(['light', 'dark'] as const)('keeps a dark-first brand dark in %s mode, as the viewer does', (mode) => {
    systemPrefersDark(mode === 'dark');
    const data = brand({ theme: { background: '#0e0e10', text: '#f4f4f4', accent: '#14306b' } });
    const root = load(data);
    expect(root.hasAttribute('data-dark-first')).toBe(true);
    expect(paintedVariables(root)).toEqual(viewerVariables(root, data));
  });

  it("comes after the viewer's stylesheet, so the brand wins over its defaults", () => {
    const head = [...docOf(brand()).head.children];
    expect(head.findIndex((el) => el.matches('style[data-blazon-first-paint]'))).toBeGreaterThan(head.findIndex((el) => el.matches('link[rel="stylesheet"]')));
  });

  it.each(['light', 'dark'] as const)('wears the %s theme of a brand that has one, as the viewer does', (mode) => {
    systemPrefersDark(mode === 'dark');
    const data = themedBrand();
    const root = load(data);
    expect(root.hasAttribute('data-mode-themed')).toBe(true);
    expect(paintedVariables(root)).toEqual(viewerVariables(root, effectiveData(data, withMode(data, {}, mode))));
  });

  it.each([
    { stored: null, system: false, isDark: false },
    { stored: null, system: true, isDark: true },
    { stored: 'dark', system: false, isDark: true },
    { stored: 'light', system: true, isDark: false },
  ])('is dark=$isDark for a stored mode of $stored and a system that prefers dark=$system', ({ stored, system, isDark }) => {
    systemPrefersDark(system);
    if (stored) localStorage.setItem('blazon-mode', stored);
    expect(load(brand()).classList.contains('dark')).toBe(isDark);
  });

  it('follows the system when storage is refused', () => {
    systemPrefersDark(true);
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('refused');
      },
      clear: () => undefined,
    });
    expect(load(brand()).classList.contains('dark')).toBe(true);
  });

  it.each(['red;}body{display:none', '</style><script>alert(1)</script>', 'url("', 'rgb(0,0,0', '[', 'red /*', 'red\\'])(
    'leaves out a value that could end its declaration: %s',
    (hostile) => {
      const doc = docOf(brand({ theme: { accent: hostile, text: '#111111' } }));
      const css = doc.querySelector('style[data-blazon-first-paint]')!.textContent!;
      expect(css).not.toContain('--blazon-accent');
      expect(css).toContain('--blazon-text:#111111');
      expect(doc.querySelectorAll('script:not([type="application/json"])')).toHaveLength(1);
    },
  );

  it('is the same for the same brand', () => {
    expect(injectBlazonData(VIEWER_HTML, themedBrand())).toBe(injectBlazonData(VIEWER_HTML, themedBrand()));
  });
});
