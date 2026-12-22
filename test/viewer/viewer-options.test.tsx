// @vitest-environment jsdom
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { acmeProject } from '../support/acme-reference';
import { loadConfig } from '../../src/core/config/index.js';
import { compileBlazonData } from '../../src/core/index.js';
import type { BlazonData, ViewerConfig } from '../../src/types/index.js';
import { TokenName } from '../../src/viewer/components/blazon/token-name';
import { TooltipProvider } from '../../src/viewer/components/ui/tooltip';
import { applyMotion, prefersReducedMotion } from '../../src/viewer/lib/theme/motion';
import { ViewerOptionsContext } from '../../src/viewer/lib/viewer-options';
import { DEFAULT_VIEWER_OPTIONS } from '../../src/core/config/defaults.js';
import { openViewerAt } from '../support/open-viewer';

// The `viewer` block of blazon.json as the viewer reads it from BlazonData.viewer.

let data: BlazonData;

beforeAll(async () => {
  const root = acmeProject();
  data = await compileBlazonData(await loadConfig(root), root);
});

afterEach(() => {
  cleanup();
  document.head.innerHTML = '';
  document.documentElement.removeAttribute('data-motion');
  localStorage.clear();
  sessionStorage.clear();
});

function openViewer(hash: string, viewer: ViewerConfig = {}) {
  const withViewer = { ...data, viewer: { ...DEFAULT_VIEWER_OPTIONS, ...viewer } };
  return openViewerAt(hash, withViewer);
}

const main = () => within(screen.getByRole('main'));
const toggle = () => within(document.querySelector('header')!).getByRole('button', { name: 'Toggle Sidebar' });
const sidebar = () => document.querySelector('[data-slot="sidebar"][data-state]')!;

describe('viewer.sidebar', () => {
  it('"open" starts a first visit open, as before', () => {
    openViewer('#tokens/colors', { sidebar: 'open' });
    expect(sidebar().getAttribute('data-state')).toBe('expanded');
  });

  it('"rail" starts a first visit as the icon rail, and the reader can open it', () => {
    openViewer('#tokens/colors', { sidebar: 'rail' });
    expect(sidebar().getAttribute('data-state')).toBe('collapsed');
    expect(sidebar().getAttribute('data-collapsible')).toBe('icon');
    fireEvent.click(toggle());
    expect(sidebar().getAttribute('data-state')).toBe('expanded');
    expect(localStorage.getItem('blazon:sidebar-open')).toBe('true');
  });

  it('keeps the reader\'s saved choice over "rail", and over "open"', () => {
    localStorage.setItem('blazon:sidebar-open', 'true');
    openViewer('#tokens/colors', { sidebar: 'rail' });
    expect(sidebar().getAttribute('data-state')).toBe('expanded');
    cleanup();
    localStorage.setItem('blazon:sidebar-open', 'false');
    openViewer('#tokens/colors', { sidebar: 'open' });
    expect(sidebar().getAttribute('data-state')).toBe('collapsed');
  });

  it('false pins it open on a wide screen: Cmd+B and the toggle change nothing, and nothing is saved', () => {
    openViewer('#tokens/colors', { sidebar: false });
    expect(sidebar().getAttribute('data-state')).toBe('expanded');
    fireEvent.keyDown(window, { key: 'b', metaKey: true });
    expect(sidebar().getAttribute('data-state')).toBe('expanded');
    fireEvent.click(toggle());
    expect(sidebar().getAttribute('data-state')).toBe('expanded');
    expect(localStorage.getItem('blazon:sidebar-open')).toBeNull();
  });

  it('false hides the toggle from 1024 px up, where it would do nothing, and keeps it for the drawer below', () => {
    openViewer('#tokens/colors', { sidebar: false });
    expect(toggle().classList.contains('lg:hidden')).toBe(true);
    cleanup();
    openViewer('#tokens/colors', { sidebar: 'open' });
    expect(toggle().classList.contains('lg:hidden')).toBe(false);
  });

  it('false has no rail edge to drag, and the other values keep it', () => {
    openViewer('#tokens/colors', { sidebar: false });
    expect(document.querySelector('[data-slot="sidebar-rail"]')).toBeNull();
    cleanup();
    openViewer('#tokens/colors', { sidebar: 'open' });
    expect(document.querySelector('[data-slot="sidebar-rail"]')).not.toBeNull();
  });

  it('an old data file with no viewer block keeps the defaults', () => {
    const { viewer: _viewer, ...old } = data;
    openViewerAt('#tokens/all', old as BlazonData);
    expect(sidebar().getAttribute('data-state')).toBe('expanded');
    expect(main().getAllByRole('row')).toHaveLength(Math.min(25, data.tokens.items.length) + 1);
  });
});

describe('viewer.tokensPageSize', () => {
  it('sets the rows to a page, in the All tokens table and the search results', async () => {
    expect(data.tokens.items.length).toBeGreaterThan(10);
    openViewer('#tokens/all', { tokensPageSize: 10 });
    expect(main().getAllByRole('row')).toHaveLength(11);
    expect(main().getByText(/Page 1 of /)).toBeTruthy();
    cleanup();
    openViewer('#tokens/colors', { tokensPageSize: 3 });
    await act(async () => {
      fireEvent.change(screen.getByRole('combobox', { name: 'Search' }), { target: { value: 'color' } });
      fireEvent.keyDown(screen.getByRole('combobox', { name: 'Search' }), { key: 'Enter' });
    });
    fireEvent.click(main().getByRole('tab', { name: /^Tokens/ }));
    expect(
      main()
        .getAllByRole('tabpanel')
        .flatMap((panel) => within(panel).queryAllByRole('row')),
    ).toHaveLength(4);
  });

  it('0 shows every row, with no pager', () => {
    openViewer('#tokens/all', { tokensPageSize: 0 });
    expect(main().getAllByRole('row')).toHaveLength(data.tokens.items.length + 1);
    expect(main().queryByText(/Page 1 of /)).toBeNull();
  });
});

describe('viewer.searchNavigate', () => {
  const type = async (text: string) => {
    await act(async () => {
      fireEvent.change(screen.getByRole('combobox', { name: 'Search' }), { target: { value: text } });
    });
  };

  it('"enter" opens the results page only on Enter', async () => {
    openViewer('#tokens/colors', { searchNavigate: 'enter' });
    await type('indigo');
    expect(screen.queryByRole('heading', { level: 1, name: 'Results for "indigo"', hidden: true })).toBeNull();
  });

  it('"live" shows the results as the text is typed', async () => {
    openViewer('#tokens/colors', { searchNavigate: 'live' });
    await type('indigo');
    // The suggestions are open, and Base UI hides the page from assistive technology while they are
    expect(screen.getByRole('heading', { level: 1, name: 'Results for "indigo"', hidden: true })).toBeTruthy();
    await type('');
    expect(screen.queryByRole('heading', { level: 1, name: 'Results for "indigo"', hidden: true })).toBeNull();
  });
});

describe('viewer.colorDots', () => {
  const draw = (colorDots: boolean) =>
    render(
      <ViewerOptionsContext.Provider value={{ ...DEFAULT_VIEWER_OPTIONS, colorDots }}>
        <TooltipProvider>
          <TokenName path="color.primary.indigo" paint="#4f46e5" href="#tokens/colors?token=color.primary.indigo" />
        </TooltipProvider>
      </ViewerOptionsContext.Provider>,
    );

  it('draws the dot by default', () => {
    draw(true);
    expect(document.querySelector('[data-token-dot]')).not.toBeNull();
  });

  it('draws the plain linked name when false', () => {
    draw(false);
    expect(document.querySelector('[data-token-dot]')).toBeNull();
    expect(screen.getByRole('link', { name: /color\.primary\.indigo/ }).textContent).toBe('color.primary.indigo');
  });
});

describe('viewer.motion', () => {
  const style = (css: string) => {
    const element = document.createElement('style');
    element.textContent = css;
    document.head.appendChild(element);
    return () => [...element.sheet!.cssRules].map((rule) => (rule as CSSMediaRule).media.mediaText);
  };
  const CSS =
    '@media (prefers-reduced-motion: no-preference) { .a { opacity: 1 } } @media (prefers-reduced-motion: reduce) { .b { opacity: 1 } } @media (min-width: 40px) { .c { opacity: 1 } }';

  it('"full" leaves the rules as written', () => {
    const conditions = style(CSS);
    applyMotion('full');
    expect(conditions()).toEqual(['(prefers-reduced-motion: no-preference)', '(prefers-reduced-motion: reduce)', '(min-width: 40px)']);
    expect(document.documentElement.dataset.motion).toBe('full');
  });

  it('"gentle" and "off" apply the rules written for reduced motion and not the ones for no preference, whatever the system says', () => {
    const conditions = style(CSS);
    for (const motion of ['gentle', 'off'] as const) {
      applyMotion(motion);
      const [noPreference, reduce, other] = conditions();
      expect(noPreference).not.toContain('no-preference');
      expect(reduce).not.toContain('reduce');
      expect(other).toBe('(min-width: 40px)');
      expect(document.documentElement.dataset.motion).toBe(motion);
    }
  });

  it('goes back to the rules as written when the setting returns to "full"', () => {
    const conditions = style(CSS);
    applyMotion('off');
    applyMotion('full');
    expect(conditions()).toEqual(['(prefers-reduced-motion: no-preference)', '(prefers-reduced-motion: reduce)', '(min-width: 40px)']);
  });

  it('counts as reduced motion for code that animates by itself', () => {
    expect(prefersReducedMotion()).toBe(false);
    applyMotion('gentle');
    expect(prefersReducedMotion()).toBe(true);
  });

  it('is applied by the app, except in the print book, which never moves', () => {
    openViewer('#tokens/colors', { motion: 'off' });
    expect(document.documentElement.dataset.motion).toBe('off');
    cleanup();
    openViewer('#print', { motion: 'off' });
    expect(document.documentElement.dataset.motion).toBe('full');
  });
});

describe('viewer.technicalMarks', () => {
  it('leaves the house style off unless the brand asks for it', () => {
    openViewer('#tokens/colors');
    expect(document.documentElement.hasAttribute('data-technical-marks')).toBe(false);
    cleanup();
    openViewer('#tokens/colors', { technicalMarks: true });
    expect(document.documentElement.hasAttribute('data-technical-marks')).toBe(true);
  });
});

describe('a group of pages named like a built-in one', () => {
  it('is one group in the sidebar, holding its pages and the built-in links', () => {
    const doc = { slug: 'kit', filePath: 'docs/kit.md', title: 'Kit', order: 99, meta: { group: 'Assets' }, sections: [], markdown: '', html: '' };
    openViewerAt('#tokens/colors', { ...data, docs: [...data.docs, doc] });
    const nav = within(screen.getByRole('navigation', { name: 'Brand book' }));
    expect(nav.getAllByRole('button', { name: /Assets$/ })).toHaveLength(1);
    const group = nav.getByRole('button', { name: /Assets$/ }).closest('[data-sidebar="group"]') as HTMLElement;
    expect(within(group).getByRole('link', { name: 'Kit' })).toBeTruthy();
    expect(within(group).getByRole('link', { name: /Logos/ })).toBeTruthy();
  });

  it('tells an asset link from a page with the same title', () => {
    const doc = { slug: 'marks', filePath: 'docs/marks.md', title: 'Logos', order: 99, meta: { group: 'Assets' }, sections: [], markdown: '', html: '' };
    openViewerAt('#tokens/colors', { ...data, docs: [...data.docs, doc] });
    const nav = within(screen.getByRole('navigation', { name: 'Brand book' }));
    expect(nav.getByRole('link', { name: 'Logos' }).getAttribute('href')).toBe('#doc/marks');
    expect(nav.getByRole('link', { name: /^Logos files/ }).getAttribute('href')).toBe('#assets/logos');
  });
});
