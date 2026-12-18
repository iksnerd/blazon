// @vitest-environment jsdom
import { describe, it, expect, beforeAll, afterEach, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { acmeProject } from '../support/acme-reference';
import { loadConfig } from '../../src/core/config/index.js';
import { compileBlazonData } from '../../src/core/index.js';
import { injectBlazonData } from '../../src/server/data-script.js';
import type { BlazonData } from '../../src/types/index.js';
import { App } from '../../src/viewer/App';
import { PageBoundary } from '../../src/viewer/components/blazon/page-boundary';
import { TOKEN_VIEWS } from '../../src/viewer/pages/token-views';

// A page that throws while it draws must not take the sidebar, the top bar or the other pages with it. On 2026-12-18 one page
// threw React error #185 and the whole viewer stayed blank until a reload.

const MESSAGE = 'This page failed to draw. Choose another page, or reload.';

let data: BlazonData;

beforeAll(async () => {
  const root = acmeProject();
  data = await compileBlazonData(await loadConfig(root), root);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  document.head.innerHTML = '';
  localStorage.clear();
});

describe('PageBoundary', () => {
  it('adds no element of its own while nothing has failed', () => {
    const { container } = render(
      <PageBoundary resetKey="a">
        <p>Fine</p>
      </PageBoundary>,
    );
    expect(container.innerHTML).toBe('<p>Fine</p>');
  });

  it('says the page failed, logs the error once, and retries and resets on a new route', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    let broken = true;
    const Page = () => {
      if (broken) throw new Error('boom');
      return <p>Drawn</p>;
    };
    const tree = (key: string) => (
      <PageBoundary resetKey={key}>
        <Page />
      </PageBoundary>
    );
    const { rerender } = render(tree('a'));
    expect(screen.getByRole('alert').textContent).toContain(MESSAGE);
    // React reports an uncaught render error to the console itself too: ours is the one that names the page
    expect(log.mock.calls.filter(([first]) => first === 'A page failed to draw:')).toHaveLength(1);

    // Retry with the page still broken fails again and says so; once it is fixed the retry draws it
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(screen.getByRole('alert')).toBeTruthy();
    broken = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(screen.getByText('Drawn')).toBeTruthy();

    // A new route forgets the failure without a click
    broken = true;
    rerender(tree('a2'));
    expect(screen.getByRole('alert')).toBeTruthy();
    broken = false;
    rerender(tree('b'));
    expect(screen.getByText('Drawn')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('the viewer around a failed page', () => {
  it('keeps the sidebar and the top bar, and draws the next page', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const original = TOKEN_VIEWS['#tokens/colors']!;
    TOKEN_VIEWS['#tokens/colors'] = () => {
      throw new Error('boom');
    };
    try {
      document.head.innerHTML = new DOMParser().parseFromString(injectBlazonData('<html><head></head><body></body></html>', data), 'text/html').head.innerHTML;
      window.location.hash = '#tokens/colors';
      render(<App />);
      await act(async () => {});
      expect(within(screen.getByRole('main')).getByRole('alert').textContent).toContain(MESSAGE);
      expect(screen.getByRole('banner')).toBeTruthy();
      const sidebar = screen.getByRole('navigation', { name: 'Brand book' });
      await act(async () => {
        window.location.hash = '#tokens/typography';
        window.dispatchEvent(new HashChangeEvent('hashchange'));
      });
      await act(async () => {});
      expect(within(screen.getByRole('main')).queryByRole('alert')).toBeNull();
      expect(sidebar.isConnected).toBe(true);
    } finally {
      TOKEN_VIEWS['#tokens/colors'] = original;
    }
  });
});
