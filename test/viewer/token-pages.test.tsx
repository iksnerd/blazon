// @vitest-environment jsdom
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { acmeProject } from '../support/acme-reference';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { loadConfig } from '../../src/core/config/index.js';
import { compileBlazonData } from '../../src/core/index.js';
import { injectBlazonData } from '../../src/server/data-script.js';
import type { BlazonData, TokenItem, TokenType } from '../../src/types/index.js';
import { App } from '../../src/viewer/App';

let base: BlazonData;

beforeAll(async () => {
  const root = acmeProject();
  base = await compileBlazonData(await loadConfig(root), root);
});

afterEach(() => {
  cleanup();
  document.head.innerHTML = '';
  localStorage.clear();
});

function token(tokenPath: string, type: TokenType, value: string | number, parts?: TokenItem['parts'], blazon: TokenItem['blazon'] = {}): TokenItem {
  const segments = tokenPath.split('.');
  return {
    path: tokenPath,
    group: segments[0]!,
    name: segments[segments.length - 1]!,
    file: 'test.json',
    rawValue: value,
    resolvedValue: value,
    value,
    parts,
    type,
    blazon,
    cssVariable: `--${segments.join('-')}`,
  };
}

const px = (path: string, value: number) => token(path, 'dimension', `${value}px`);

const FORMATS = ['horizontal', 'square', 'story'].flatMap((name, i) => [
  px(`social.format.${name}.width`, [1200, 1080, 1080][i]!),
  px(`social.format.${name}.height`, [630, 1080, 1920][i]!),
  px(`social.format.${name}.margin`, [72, 64, 80][i]!),
  token(`social.format.${name}.columns`, 'number', [6, 6, 4][i]!),
]);
const SPACE = [0, 4, 8, 16, 64].map((n, i) => px(`space.${i}`, n));
const RADII = [px('radius.none', 0), px('radius.hairline', 2), px('radius.md', 8)];
const SHADOW = token('shadow.raised', 'shadow', '0px 4px 12px 0px #0000001a');
const TRANSITION = token('motion.transition.enter', 'transition', '350ms ease 0ms', { duration: '350ms', timingFunction: 'ease', delay: '0ms' });

function open(hash: string, extra: TokenItem[] = [], patch: (data: BlazonData) => BlazonData = (data) => data) {
  const brand = patch({ ...base, tokens: { ...base.tokens, items: [...base.tokens.items, ...extra] } });
  document.head.innerHTML = new DOMParser().parseFromString(injectBlazonData('<html><head></head><body></body></html>', brand), 'text/html').head.innerHTML;
  window.location.hash = hash;
  return render(<App />);
}

const main = () => within(screen.getByRole('main'));
const section = (name: string) => main().getByRole('heading', { level: 2, name }).closest('section')!;

describe('dimensions', () => {
  it('lists the social formats in one table with an aspect thumbnail, not nine rows', () => {
    open('#tokens/dimensions', FORMATS);
    const table = within(section('Format')).getByRole('table');
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((h) => h.textContent),
    ).toEqual(['', 'Format', 'Width', 'Height', 'Margin']);
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows.map((row) => within(row).getAllByRole('cell')[1]!.textContent)).toEqual(['Horizontal', 'Square', 'Story']);
    for (const row of rows) expect(row.querySelector('[data-slot="aspect-ratio"]')).not.toBeNull();
    expect(within(table).getByRole('button', { name: 'Copy var(--social-format-story-height)' }).textContent).toBe('1920px');
    expect(main().queryAllByText('social.format.horizontal.width')).toHaveLength(0);
  });

  it('draws a space scale as bars proportional to the largest value', () => {
    open('#tokens/dimensions', SPACE);
    const rows = within(section('Space')).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(5);
    const widths = rows.map((row) => (row.querySelector('[data-slot="progress-indicator"]') as HTMLElement).style.width);
    expect(widths).toEqual(['0%', '6.25%', '12.5%', '25%', '100%']);
  });

  it('shows a hairline radius differently from none', () => {
    open('#tokens/dimensions', RADII);
    const radius = (name: string) => (section('Radius').querySelector(`[data-token="radius.${name}"] [data-preview="radius"]`) as HTMLElement).style.borderRadius;
    expect(radius('none')).toBe('0px');
    expect(parseFloat(radius('hairline'))).toBeGreaterThan(2);
    expect(parseFloat(radius('md'))).toBeGreaterThan(parseFloat(radius('hairline')));
  });
});

describe('effects and motion', () => {
  it('merges the column counts of the social formats into one table', () => {
    open('#tokens/effects', FORMATS);
    const table = within(section('Format')).getByRole('table');
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((h) => h.textContent),
    ).toEqual(['Format', 'Columns']);
    expect(
      within(table)
        .getAllByRole('row')
        .slice(1)
        .map((row) => row.textContent),
    ).toEqual(['Horizontal6', 'Square6', 'Story4']);
  });

  it('shows a shadow on a muted tile so the offset reads', () => {
    open('#tokens/effects', [SHADOW]);
    const demo = main().getByText('shadow.raised').closest('[data-token]')!.querySelector('[data-demo]')!;
    expect(demo.parentElement!.className).toContain('bg-muted');
  });

  it('shows the parts of a transition as badges on one line', () => {
    open('#tokens/motion', [TRANSITION]);
    const row = main().getByText('motion.transition.enter').closest('[data-token]') as HTMLElement;
    const badges = [...row.querySelectorAll('[data-slot="badge"]')].map((badge) => badge.textContent);
    expect(badges).toEqual(['Duration 350ms', 'Easing ease', 'Delay 0ms']);
  });
});

describe('colors', () => {
  const indigo = () =>
    main()
      .getAllByRole('button')
      .find((b) => b.getAttribute('data-token') === 'color.primary.indigo')!;

  it('draws a color as a card: the swatch to copy, the name and one line of hex', () => {
    open('#tokens/colors');
    const card = indigo().closest('[data-slot="card"]') as HTMLElement;
    expect(card.querySelector('[data-slot="card-content"] button[data-token]')).toBe(indigo());
    const footer = card.querySelector('[data-slot="card-footer"]') as HTMLElement;
    expect(footer.textContent).toContain('#5B4FE0');
    expect(card.querySelectorAll('button button')).toHaveLength(0);
  });

  it('keeps the print specs, RGB, CMYK and PMS, in a hover card that opens on focus', async () => {
    const user = userEvent.setup();
    open('#tokens/colors');
    expect(screen.queryByText('CMYK 75 78 0 0')).toBeNull();
    await user.tab();
    for (let i = 0; i < 200 && document.activeElement !== indigo(); i++) await user.tab();
    expect(await screen.findByText('CMYK 75 78 0 0')).toBeTruthy();
    expect(screen.getByText('PMS 2725 C')).toBeTruthy();
    expect(screen.getByText('RGB 91 79 224')).toBeTruthy();
    expect(screen.getByText(/Click to copy/)).toBeTruthy();
  });

  it('lists semantic roles in a table of role, alias and color', () => {
    open('#tokens/colors');
    const tables = main().getAllByRole('table');
    const roles = tables.find((table) =>
      within(table)
        .queryAllByRole('columnheader')
        .some((h) => h.textContent === 'Role'),
    )!;
    expect(
      within(roles)
        .getAllByRole('columnheader')
        .map((h) => h.textContent),
    ).toEqual(['Role', 'Alias', 'Color']);
    expect(roles.querySelector('tr[data-token] [data-color-chip]')).not.toBeNull();
  });

  it('draws palettes split by a short one as one section each, with a unique id', () => {
    // Two ramps under `color` with a short palette between them used to make two sections of the same name and id,
    // and the "On this page" tabs, which are keyed by id, never stopped re-rendering (React error 185, a blank page)
    const ramp = (name: string) =>
      ['50', '100', '200', '300', '400', '500'].map((step, i) => token(`color.${name}.${step}`, 'color', `#${(0x100000 * (i + 1)).toString(16).padStart(6, '0')}`));
    const short = ['a', 'b', 'c'].map((step) => token(`color.pair.${step}`, 'color', '#123456'));
    open('#tokens/colors', [...ramp('rampone'), ...short, ...ramp('ramptwo')]);
    const ids = [
      ...main()
        .getAllByRole('heading', { level: 2 })
        .map((h) => h.closest('section')!.id),
    ];
    expect(ids.length).toBeGreaterThan(3);
    expect(new Set(ids).size).toBe(ids.length);
    for (const name of ['rampone', 'ramptwo'])
      expect(
        main()
          .getAllByRole('button')
          .some((b) => b.getAttribute('data-token') === `color.${name}.50`),
      ).toBe(true);
    expect(document.querySelectorAll('[role="tab"]').length).toBeGreaterThan(0);
  });

  it('says what a palette is not for in an alert', () => {
    const items = base.tokens.items.map((t) => (t.path === 'color.primary.indigo' ? { ...t, blazon: { ...t.blazon, usage: { deny: ['body text'] } } } : t));
    open('#tokens/colors', [], (data) => ({ ...data, tokens: { ...data.tokens, items } }));
    expect(within(main().getByRole('note')).getByText('Not for body text')).toBeTruthy();
  });
});

describe('typography', () => {
  it('draws a typeface as a card whose source and license open on demand, as links that truncate', async () => {
    const user = userEvent.setup();
    const font = token('font.family.acme', 'fontFamily', 'Kinto, sans-serif', undefined, {
      font: { source: 'https://fonts.example.com/kinto', license: 'OFL-1.1', licenseUrl: 'https://openfontlicense.org/' },
    });
    open('#tokens/typography', [font]);
    const card = main().getByText('font.family.acme').closest('[data-slot="card"]') as HTMLElement;
    expect(within(card).queryByText(/openfontlicense/)).toBeNull();
    await user.click(within(card).getByRole('button', { name: 'Source and license' }));
    const link = within(card).getByRole('link', { name: 'https://openfontlicense.org/' });
    expect(link.getAttribute('href')).toBe('https://openfontlicense.org/');
    expect(link.className).toContain('truncate');
    expect(link.getAttribute('title')).toBe('https://openfontlicense.org/');
  });

  it('lists the font scale in a table: a sample set in the style, its spec as badges, its token', () => {
    open('#tokens/typography');
    const row = main().getByText('type.h1').closest('tr') as HTMLElement;
    const cells = within(row).getAllByRole('cell');
    expect(cells).toHaveLength(3);
    const sample = cells[0]!.firstElementChild as HTMLElement;
    expect(sample.className).toContain('truncate');
    expect(sample.style.fontFamily).not.toBe('');
    expect([...cells[1]!.querySelectorAll('[data-slot="badge"]')].map((b) => b.textContent)).toEqual(expect.arrayContaining(['Inter', 'Semibold', '64/72px']));
    expect(within(row).getByRole('button', { name: 'Copy type-h1' })).toBeTruthy();
  });
});
