// @vitest-environment jsdom
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import path from 'node:path';
import { cleanup, render, screen, within } from '@testing-library/react';
import { REPO } from '../support/paths';
import { loadConfig } from '../../src/core/config/index.js';
import { compileBlazonData } from '../../src/core/index.js';
import { injectBlazonData } from '../../src/server/data-script.js';
import type { BlazonData, DocItem } from '../../src/types/index.js';
import { App } from '../../src/viewer/App';
import { DocPage } from '../../src/viewer/pages/doc';
import { SectionIndex } from '../../src/viewer/components/blazon/section-index';
import { scrollTables } from '../../src/viewer/lib/markup/scroll-tables';

// A table wider than a phone must scroll inside its own box: 16 of 37 pages scrolled sideways at 390px because of one.

const EXAMPLE = path.join(REPO, 'examples/blazon');
let data: BlazonData;

beforeAll(async () => {
  data = await compileBlazonData(await loadConfig(EXAMPLE), EXAMPLE);
});

afterEach(() => {
  cleanup();
  document.head.innerHTML = '';
});

const TABLE = '<table><thead><tr><th>Token</th><th>Acme value</th></tr></thead><tbody><tr><td><code>acme.color.primary</code></td><td>#0044FF</td></tr></tbody></table>';

function openDoc(html: string) {
  const doc: DocItem = { slug: 'guide', filePath: 'docs/guide.md', title: 'Guide', order: 99, meta: {}, sections: [], markdown: '', html };
  const brand: BlazonData = { ...data, docs: [...data.docs, doc] };
  document.head.innerHTML = new DOMParser().parseFromString(injectBlazonData('<html><head></head><body></body></html>', brand), 'text/html').head.innerHTML;
  window.location.hash = '#doc/guide';
  return render(<App />);
}

describe('tables in a doc page', () => {
  it('sit inside a keyboard-focusable overflow-x-auto box', () => {
    openDoc(`<h2>Tokens</h2>${TABLE}`);
    const table = within(screen.getByRole('main')).getByRole('table');
    const box = table.parentElement!;
    expect(box.classList.contains('overflow-x-auto')).toBe(true);
    expect(box.getAttribute('tabindex')).toBe('0');
  });
});

describe('tables in the print book', () => {
  // The print splitter cuts a table by its rows, so a box between the block and the table made every book wait forever
  it('have no scroll box, so the splitter finds the table directly under its block', () => {
    const doc: DocItem = { slug: 'guide', filePath: 'docs/guide.md', title: 'Guide', order: 99, meta: {}, sections: [], markdown: '', html: `<h2>Tokens</h2>${TABLE}` };
    const { container } = render(<DocPage data={data} doc={doc} mode="light" print />);
    const table = container.querySelector('table')!;
    expect(table.parentElement!.hasAttribute('data-print-split')).toBe(true);
    expect(container.querySelector('.overflow-x-auto')).toBeNull();
  });
});

describe('the section index in the print book', () => {
  it('builds no tabs, because the book hides the bar and must not wait on it', () => {
    const sections = ['One', 'Two', 'Three', 'Four'].map((name) => <section key={name} id={name} data-section={name} />);
    const { container } = render(
      <main data-print-book="">
        <SectionIndex />
        {sections}
      </main>,
    );
    expect(container.querySelector('[data-section-index]')).not.toBeNull();
    expect(container.querySelector('[role="tab"]')).toBeNull();
  });
  it('still builds them on screen', () => {
    const sections = ['One', 'Two', 'Three', 'Four'].map((name) => <section key={name} id={name} data-section={name} />);
    const { container } = render(
      <main>
        <SectionIndex />
        {sections}
      </main>,
    );
    expect(container.querySelectorAll('[role="tab"]')).toHaveLength(4);
  });
});

describe('scrollTables', () => {
  it('wraps every table and leaves html without one as it was', () => {
    const wrapped = scrollTables(`${TABLE}<p>between</p>${TABLE}`);
    expect(wrapped.match(/<div class="blazon-table-scroll overflow-x-auto" tabindex="0"><table/g)).toHaveLength(2);
    expect(scrollTables('<p>no table</p>')).toBe('<p>no table</p>');
  });
});

describe('links to other pages', () => {
  const link = (print: boolean) => {
    const doc: DocItem = {
      slug: 'guide',
      filePath: 'docs/guide.md',
      title: 'Guide',
      order: 99,
      meta: {},
      sections: [],
      markdown: '',
      html: '<p>See <a href="03-color.md">Color</a>.</p>',
    };
    return render(<DocPage data={data} doc={doc} mode="light" print={print} />)
      .container.querySelector('p a')!
      .getAttribute('href');
  };

  // The print step reads the file name to write "see Color, p. 118" and the PDF link: 0.16.9 gave it a web route, and 24 references became 1
  it('keep the file name in the print book, so the print step can number them', () => {
    expect(link(true)).toBe('03-color.md');
  });

  it('become the page route in the web book', () => {
    expect(link(false)).toBe('#doc/color');
  });
});

describe('the scroll box keeps phone columns readable', () => {
  it('sets a minimum column width only under the screen-only box, never on a bare table', async () => {
    const { readFile } = await import('node:fs/promises');
    const css = await readFile(path.join(REPO, 'src/viewer/doc-tables.css'), 'utf8');
    const rule = /@media \(width < 40rem\) \{([\s\S]*?)\n\}/.exec(css)?.[1] ?? '';
    expect(rule).toMatch(/min-width/);
    for (const selector of rule.match(/^\s*([^{}\n]+)\{/gm) ?? []) expect(selector).toContain('.blazon-table-scroll');
  });
});

describe('the canvas cover in dark mode', () => {
  it('takes a tint of the brand accent, not the grey muted tone', () => {
    const doc: DocItem = {
      slug: 'canvas-page',
      filePath: 'docs/c.md',
      title: 'Canvas page',
      order: 98,
      meta: { cover: 'canvas' },
      sections: [],
      markdown: '',
      html: '<p>Text</p>',
    };
    const brand: BlazonData = { ...data, docs: [...data.docs, doc] };
    const { container } = render(<DocPage data={brand} doc={doc} mode="light" />);
    const cover = container.querySelector('section');
    expect(cover?.className).toContain('bg-muted');
    expect(cover?.className).toContain('dark:bg-[color-mix(in_srgb,var(--background)_82%,var(--primary))]');
  });
});
