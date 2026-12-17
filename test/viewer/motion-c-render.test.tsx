// @vitest-environment jsdom
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { acmeProject } from '../support/acme-reference';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { loadConfig } from '../../src/core/config/index.js';
import { compileBlazonData } from '../../src/core/index.js';
import { injectBlazonData } from '../../src/server/data-script.js';
import type { BlazonData, DocItem } from '../../src/types/index.js';
import { App } from '../../src/viewer/App';

// What the interaction motion needs from the markup: the classes the CSS styles, the attribute that keeps a reduced-motion variant alive, and the
// one active-row bar the shell's view transition names.

let data: BlazonData;
beforeAll(async () => {
  const root = acmeProject();
  data = await compileBlazonData(await loadConfig(root), root);
});
afterEach(() => {
  cleanup();
  document.head.innerHTML = '';
  localStorage.clear();
});

function open(hash: string, brand: BlazonData = data) {
  document.head.innerHTML = new DOMParser().parseFromString(injectBlazonData('<html><head></head><body></body></html>', brand), 'text/html').head.innerHTML;
  window.location.hash = hash;
  return render(<App />);
}

const css = fs.readFileSync(path.resolve(process.cwd(), 'src/viewer/motion-c.css'), 'utf8');

describe('the color page', () => {
  it('enters its tiles as a staggered group, each with its own reduced-motion variant', () => {
    open('#tokens/colors');
    const tiles = [...document.querySelectorAll<HTMLElement>('main button.blazon-swatch')];
    expect(tiles.length).toBeGreaterThan(0);
    for (const tile of tiles) {
      // The card rises with its siblings; the swatch inside keeps the attribute for its reduced-motion sheen and does not rise itself
      const card = tile.closest('[data-slot="card"]')!;
      expect(card.classList.contains('blazon-rise')).toBe(true);
      expect(card.hasAttribute('data-motion-ok')).toBe(true);
      expect(card.parentElement!.classList.contains('blazon-stagger')).toBe(true);
      expect(tile.hasAttribute('data-motion-ok')).toBe(true);
      expect(tile.classList.contains('blazon-rise')).toBe(false);
    }
  });

  it('presses a tile to 0.97', () => {
    open('#tokens/colors');
    const tile = document.querySelector<HTMLElement>('main button.blazon-swatch')!;
    expect(tile.className).toContain('active:scale-[0.97]');
    expect(tile.className).not.toContain('0.985');
  });

  it('writes the pointer place on the tile that was moved over only', () => {
    open('#tokens/colors');
    const [first, second] = [...document.querySelectorAll<HTMLElement>('main button.blazon-swatch')];
    fireEvent.pointerMove(first!, { clientX: 5, clientY: 5 });
    return waitFor(() => {
      expect(first!.style.getPropertyValue('--mx')).not.toBe('');
      expect(second!.style.getPropertyValue('--mx')).toBe('');
    });
  });
});

describe('the sidebar', () => {
  it('draws the active-row bar once, in the active row', () => {
    open('#tokens/colors');
    const bars = [...document.querySelectorAll('[data-nav-bar]')];
    expect(bars).toHaveLength(1);
    expect(bars[0]!.closest('li')!.querySelector('a')!.getAttribute('aria-current')).toBe('page');
  });

  it('opens and closes a group, which keeps its panel for the exit', async () => {
    open('#tokens/colors');
    const trigger = document.querySelector<HTMLElement>('[data-slot="sidebar-content"] [aria-expanded="true"]')!;
    const panel = trigger.parentElement!.querySelector('[data-slot="collapsible-content"]')!;
    expect(panel.hasAttribute('data-motion-ok')).toBe(true);
    fireEvent.click(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    await waitFor(() => expect(trigger.parentElement!.querySelector('[data-slot="collapsible-content"]')).toBeNull());
  });
});

describe('the section index', () => {
  it('has one bar for the column, which the CSS slides', () => {
    const sections = ['One', 'Two', 'Three', 'Four'].map((title) => `<h2>${title}</h2><p>${title} text</p>`).join('');
    const doc: DocItem = { slug: 'guide', filePath: 'docs/guide.md', title: 'Guide', order: 99, meta: {}, sections: [], markdown: '', html: sections };
    open('#doc/guide', { ...data, docs: [...data.docs, doc] });
    expect(screen.getAllByRole('tab').length).toBeGreaterThanOrEqual(4);
    expect(document.querySelectorAll('[data-section-indicator]').length).toBeLessThanOrEqual(1);
    expect(css).toMatch(/\[data-section-indicator\][^{]*\{[^}]*translate 220ms var\(--ease-in-out\)/);
  });
});

describe('the motion css', () => {
  it('gives the swatch a spring lift of 3px and 1.015, and a press of 0.97', () => {
    expect(css).toMatch(/button\.blazon-swatch:hover\s*\{\s*translate: 0 -3px;\s*scale: 1\.015;/);
    expect(css).toMatch(/button\.blazon-swatch:active\s*\{\s*scale: 0\.97;/);
    expect(css).toMatch(/translate 450ms var\(--ease-spring\)/);
  });

  it('keeps the color edge above the sheen by drawing the sheen in ::before', () => {
    expect(css).toContain('button.blazon-swatch::before');
    expect(css).not.toContain('button.blazon-swatch::after');
  });

  it('does not let the entrance hold a translate over the hover lift', () => {
    expect(css).toMatch(/button\.blazon-swatch\.blazon-rise\s*\{\s*animation-fill-mode: backwards;/);
  });

  it('replaces the flash with a 900 ms ring and a spring pop, and a 600 ms fade when reduced', () => {
    expect(css).toContain('blazon-flash-ring 900ms');
    expect(css).toMatch(/\[data-token\]\.blazon-flash\[data-motion-ok\][^}]*blazon-flash-fade 600ms linear/);
  });

  it('stops the panel moving for a keyboard open', () => {
    expect(css).toMatch(/:focus-visible\) > \[data-slot='collapsible-content'\][^{]*\{\s*transition: none;/);
  });
});
