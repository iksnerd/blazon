// @vitest-environment jsdom
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { acmeProject } from '../support/acme-reference';
import { loadConfig } from '../../src/core/config/index.js';
import { compileBlazonData } from '../../src/core/index.js';
import { injectBlazonData } from '../../src/server/data-script.js';
import type { BlazonData } from '../../src/types/index.js';
import { App } from '../../src/viewer/App';

// jsdom has no layout, so this reads the classes that set the height: the sidebar's rows, group labels and "Collapse all" are 40 px
// under md and keep their denser desktop sizes from md up. The measured heights are a browser check on a static build.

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

const classes = (el: Element) => el.className.split(/\s+/);

describe('the sidebar on a phone', () => {
  it('sizes its links, group labels and Collapse all for a finger, and leaves the desktop sizes alone', () => {
    document.head.innerHTML = new DOMParser().parseFromString(injectBlazonData('<html><head></head><body></body></html>', data), 'text/html').head.innerHTML;
    window.location.hash = '#tokens/colors';
    render(<App />);
    const nav = screen.getByRole('navigation', { name: 'Brand book' });
    const link = within(nav).getAllByRole('link')[0]!;
    expect(classes(link)).toContain('max-md:h-10');
    expect(classes(link)).toContain('h-8');
    const label = within(nav).getAllByRole('button')[0]!;
    expect(classes(label)).toContain('max-md:h-10');
    const collapse = screen.getByRole('button', { name: /Collapse all|Expand all/ });
    expect(classes(collapse)).toContain('max-md:h-10');
    expect(classes(collapse)).toContain('h-6');
    // The site links at the foot of the drawer are targets too, when the brand has any
    for (const foot of screen.queryAllByRole('link').filter((a) => a.closest('nav[aria-label="Site links"]') && a.closest('[data-sidebar="sidebar"], [data-slot="sidebar"]')))
      expect(classes(foot)).toContain('max-md:h-10');
  });
});
