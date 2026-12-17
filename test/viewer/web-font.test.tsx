// @vitest-environment jsdom
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { cleanup, render, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { compileBlazonData } from '../../src/core/index.js';
import { injectBlazonData } from '../../src/server/data-script.js';
import type { BlazonData } from '../../src/types/index.js';
import { App } from '../../src/viewer/App';
import { writeProject, TEST_CONFIG } from '../support/helpers.js';

// A typeface the brand book cannot load (`dev.blazon.webFont`, RFC 0001 §2): a commercial font with no web
// stylesheet. Its specimens say they show a fallback instead of passing one off as the brand's font.

const WHY = 'Commercial; use Proxima Nova where it is not installed.';
let data: BlazonData;

beforeAll(async () => {
  const root = writeProject({
    'tokens/type.json': {
      font: {
        $type: 'fontFamily',
        headline: { $value: ['Larsseit', 'sans-serif'], $extensions: { 'dev.blazon': { webFont: false } } },
        text: { $value: ['Circular Pro', 'sans-serif'], $extensions: { 'dev.blazon': { webFont: WHY } } },
        mono: { $value: ['Menlo', 'monospace'] },
      },
      type: {
        $type: 'typography',
        h1: { $value: { fontFamily: '{font.headline}', fontWeight: 700, fontSize: { value: 48, unit: 'px' }, lineHeight: 1.1 } },
        code: { $value: { fontFamily: '{font.mono}', fontWeight: 400, fontSize: { value: 14, unit: 'px' }, lineHeight: 1.4 } },
      },
    },
  });
  data = await compileBlazonData({ ...TEST_CONFIG }, root);
});

afterEach(() => {
  cleanup();
  document.head.innerHTML = '';
});

function open() {
  document.head.innerHTML = new DOMParser().parseFromString(injectBlazonData('<html><head></head><body></body></html>', data), 'text/html').head.innerHTML;
  window.location.hash = '#tokens/typography';
  return render(<App />);
}

const styleRow = (path: string) => document.querySelector<HTMLElement>(`main tr[data-token="${path}"]`)!;
const card = (path: string) => document.querySelector<HTMLElement>(`main [data-token="${path}"]`)!;

describe('a typeface the brand book cannot load', () => {
  it('keeps webFont on the token', () => {
    expect(data.tokens.byPath.get('font.headline')!.blazon.webFont).toBe(false);
    expect(data.tokens.byPath.get('font.text')!.blazon.webFont).toBe(WHY);
    expect(data.findings.filter((f) => f.severity !== 'info')).toEqual([]);
  });

  it('says on its card that the specimen is a fallback, with the reason when the brand gives one, in a tooltip', async () => {
    open();
    const user = userEvent.setup();
    const tip = () => document.querySelector('[data-slot="tooltip-content"]')?.textContent;
    await user.hover(card('font.headline').querySelector('[data-not-loaded]')!);
    await waitFor(() => expect(tip()).toBe('Not loaded by this brand book: the specimen uses the first font in its stack that this computer has.'));
    await user.unhover(card('font.headline').querySelector('[data-not-loaded]')!);
    await user.hover(card('font.text').querySelector('[data-not-loaded]')!);
    await waitFor(() => expect(tip()).toContain(WHY));
    expect(card('font.mono').querySelector('[data-not-loaded]')).toBeNull();
  });

  it('marks a style set in it, and no other', () => {
    open();
    expect(within(styleRow('type.h1')).getByText('Not loaded here')).toBeTruthy();
    expect(styleRow('type.code').querySelector('[data-not-loaded]')).toBeNull();
  });
});

describe('where a typeface comes from and its license', () => {
  it('shows on its card what the token states, and nothing on a card with no font fact', async () => {
    const root = writeProject({
      'tokens/type.json': {
        font: {
          $type: 'fontFamily',
          headline: {
            $value: ['Kinto', 'sans-serif'],
            $extensions: { 'dev.blazon': { font: { source: 'Kinto Type Foundry', license: 'OFL-1.1', licenseUrl: 'https://openfontlicense.org/' } } },
          },
          mono: { $value: ['Menlo', 'monospace'] },
        },
      },
    });
    data = await compileBlazonData({ ...TEST_CONFIG }, root);
    expect(data.findings.filter((f) => f.code === 'font-meta-invalid')).toEqual([]);
    open();
    await userEvent.setup().click(within(card('font.headline')).getByRole('button', { name: 'Source and license' }));
    const facts = card('font.headline').querySelector('[data-font-facts]')!;
    expect(facts.textContent).toContain('Source:Kinto Type Foundry');
    expect(facts.textContent).toContain('License:OFL-1.1');
    expect(within(card('font.headline')).getByRole('link', { name: 'https://openfontlicense.org/' })).toBeTruthy();
    expect(card('font.mono').querySelector('[data-font-facts]')).toBeNull();
  });
});

describe('the role and reason of a typeface', () => {
  it('shows them on its card with the other font facts, and escapes nothing by hand', async () => {
    const root = writeProject({
      'tokens/type.json': {
        font: {
          $type: 'fontFamily',
          headline: { $value: ['Kinto', 'sans-serif'], $extensions: { 'dev.blazon': { font: { role: 'primary', reason: '<b>Headlines</b>' } } } },
          slide: { $value: ['Arial'], $extensions: { 'dev.blazon': { font: { role: 'fallback', fallbackFor: 'Kinto' } } } },
          mono: { $value: ['Menlo', 'monospace'] },
        },
      },
    });
    data = await compileBlazonData({ ...TEST_CONFIG }, root);
    open();
    const user = userEvent.setup();
    await user.click(within(card('font.headline')).getByRole('button', { name: 'Source and license' }));
    await user.click(within(card('font.slide')).getByRole('button', { name: 'Source and license' }));
    const headline = card('font.headline').querySelector('[data-font-facts]')!;
    expect(headline.textContent).toContain('Role:primary');
    expect(headline.textContent).toContain('Why:<b>Headlines</b>');
    expect(card('font.slide').querySelector('[data-font-facts]')!.textContent).toContain('Stands in for:Kinto');
    expect(card('font.mono').querySelector('[data-font-facts]')).toBeNull();
  });
});
