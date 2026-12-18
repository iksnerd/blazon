// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { SiteLinks, SiteLinksFooter } from '../../src/viewer/components/blazon/site-links';
import { ViewerOptionsContext } from '../../src/viewer/lib/viewer-options';
import { DEFAULT_VIEWER_OPTIONS } from '../../src/core/config/defaults';
import { SidebarProvider } from '../../src/viewer/components/ui/sidebar';

// The brand's `siteLinks`: plain links in the top bar, the same links at the foot of the drawer, nothing when there are none.

const LINKS = [
  { label: 'Downloads', href: '/downloads/' },
  { label: 'Acme home', href: 'https://acme.example/brand' },
];

afterEach(cleanup);

describe('SiteLinks (top bar)', () => {
  it('draws nothing without links', () => {
    const { container } = render(<SiteLinks links={[]} />);
    expect(container.innerHTML).toBe('');
  });

  it('keeps the order written and opens a path in this tab', () => {
    render(<SiteLinks links={LINKS} />);
    const links = screen.getAllByRole('link');
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['/downloads/', 'https://acme.example/brand']);
    const path = screen.getByRole('link', { name: 'Downloads' });
    expect(path.hasAttribute('target')).toBe(false);
    expect(path.hasAttribute('rel')).toBe(false);
  });

  it('opens an https link in a new tab, safely, and says so to a screen reader', () => {
    render(<SiteLinks links={LINKS} />);
    const external = screen.getByRole('link', { name: /Acme home/ });
    expect(external.getAttribute('target')).toBe('_blank');
    expect(external.getAttribute('rel')).toBe('noopener noreferrer');
    expect(external.textContent).toContain('(opens in a new tab)');
  });

  it('is hidden under 1280px, where the sidebar lists the links', () => {
    render(<SiteLinks links={LINKS} />);
    const classes = screen.getByRole('navigation', { name: 'Site links' }).classList;
    expect([classes.contains('hidden'), classes.contains('xl:flex')]).toEqual([true, true]);
  });
});

describe('more links than fit the bar', () => {
  const MANY = ['One', 'Two', 'Three', 'Four'].map((label) => ({ label, href: `/${label.toLowerCase()}/` }));

  it('keeps all of them in the sidebar at every width, and none in the top bar', () => {
    const { unmount } = render(<SiteLinks links={MANY} />);
    expect(screen.queryByRole('navigation', { name: 'Site links' })).toBeNull();
    unmount();
    render(
      <SidebarProvider>
        <SiteLinksFooter links={MANY} />
      </SidebarProvider>,
    );
    const footer = screen.getByRole('navigation', { name: 'Site links' }).closest('[data-slot="sidebar-footer"]');
    expect(footer?.classList.contains('xl:hidden')).toBe(false);
    expect(screen.getAllByRole('link')).toHaveLength(4);
  });
});

describe('SiteLinksFooter (drawer)', () => {
  const footer = (links: typeof LINKS) => (
    <SidebarProvider>
      <SiteLinksFooter links={links} />
    </SidebarProvider>
  );

  it('draws nothing without links', () => {
    render(footer([]));
    expect(screen.queryByRole('navigation', { name: 'Site links' })).toBeNull();
  });

  it('lists the same links with the same targets, and is hidden from 1280px up', () => {
    render(footer(LINKS));
    expect(screen.getByRole('link', { name: 'Downloads' }).getAttribute('href')).toBe('/downloads/');
    expect(screen.getByRole('link', { name: /Acme home/ }).getAttribute('target')).toBe('_blank');
    expect(screen.getByRole('navigation', { name: 'Site links' }).closest('[data-slot="sidebar-footer"]')?.classList.contains('xl:hidden')).toBe(true);
  });
});

describe('the look of a link in the top bar', () => {
  it('is an outlined, button-sized control with its icon, by default', () => {
    render(<SiteLinks links={[{ label: 'Downloads', href: '/downloads/', icon: 'download' }, LINKS[1]!]} />);
    const link = screen.getByRole('link', { name: 'Downloads' });
    expect(link.className).toContain('border-border');
    expect(link.getAttribute('data-link-style')).toBe('button');
    expect(link.querySelector('svg[data-site-link-icon]')?.getAttribute('aria-hidden')).toBe('true');
    // No icon named, none drawn
    expect(screen.getByRole('link', { name: /Acme home/ }).querySelector('[data-site-link-icon]')).toBeNull();
  });

  it('is the plain ghost link with viewer.linkStyle "text"', () => {
    render(
      <ViewerOptionsContext.Provider value={{ ...DEFAULT_VIEWER_OPTIONS, linkStyle: 'text' }}>
        <SiteLinks links={LINKS} />
      </ViewerOptionsContext.Provider>,
    );
    const link = screen.getByRole('link', { name: 'Downloads' });
    expect(link.getAttribute('data-link-style')).toBe('text');
    expect(link.className).not.toContain('border-border');
  });

  it('draws the icon in the sidebar list too', () => {
    render(
      <SidebarProvider>
        <SiteLinksFooter links={[{ label: 'Downloads', href: '/downloads/', icon: 'book' }]} />
      </SidebarProvider>,
    );
    expect(screen.getByRole('link', { name: 'Downloads' }).querySelector('svg')).not.toBeNull();
  });
});
