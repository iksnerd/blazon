// @vitest-environment jsdom
import { describe, it, expect, beforeAll, afterEach, vi } from 'vitest';
import { acmeProject } from '../support/acme-reference';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { loadConfig } from '../../src/core/config/index.js';
import { compileBlazonData } from '../../src/core/index.js';
import { injectBlazonData } from '../../src/server/data-script.js';
import type { Asset, BlazonData, DocItem } from '../../src/types/index.js';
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

/** Opens the viewer the way a browser does: the data script blazon build writes, then a hash route. */
function openViewer(hash: string, brand: BlazonData = data) {
  document.head.innerHTML = new DOMParser().parseFromString(injectBlazonData('<html><head></head><body></body></html>', brand), 'text/html').head.innerHTML;
  window.location.hash = hash;
  return render(<App />);
}

function main() {
  return within(screen.getByRole('main'));
}

describe('doc pages', () => {
  it('opens a doc with its cover, its sections and the logo usage tiles', () => {
    const doc = data.docs.find((d) => d.title === 'Logotype')!;
    openViewer(`#doc/${doc.slug}`);

    expect(main().getByRole('heading', { level: 1, name: 'Logotype' })).toBeTruthy();
    expect(main().getByText('System elements', { selector: 'p' })).toBeTruthy();
    expect(main().getByRole('heading', { level: 2, name: 'Anatomy' })).toBeTruthy();
    expect(main().getByText('On dark backgrounds')).toBeTruthy();
    expect(main().getByText('System elements / Logotype')).toBeTruthy();
  });

  it('lists every doc in the navigation under its group', () => {
    openViewer('');
    const nav = within(screen.getByRole('navigation', { name: 'Brand book' }));
    expect(nav.getByText('System elements')).toBeTruthy();
    expect(nav.getByRole('link', { name: 'Logotype' })).toBeTruthy();
  });

  it('opens the first doc when there is no hash', () => {
    openViewer('');
    expect(main().getByRole('heading', { level: 1, name: data.docs[0]!.title })).toBeTruthy();
  });
});

describe('navigating', () => {
  it('follows hash changes', async () => {
    openViewer('#tokens/colors');
    await act(async () => {
      window.location.hash = '#review';
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(main().getByRole('heading', { level: 1, name: 'Review' })).toBeTruthy();
  });

  it('says so when a page does not exist', () => {
    openViewer('#nowhere');
    expect(main().getByRole('heading', { level: 1, name: '404' })).toBeTruthy();
    expect(main().getByText('Not found')).toBeTruthy();
  });
});

/** Records what the viewer puts on the clipboard. */
function stubClipboard(): string[] {
  const copied: string[] = [];
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: vi.fn(async (text: string) => void copied.push(text)) },
  });
  return copied;
}

async function click(element: HTMLElement) {
  await act(async () => {
    fireEvent.click(element);
  });
}

/** The swatch button of a color card: the brand tile comes first, icon palettes repeat the value further down. */
const swatchOf = (tokenPath: string) => document.querySelector<HTMLElement>(`main button[data-token="${tokenPath}"]`)!;

/** Opens a Base UI menu the way a pointer does: its trigger opens on press, not on the click event. */
async function openMenu(trigger: HTMLElement) {
  await userEvent.click(trigger);
}

describe('colors', () => {
  it('prints the deck specs on each brand color, in a hover card beside the hex on its card', async () => {
    openViewer('#tokens/colors');
    expect(swatchOf('color.primary.indigo').closest('[data-slot="card"]')!.textContent).toContain('HEX #5B4FE0');
    await userEvent.setup().hover(swatchOf('color.primary.indigo'));
    expect(await screen.findByText('CMYK 75 78 0 0')).toBeTruthy();
    expect(screen.getByText('PMS 2725 C')).toBeTruthy();
    expect(screen.getByText('RGB 91 79 224')).toBeTruthy();
  });

  it('writes a RAL number as RAL on the color card', async () => {
    const items = data.tokens.items.map((t) => (t.path === 'color.primary.indigo' ? { ...t, blazon: { ...t.blazon, print: { ...t.blazon.print, ral: '5012' } } } : t));
    openViewer('#tokens/colors', { ...data, tokens: { ...data.tokens, items } });
    await userEvent.setup().hover(swatchOf('color.primary.indigo'));
    expect(await screen.findByText('PMS 2725 C')).toBeTruthy();
    expect(screen.getByText('RAL 5012')).toBeTruthy();
  });

  it('copies a color as its CSS variable', async () => {
    const copied = stubClipboard();
    openViewer('#tokens/colors');
    await click(swatchOf('color.primary.indigo'));
    expect(copied).toEqual(['var(--color-primary-indigo)']);
  });

  it('shows the documented proportions of the palette', () => {
    openViewer('#tokens/colors');
    // Each bucket shows on the bar and again in the legend
    expect(main().getAllByText('60% Neutral').length).toBeGreaterThan(0);
    expect(main().getAllByText('30% Primary').length).toBeGreaterThan(0);
  });

  it('shows a second proportion whose buckets are named, not groups', () => {
    openViewer('#tokens/colors');
    const bucket = (label: string) => [...document.querySelectorAll<HTMLElement>('main [data-bucket]')].find((b) => b.textContent === label);
    expect(bucket('25% Light to medium neutrals')).toBeTruthy();
    expect(bucket('10% Accent colors')).toBeTruthy();
    // A bucket is painted with its tokens' colors
    expect(bucket('50% White')!.querySelector<HTMLElement>('[data-swatch]')!.style.background).toBe('rgb(255, 255, 255)');
  });

  it('shows token cards in the Acme icon and illustration pages, every path resolving', () => {
    for (const slug of ['icons', 'illustration']) {
      openViewer(`#doc/${slug}`);
      expect(document.querySelectorAll('main [data-token]').length).toBeGreaterThan(3);
      expect(main().queryByText(/^No token at/)).toBeNull();
      cleanup();
    }
  });

  it('keeps web color usage on its own group, apart from the product ramps', () => {
    openViewer('#tokens/colors');
    const bar = [...document.querySelectorAll<HTMLElement>('main [data-bucket]')].find((b) => b.textContent === '50% White')!;
    const section = bar.closest('section')!;
    expect(within(section).getByText('color.webUsage')).toBeTruthy();
  });

  it('shows semantic roles with the palette color they point to', () => {
    openViewer('#tokens/colors');
    expect(main().getAllByText('color.primary.indigo').length).toBeGreaterThan(0);
  });
});

/** A row of the font scale, and its spec badges read as the deck label: "Inter Semibold 64/72px". */
const styleRow = (tokenPath: string) => document.querySelector<HTMLElement>(`main tr[data-token="${tokenPath}"]`)!;
const specOf = (tokenPath: string) =>
  [...styleRow(tokenPath).querySelectorAll('[data-slot="badge"]')]
    .map((badge) => badge.textContent)
    .filter((text) => text !== 'Not loaded here')
    .join(' ');

describe('typography', () => {
  it('sets each style in itself with the deck label, the sample held to 44px', () => {
    openViewer('#tokens/typography');
    expect(specOf('type.h1')).toBe('Inter Semibold 64/72px');
    expect(styleRow('type.h1').querySelector<HTMLElement>('.truncate')!.style.fontSize).toBe('44px');
    expect(main().getAllByText('Space Grotesk').length).toBeGreaterThan(0);
  });

  it('copies a style as its typography.css class name', async () => {
    const copied = stubClipboard();
    openViewer('#tokens/typography');
    await click(within(styleRow('type.h1')).getByText(/quick brown fox/));
    expect(copied).toEqual(['type-h1']);
  });
});

describe('typefaces', () => {
  it('shows each typeface once, not again for a token that only aliases it', () => {
    openViewer('#tokens/typography');
    const typefaces = main().getByRole('heading', { level: 2, name: 'Typefaces' }).closest('section')!;
    const names = within(typefaces as HTMLElement)
      .getAllByText((_, el) => el?.getAttribute('data-slot') === 'card-title')
      .map((el) => el.textContent);
    expect(names.filter((n) => n === 'Space Grotesk')).toHaveLength(1);
    expect(names).toEqual(expect.arrayContaining(['Space Grotesk', 'Inter', 'Noto Sans JP']));
  });
});

describe('dimensions', () => {
  it('shows radii, but not font dimensions', () => {
    openViewer('#tokens/dimensions');
    expect(main().getByRole('heading', { level: 2, name: 'Radius' })).toBeTruthy();
    expect(main().queryByText('font.letterSpacing')).toBeNull();
  });
});

describe('all tokens and search', () => {
  it('lists every token in a table', () => {
    openViewer('#tokens/all');
    // 25 to a page, and a header row
    expect(main().getAllByRole('row').length).toBe(Math.min(25, data.tokens.items.length) + 1);
  });

  it('searches tokens and pages from the sidebar', async () => {
    openViewer('#tokens/colors');
    await act(async () => {
      fireEvent.change(screen.getByRole('combobox', { name: 'Search' }), { target: { value: 'Indigo' } });
      // Enter closes the suggestions, which hide the page from assistive technology while open
      fireEvent.keyDown(screen.getByRole('combobox', { name: 'Search' }), { key: 'Enter' });
    });
    expect(main().getByRole('heading', { level: 1, name: 'Results for "indigo"' })).toBeTruthy();
    expect(main().getByRole('link', { name: /Logotype/ })).toBeTruthy();
    await click(main().getByRole('tab', { name: /^Tokens/ }));
    expect(main().getAllByText('color.primary.indigo', { selector: 'code' }).length).toBeGreaterThan(0);
  });

  it('ends the search when the reader picks a page', async () => {
    openViewer('#tokens/colors');
    await act(async () => {
      fireEvent.change(screen.getByRole('combobox', { name: 'Search' }), { target: { value: 'indigo' } });
    });
    await act(async () => {
      window.location.hash = '#review';
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(main().getByRole('heading', { level: 1, name: 'Review' })).toBeTruthy();
    expect((screen.getByRole('combobox', { name: 'Search' }) as HTMLInputElement).value).toBe('');
  });
});

describe('site search', () => {
  const box = () => screen.getByRole('combobox', { name: 'Search' });

  it('opens a list of suggestions as the reader types', async () => {
    openViewer('#tokens/colors');
    expect(box().getAttribute('aria-expanded')).toBe('false');
    await act(async () => {
      fireEvent.change(box(), { target: { value: data.docs[0]!.title.slice(0, 3) } });
    });
    expect(box().getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('listbox')).toBeTruthy();
  });

  it('says so when nothing matches', async () => {
    openViewer('#tokens/colors');
    await act(async () => {
      fireEvent.change(box(), { target: { value: 'zzzz-no-such-thing' } });
    });
    expect(await screen.findByText('No matches')).toBeTruthy();
  });

  it('opens a chosen page and ends the search', async () => {
    openViewer('#tokens/colors');
    const doc = data.docs[0]!;
    await act(async () => {
      fireEvent.change(box(), { target: { value: doc.title } });
    });
    await click(screen.getAllByRole('option', { name: doc.title })[0]!);
    expect(window.location.hash).toBe(`#doc/${doc.slug}`);
    expect((box() as HTMLInputElement).value).toBe('');
  });

  it('opens a chosen token on the page that holds it', async () => {
    openViewer('#doc/' + data.docs[0]!.slug);
    const token = data.tokens.items.find((t) => t.type === 'color')!;
    await act(async () => {
      fireEvent.change(box(), { target: { value: token.path } });
    });
    await click(screen.getAllByRole('option', { name: new RegExp(`^${token.path.replaceAll('.', '\\.')}`) })[0]!);
    expect(window.location.hash).toBe(`#tokens/colors?token=${token.path}`);
    expect((box() as HTMLInputElement).value).toBe('');
  });

  it('keeps Enter on the full results when no suggestion is highlighted', async () => {
    openViewer('#tokens/colors');
    const query = data.docs[0]!.title;
    await act(async () => {
      fireEvent.change(box(), { target: { value: query } });
    });
    await act(async () => {
      fireEvent.keyDown(box(), { key: 'Enter' });
    });
    expect(main().getByRole('heading', { level: 1, name: `Results for "${query.toLowerCase()}"` })).toBeTruthy();
  });
});

describe('review', () => {
  it('lists what blazon check found', () => {
    openViewer('#review');
    expect(main().getByRole('heading', { level: 2, name: 'Warnings' })).toBeTruthy();
    // The color in the message is a chip with no visible text, so the sentence is split across elements: find it by its whole text
    const message = main().getByText((_, el) => el?.tagName === 'P' && el.textContent === 'Label copied from pink.light; the guide draws this swatch #F472B6');
    const chip = message.querySelector<HTMLElement>('[data-color-chip]')!;
    expect(chip.textContent).toBe('#F472B6');
    expect(chip.querySelector('.sr-only')!.textContent).toBe('#F472B6');
    expect(chip.style.background).toBeTruthy();
  });

  it('shows a color token name in a guideline page with its value in a tooltip on focus', async () => {
    const doc: DocItem = {
      slug: 'guide',
      filePath: 'docs/guide.md',
      title: 'Guide',
      order: 99,
      meta: {},
      sections: [],
      markdown: '',
      html: '<h2>Tokens</h2><p><code>color.primary.indigo</code></p>',
    };
    openViewer('#doc/guide', { ...data, docs: [...data.docs, doc] });
    const link = document.querySelector<HTMLAnchorElement>('main a.blazon-token-link')!;
    expect(link.querySelector('[data-token-dot]')).not.toBeNull();
    act(() => link.focus());
    await waitFor(() => expect(document.querySelector('[data-slot="tooltip-content"]')?.textContent).toBe('color.primary.indigo: #5B4FE0'));
  });

  it('says when there is nothing to review', () => {
    openViewer('#review', { ...data, findings: [] });
    expect(main().getByText('blazon check found nothing to review.')).toBeTruthy();
  });

  describe('approved', () => {
    type Review = NonNullable<BlazonData['tokens']['items'][number]['blazon']['review']>;

    /** The brand with the first tokens' reviews set, and no other approved item. */
    const approving = (reviews: Review[], findings: BlazonData['findings'] = []): BlazonData => {
      const items: BlazonData['tokens']['items'] = data.tokens.items.map((t) => ({ ...t, blazon: { ...t.blazon, review: undefined } }));
      reviews.forEach((review, i) => (items[i]!.blazon = { ...items[i]!.blazon, review }));
      return { ...data, findings, tokens: { ...data.tokens, items, groupMeta: [] }, assets: { ...data.assets, logos: [], icons: [], custom: {} } };
    };
    const rows = () =>
      main()
        .getAllByRole('listitem')
        .filter((li) => li.textContent?.includes('Approved'));

    it('lists who approved a value and when, with the note', () => {
      openViewer('#review', approving([{ status: 'ok', by: 'A. Person', at: '2026-10-28', note: 'Checked against the deck' }]));
      expect(main().getByRole('heading', { level: 2, name: 'Approved' })).toBeTruthy();
      expect(main().getByText('Approved by A. Person on 2026-10-28. Checked against the deck')).toBeTruthy();
      expect(main().getByText('no value recorded')).toBeTruthy();
    });

    it('says what is missing when an approval has only some of it', () => {
      openViewer('#review', approving([{ status: 'ok', by: 'A. Person' }, { status: 'ok', at: '2026-10-28', value: 'abcdef012345' }, { status: 'ok' }]));
      expect(main().getByText('Approved by A. Person')).toBeTruthy();
      expect(main().getByText('Approved on 2026-10-28')).toBeTruthy();
      expect(main().getByText('Approved, with no name or date recorded')).toBeTruthy();
      expect(main().getByText('value recorded')).toBeTruthy();
    });

    it('marks an approval whose value changed, and lists it first', () => {
      const [first, second] = [data.tokens.items[0]!, data.tokens.items[1]!];
      const stale = {
        code: 'approval-stale',
        severity: 'warning',
        path: second.path,
        message: 'The value changed after review.status was set to ok',
      } as BlazonData['findings'][number];
      openViewer(
        '#review',
        approving(
          [
            { status: 'ok', by: 'A', at: '2026-10-01', value: 'aaaaaaaaaaaa' },
            { status: 'ok', by: 'B', at: '2026-10-02', value: 'bbbbbbbbbbbb' },
          ],
          [stale],
        ),
      );
      expect(main().getByText('changed since')).toBeTruthy();
      expect(rows()[0]!.textContent).toContain('Approved by B');
      expect(rows()[1]!.textContent).toContain('Approved by A');
      expect(first.path).not.toBe(second.path);
    });

    it('has no Approved section when nothing is approved', () => {
      openViewer('#review', approving([]));
      expect(main().queryByRole('heading', { level: 2, name: 'Approved' })).toBeNull();
    });
  });
});

describe('reference fixture: icons and remaining chapters', () => {
  it('ships Feather system icons drawn at the deck stroke of 1.5px on the 24 grid', () => {
    const icons = data.assets.icons;
    expect(icons.length).toBeGreaterThanOrEqual(6);
    for (const icon of icons) {
      expect(icon.format).toBe('svg');
      expect(icon.viewBox).toBe('0 0 24 24');
      expect(icon.svg).toContain('stroke-width="1.5"');
    }
  });

  it('shows the deck examples inline in the guideline pages, every asset resolving', () => {
    for (const title of ['Logotype', 'Icons', 'Illustration', 'Photography', 'Patterns', 'Diagrams', 'Motion', 'Social templates', 'Applications']) {
      const doc = data.docs.find((d) => d.title === title)!;
      openViewer(`#doc/${doc.slug}`);
      expect(document.querySelectorAll('main figure img').length, title).toBeGreaterThan(0);
      expect(main().queryByText(/^No asset at/), title).toBeNull();
      cleanup();
    }
  });

  it('holds every standard section, each page naming the ones it holds', () => {
    for (const doc of data.docs) expect(doc.sections.length, doc.slug).toBeGreaterThan(0);
    expect(data.findings.filter((f) => f.code === 'section-missing' || f.code === 'section-invalid')).toEqual([]);
    expect(data.docs.find((d) => d.slug === 'patterns')!.sections).toEqual(['patterns']);
    expect(data.docs.find((d) => d.title === '3D graphics')!.sections).toEqual(['3d']);
  });

  it('draws its image-led sections from sidecars and the assets block, not from page prose', () => {
    const block = (title: string, id: string) => {
      openViewer(`#doc/${data.docs.find((d) => d.title === title)!.slug}`);
      return document.querySelector<HTMLElement>(`main [data-section-asset="${id}"]`);
    };
    const lifestyle = block('Photography', 'photography/lifestyle')!;
    expect(within(lifestyle).getByRole('heading', { name: 'Lifestyle' })).toBeTruthy();
    expect(within(lifestyle).getByText('Candid and real scenarios')).toBeTruthy();
    expect(within(lifestyle).getByText('Source: acme-brand-guidelines, slide 58')).toBeTruthy();
    expect(within(document.querySelector<HTMLElement>('main [data-section-end="photography"]')!).getByText('Not specified')).toBeTruthy();
    cleanup();
    const twoD = block('Patterns', 'patterns/patterns-2d')!;
    expect(within(twoD).getByText("Don't")).toBeTruthy();
    expect(within(twoD).getByText('Use opacity or any blending mode.')).toBeTruthy();
    cleanup();
    for (const [title, id] of [
      ['Motion', 'motion/video-bumpers'],
      ['Applications', 'applications/swag'],
    ]) {
      const el = block(title!, id!);
      expect(el, id).not.toBeNull();
      expect(el!.querySelector('h3 + p'), id).not.toBeNull();
      cleanup();
    }
    const spot = block('Illustration', 'illustrations/spot-illustrations')!;
    expect(within(spot).getByRole('heading', { name: 'Spot illustrations' })).toBeTruthy();
    expect(within(spot).getByText('Use fragments of objects instead of the object itself, whenever possible.')).toBeTruthy();
    cleanup();
    expect(block('Diagrams', 'diagrams/diagram-2d-pills')!.querySelector('h3 + p')).not.toBeNull();
    expect(within(document.querySelector<HTMLElement>('main [data-section-end="diagrams"]')!).getByText('Not specified')).toBeTruthy();
    cleanup();
    // The deck gives 3D graphics no words per image, so they carry a title and a source only
    expect(within(block('3D graphics', '3d-graphics/login-box')!).getByRole('heading', { name: 'Login box' })).toBeTruthy();
    cleanup();
  });

  it('covers the deck slides that are only pictures: tagline, 3D graphics, bumpers and design samples', () => {
    const shows = (title: string, ids: string[]) => {
      openViewer(`#doc/${data.docs.find((d) => d.title === title)!.slug}`);
      for (const id of ids) expect(document.querySelector(`main figure[data-asset="${id}"] img`), `${title}: ${id}`).not.toBeNull();
      cleanup();
    };
    shows('Typography', ['typography/tagline', 'typography/web-typography']);
    shows('3D graphics', ['3d-graphics/shield-ribbons', '3d-graphics/icon-cubes', '3d-graphics/login-box']);
    shows('Motion', ['motion/video-bumpers', 'motion/bumper-colors', 'motion/examples']);
    shows('Applications', [
      'applications/resources',
      'applications/covers',
      'applications/swag',
      'applications/stationery',
      'applications/product-screens',
      'applications/posters-and-banners',
    ]);
  });

  it('documents photography, patterns and diagrams in deck order, and the social templates', () => {
    const titles = data.docs.map((d) => d.title);
    const at = (t: string) => titles.indexOf(t);
    expect(at('Illustration')).toBeLessThan(at('Photography'));
    expect(at('Photography')).toBeLessThan(at('Patterns'));
    expect(at('Patterns')).toBeLessThan(at('3D graphics'));
    expect(at('3D graphics')).toBeLessThan(at('Diagrams'));
    expect(at('Diagrams')).toBeLessThan(at('Motion'));
    expect(at('Social templates')).toBeGreaterThan(at('Containers and layout'));
    expect(at('Applications')).toBeGreaterThan(at('Social templates'));
  });
});

describe('assets', () => {
  it('shows each raster logo as an image with its size, a download link and Copy URL', async () => {
    const copied = stubClipboard();
    openViewer('#assets/logos');
    const card = main().getByAltText('logotype-black').closest<HTMLElement>('[data-slot="card"]')!;
    expect(within(card).getByText('PNG, 1200 × 360, 2 KB')).toBeTruthy();
    expect(within(card).getByRole('link', { name: 'Download' }).getAttribute('href')).toBe('brand-assets/logos/logotype-black.png');
    await openMenu(within(card).getByRole('button', { name: 'Copy logotype-black' }));
    await click(await screen.findByRole('menuitem', { name: 'Copy URL' }));
    expect(copied[0]).toMatch(/\/brand-assets\/logos\/logotype-black\.png$/);
  });

  it('never inlines SVG markup, and copies it only after sanitizing', async () => {
    const hostile: Asset = {
      ...data.assets.logos[0]!,
      name: 'star',
      format: 'svg',
      filePath: 'icons/star.svg',
      url: 'brand-assets/icons/star.svg',
      svg: '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(2)</script><path class="a" d="M0 0h1"/></svg>',
    };
    const copied = stubClipboard();
    openViewer('#assets/icons', { ...data, assets: { ...data.assets, icons: [hostile] } });

    expect(main().getByAltText('star').tagName).toBe('IMG');
    expect(document.querySelector('main svg path.a')).toBeNull();

    await openMenu(main().getByRole('button', { name: 'Copy star' }));
    await click(await screen.findByRole('menuitem', { name: 'Copy SVG' }));
    await openMenu(main().getByRole('button', { name: 'Copy star' }));
    await click(await screen.findByRole('menuitem', { name: 'Copy JSX' }));
    expect(copied[0]).toContain('<path');
    expect(copied.join('')).not.toMatch(/onload|<script|alert/);
    expect(copied[1]).toContain('export function StarIcon(props');
    expect(copied[1]).toContain('className="a"');
  });
});

describe('the brand book wears the brand', () => {
  it('applies the brand theme and fonts to the page', () => {
    openViewer('#tokens/colors');
    const root = document.documentElement.style;
    expect(root.getPropertyValue('--blazon-accent')).toBe('#5B4FE0');
    expect(root.getPropertyValue('--blazon-font-display')).toBe("'Space Grotesk', Inter, sans-serif");
    expect(document.title).toBe(data.title);
  });

  it('takes the corner radius from the brand when the theme maps one', () => {
    openViewer('#tokens/colors', { ...data, theme: { ...data.theme, radius: '0px' } });
    expect(document.documentElement.style.getPropertyValue('--blazon-radius')).toBe('0px');
  });

  it('switches to dark mode with the logo made for dark backgrounds, and remembers it', async () => {
    localStorage.clear();
    openViewer('#tokens/colors');
    expect(screen.getByAltText(data.title).getAttribute('src')).toBe(data.logo!.onLight);

    await click(screen.getByRole('button', { name: /viewer theme/i }));
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(screen.getByAltText(data.title).getAttribute('src')).toBe(data.logo!.onDark);
    expect(localStorage.getItem('blazon-mode')).toBe('dark');

    await click(screen.getByRole('button', { name: /viewer theme/i }));
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('reports the mode on the toggle with aria-pressed and keeps its name', async () => {
    localStorage.clear();
    openViewer('#tokens/colors');
    const toggle = () => screen.getByRole('button', { name: /viewer theme/i });
    expect(toggle().getAttribute('aria-pressed')).toBe('false');
    await click(toggle());
    expect(toggle().getAttribute('aria-pressed')).toBe('true');
  });

  it('starts dark when the system prefers dark and no choice is stored, and lets a stored choice win', () => {
    const original = window.matchMedia;
    // Listed out rather than spread from `original`: a real MediaQueryList keeps its methods on the prototype, which a spread loses
    window.matchMedia = ((query: string) => ({
      matches: query === '(prefers-color-scheme: dark)',
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia;
    try {
      localStorage.clear();
      openViewer('#tokens/colors');
      expect(document.documentElement.classList.contains('dark')).toBe(true);
      expect(screen.getByRole('button', { name: /viewer theme/i }).getAttribute('aria-pressed')).toBe('true');
      cleanup();
      document.documentElement.classList.remove('dark');
      localStorage.setItem('blazon-mode', 'light');
      openViewer('#tokens/colors');
      expect(document.documentElement.classList.contains('dark')).toBe(false);
    } finally {
      window.matchMedia = original;
    }
  });

  it('shows fresh data when blazon dev pushes an update', async () => {
    openViewer('#review');
    await act(async () => {
      window.dispatchEvent(new CustomEvent('blazon:update', { detail: { ...data, findings: [] } }));
    });
    expect(main().getByText('blazon check found nothing to review.')).toBeTruthy();
  });
});

describe('resolver contexts', () => {
  // The Locale and Theme contexts are tabs when a modifier has 2 to 4 of them (context-switcher.tsx)
  const tab = (label: string, value: string) => within(screen.getByRole('tablist', { name: label })).getByRole('tab', { name: new RegExp(`^${value}`, 'i') });
  async function choose(label: string, value: string) {
    await click(tab(label, value));
  }

  it('offers one tab list per modifier, the default labelled', () => {
    openViewer('#tokens/typography');
    const locale = screen.getByRole('tablist', { name: 'Locale' });
    expect(
      within(locale)
        .getAllByRole('tab')
        .map((o) => o.textContent),
    ).toEqual(['En (default)', 'Ja', 'De', 'Fr']);
    expect(tab('Locale', 'en').getAttribute('aria-selected')).toBe('true');
  });

  it('shows the tokens as the chosen context resolves them, and remembers the choice', async () => {
    openViewer('#tokens/typography');
    expect(specOf('type.h1')).toBe('Inter Semibold 64/72px');

    await choose('Locale', 'de');
    expect(specOf('type.h1')).toBe('Inter Semibold 56/64px');

    cleanup();
    openViewer('#tokens/typography');
    expect(tab('Locale', 'de').getAttribute('aria-selected')).toBe('true');
    expect(specOf('type.h1')).toBe('Inter Semibold 56/64px');
  });

  it('sets the content language to the chosen locale', async () => {
    openViewer('#tokens/typography');
    expect(screen.getByRole('main').getAttribute('lang')).toBe('en');
    await choose('Locale', 'ja');
    expect(screen.getByRole('main').getAttribute('lang')).toBe('ja');
    expect(specOf('type.h1')).toBe('Noto Sans JP Semibold 64/72px');
  });

  it('dresses the brand book in the chosen locale: a role whose token the locale changes follows it', async () => {
    openViewer('#tokens/typography');
    const root = () => document.documentElement.style;
    expect(root().getPropertyValue('--blazon-font-body')).toBe(data.theme.fontBody);
    await choose('Locale', 'ja');
    const kinto = data.tokens.contexts!.find((c) => c.context === 'ja')!.tokens.find((t) => t.path === 'font.family.body')!;
    expect(root().getPropertyValue('--blazon-font-body')).toBe(String(kinto.value));
    expect(root().getPropertyValue('--blazon-font-body')).not.toBe(data.theme.fontBody);
    // A role the locale leaves alone keeps its value
    expect(root().getPropertyValue('--blazon-accent')).toBe(data.theme.accent);
    await choose('Locale', 'en');
    expect(root().getPropertyValue('--blazon-font-body')).toBe(data.theme.fontBody);
  });

  it('forgets the choice when the reader picks the default again', async () => {
    openViewer('#tokens/typography');
    await choose('Locale', 'ja');
    await choose('Locale', 'en');
    expect(JSON.parse(localStorage.getItem('blazon-contexts') ?? '{}')).toEqual({});
  });

  it('flags a token for review only in the context where the finding applies', async () => {
    openViewer('#tokens/typography');
    const body = () => main().getByText('font.family.body').closest('[data-slot="card"]') as HTMLElement;
    expect(within(body()).queryByText('Review')).toBeNull();
    await choose('Locale', 'ja');
    expect(within(body()).getByText('Review')).toBeTruthy();
  });

  it('lists context findings on the Review page with their context', () => {
    openViewer('#review');
    expect(main().getByText('review-pending, only in locale=ja')).toBeTruthy();
  });

  it('shows no switcher for a brand without a resolver document', () => {
    openViewer('#tokens/typography', { ...data, tokens: { ...data.tokens, modifiers: undefined, contexts: undefined } });
    expect(screen.queryByRole('tablist', { name: 'Locale' })).toBeNull();
  });
});

describe('app shell (shadcn sidebar-07 layout)', () => {
  function breadcrumb() {
    return within(screen.getByRole('navigation', { name: 'breadcrumb' }));
  }

  it('shows the section and page in a breadcrumb above every page', () => {
    openViewer('#tokens/colors');
    expect(breadcrumb().getByText('Tokens')).toBeTruthy();
    expect(breadcrumb().getByText('Colors').getAttribute('aria-current')).toBe('page');
    cleanup();

    const doc = data.docs.find((d) => d.title === 'Logotype')!;
    openViewer(`#doc/${doc.slug}`);
    expect(breadcrumb().getByText('System elements')).toBeTruthy();
    expect(breadcrumb().getByText('Logotype').getAttribute('aria-current')).toBe('page');
  });

  it('opens the sidebar on a wide screen, under a top bar that carries the logo, and the toggle closes and opens it', () => {
    localStorage.removeItem('blazon:sidebar-open');
    openViewer('#tokens/colors');
    const sidebar = () => document.querySelector('[data-slot="sidebar"][data-state]')!;
    expect(sidebar().getAttribute('data-state')).toBe('expanded');

    const topBar = screen.getByRole('navigation', { name: 'breadcrumb' }).closest('header')!;
    expect(within(topBar).getByAltText(data.title)).toBeTruthy();
    expect(topBar.closest('main')).toBeNull();
    // The toggle sits in the top bar, as in shadcn's sidebar blocks, and Cmd+B does the same
    const toggle = within(topBar).getByRole('button', { name: 'Toggle Sidebar' });
    fireEvent.click(toggle);
    expect(sidebar().getAttribute('data-state')).toBe('collapsed');
    expect(localStorage.getItem('blazon:sidebar-open')).toBe('false');
    fireEvent.click(toggle);
    expect(sidebar().getAttribute('data-state')).toBe('expanded');
    fireEvent.keyDown(window, { key: 'b', metaKey: true });
    expect(sidebar().getAttribute('data-state')).toBe('collapsed');
    localStorage.removeItem('blazon:sidebar-open');
  });

  it('shrinks to a rail of icons when closed, one per group, and a click on one opens that group', () => {
    localStorage.setItem('blazon:sidebar-open', 'false');
    localStorage.setItem('blazon:nav-closed', JSON.stringify(['Tokens']));
    openViewer('#tokens/colors');
    const sidebar = () => document.querySelector('[data-slot="sidebar"][data-state]')!;
    expect(sidebar().getAttribute('data-state')).toBe('collapsed');
    expect(sidebar().getAttribute('data-collapsible')).toBe('icon');

    const rail = screen.getByRole('list', { name: 'Sections' });
    const buttons = within(rail).getAllByRole('button');
    expect(buttons.length).toBeGreaterThanOrEqual(3);
    for (const button of buttons) {
      expect(button.querySelector('svg'), button.textContent ?? '').not.toBeNull();
      expect(button.getAttribute('aria-label')).toBeTruthy();
    }
    const tokens = within(rail).getByRole('button', { name: 'Tokens' });
    fireEvent.click(tokens);
    expect(sidebar().getAttribute('data-state')).toBe('expanded');
    expect(localStorage.getItem('blazon:sidebar-open')).toBe('true');
    // The group the icon stood for is open again, though the reader had closed it
    expect(JSON.parse(localStorage.getItem('blazon:nav-closed') ?? '[]')).not.toContain('Tokens');
    localStorage.removeItem('blazon:sidebar-open');
    localStorage.removeItem('blazon:nav-closed');
  });

  it('opens the sidebar closed when the reader left it closed', () => {
    localStorage.setItem('blazon:sidebar-open', 'false');
    openViewer('#tokens/colors');
    expect(document.querySelector('[data-slot="sidebar"][data-state]')!.getAttribute('data-state')).toBe('collapsed');
    localStorage.removeItem('blazon:sidebar-open');
  });

  it('lists the pages as text, without icons, and marks the current one', () => {
    openViewer('#tokens/colors');
    const nav = screen.getByRole('navigation', { name: 'Brand book' });
    const links = within(nav).getAllByRole('link');
    expect(links.length).toBeGreaterThan(5);
    for (const link of links) expect(link.querySelector('svg'), link.textContent ?? '').toBeNull();
    const current = nav.querySelector<HTMLElement>('a[href="#tokens/colors"]')!;
    expect(current.getAttribute('aria-current')).toBe('page');
    expect(current.closest('li')!.querySelector('[aria-hidden="true"].bg-primary')).not.toBeNull();
  });

  it('closes a group from its label, and opens it closed next time', () => {
    localStorage.clear();
    openViewer('#tokens/colors');
    const nav = () => screen.getByRole('navigation', { name: 'Brand book' });
    const tokens = within(nav()).getByRole('button', { name: 'Tokens' });
    expect(tokens.getAttribute('aria-expanded')).toBe('true');

    fireEvent.click(tokens);
    expect(tokens.getAttribute('aria-expanded')).toBe('false');
    expect(nav().querySelector('a[href="#tokens/colors"]')).toBeNull();
    expect(localStorage.getItem('blazon:nav-closed')).toBe('["Tokens"]');
    cleanup();

    openViewer('#tokens/colors');
    expect(within(nav()).getByRole('button', { name: 'Tokens' }).getAttribute('aria-expanded')).toBe('false');
    localStorage.clear();
  });

  it("lets the mode switch pick a theme modifier's light or dark tokens, with no select of its own", async () => {
    localStorage.clear();
    const token = data.tokens.items.find((t) => t.type === 'color')!;
    const brand: BlazonData = {
      ...data,
      tokens: {
        ...data.tokens,
        modifiers: [...(data.tokens.modifiers ?? []), { name: 'theme', default: 'light', contexts: ['light', 'dark'] }],
        contexts: [...(data.tokens.contexts ?? []), { modifier: 'theme', context: 'dark', selector: '.dark', tokens: [{ ...token, value: '#010203' }] }],
      },
    };
    openViewer('#tokens/colors', brand);
    const swatch = () => swatchOf(token.path).closest('[data-slot="card"]')!.textContent;
    expect(screen.queryByRole('tablist', { name: 'Theme' })).toBeNull();
    expect(screen.getByRole('tablist', { name: 'Locale' })).toBeTruthy();
    expect(swatch()).not.toContain('#010203');

    await click(screen.getByRole('button', { name: /viewer theme/i }));
    expect(swatch()).toContain('#010203');
    localStorage.clear();
  });

  it("paints dark mode from the brand's own dark theme when the mode switch drives one, and from the inverse pair when it does not", () => {
    openViewer('#tokens/colors');
    expect(document.documentElement.hasAttribute('data-mode-themed')).toBe(false);
    cleanup();
    const brand: BlazonData = {
      ...data,
      tokens: { ...data.tokens, modifiers: [...(data.tokens.modifiers ?? []), { name: 'theme', default: 'light', contexts: ['light', 'dark'] }] },
    };
    openViewer('#tokens/colors', brand);
    expect(document.documentElement.hasAttribute('data-mode-themed')).toBe(true);
    document.documentElement.removeAttribute('data-mode-themed');
  });

  it('expands and collapses every group at once, remembers it, and offers to expand when one is closed by hand', () => {
    localStorage.clear();
    openViewer('#tokens/colors');
    const nav = () => screen.getByRole('navigation', { name: 'Brand book' });
    const groups = () =>
      within(nav())
        .getAllByRole('button')
        .filter((b) => b.hasAttribute('aria-expanded'));
    const allClosed = () => groups().every((b) => b.getAttribute('aria-expanded') === 'false');
    const allOpen = () => groups().every((b) => b.getAttribute('aria-expanded') === 'true');
    const count = groups().length;
    expect(count).toBeGreaterThan(2);
    expect(allOpen()).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Collapse all' }));
    expect(allClosed()).toBe(true);
    expect(JSON.parse(localStorage.getItem('blazon:nav-closed')!)).toHaveLength(count);
    cleanup();

    openViewer('#tokens/colors');
    expect(allClosed()).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Expand all' }));
    expect(allOpen()).toBe(true);
    expect(localStorage.getItem('blazon:nav-closed')).toBe('[]');

    fireEvent.click(groups()[0]!);
    expect(screen.getByRole('button', { name: 'Expand all' })).toBeTruthy();
    localStorage.clear();
  });

  it('keeps the contexts reachable on a phone, in the drawer, where the top bar has no room for them', async () => {
    const width = window.innerWidth;
    Object.defineProperty(window, 'innerWidth', { value: 800, configurable: true });
    try {
      openViewer('#tokens/colors');
      await click(screen.getByRole('button', { name: 'Toggle Sidebar' }));
      const drawer = within(await screen.findByRole('dialog'));
      expect(drawer.getByRole('tablist', { name: 'Locale' })).toBeTruthy();
    } finally {
      Object.defineProperty(window, 'innerWidth', { value: width, configurable: true });
    }
  });

  it('keeps search, the contexts and the mode in the top bar, not in the sidebar', () => {
    openViewer('#tokens/colors');
    const topBar = within(screen.getByRole('navigation', { name: 'breadcrumb' }).closest('header')!);
    expect(topBar.getByRole('combobox', { name: 'Search' })).toBeTruthy();
    expect(topBar.getByRole('button', { name: /viewer theme/i })).toBeTruthy();
    const sidebar = within(document.querySelector<HTMLElement>('[data-slot="sidebar"][data-state]')!);
    expect(sidebar.queryByRole('combobox', { name: 'Search' })).toBeNull();
    expect(sidebar.queryByRole('button', { name: /mode/ })).toBeNull();
  });
});
