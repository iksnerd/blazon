// @vitest-environment jsdom
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, afterEach } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { applyTheme } from '../../src/viewer/lib/theme/theme';
import { PageHeader, Section } from '../../src/viewer/components/blazon/page';
import type { BlazonData } from '../../src/types/index.js';

// A brand sets the weight of its titles and body text, and the tracking of its large titles, in three theme roles. Without them the
// viewer keeps what it had: titles at 600 and tracked in by 3% of their size, body text at the normal weight.

afterEach(() => {
  cleanup();
  document.documentElement.removeAttribute('style');
});

const css = fs.readFileSync(path.resolve(process.cwd(), 'src/viewer/index.css'), 'utf8');
const data = (theme: Record<string, string>) => ({ theme, fonts: [], title: 'Acme' }) as unknown as BlazonData;
const root = () => document.documentElement.style;

describe('the display weight, body weight and display tracking roles', () => {
  it('are set as --blazon-display-weight, --blazon-body-weight and --blazon-display-tracking', () => {
    applyTheme(data({ displayWeight: '700', bodyWeight: '300', displayTracking: '0px' }));
    expect(root().getPropertyValue('--blazon-display-weight')).toBe('700');
    expect(root().getPropertyValue('--blazon-body-weight')).toBe('300');
    expect(root().getPropertyValue('--blazon-display-tracking')).toBe('0px');
  });

  it('set no variable for a brand without them, and clear them when a context drops them', () => {
    applyTheme(data({ displayWeight: '700', bodyWeight: '300', displayTracking: '0px' }));
    applyTheme(data({}));
    expect(root().cssText).toBe('');
  });

  it('are what a page title reads, with the old weight and tracking as the fallback', () => {
    const { container } = render(<PageHeader label="Colors" title="Colors" />);
    const classes = container.querySelector('h1')!.className;
    expect(classes).toContain('font-[weight:var(--blazon-display-weight,600)]');
    expect(classes).toContain('tracking-[var(--blazon-display-tracking,-0.03em)]');
    expect(classes).not.toContain('font-semibold');
    expect(classes).not.toMatch(/tracking-\[-/);
  });

  it('are what a section heading reads', () => {
    const { container } = render(<Section heading="Primary">x</Section>);
    expect(container.querySelector('h2')!.className).toContain('font-[weight:var(--blazon-display-weight,600)]');
  });

  it('are read by the stylesheet for body text and the headings of the docs', () => {
    expect(css).toMatch(/body\s*\{[^}]*font-weight:\s*var\(--blazon-body-weight,\s*normal\)/);
    expect(css).toMatch(/\.blazon-prose h3\s*\{[^}]*font-weight:\s*var\(--blazon-display-weight,\s*600\)/);
  });

  it('leave the stylesheet without a default of its own, so only the fallbacks speak when a brand has none', () => {
    expect(css).not.toMatch(/--blazon-(display|body)-weight\s*:/);
    expect(css).not.toMatch(/--blazon-display-tracking\s*:/);
  });
});
