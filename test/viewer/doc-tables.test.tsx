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

describe('scrollTables', () => {
  it('wraps every table and leaves html without one as it was', () => {
    const wrapped = scrollTables(`${TABLE}<p>between</p>${TABLE}`);
    expect(wrapped.match(/<div class="blazon-table-scroll overflow-x-auto" tabindex="0"><table/g)).toHaveLength(2);
    expect(scrollTables('<p>no table</p>')).toBe('<p>no table</p>');
  });
});
