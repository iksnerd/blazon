// @vitest-environment jsdom
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, afterEach } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { applyTheme } from '../../src/viewer/lib/theme/theme';
import { PageHeader, Section } from '../../src/viewer/components/blazon/page';
import { PrintBookContext } from '../../src/viewer/lib/print-book';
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
    expect(classes).toContain('tracking-[var(--blazon-display-tracking,0)]');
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

describe('the label tracking, caption size and section gap roles', () => {
  const sidebar = fs.readFileSync(path.resolve(process.cwd(), 'src/viewer/components/app-sidebar.tsx'), 'utf8');
  const app = fs.readFileSync(path.resolve(process.cwd(), 'src/viewer/App.tsx'), 'utf8');
  const sectionIndex = fs.readFileSync(path.resolve(process.cwd(), 'src/viewer/components/blazon/section-index.tsx'), 'utf8');
  const page = fs.readFileSync(path.resolve(process.cwd(), 'src/viewer/components/blazon/page.tsx'), 'utf8');
  const doc = fs.readFileSync(path.resolve(process.cwd(), 'src/viewer/pages/doc.tsx'), 'utf8');

  it('are set as --blazon-label-tracking, --blazon-caption-size and --blazon-section-gap', () => {
    applyTheme(data({ labelTracking: '0.1em', captionSize: '0.875rem', sectionGap: '3rem' }));
    expect(root().getPropertyValue('--blazon-label-tracking')).toBe('0.1em');
    expect(root().getPropertyValue('--blazon-caption-size')).toBe('0.875rem');
    expect(root().getPropertyValue('--blazon-section-gap')).toBe('3rem');
  });

  it('are what the uppercase labels read, with no letter spacing as the fallback', () => {
    for (const source of [sidebar, app, sectionIndex, page]) {
      expect(source).toContain('tracking-[var(--blazon-label-tracking,0)]');
      expect(source).not.toMatch(/tracking-(wide|wider|widest)\b/);
    }
    expect(css).not.toMatch(/letter-spacing:\s*0\.\d+em/);
    expect(css).toMatch(/letter-spacing:\s*var\(--blazon-label-tracking,\s*0\)/);
  });

  it('are what a caption reads, with 13px as the fallback', () => {
    const { container } = render(<Section heading="Primary">x</Section>);
    expect(container.querySelector('section')!.className).toContain('py-[var(--blazon-section-gap,3rem)]');
    expect(doc).toContain('py-[var(--blazon-section-gap,3rem)]');
    expect(doc).toContain('text-[length:var(--blazon-caption-size,0.8125rem)]');
    expect(doc).not.toContain('text-[13px]');
  });

  it('leave the print section spacing as it was', () => {
    const { container } = render(
      <PrintBookContext value>
        <Section heading="Primary">x</Section>
      </PrintBookContext>,
    );
    expect(container.querySelector('section')!.className).toContain('py-10');
    expect(container.querySelector('section')!.className).not.toContain('--blazon-section-gap');
  });

  it('leave the stylesheet without a default of its own', () => {
    expect(css).not.toMatch(/--blazon-(label-tracking|caption-size|section-gap)\s*:/);
  });
});

// The built page links the brand's font stylesheets itself, so the first paint has them. The viewer must keep those links, not remove
// and fetch them again, and must still follow a change of fonts (a resolver context, the dev server's reload).
describe('the font stylesheets', () => {
  const fontLinks = () => [...document.head.querySelectorAll<HTMLLinkElement>('link[data-blazon-font]')];
  const withFonts = (fonts: string[]) => ({ theme: {}, fonts, title: 'Acme' }) as unknown as BlazonData;

  afterEach(() => document.head.querySelectorAll('link[data-blazon-font]').forEach((l) => l.remove()));

  it('keeps a link the page already has for the same address', () => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'https://fonts.acme.example/a.css';
    link.dataset.blazonFont = '';
    document.head.appendChild(link);
    applyTheme(withFonts(['https://fonts.acme.example/a.css']));
    expect(fontLinks()).toHaveLength(1);
    expect(fontLinks()[0]).toBe(link);
  });

  it('adds a link the page lacks, and removes one whose font the brand dropped', () => {
    applyTheme(withFonts(['https://fonts.acme.example/a.css']));
    expect(fontLinks().map((l) => l.getAttribute('href'))).toEqual(['https://fonts.acme.example/a.css']);
    applyTheme(withFonts(['https://fonts.acme.example/b.css']));
    expect(fontLinks().map((l) => l.getAttribute('href'))).toEqual(['https://fonts.acme.example/b.css']);
    applyTheme(withFonts([]));
    expect(fontLinks()).toEqual([]);
  });
});
