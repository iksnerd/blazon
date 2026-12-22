// @vitest-environment jsdom
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { act, cleanup, screen, within } from '@testing-library/react';
import { loadConfig } from '../../src/core/config/index.js';
import { compileBlazonData } from '../../src/core/index.js';
import type { BlazonData } from '../../src/types/index.js';
import { sheetSpans } from '../../src/viewer/lib/overview';
import { tempProject } from '../support/project';
import { openViewerAt } from '../support/open-viewer';

// Acme's home screen: a contact sheet built from whatever the brand has, with no placeholder for what it lacks.

const mark = (fill: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 10"><rect width="40" height="10" fill="${fill}"/></svg>`;

const COLORS = {
  color: {
    $type: 'color',
    ink: { $value: '#111111' },
    paper: { $value: '#ffffff' },
    orange: { $value: '#ff6600' },
  },
};
const THEME = { background: 'color.paper', text: 'color.ink', accent: 'color.orange' };

async function brand(files: Record<string, unknown>, config: Record<string, unknown> = {}): Promise<BlazonData> {
  const root = tempProject({ 'blazon.json': { title: 'Acme', description: 'Anvils, delivered.', theme: THEME, ...config }, 'tokens/colors.json': COLORS, ...files });
  return compileBlazonData(await loadConfig(root), root);
}

let bare: BlazonData;
let full: BlazonData;

beforeAll(async () => {
  bare = await brand({});
  full = await brand(
    {
      'tokens/motion.json': {
        motion: { easing: { standard: { $type: 'cubicBezier', $value: [0.2, 0, 0, 1] } }, duration: { base: { $type: 'duration', $value: { value: 200, unit: 'ms' } } } },
      },
      'tokens/type.json': { font: { family: { sans: { $type: 'fontFamily', $value: 'Inter' } } } },
      'logo.svg': mark('#111111'),
      'assets/logos/acme.svg': mark('#111111'),
      'assets/icons/anvil.svg': '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/></svg>',
      'docs/01-logo.md': '---\ntitle: Logo\nsection: logo\n---\n\n## Use\n\nText.\n',
      'docs/02-voice.md': '---\ntitle: Voice\nsection: voice\ndescription: Say what happened.\n---\n\n## How\n\nText.\n',
    },
    { logo: './logo.svg', customSections: [{ id: 'voice', title: 'Voice' }] },
  );
});

afterEach(() => {
  cleanup();
  document.head.innerHTML = '';
  localStorage.clear();
});

const tiles = () => [...document.querySelectorAll('[data-tile]')].map((t) => t.getAttribute('data-tile'));
const tileLink = (tile: string) => document.querySelector(`[data-tile="${tile}"] a`)?.getAttribute('href');

async function open(hash: string, data: BlazonData) {
  openViewerAt(hash, data);
  await act(async () => {});
}

describe('overview', () => {
  it('is where the book opens, with every tile linked to its page', async () => {
    await open('', full);
    expect(tiles()).toEqual(['logo', 'name', 'color', 'type', 'icons', 'voice', 'motion', 'downloads']);
    expect(Object.fromEntries(tiles().map((t) => [t!, tileLink(t!)]))).toEqual({
      logo: '#doc/logo',
      name: '#doc/logo',
      color: '#tokens/colors',
      type: '#tokens/typography',
      icons: '#assets/icons',
      voice: '#doc/voice',
      motion: '#tokens/motion',
      downloads: '#assets/logos',
    });
    expect(within(screen.getByRole('main')).getByRole('heading', { level: 1 }).textContent).toBe('Acme');
    expect(screen.getByRole('main').textContent).toContain('Say what happened.');
  });

  it('drops the tile of anything the brand does not have', async () => {
    await open('#overview', bare);
    expect(tiles()).toEqual(['name', 'color']);
    expect(tileLink('name')).toBeUndefined();
  });

  it('is in the sidebar', async () => {
    await open('#tokens/colors', full);
    const nav = screen.getByRole('navigation', { name: 'Brand book' });
    expect(within(nav).getByRole('link', { name: 'Overview' }).getAttribute('href')).toBe('#overview');
  });

  it('is turned off by viewer.overview, and the book opens on the first page', async () => {
    await open('', { ...full, viewer: { ...full.viewer, overview: false } });
    expect(tiles()).toEqual([]);
    expect(screen.queryByRole('link', { name: 'Overview' })).toBeNull();
    expect(within(screen.getByRole('main')).getByRole('heading', { level: 1 }).textContent).toBe('Logo');
  });

  it('puts no logo on a surface logo.deny forbids', async () => {
    const denied = await brand(
      {
        'tokens/colors.json': { color: { ...COLORS.color, orange: { $value: '#ff6600', $extensions: { 'dev.blazon': { logo: { deny: ['onLight'] } } } } } },
        'logo.svg': mark('#111111'),
      },
      { logo: './logo.svg' },
    );
    await open('#overview', denied);
    const surface = document.querySelector('[data-tile="logo"] [data-surface]')!;
    expect(surface.getAttribute('data-surface')).not.toBe('accent');
  });

  it('sizes the color field by the stated proportions, else by the theme roles', async () => {
    const stated = await brand({
      'tokens/colors.json': {
        color: {
          ...COLORS.color,
          $extensions: { 'dev.blazon': { proportion: { Paper: { share: 0.8, tokens: ['{color.paper}'] }, Orange: { share: 0.2, tokens: ['{color.orange}'] } } } },
        },
      },
    });
    await open('#overview', stated);
    const shares = () => [...document.querySelectorAll<HTMLElement>('[data-tile="color"] [data-field]')].map((f) => [f.getAttribute('data-field'), f.style.flexGrow]);
    expect(shares()).toEqual([
      ['Paper', '0.8'],
      ['Orange', '0.2'],
    ]);
    cleanup();
    await open('#overview', bare);
    expect(shares().map(([label]) => label)).toEqual(['Background', 'Accent', 'Text']);
  });
});

describe('sheet templates', () => {
  it('fills every row of twelve columns for one to eight tiles', () => {
    for (let n = 1; n <= 8; n++) {
      const spans = sheetSpans(n);
      expect(spans.flat()).toHaveLength(n);
      for (const row of spans) expect(row.reduce((a, b) => a + b, 0)).toBe(12);
    }
  });
});
