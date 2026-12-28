// @vitest-environment jsdom
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { acmeProject } from '../support/acme-reference';
import { openViewerAt } from '../support/open-viewer';
import { loadConfig } from '../../src/core/config/index.js';
import { compileBlazonData } from '../../src/core/index.js';
import { scopedArgs } from '../../src/viewer/lib/scope';
import type { BlazonData, DocItem } from '../../src/types/index.js';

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

function openPage(html: string, hash = '#doc/guide') {
  const doc: DocItem = { slug: 'guide', filePath: 'docs/guide.md', title: 'Guide', order: 99, meta: {}, sections: [], markdown: '', html };
  openViewerAt(hash, { ...data, docs: [...data.docs, doc] });
}

const frames = () => [...document.querySelectorAll<HTMLElement>('main figure [data-frame]')];
const shapes = () => frames().map((frame) => frame.style.aspectRatio);
const enlarge = (name: string) => within(screen.getByRole('main')).getByRole('button', { name: `Enlarge ${name}` });
const dialog = () => screen.getByRole('dialog');
const shown = () =>
  within(dialog())
    .getByRole('img', { name: /^(?!Do$|Don't$)/ })
    .getAttribute('alt');

describe('the ratio argument of a figure directive', () => {
  it.each(['assets', 'section'])('frames every figure of blazon:%s at that shape, with the image contained', (name) => {
    openPage(`<!-- blazon:${name} photography lifestyle product ratio=4:3 -->`);
    expect(shapes().map((shape) => parseFloat(shape))).toEqual([4 / 3, 4 / 3].map((value) => expect.closeTo(value, 4)));
    expect(frames().map((frame) => frame.querySelector('img')!.className)).toEqual(Array(2).fill(expect.stringContaining('object-contain')));
    expect(screen.queryByText(/No asset at|ratio=/)).toBeNull();
  });

  it('applies to the whole folder when it names no asset', () => {
    openPage('<!-- blazon:assets photography ratio=1:1 -->');
    expect(shapes().length).toBe(data.assets.custom.photography!.length);
    expect(new Set(shapes().map((shape) => parseFloat(shape)))).toEqual(new Set([1]));
  });

  it.each(['ratio=4x3', 'ratio=0:3', 'ratio=', 'ratio=4:3 ratio=1:1'])('says so for %s, and still draws the figures', (argument) => {
    openPage(`<!-- blazon:assets photography lifestyle ${argument} -->`);
    expect(within(screen.getByRole('main')).getByText(/ratio=/).className).toContain('text-destructive');
    expect(frames().length).toBe(1);
  });

  it('is not an asset name to a context that hides every asset the directive names', () => {
    const scoped = { ...data, hiddenAssets: new Set(['photography/lifestyle']) };
    expect(scopedArgs(scoped, 'assets', ['photography', 'lifestyle', 'ratio=4:3'])).toBeUndefined();
    expect(scopedArgs(scoped, 'assets', ['photography', 'lifestyle', 'product', 'ratio=4:3'])).toEqual(['photography', 'product', 'ratio=4:3']);
    expect(scopedArgs(scoped, 'assets', ['photography', 'ratio=4:3'])).toEqual(['photography', 'ratio=4:3']);
  });
});

describe('clicking a figure', () => {
  const page = '<!-- blazon:assets photography lifestyle product -->';

  it('opens it large, and steps through the images of its directive with the buttons and the arrow keys', () => {
    openPage(page);
    fireEvent.click(enlarge('Product'));
    expect(shown()).toBe('Product');
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Next image' }));
    expect(shown()).toBe('Lifestyle');
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Previous image' }));
    expect(shown()).toBe('Product');
    fireEvent.keyDown(dialog(), { key: 'ArrowLeft' });
    expect(shown()).toBe('Lifestyle');
    fireEvent.keyDown(dialog(), { key: 'ArrowRight' });
    expect(shown()).toBe('Product');
  });

  it('closes with Escape and gives the focus back to the figure it was opened from', async () => {
    openPage(page);
    const opener = enlarge('Lifestyle');
    opener.focus();
    fireEvent.click(opener);
    fireEvent.keyDown(within(dialog()).getByRole('button', { name: 'Next image' }), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(opener));
  });

  it('offers no previous or next for a directive with one image', () => {
    openPage('<!-- blazon:assets photography lifestyle -->');
    fireEvent.click(enlarge('Lifestyle'));
    expect(within(dialog()).queryByRole('button', { name: /image$/ })).toBeNull();
  });

  it('works on a blazon:section figure, and keeps the Full size link', () => {
    openPage('<!-- blazon:section photography lifestyle product -->');
    expect(within(screen.getByRole('main')).getAllByRole('link', { name: 'Full size' })).toHaveLength(2);
    fireEvent.click(enlarge('Product'));
    expect(shown()).toBe('Product');
  });

  it('is not built in the print book', () => {
    openPage('<!-- blazon:assets photography lifestyle ratio=1:1 -->', '#print/pages=doc/guide');
    const book = document.querySelector('main[data-print-book]')!;
    expect(book.querySelector('figure img')).not.toBeNull();
    expect(book.querySelector('figure button')).toBeNull();
  });
});
