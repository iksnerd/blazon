// @vitest-environment jsdom
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { loadConfig } from '../../src/core/config/index.js';
import { compileBlazonData } from '../../src/core/index.js';
import type { BlazonData } from '../../src/types/index.js';
import { tempProject } from '../support/project';
import { openViewerAt } from '../support/open-viewer';

// The large logo on Acme's logo pages, and the logo on a cover the single file would not be seen on.

const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="10" viewBox="0 0 40 10"><rect width="40" height="10" fill="#ff6600"/></svg>';

let data: BlazonData;

beforeAll(async () => {
  const root = tempProject({
    'blazon.json': {
      title: 'Acme',
      logo: './assets/logos/acme.svg',
      theme: { background: 'color.paper', text: 'color.ink', accent: 'color.orange', inverse: 'color.ink', inverseText: 'color.paper' },
    },
    'tokens/colors.json': { color: { $type: 'color', ink: { $value: '#111111' }, paper: { $value: '#ffffff', $extensions: { 'dev.blazon': {} } }, orange: { $value: '#ff6600' } } },
    'assets/logos/acme.svg': svg,
    'assets/logos/acme.json': { clearSpace: { value: 5, unit: 'px' } },
    'docs/01-logo.md': '---\ntitle: Logo\nsection: logo\ncover: accent\n---\n\n## Use\n\nText.\n',
  });
  data = await compileBlazonData(await loadConfig(root), root);
});

afterEach(() => {
  cleanup();
  document.head.innerHTML = '';
  localStorage.clear();
});

async function open(hash: string, brand = data) {
  openViewerAt(hash, brand);
  await act(async () => {});
}

const stage = () => document.querySelector<HTMLElement>('[data-logo-stage]')!;

describe('logo stage', () => {
  it.each(['#doc/logo', '#assets/logos'])('is on %s, with copy and download', async (hash) => {
    await open(hash);
    expect(within(stage()).getByRole('button', { name: 'Copy SVG' })).toBeTruthy();
    expect(within(stage()).getByRole('button', { name: 'Download' })).toBeTruthy();
  });

  it('offers only the surfaces the logo is seen on, and switches between them', async () => {
    await open('#doc/logo');
    const surfaces = within(stage()).getAllByRole('button', { name: /^(Background|Canvas|Accent|Inverse)$/ });
    expect(surfaces.map((b) => b.textContent)).not.toContain('Accent');
    fireEvent.click(within(stage()).getByRole('button', { name: 'Inverse' }));
    expect(stage().querySelector('[data-surface]')!.getAttribute('data-surface')).toBe('inverse');
  });

  it('draws the clear space the sidecar states when asked', async () => {
    await open('#doc/logo');
    expect(stage().querySelector('[data-clear-band]')).toBeNull();
    fireEvent.click(within(stage()).getByRole('button', { name: 'Clear space' }));
    expect(stage().querySelector('[data-clear-band]')).toBeTruthy();
  });

  it('is not on another page', async () => {
    await open('#tokens/colors');
    expect(stage()).toBeNull();
  });
});

describe('cover logo', () => {
  it('is set on a plate where the only logo is the cover color', async () => {
    await open('#doc/logo');
    const img = screen.getByRole('main').querySelector('img[data-opener-mark]')!;
    expect(img.className).toContain('bg-white');
  });
});

describe('the active page bar', () => {
  it('sits inside the sidebar panel, which clips what hangs outside it', async () => {
    await open('#doc/logo');
    const bar = document.querySelector('[data-nav-bar]')!;
    expect(bar.className).not.toMatch(/(^|\s)-left-/);
  });
});
