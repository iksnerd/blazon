// @vitest-environment jsdom
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import path from 'node:path';
import { REPO } from '../support/paths';
import { cleanup, render } from '@testing-library/react';
import { loadConfig } from '../../src/core/config/index.js';
import { compileBlazonData } from '../../src/core/index.js';
import type { Asset, BlazonData, DocItem } from '../../src/types/index.js';
import { DocPage } from '../../src/viewer/pages/doc';
import { AssetsPage } from '../../src/viewer/pages/assets';
import { TypographyPage } from '../../src/viewer/pages/typography';
import { DimensionsPage } from '../../src/viewer/pages/dimensions';
import { TokensPage } from '../../src/viewer/pages/tokens';
import { NotFoundPage } from '../../src/viewer/pages/not-found';
import { PageHeader, Section } from '../../src/viewer/components/blazon/page';
import { TokenRow } from '../../src/viewer/components/blazon/token-row';
import { PrintBookContext } from '../../src/viewer/lib/print-book';

// Page content motion: the staged cover, section heads that reveal on scroll, grids that rise in a stagger, the lift on a pressable card
// and the empty states. The print book (`print`) gets none of it: no attribute, no class.

const EXAMPLE = path.join(REPO, 'examples/blazon');
let data: BlazonData;
beforeAll(async () => {
  data = await compileBlazonData(await loadConfig(EXAMPLE), EXAMPLE);
});
afterEach(cleanup);

const doc = (slug: string, meta: DocItem['meta'] = {}): DocItem => ({
  slug,
  filePath: `docs/${slug}.md`,
  title: slug.toUpperCase(),
  order: 1,
  meta: { description: 'A short description.', ...meta },
  sections: [],
  markdown: '',
  html: '<h2>First</h2><p>Body.</p><h2>Second</h2><p>More.</p>',
});
const parts = (container: HTMLElement) => [...container.querySelectorAll<HTMLElement>('[data-cover-part]')].map((el) => `${el.dataset.coverPart}:${el.tagName.toLowerCase()}`);

describe('the cover entrance', () => {
  it('stages the compact header: label, title, description, ruler ticks, each with data-motion-ok', () => {
    const { container } = render(<DocPage data={{ ...data, docs: [doc('a'), doc('b')] }} doc={doc('b', { opener: 'compact' })} mode="light" />);
    expect(parts(container)).toEqual(expect.arrayContaining(['label:p', 'title:h1', 'description:p', 'ticks:div']));
    for (const el of container.querySelectorAll('[data-cover-part]')) expect(el.hasAttribute('data-motion-ok')).toBe(true);
  });

  it('stages the full cover, with the logo where the brand has one', () => {
    const first = doc('a', { opener: 'full' });
    const { container } = render(<DocPage data={{ ...data, docs: [first] }} doc={first} mode="light" />);
    expect(parts(container)).toEqual(expect.arrayContaining(['label:p', 'title:h1', 'description:p', 'ticks:div']));
    const logo = container.querySelector('[data-opener-mark]');
    if (logo) expect(logo.getAttribute('data-cover-part')).toBe('logo');
  });

  it('puts the reveal on every section head', () => {
    const { container } = render(<DocPage data={{ ...data, docs: [doc('a')] }} doc={doc('a')} mode="light" />);
    const heads = container.querySelectorAll('article [data-reveal]');
    expect(heads).toHaveLength(2);
    for (const head of heads) expect(head.hasAttribute('data-motion-ok')).toBe(true);
  });

  it('plays again on a route change: the cover is a new element for a new page', () => {
    const pages = { ...data, docs: [doc('a'), doc('b')] };
    const { container, rerender } = render(<DocPage data={pages} doc={pages.docs[0]!} mode="light" />);
    const before = container.querySelector('[data-cover-part="title"]');
    rerender(<DocPage data={pages} doc={pages.docs[1]!} mode="light" />);
    const after = container.querySelector('[data-cover-part="title"]');
    expect(after).not.toBe(before);
    expect(after!.textContent).toBe('B');
  });

  it('adds nothing in the print book', () => {
    for (const opener of ['full', 'compact'] as const) {
      const page = doc('a', { opener });
      const { container } = render(<DocPage data={{ ...data, docs: [page] }} doc={page} mode="light" print />);
      expect(container.querySelector('[data-cover-part], [data-reveal], [data-motion-ok], .blazon-rise, .blazon-stagger')).toBeNull();
      cleanup();
    }
  });

  it('stages the page header of a token or asset page the same way, keyed by the page', () => {
    const { container, rerender } = render(<PageHeader label="Tokens" title="Colors" intro="Intro." />);
    expect(parts(container)).toEqual(['label:p', 'title:h1', 'description:p']);
    const before = container.querySelector('header');
    rerender(<PageHeader label="Tokens" title="Typography" intro="Intro." />);
    expect(container.querySelector('header')).not.toBe(before);
  });

  it('marks a Section head for the scroll reveal', () => {
    const { container } = render(<Section heading="Primary">x</Section>);
    const head = container.querySelector('.blazon-section-head')!;
    expect(head.hasAttribute('data-reveal')).toBe(true);
    expect(head.hasAttribute('data-motion-ok')).toBe(true);
  });
});

describe('groups', () => {
  const svg = (name: string): Asset => ({
    id: `logos/${name}`,
    name,
    category: 'logos',
    filePath: `logos/${name}.svg`,
    format: 'svg',
    mediaType: 'image/svg+xml',
    url: `brand-assets/logos/${name}.svg`,
    bytes: 1,
    width: 100,
    height: 40,
  });

  it('rises the asset cards inside one stagger container', () => {
    const { container } = render(<AssetsPage data={data} assets={[svg('a'), svg('b'), svg('c')]} title="Logos" />);
    const grid = container.querySelector('.blazon-stagger')!;
    expect(grid.children).toHaveLength(3);
    for (const card of grid.children) {
      expect(card.classList.contains('blazon-rise')).toBe(true);
      expect(card.hasAttribute('data-motion-ok')).toBe(true);
    }
    expect(container.querySelectorAll('.blazon-stagger')).toHaveLength(1);
  });

  it('rises and lifts the typeface cards, and only rises the font scale rows', () => {
    const { container } = render(<TypographyPage data={data} />);
    const cards = container.querySelectorAll('.blazon-stagger > [data-slot="card"][data-token]');
    expect(cards.length).toBeGreaterThan(0);
    for (const card of cards) {
      expect(card.classList.contains('blazon-rise') && card.classList.contains('blazon-lift')).toBe(true);
      expect(card.hasAttribute('data-motion-ok')).toBe(true);
    }
    const rows = container.querySelectorAll('tbody.blazon-stagger > tr[data-token]');
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) expect(row.classList.contains('blazon-rise')).toBe(true);
  });

  it('rises the dimension rows and lifts their buttons', () => {
    const { container } = render(<DimensionsPage data={data} />);
    const lifted = container.querySelectorAll('.blazon-stagger > .blazon-lift.blazon-rise[data-motion-ok]');
    expect(lifted.length).toBeGreaterThan(0);
  });

  it('rises the rows of the token list', () => {
    const { container } = render(<TokensPage data={data} />);
    const onThePage = Math.min(25, data.tokens.items.length);
    expect(container.querySelectorAll('ul.blazon-stagger > li.blazon-rise[data-motion-ok]').length).toBe(onThePage);
    expect(container.querySelectorAll('tbody.blazon-stagger > tr.blazon-rise[data-motion-ok]').length).toBe(onThePage);
  });

  it('lifts a token row, and makes it rise only when asked', () => {
    const token = data.tokens.items[0]!;
    const { container, rerender } = render(<TokenRow token={token} demo={null} />);
    const row = () => container.querySelector('[data-token]')!;
    expect(row().classList.contains('blazon-lift')).toBe(true);
    expect(row().classList.contains('blazon-rise')).toBe(false);
    rerender(<TokenRow token={token} demo={null} enter />);
    expect(row().classList.contains('blazon-rise')).toBe(true);
    expect(row().hasAttribute('data-motion-ok')).toBe(true);
  });
});

describe('the token pages inside the print book', () => {
  it('carry no entrance, reveal, stagger or lift', () => {
    const everything = '[data-cover-part], [data-reveal], [data-motion-ok], .blazon-rise, .blazon-stagger, .blazon-lift';
    for (const Page of [TypographyPage, DimensionsPage, TokensPage]) {
      const { container } = render(
        <PrintBookContext value>
          <Page data={data} />
        </PrintBookContext>,
      );
      expect(container.querySelector(everything)).toBeNull();
      cleanup();
    }
  });
});

describe('empty states', () => {
  it('draws the 404 in: numerals that wipe, strokes that draw, text that rises', () => {
    const { container, getByText } = render(<NotFoundPage />);
    expect(container.querySelector('[data-slot="empty"]')).not.toBeNull();
    const numerals = container.querySelector('[data-numerals]')!;
    expect(numerals.textContent).toBe('404');
    expect(numerals.hasAttribute('data-motion-ok')).toBe(true);
    expect(container.querySelectorAll('.blazon-draw > [data-motion-ok][pathLength], .blazon-draw > [data-motion-ok][pathlength]').length).toBeGreaterThan(0);
    expect(getByText('This page does not exist').classList.contains('blazon-rise')).toBe(true);
  });

  it('shows the stock empty component when a filter matches no token', () => {
    const { container } = render(<TokensPage data={{ ...data, tokens: { ...data.tokens, items: [] } }} />);
    expect(container.querySelector('[data-slot="empty"] .blazon-draw')).not.toBeNull();
    expect(container.textContent).toContain('No tokens match these filters');
  });
});
