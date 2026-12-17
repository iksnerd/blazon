// @vitest-environment jsdom
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { acmeProject } from '../support/acme-reference';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { loadConfig } from '../../src/core/config/index.js';
import { compileBlazonData } from '../../src/core/index.js';
import { injectBlazonData } from '../../src/server/data-script.js';
import type { BlazonData } from '../../src/types/index.js';
import { App } from '../../src/viewer/App';

const PAGE_SIZE = 25;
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

const main = () => within(screen.getByRole('main'));
const bodyRows = () => main().getAllByRole('row').slice(1);

async function pick(label: string, option: string) {
  const user = userEvent.setup();
  await user.click(main().getByRole('combobox', { name: label }));
  await user.click(await screen.findByRole('option', { name: option }));
}

async function filterText(text: string) {
  await act(async () => {
    fireEvent.change(main().getByRole('textbox', { name: 'Filter tokens' }), { target: { value: text } });
  });
}

describe('all tokens table', () => {
  it('has Token, Value and Type columns and one copy button per row, with no separate CSS variable column', async () => {
    await openViewer('#tokens/all');
    const headers = main()
      .getAllByRole('columnheader')
      .map((h) => h.textContent);
    expect(headers).toEqual(['Token', 'Value', 'Type', 'Copy']);
    const first = data.tokens.items[0]!;
    const row = bodyRows()[0]!;
    expect(within(row).getByRole('button', { name: `Copy var(${first.cssVariable})` })).toBeTruthy();
    expect(within(row).getByText(first.path, { selector: 'code' })).toBeTruthy();
  });

  it('shows the type as a badge', async () => {
    await openViewer('#tokens/all');
    const first = data.tokens.items[0]!;
    const badge = bodyRows()[0]!.querySelector('[data-slot="badge"]')!;
    expect(badge.textContent).toBe(first.type ?? 'none');
  });

  it('pages 25 rows at a time and says how many tokens there are', async () => {
    await openViewer('#tokens/all');
    const total = data.tokens.items.length;
    expect(total).toBeGreaterThan(PAGE_SIZE);
    expect(bodyRows().length).toBe(PAGE_SIZE);
    expect(main().getByText(`${total} of ${total}`)).toBeTruthy();
    expect(main().getByText(`Page 1 of ${Math.ceil(total / PAGE_SIZE)}`)).toBeTruthy();

    await act(async () => {
      fireEvent.click(main().getByRole('button', { name: 'Go to next page' }));
    });
    expect(main().getByText(`Page 2 of ${Math.ceil(total / PAGE_SIZE)}`)).toBeTruthy();
    expect(within(bodyRows()[0]!).getByText(data.tokens.items[PAGE_SIZE]!.path, { selector: 'code' })).toBeTruthy();
  });

  it('opens a ?token= deep link on the page that holds the token', async () => {
    const target = data.tokens.items[PAGE_SIZE + 3]!;
    await openViewer(`#tokens/all?token=${target.path}`);
    expect(bodyRows().some((row) => row.getAttribute('data-token') === target.path)).toBe(true);
    expect(main().getByText(/^Page 2 of/)).toBeTruthy();
  });

  it('filters by path or value as the reader types, and goes back to the first page', async () => {
    await openViewer('#tokens/all');
    await act(async () => {
      fireEvent.click(main().getByRole('button', { name: 'Go to next page' }));
    });
    const byValue = data.tokens.items.find((t) => t.type === 'color')!;
    await filterText(String(byValue.value));
    const expected = data.tokens.items.filter(
      (t) => t.path.toLowerCase().includes(String(byValue.value).toLowerCase()) || String(t.value).toLowerCase().includes(String(byValue.value).toLowerCase()),
    );
    expect(bodyRows().length).toBe(expected.length);
    expect(main().getByText(`${expected.length} of ${data.tokens.items.length}`)).toBeTruthy();
  });

  it('filters by type and by group', async () => {
    await openViewer('#tokens/all');
    await pick('Type', 'typography');
    const typography = data.tokens.items.filter((t) => t.type === 'typography');
    expect(bodyRows().length).toBe(Math.min(typography.length, PAGE_SIZE));
    expect(main().getByText(`${typography.length} of ${data.tokens.items.length}`)).toBeTruthy();

    await pick('Group', 'icon');
    expect(main().getByText('No tokens match these filters.')).toBeTruthy();
  });

  it('lists the page on a phone as one line per token, with a copy button', async () => {
    await openViewer('#tokens/all');
    const items = within(main().getByRole('list', { name: 'Tokens' })).getAllByRole('listitem');
    expect(items.length).toBe(PAGE_SIZE);
    expect(within(items[0]!).getByRole('button', { name: `Copy var(${data.tokens.items[0]!.cssVariable})` })).toBeTruthy();
  });
});
