// @vitest-environment jsdom
import path from 'node:path';
import { describe, it, expect, beforeAll, afterEach, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { REPO } from '../support/paths.js';
import { loadConfig } from '../../src/core/config/index.js';
import { compileBlazonData } from '../../src/core/index.js';
import type { Asset, BlazonData } from '../../src/types/index.js';
import { AssetsPage } from '../../src/viewer/pages/assets';
import { AssetFigures } from '../../src/viewer/components/blazon/asset-figures';

// An asset page is a grid of stock cards: a file's facts as badges, one row of actions (a download and a menu of copies), a wide file
// across the row, and a set of icons as square tiles that state what they share once.

const EXAMPLE = path.join(REPO, 'examples/blazon');
let data: BlazonData;
beforeAll(async () => {
  data = await compileBlazonData(await loadConfig(EXAMPLE), EXAMPLE);
});
afterEach(cleanup);

const SVG = '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0h1"/></svg>';
const asset = (name: string, over: Partial<Asset> = {}): Asset => ({
  id: `logos/${name}`,
  name,
  category: 'logos',
  filePath: `logos/${name}.svg`,
  format: 'svg',
  mediaType: 'image/svg+xml',
  url: `brand-assets/logos/${name}.svg`,
  bytes: 3000,
  width: 370,
  height: 80,
  svg: SVG,
  ...over,
});
const page = (assets: Asset[]) => render(<AssetsPage data={data} assets={assets} title="Logos" />);
const cards = () => [...document.querySelectorAll<HTMLElement>('[data-slot="card"]')];

describe('an asset card', () => {
  const logos = [asset('one', { meta: { background: 'dark', description: 'Keep clear of other marks.' } }), asset('two'), asset('three')];

  it('names the file, says what it is in one line, and shows the sidecar rules as badges', () => {
    page(logos);
    const card = cards()[0]!;
    expect(within(card).getByText('one')).toBeTruthy();
    expect(within(card).getByText('SVG, 370 × 80, 3 KB')).toBeTruthy();
    expect([...card.querySelectorAll('[data-slot="badge"][data-asset-rule]')].map((badge) => badge.textContent)).toContain('For dark backgrounds');
  });

  it('keeps the long rule sentence behind a Rules panel', async () => {
    page(logos);
    const card = cards()[0]!;
    expect(within(card).queryByText('Keep clear of other marks.')).toBeNull();
    await userEvent.click(within(card).getByRole('button', { name: 'Rules' }));
    expect(within(card).getByText('Keep clear of other marks.')).toBeTruthy();
    expect(within(cards()[1]!).queryByRole('button', { name: 'Rules' })).toBeNull();
  });

  it('has one row of actions: Download beside a menu that holds the copies', async () => {
    page(logos);
    const group = within(cards()[0]!.querySelector<HTMLElement>('[data-slot="button-group"]')!);
    expect(group.getByRole('button', { name: 'Download' })).toBeTruthy();
    expect(group.queryByRole('button', { name: 'Copy SVG' })).toBeNull();
    await userEvent.click(group.getByRole('button', { name: 'Copy one' }));
    expect((await screen.findAllByRole('menuitem')).map((item) => item.textContent)).toEqual(['Copy SVG', 'Copy JSX']);
  });

  it('copies the sanitized SVG from the menu', async () => {
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    page(logos);
    await userEvent.click(within(cards()[0]!).getByRole('button', { name: 'Copy one' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Copy SVG' }));
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('<path'));
  });
});

describe('one or two files, or a wide one', () => {
  it('spans the row at its own proportions, with a dialog to enlarge it', async () => {
    page([asset('diagram', { width: 720, height: 248 })]);
    const [card] = cards();
    expect(card!.className).toContain('col-span-full');
    const frame = card!.querySelector<HTMLElement>('[data-slot="aspect-ratio"]')!;
    expect(frame.style.getPropertyValue('--ratio')).toBe(String(720 / 248));
    await userEvent.click(within(card!).getByRole('button', { name: 'Enlarge diagram' }));
    expect(screen.getByRole('dialog', { name: 'diagram' })).toBeTruthy();
  });

  it('is not what three ordinary files get', () => {
    page([asset('a'), asset('b'), asset('c')]);
    expect(cards().some((card) => card.className.includes('col-span-full'))).toBe(false);
  });
});

describe('one rule for every card of a group', () => {
  const sheet = asset('sheet', { width: 1200, height: 300 });
  const mixed = [asset('a', { width: 100, height: 100 }), sheet, asset('b', { width: 100, height: 100 }), asset('c', { width: 100, height: 100 })];
  const wide = (card: HTMLElement) => card.className.includes('col-span-full');

  it('puts the ordinary cards first and the wide ones after, so none sits alone beside a wide card', () => {
    page(mixed);
    expect(cards().map((card) => [card.dataset.asset, wide(card)])).toEqual([
      ['logos/a', false],
      ['logos/b', false],
      ['logos/c', false],
      ['logos/sheet', true],
    ]);
  });

  it('gives a single ordinary card the full row too', () => {
    page([asset('a', { width: 100, height: 100 }), asset('sheet2', { width: 1200, height: 300 }), asset('sheet3', { width: 1200, height: 300 })]);
    expect(cards().every(wide)).toBe(true);
  });

  it('keeps Download in the footer of a wide card, as on every other card', () => {
    page(mixed);
    for (const card of cards()) {
      const footer = card.querySelector('[data-slot="card-footer"]')!;
      expect(within(footer as HTMLElement).getByRole('button', { name: 'Download' })).toBeTruthy();
      expect(card.querySelector('[data-slot="card-header"] [data-slot="button-group"]')).toBeNull();
    }
  });

  it('lets a rule chip wrap inside the card, and keeps each file fact on one line', () => {
    page([asset('a', { bytes: 1024, meta: { background: 'dark' } }), asset('b'), asset('c')]);
    const chip = cards()[0]!.querySelector<HTMLElement>('[data-slot="badge"][data-asset-rule]')!;
    expect(chip.className).toContain('whitespace-normal');
    expect(cards()[0]!.querySelector('[data-slot="card-description"]')!.textContent).toBe('SVG, 370\u00a0×\u00a080, 1\u00a0KB');
  });
});

describe('a set of icons', () => {
  const icons = ['one', 'two', 'three'].map((name) => asset(name, { width: 24, height: 24, bytes: 258, meta: { background: 'light' } }));

  it('states what every file shares once, above the grid, and not on each tile', () => {
    page(icons);
    const shared = document.querySelector('[data-asset-shared]')!;
    expect([...shared.querySelectorAll('[data-slot="badge"]')].map((badge) => badge.textContent)).toEqual(['SVG', '24 × 24', '258 B', 'For light backgrounds']);
    for (const tile of cards()) expect(tile.textContent).not.toContain('258 B');
  });

  it('gives each tile one trigger, with Download and the copies in its menu', async () => {
    page(icons);
    for (const tile of cards()) expect(within(tile).getAllByRole('button')).toHaveLength(1);
    await userEvent.click(within(cards()[0]!).getByRole('button', { name: 'Actions for one' }));
    expect((await screen.findAllByRole('menuitem')).map((item) => item.textContent)).toEqual(['Download', 'Copy SVG', 'Copy JSX']);
  });
});

describe("the do and don't marks", () => {
  it('are badges with an icon, spoken as their word', () => {
    render(<AssetFigures data={{ ...data, assets: { ...data.assets, logos: [asset('do-this'), asset('dont-that')] } }} args={['logos']} />);
    const marks = [...document.querySelectorAll('[data-slot="badge"]')].map((badge) => [badge.getAttribute('aria-label'), badge.getAttribute('data-variant')]);
    expect(marks).toEqual([
      ['Do', 'secondary'],
      ["Don't", 'destructive'],
    ]);
  });
});
