// @vitest-environment jsdom
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { acmeProject } from '../support/acme-reference';
import { REPO } from '../support/paths';
import { loadConfig } from '../../src/core/config/index.js';
import { compileBlazonData } from '../../src/core/index.js';
import { injectBlazonData } from '../../src/server/data-script.js';
import type { BlazonData, DocItem, Finding } from '../../src/types/index.js';
import { App } from '../../src/viewer/App';
import { DocPage } from '../../src/viewer/pages/doc';

// Screen-only layout of the doc page, the section index below xl, the 404 and the Review page. Each is built on a stock shadcn
// component, and none of it may reach the print book.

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

function openViewer(hash: string, brand: BlazonData = data) {
  document.head.innerHTML = new DOMParser().parseFromString(injectBlazonData('<html><head></head><body></body></html>', brand), 'text/html').head.innerHTML;
  window.location.hash = hash;
  return render(<App />);
}

const main = () => within(screen.getByRole('main'));

const guide = (html: string): BlazonData => {
  const doc: DocItem = { slug: 'guide', filePath: 'docs/guide.md', title: 'Guide', order: 99, meta: {}, sections: [], markdown: '', html };
  return { ...data, docs: [...data.docs, doc] };
};

const FOUR = '<p>Lead.</p><h2>One</h2><p>a</p><h2>Two</h2><p>b</p><h2>Three</h2><p>c</p><h2>Four</h2><p>d</p>';

describe('the section index below xl', () => {
  it('is one row naming the section being read, which opens a menu of every section', async () => {
    const scrolled: string[] = [];
    Element.prototype.scrollIntoView = function (this: Element) {
      scrolled.push(this.id);
    };
    openViewer('#doc/guide', guide(FOUR));
    await act(async () => {});
    const index = main().getByRole('navigation', { name: 'On this page' });
    const trigger = within(index).getByRole('button', { name: /On this page/ });
    await act(async () => {
      fireEvent.click(trigger);
    });
    const items = await screen.findAllByRole('menuitem');
    expect(items.map((item) => item.textContent)).toEqual(['One', 'Two', 'Three', 'Four']);
    // jsdom has no layout, so the page reads as scrolled to its end and the last section is the one being read
    expect(items.filter((item) => item.getAttribute('aria-current') === 'true').map((item) => item.textContent)).toEqual(['Four']);
    expect(trigger.textContent).toContain('Four');
    await act(async () => {
      fireEvent.click(items[2]!);
    });
    expect(scrolled).toEqual(['section-three']);
  });

  it('keeps the column of tabs for xl, and hides the row there', async () => {
    openViewer('#doc/guide', guide(FOUR));
    await act(async () => {});
    const index = main().getByRole('navigation', { name: 'On this page' });
    expect(within(index).getAllByRole('tab')).toHaveLength(4);
    expect(
      within(index)
        .getByRole('button', { name: /On this page/ })
        .closest('div')!.className,
    ).toContain('xl:hidden');
  });
});

describe('a doc page on screen', () => {
  it('draws one rule between the lead and the first heading, as a stock Separator', async () => {
    openViewer('#doc/guide', guide(FOUR));
    await act(async () => {});
    const sections = [...document.querySelectorAll<HTMLElement>('section[data-page-body], article[data-page-body] > section')];
    expect(sections).toHaveLength(5);
    expect(sections.some((section) => /(^|\s)border-b(\s|$)/.test(section.className))).toBe(false);
    expect(document.querySelectorAll('article [data-slot="separator"]')).toHaveLength(4);
  });

  it('drops the number of a heading while it is stacked above its body', async () => {
    openViewer('#doc/guide', guide(FOUR));
    await act(async () => {});
    const kicker = document.querySelector('article [data-reveal] > p[aria-hidden]')!;
    expect(kicker.className).toContain('hidden');
    expect(kicker.className).toContain('2xl:block');
  });

  it('keeps the print book as it was: its rule is a border, with no Separator and no number', () => {
    const doc: DocItem = { slug: 'guide', filePath: 'docs/guide.md', title: 'Guide', order: 99, meta: {}, sections: [], markdown: '', html: FOUR };
    const { container } = render(<DocPage data={data} doc={doc} mode="light" print />);
    expect(container.querySelector('[data-slot="separator"]')).toBeNull();
    expect(container.querySelector('section.border-b')).not.toBeNull();
  });
});

describe('the table box', () => {
  const css = fs.readFileSync(path.join(REPO, 'src/viewer/doc-tables.css'), 'utf8').replace(/\/\*[^]*?\*\//g, '');

  it('is styled from its own file, imported after the motion files', () => {
    const index = fs.readFileSync(path.join(REPO, 'src/viewer/index.css'), 'utf8');
    expect(index.indexOf("@import './doc-tables.css'")).toBeGreaterThan(index.indexOf("@import './motion-c.css'"));
  });

  it('hints at more to the right, pins the first column and keeps chips on one line, in the screen box only', () => {
    expect(css).toContain('.blazon-table-scroll');
    expect(css).toMatch(/background-attachment|local/);
    expect(css).toMatch(/:first-child[^{]*\{[^}]*position:\s*sticky/);
    expect(css).toMatch(/white-space:\s*nowrap/);
    expect(css).not.toContain('data-print-book');
    for (const selector of (css.match(/[^{}]+(?=\{)/g) ?? []).filter((text) => !text.trim().startsWith('@media'))) expect(selector).toContain('.blazon-table-scroll');
  });
});

describe('the 404', () => {
  it('says it once, under the numerals, and offers the first page', () => {
    openViewer('#nowhere');
    expect(main().getAllByText(/not found|does not exist|nothing here/i)).toHaveLength(1);
    expect(main().getByText('404')).toBeTruthy();
    const link = main().getByRole('link', { name: /first page/i });
    expect(link.getAttribute('href')).toMatch(/^#/);
    expect(link.closest('[data-slot="empty-content"]')).not.toBeNull();
  });
});

describe('the Review page', () => {
  const finding = (over: Partial<Finding>): Finding =>
    ({ severity: 'warning', code: 'review-pending', path: 'color.primary', message: 'Needs a person to confirm it.', ...over }) as Finding;

  it('counts each list beside its heading and gives every finding a severity badge on a stock Item', () => {
    const brand: BlazonData = {
      ...data,
      findings: [finding({}), finding({ path: 'color.secondary' }), finding({ severity: 'error', code: 'unresolved-ref', path: 'color.accent' })],
    };
    openViewer('#review', brand);
    expect(main().getByRole('heading', { level: 2, name: 'Warnings' })).toBeTruthy();
    expect(main().getByRole('heading', { level: 2, name: 'Errors' })).toBeTruthy();
    expect(main().getByRole('heading', { level: 2, name: 'Warnings' }).nextElementSibling!.textContent).toBe('2');
    const rows = [...document.querySelectorAll('main [data-slot="item"]')];
    expect(rows).toHaveLength(3);
    for (const row of rows) expect(row.querySelector('[data-slot="badge"]')).not.toBeNull();
    expect(main().getAllByText('review-pending')).toHaveLength(2);
  });

  it('says so in a stock Empty when there is nothing to review', () => {
    openViewer('#review', {
      ...data,
      findings: [],
      tokens: { ...data.tokens, items: data.tokens.items.map((t) => ({ ...t, blazon: { ...t.blazon, review: undefined } })), groupMeta: [] },
    });
    expect(document.querySelector('main [data-slot="empty"]')).not.toBeNull();
    expect(main().getByText('blazon check found nothing to review.')).toBeTruthy();
  });
});
