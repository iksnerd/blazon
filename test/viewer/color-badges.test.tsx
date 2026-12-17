// @vitest-environment jsdom
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { acmeProject } from '../support/acme-reference';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { loadConfig } from '../../src/core/config/index.js';
import { compileBlazonData } from '../../src/core/index.js';
import { injectBlazonData } from '../../src/server/data-script.js';
import type { DocItem, BlazonData } from '../../src/types/index.js';
import { App } from '../../src/viewer/App';
import { badgeColorCodes } from '../../src/viewer/lib/theme/color-badges';
import { inkOnPaint } from '../../src/viewer/lib/theme/color';
import { linkTokenPaths } from '../../src/viewer/lib/tokens/token-links';
import { ColorText } from '../../src/viewer/components/blazon/color-text';
import { ProseHtml } from '../../src/viewer/components/blazon/prose-html';
import { PrintBookContext } from '../../src/viewer/lib/print-book';

// Wherever the viewer writes a color as text, it is a chip on screen: a small square filled with the color and no visible
// text, whose value is its accessible name and shows in a tooltip on hover and focus. The printed book has no hover, so
// there it stays a badge: a pill filled with the color, in black or white ink by contrast, with the value inside.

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

/** What the browser makes of a CSS color, so a test compares like with like. */
function normalized(property: 'background' | 'color', value: string): string {
  const probe = document.createElement('span');
  probe.style[property] = value;
  return probe.style[property];
}

function parse(html: string): HTMLElement {
  const root = document.createElement('div');
  root.innerHTML = html;
  return root;
}

const badges = (root: ParentNode) => [...root.querySelectorAll<HTMLElement>('[data-color-badge]')];
const chips = (root: ParentNode) => [...root.querySelectorAll<HTMLElement>('[data-color-chip]')];
const slots = (root: ParentNode) => [...root.querySelectorAll<HTMLElement>('[data-color-slot]')];

/** The text of the open tooltip: Base UI gives its popup no role, only the slot the shadcn wrapper sets. */
const tooltipText = () =>
  waitFor(() => {
    const popup = document.querySelector<HTMLElement>('[data-slot="tooltip-content"]');
    expect(popup).not.toBeNull();
    return popup!.textContent;
  });

/** Doc prose as the screen draws it: each color slot filled with its chip. */
function screenProse(html: string): HTMLElement {
  return render(<ProseHtml html={badgeColorCodes(html)} />).container;
}

describe('color codes written in prose on screen', () => {
  it('become chips with no visible text, the value as their accessible name, keeping the text', () => {
    const root = screenProse('<p>Light Gray #E9EBED, Indigo rgb(91, 79, 224) and #00000080.</p>');
    const found = chips(root);
    expect(found.map((c) => c.textContent)).toEqual(['#E9EBED', 'rgb(91, 79, 224)', '#00000080']);
    expect(found.map((c) => c.querySelector('.sr-only')!.textContent)).toEqual(['#E9EBED', 'rgb(91, 79, 224)', '#00000080']);
    expect(found.every((c) => c.tabIndex === 0)).toBe(true);
    expect(found[0]!.style.background).toBe(normalized('background', '#E9EBED'));
    expect(found[1]!.style.background).toBe(normalized('background', 'rgb(91, 79, 224)'));
    expect(badges(root)).toEqual([]);
    expect(root.textContent).toBe('Light Gray #E9EBED, Indigo rgb(91, 79, 224) and #00000080.');
  });

  it('show the value in the tooltip on keyboard focus', async () => {
    const root = screenProse('<p>Light Gray #E9EBED.</p>');
    await userEvent.tab();
    expect(document.activeElement).toBe(chips(root)[0]);
    expect(await tooltipText()).toBe('#E9EBED');
  });

  it('show the value in the tooltip on hover', async () => {
    const root = screenProse('<p>Light Gray #E9EBED.</p>');
    await userEvent.hover(chips(root)[0]!);
    expect(await tooltipText()).toBe('#E9EBED');
  });

  it('make a code span that is only a color its chip, not nested in code', () => {
    const root = screenProse('<p>Use <code>#3F73F8</code> for links.</p>');
    expect(chips(root)).toHaveLength(1);
    expect(chips(root)[0]!.style.background).toBe(normalized('background', '#3F73F8'));
    expect(root.querySelector('code')).toBeNull();
    expect(root.textContent).toBe('Use #3F73F8 for links.');
  });

  it('chip each color in a code span with more in it, and keep the rest as code', () => {
    const root = screenProse('<p><code>blue.500 #3F73F8</code> and <code>#2050C8 → #1B2642</code></p>');
    const codes = [...root.querySelectorAll('p > code')];
    expect(codes.map((c) => c.textContent)).toEqual(['blue.500 #3F73F8', '#2050C8 → #1B2642']);
    expect(chips(codes[0]!).map((c) => c.textContent)).toEqual(['#3F73F8']);
    expect(chips(codes[1]!).map((c) => c.textContent)).toEqual(['#2050C8', '#1B2642']);
  });

  it('leave a code or a link alone, and chip a code only once however often the pass runs', () => {
    expect(slots(parse(badgeColorCodes('<pre><code>color: #E9EBED;</code></pre><p><a href="/x">use #E9EBED</a></p>')))).toEqual([]);
    const once = badgeColorCodes('<p>#E9EBED</p>');
    expect(slots(parse(badgeColorCodes(once)))).toHaveLength(1);
  });
});

describe('color codes written in prose in the print book', () => {
  it('become badges filled with that color, in readable ink, keeping the text', () => {
    const root = parse(badgeColorCodes('<p>Light Gray #E9EBED, Indigo rgb(91, 79, 224) and #00000080.</p>', true));
    const found = badges(root);
    expect(found.map((b) => b.textContent)).toEqual(['#E9EBED', 'rgb(91, 79, 224)', '#00000080']);
    expect(found[0]!.style.background).toBe(normalized('background', '#E9EBED'));
    expect(found[0]!.style.color).toBe(normalized('color', '#000'));
    expect(found[1]!.style.background).toBe(normalized('background', 'rgb(91, 79, 224)'));
    expect(found[1]!.style.color).toBe(normalized('color', '#fff'));
    expect(root.textContent).toBe('Light Gray #E9EBED, Indigo rgb(91, 79, 224) and #00000080.');
  });

  it.each([
    ['a code block', '<pre><code>color: #E9EBED;</code></pre>'],
    ["a link's text", '<p><a href="/x">use #E9EBED</a></p>'],
    ['an attribute', '<p><a href="https://example.com/y#123456">y</a> <img alt="#E9EBED" src="a.png"></p>'],
    ['a 3-digit code, which may be an issue number', '<p>see #123 and #abc</p>'],
    ['a 4-digit or 5-digit code', '<p>#1234 #12345</p>'],
    ['a 7-digit run', '<p>#1234567</p>'],
    ['a word that merely contains hex digits', '<p>issue#E9EBED or x#E9EBED</p>'],
  ])('leave %s alone', (_, html) => {
    expect(badges(parse(badgeColorCodes(html, true)))).toEqual([]);
    expect(slots(parse(badgeColorCodes(html)))).toEqual([]);
  });

  it('badge a code only once however often it runs', () => {
    const once = badgeColorCodes('<p>#E9EBED</p>', true);
    expect(badges(parse(badgeColorCodes(once, true)))).toHaveLength(1);
  });
});

describe('color codes written in inline code in the print book', () => {
  it('make a code span that is only a color its badge, in monospace and not nested in code', () => {
    const root = parse(badgeColorCodes('<p>Use <code>#3F73F8</code> for links.</p>', true));
    const [badge] = badges(root);
    expect(badges(root)).toHaveLength(1);
    expect(badge!.tagName).toBe('CODE');
    expect(badge!.textContent).toBe('#3F73F8');
    expect(badge!.style.background).toBe(normalized('background', '#3F73F8'));
    expect(badge!.style.color).toBe(normalized('color', inkOnPaint('#3F73F8')));
    expect(root.querySelector('code code')).toBeNull();
    expect(root.textContent).toBe('Use #3F73F8 for links.');
  });

  it('badge an rgb() or rgba() code that is the whole span, and one with an alpha channel', () => {
    const root = parse(badgeColorCodes('<p><code>rgb(63, 115, 248)</code> <code>#0F172A8C</code></p>', true));
    expect(badges(root).map((b) => b.textContent)).toEqual(['rgb(63, 115, 248)', '#0F172A8C']);
  });

  it('badge each color in a code span with more in it, and keep the rest as code', () => {
    const root = parse(badgeColorCodes('<p><code>blue.500 #3F73F8</code> and <code>#2050C8 → #1B2642</code></p>', true));
    const codes = [...root.querySelectorAll('p > code')];
    expect(codes).toHaveLength(2);
    expect(codes[0]!.textContent).toBe('blue.500 #3F73F8');
    expect(badges(codes[0]!).map((b) => b.textContent)).toEqual(['#3F73F8']);
    expect(codes[1]!.textContent).toBe('#2050C8 → #1B2642');
    expect(badges(codes[1]!).map((b) => b.textContent)).toEqual(['#2050C8', '#1B2642']);
  });

  it('leave a code span without a color, and a color that is part of a longer word, as they are', () => {
    const html = '<p><code>--pm-blue</code> <code>issue#E9EBED</code> <code>#123</code></p>';
    for (const print of [true, false]) {
      const root = parse(badgeColorCodes(html, print));
      expect(badges(root)).toEqual([]);
      expect(slots(root)).toEqual([]);
      expect(root.innerHTML).toBe(html);
    }
  });

  it('badge a code span once however often the pass runs', () => {
    const once = badgeColorCodes('<p><code>#E9EBED</code> <code>a #E9EBED</code></p>', true);
    expect(badges(parse(badgeColorCodes(once, true)))).toHaveLength(2);
  });
});

describe('color codes in the text the viewer prints itself', () => {
  it('are chips in that color, with the text around them kept', () => {
    const { container } = render(<ColorText text="Blue #3F73F8 and rgb(1, 2, 3), not #123." />);
    const found = chips(container);
    expect(found.map((c) => c.textContent)).toEqual(['#3F73F8', 'rgb(1, 2, 3)']);
    expect(found[0]!.style.background).toBe(normalized('background', '#3F73F8'));
    expect(badges(container)).toEqual([]);
    expect(container.textContent).toBe('Blue #3F73F8 and rgb(1, 2, 3), not #123.');
  });

  it('keep the value in view as a pill in the print book, with no tooltip', () => {
    const { container } = render(
      <PrintBookContext value>
        <ColorText text="Blue #3F73F8." />
      </PrintBookContext>,
    );
    const [badge] = badges(container);
    expect(badge!.textContent).toBe('#3F73F8');
    expect(badge!.style.background).toBe(normalized('background', '#3F73F8'));
    expect(chips(container)).toEqual([]);
    expect(container.querySelector('.sr-only')).toBeNull();
  });

  it('are plain text when there is no color in it', () => {
    const { container } = render(<ColorText text="A 4 : 1 ratio, issue #123" />);
    expect(chips(container)).toEqual([]);
    expect(badges(container)).toEqual([]);
    expect(container.textContent).toBe('A 4 : 1 ratio, issue #123');
  });
});

describe('token paths written in prose', () => {
  const html = (path: string, print = false) => parse(linkTokenPaths(`<p><code>${path}</code></p>`, data, print));
  const tokenSlots = (root: ParentNode) => [...root.querySelectorAll<HTMLElement>('[data-token-slot]')];
  const names = (root: ParentNode) => [...root.querySelectorAll<HTMLElement>('a.blazon-token-link')];

  it('are a slot on screen for a color token, and a gradient token', () => {
    expect(tokenSlots(html('color.primary.indigo')).map((slot) => [slot.dataset.tokenPath, slot.dataset.tokenPaint])).toEqual([['color.primary.indigo', '#5B4FE0']]);
    expect(tokenSlots(html('gradient.indigoBlue'))[0]!.dataset.tokenPaint).toMatch(/linear-gradient/);
    expect(badges(html('color.primary.indigo'))).toEqual([]);
  });

  it('are badges filled with the token color in the print book, keeping the path and the link', () => {
    const root = html('color.primary.indigo', true);
    const [badge] = badges(root);
    expect(badge!.textContent).toBe('color.primary.indigo');
    expect(badge!.style.background).toBe(normalized('background', '#5B4FE0'));
    expect(badge!.style.color).toBe(normalized('color', '#fff'));
    expect(badge!.closest('a.blazon-token-link')).not.toBeNull();
    expect(tokenSlots(root)).toEqual([]);
    expect(badges(html('gradient.indigoBlue', true))[0]!.style.background).toMatch(/linear-gradient/);
  });

  it('are plain links for a group, which has no single color, written with or without .*', () => {
    for (const [path, print] of [
      ['color.primary.*', false],
      ['color.primary.*', true],
      ['color.primary', false],
      ['color.primary', true],
    ] as const) {
      const root = html(path, print);
      expect(badges(root)).toEqual([]);
      expect(tokenSlots(root)).toEqual([]);
      expect(names(root)).toHaveLength(1);
    }
  });

  it('are plain links for a token that is not a color', () => {
    expect(badges(html('radius.card'))).toEqual([]);
    expect(tokenSlots(html('radius.card'))).toEqual([]);
  });
});

describe('color token paths inside longer code and in table cells', () => {
  const link = (markup: string, print = false) => parse(linkTokenPaths(markup, data, print));
  const slots = (root: ParentNode) => [...root.querySelectorAll<HTMLElement>('[data-token-slot]')].map((slot) => slot.dataset.tokenPath);

  it('are a slot for each color path in a code span with more in it, the rest staying code', () => {
    const root = link('<p><code>blazon can color.primary.indigo color.primary.orange --role ui</code></p>');
    expect(slots(root)).toEqual(['color.primary.indigo', 'color.primary.orange']);
    expect(root.textContent).toBe('blazon can color.primary.indigo color.primary.orange --role ui');
    expect([...root.querySelectorAll('code')].map((code) => code.textContent)).toEqual(['blazon can ', ' ', ' --role ui']);
  });

  it('leave a path that is not a color, and a group, as code', () => {
    const root = link('<p><code>use radius.card with color.primary.*</code></p>');
    expect(slots(root)).toEqual([]);
    expect(root.querySelector('code')!.textContent).toBe('use radius.card with color.primary.*');
  });

  it('keep a color mark inside the span beside the slot', () => {
    const root = link('<p><code>color.primary.indigo <span data-color-slot>#5B4FE0</span></code></p>');
    expect(slots(root)).toEqual(['color.primary.indigo']);
    expect(root.querySelector('[data-color-slot]')!.textContent).toBe('#5B4FE0');
  });

  it('are a badge in the print book', () => {
    const root = link('<p><code>blazon can color.primary.indigo --role ui</code></p>', true);
    expect(slots(root)).toEqual([]);
    expect([...root.querySelectorAll('.blazon-badge')].map((b) => b.textContent)).toEqual(['color.primary.indigo']);
  });

  it('are a slot for a table cell that holds only a color path', () => {
    const root = link('<table><tr><td>color.primary.indigo</td><td>Indigo</td><td>radius.card</td></tr></table>');
    expect(slots(root)).toEqual(['color.primary.indigo']);
    expect([...root.querySelectorAll('td')].map((td) => td.textContent)).toEqual(['color.primary.indigo', 'Indigo', 'radius.card']);
  });
});

describe('a color token name on screen', () => {
  const prose = (path: string) => render(<ProseHtml html={linkTokenPaths(`<p>See <code>${path}</code> here.</p>`, data)} />).container;

  it('is the plain name behind a dot in the token color, linked to its page, with no fill', () => {
    const root = prose('color.primary.indigo');
    const link = root.querySelector<HTMLAnchorElement>('a.blazon-token-link')!;
    expect(link.getAttribute('href')).toContain('token=color.primary.indigo');
    expect(link.querySelector('code')!.textContent).toBe('color.primary.indigo');
    expect((link.querySelector('[data-token-dot]') as HTMLElement).style.background).toBe(normalized('background', '#5B4FE0'));
    expect(badges(root)).toEqual([]);
    expect(link.querySelector('code')!.classList.contains('blazon-badge')).toBe(false);
    expect(root.textContent).toBe('See color.primary.indigo here.');
    expect(link.getAttribute('aria-label')).toBe('color.primary.indigo: #5B4FE0');
  });

  it('shows the path and the value in the tooltip on keyboard focus', async () => {
    const root = prose('color.primary.indigo');
    await userEvent.tab();
    expect(document.activeElement).toBe(root.querySelector('a.blazon-token-link'));
    expect(await tooltipText()).toBe('color.primary.indigo: #5B4FE0');
  });

  it('shows the path and the value in the tooltip on hover', async () => {
    const root = prose('color.primary.indigo');
    await userEvent.hover(root.querySelector('a.blazon-token-link')!);
    expect(await tooltipText()).toBe('color.primary.indigo: #5B4FE0');
  });

  it('has no dot for a group', () => {
    const root = prose('color.primary.*');
    expect(root.querySelector('[data-token-dot]')).toBeNull();
    expect(root.querySelector('a.blazon-token-link code')!.textContent).toBe('color.primary.*');
  });

  it('keeps the pill in the print book and mounts no tooltip', () => {
    const markup = linkTokenPaths('<p><code>color.primary.indigo</code></p>', data, true);
    const root = parse(markup);
    expect(badges(root).map((b) => b.textContent)).toEqual(['color.primary.indigo']);
    expect(root.querySelector('[data-token-dot]')).toBeNull();
  });
});

function open(hash: string, brand: BlazonData = data) {
  document.head.innerHTML = new DOMParser().parseFromString(injectBlazonData('<html><head></head><body></body></html>', brand), 'text/html').head.innerHTML;
  window.location.hash = hash;
  return render(<App />);
}

describe('color chips in the viewer', () => {
  it("show a color in a page's own description, under its title, as a chip", () => {
    const doc: DocItem = {
      slug: 'guide',
      filePath: 'docs/guide.md',
      title: 'Guide',
      order: 99,
      meta: { description: 'The blue is #3F73F8 and the ink is #0F172A.' },
      sections: [],
      markdown: '',
      html: '<h2>Body</h2><p>Text.</p>',
    };
    open('#doc/guide', { ...data, docs: [...data.docs, doc] });
    const header = document.querySelector<HTMLElement>('main section p.text-base')!;
    expect(chips(header).map((c) => c.textContent)).toEqual(['#3F73F8', '#0F172A']);
    expect(header.textContent).toBe('The blue is #3F73F8 and the ink is #0F172A.');
  });

  it("show a guideline page's hex codes as chips", () => {
    const doc: DocItem = {
      slug: 'guide',
      filePath: 'docs/guide.md',
      title: 'Guide',
      order: 99,
      meta: {},
      sections: [],
      markdown: '',
      html: '<h2>Grays</h2><p>Light Gray #E9EBED.</p>',
    };
    open('#doc/guide', { ...data, docs: [...data.docs, doc] });
    const chip = chips(document.body).find((c) => c.textContent === '#E9EBED')!;
    expect(chip.style.background).toBe(normalized('background', '#E9EBED'));
    expect(screen.getByRole('main').textContent).toContain('Light Gray #E9EBED.');
  });

  it('show a color or gradient card as a swatch and a name, with the value in the tooltip and as text for a screen reader', () => {
    const doc: DocItem = {
      slug: 'guide',
      filePath: 'docs/guide.md',
      title: 'Guide',
      order: 99,
      meta: {},
      sections: [],
      markdown: '',
      html: '<h2>Tokens</h2><!-- blazon:tokens color.primary.indigo gradient.indigoBlue radius.card -->',
    };
    open('#doc/guide', { ...data, docs: [...data.docs, doc] });
    const card = (tokenPath: string) => document.querySelector<HTMLElement>(`main button[data-token="${tokenPath}"]`)!;
    const indigo = card('color.primary.indigo');
    // No boxed value in the card: the square, the name, and the value only as hidden text
    expect(badges(indigo)).toEqual([]);
    expect(chips(indigo)).toEqual([]);
    expect((indigo.querySelector('[data-swatch]') as HTMLElement).style.background).toBe(normalized('background', '#5B4FE0'));
    expect([...indigo.querySelectorAll('.sr-only')].map((el) => el.textContent)).toEqual(['color.primary.indigo', '#5B4FE0']);
    const gradient = card('gradient.indigoBlue');
    expect(badges(gradient)).toEqual([]);
    expect((gradient.querySelector('[data-swatch]') as HTMLElement).style.background).toMatch(/linear-gradient/);
    // A token that is not a color keeps its value in the card
    expect(badges(card('radius.card'))).toEqual([]);
    expect(card('radius.card').textContent).toContain('24px');
  });

  it('show the color value in the all-tokens table as a chip, for colors only', () => {
    open('#tokens/all?token=color.primary.indigo');
    const row = (tokenPath: string) => document.querySelector<HTMLElement>(`main tr[data-token="${tokenPath}"]`)!;
    const [chip] = chips(row('color.primary.indigo'));
    expect(chip!.textContent).toBe('#5B4FE0');
    expect(chip!.style.background).toBe(normalized('background', '#5B4FE0'));
    // The page that holds the first token of another type
    cleanup();
    const other = data.tokens.items.find((t) => t.type !== 'color' && t.type !== 'gradient')!;
    open(`#tokens/all?token=${other.path}`);
    expect(chips(row(other.path))).toEqual([]);
  });

  it("show each semantic color's value on the Colors page as a chip in its own color, not a second tab stop in the row", () => {
    open('#tokens/colors');
    const roles = [...document.querySelectorAll<HTMLElement>('main tr[data-token]')].filter((row) => chips(row).length > 0 && row.querySelector('.font-mono.text-sm'));
    expect(roles.length).toBeGreaterThan(0);
    for (const role of roles) {
      const token = data.tokens.items.find((t) => t.path === role.dataset.token)!;
      expect(chips(role)[0]!.style.background, token.path).toBe(normalized('background', String(token.value)));
      expect(chips(role)[0]!.hasAttribute('tabindex')).toBe(false);
    }
  });
});
