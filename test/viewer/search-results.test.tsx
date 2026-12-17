// @vitest-environment jsdom
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { acmeProject } from '../support/acme-reference';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { loadConfig } from '../../src/core/config/index.js';
import { compileBlazonData } from '../../src/core/index.js';
import { injectBlazonData } from '../../src/server/data-script.js';
import type { BlazonData } from '../../src/types/index.js';
import { App } from '../../src/viewer/App';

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

/** Opens the viewer, then lets the address change it just made reach the app: a later click would otherwise race it. */
async function openViewer(hash: string) {
  document.head.innerHTML = new DOMParser().parseFromString(injectBlazonData('<html><head></head><body></body></html>', data), 'text/html').head.innerHTML;
  window.location.hash = hash;
  render(<App />);
  // jsdom reports the address change in a later task
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

const box = () => screen.getByRole('combobox', { name: 'Search' });
const type = async (text: string) => {
  await act(async () => {
    fireEvent.change(box(), { target: { value: text } });
  });
};
const enter = async () => {
  await act(async () => {
    fireEvent.keyDown(box(), { key: 'Enter' });
  });
};

describe('search suggestions', () => {
  it('leave the page alone while the reader types', async () => {
    await openViewer('#tokens/colors');
    await type('indigo');
    expect(screen.queryByRole('heading', { level: 1, name: /Results for/ })).toBeNull();
    expect(box().getAttribute('aria-expanded')).toBe('true');
  });

  it('end with an item that shows every result, and choosing it opens the results page', async () => {
    await openViewer('#tokens/colors');
    await type('indigo');
    const options = screen.getAllByRole('option');
    expect(options.at(-1)!.textContent).toContain('See all results for "indigo"');
    await act(async () => {
      fireEvent.click(options.at(-1)!);
    });
    expect(screen.getByRole('main').querySelector('h1')!.textContent).toBe('Results for "indigo"');
  });

  it('show a color swatch for a color token and the token type beside its path', async () => {
    await openViewer('#tokens/colors');
    await type('indigo');
    const option = screen.getAllByRole('option').find((o) => o.textContent?.includes('color.primary.indigo'))!;
    expect(option.querySelector('[data-suggestion-swatch]')).not.toBeNull();
    expect(option.textContent).toContain('color');
  });

  it('show a page icon for a doc', async () => {
    await openViewer('#tokens/colors');
    await type(data.docs[0]!.title);
    const option = screen.getAllByRole('option').find((o) => o.textContent?.includes(data.docs[0]!.title))!;
    expect(option.querySelector('[data-suggestion-page]')).not.toBeNull();
  });

  it('offer no see-all item when nothing matches', async () => {
    await openViewer('#tokens/colors');
    await type('zzzz-no-such-thing');
    expect(await screen.findByText('No matches')).toBeTruthy();
    expect(screen.queryByText(/See all results/)).toBeNull();
  });

  it('open the results page on Enter when none is highlighted', async () => {
    await openViewer('#tokens/colors');
    await type('indigo');
    await enter();
    expect(screen.getByRole('main').querySelector('h1')!.textContent).toBe('Results for "indigo"');
  });
});

describe('results page', () => {
  async function results(query: string) {
    await openViewer('#tokens/colors');
    await type(query);
    await enter();
  }

  it('counts pages and tokens in tabs', async () => {
    await results('indigo');
    const found = {
      docs: data.docs.filter((d) => d.title.toLowerCase().includes('indigo') || d.markdown.toLowerCase().includes('indigo')),
      tokens: data.tokens.items.filter((t) => t.path.toLowerCase().includes('indigo') || String(t.value).toLowerCase().includes('indigo') || t.cssVariable.includes('indigo')),
    };
    const pagesTab = within(screen.getByRole('main')).getByRole('tab', { name: /^Pages/ });
    const tokensTab = within(screen.getByRole('main')).getByRole('tab', { name: /^Tokens/ });
    expect(pagesTab.textContent).toBe(`Pages${found.docs.length}`);
    expect(tokensTab.textContent).toBe(`Tokens${found.tokens.length}`);
  });

  it('lists a page as a row with its title linking to it', async () => {
    await results('indigo');
    const link = within(screen.getByRole('main'))
      .getAllByRole('link')
      .find((a) => a.getAttribute('href')?.startsWith('#doc/'))!;
    expect(link.querySelector('[data-slot="item-title"]')).not.toBeNull();
  });

  it('lists the matching tokens in the table from the Tokens tab', async () => {
    await results('indigo');
    await act(async () => {
      fireEvent.click(within(screen.getByRole('main')).getByRole('tab', { name: /^Tokens/ }));
    });
    expect(within(screen.getByRole('main')).getAllByText('color.primary.indigo', { selector: 'code' }).length).toBeGreaterThan(0);
  });

  it('says so when nothing matches', async () => {
    await results('zzzz-no-such-thing');
    expect(screen.getByRole('main').querySelector('[data-slot="empty"]')).not.toBeNull();
  });
});
