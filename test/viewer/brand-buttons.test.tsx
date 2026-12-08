// @vitest-environment jsdom
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, afterEach } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { applyTheme } from '../../src/viewer/lib/theme/theme';
import { Button } from '../../src/viewer/components/ui/button';
import { SectionIndex } from '../../src/viewer/components/blazon/section-index';
import type { BlazonData } from '../../src/types/index.js';

// A brand that is square but has pill buttons, or a gradient on its call to action, says so in two theme roles. The viewer's buttons
// and the active tab take them; a brand that sets neither is drawn as before (a 2px tab, a flat accent).

afterEach(() => {
  cleanup();
  document.documentElement.removeAttribute('style');
});

const css = fs.readFileSync(path.resolve(process.cwd(), 'src/viewer/index.css'), 'utf8');
const data = (theme: Record<string, string>) => ({ theme, fonts: [], title: 'Acme' }) as unknown as BlazonData;
const root = () => document.documentElement.style;

describe('the button radius and accent gradient roles', () => {
  it('are set as --blazon-button-radius and --blazon-accent-gradient', () => {
    applyTheme(data({ buttonRadius: '999px', accentGradient: 'linear-gradient(180deg, #FF8A00 0%, #E8431A 100%)' }));
    expect(root().getPropertyValue('--blazon-button-radius')).toBe('999px');
    expect(root().getPropertyValue('--blazon-accent-gradient')).toBe('linear-gradient(180deg, #FF8A00 0%, #E8431A 100%)');
  });

  it('leave no variable behind when the brand has neither, or drops them in another context', () => {
    applyTheme(data({ buttonRadius: '999px', accentGradient: 'linear-gradient(#000, #fff)' }));
    applyTheme(data({ accent: '#e8431a' }));
    expect(root().getPropertyValue('--blazon-button-radius')).toBe('');
    expect(root().getPropertyValue('--blazon-accent-gradient')).toBe('');
    expect(root().cssText).toBe('--blazon-accent: #e8431a;');
  });

  it('are what a button reads, falling back to the shadcn corner when the brand has no role', () => {
    const { getByRole } = render(
      <>
        <Button>Apply</Button>
        <Button size="sm">Small</Button>
        <Button size="icon-xs" aria-label="x" />
      </>,
    );
    const classes = getByRole('button', { name: 'Apply' }).className;
    expect(classes).toContain('rounded-[var(--blazon-button-radius,var(--radius-lg))]');
    expect(classes).not.toMatch(/(^| )rounded-lg( |$)/);
    expect(getByRole('button', { name: 'Small' }).className).toContain('rounded-[var(--blazon-button-radius,min(var(--radius-md),12px))]');
    expect(getByRole('button', { name: 'x' }).className).toContain('rounded-[var(--blazon-button-radius,min(var(--radius-md),10px))]');
  });

  it('fill the default button with the gradient and keep the flat accent under it, with a hover that darkens the gradient', () => {
    const { getByRole } = render(<Button>Apply</Button>);
    const classes = getByRole('button').className;
    expect(classes).toContain('bg-primary');
    expect(classes).toContain('text-primary-foreground');
    expect(classes).toContain('bg-(image:--blazon-accent-gradient)');
    expect(classes).toMatch(/hover:\[background-image:linear-gradient\([^\]]*var\(--blazon-accent-gradient\)\]/);
    // The states that are not the brand's to change stay
    expect(classes).toContain('focus-visible:ring-3');
    expect(classes).toContain('disabled:opacity-50');
  });

  it('draw the tabs of the section index with the brand corner and keep 2px without one', () => {
    const sections = ['One', 'Two', 'Three', 'Four'].map((name) => <section key={name} id={name} data-section={name} />);
    const { container } = render(
      <main>
        <SectionIndex />
        {sections}
      </main>,
    );
    const tab = container.querySelector('[role="tab"]')!;
    expect(tab.className).toContain('rounded-[var(--blazon-button-radius,2px)]');
    expect(tab.className).not.toContain('rounded-[2px]');
    // The column at xl is not a row of buttons: it stays square and flat
    expect(tab.className).toContain('xl:rounded-none');
    expect(tab.className).toContain('data-active:bg-(image:--blazon-accent-gradient)');
    expect(tab.className).toContain('xl:data-active:bg-none');
  });

  it('is declared once in the stylesheet: no fallback is written there, so a brand without the role gets the utility fallbacks only', () => {
    expect(css).not.toMatch(/--blazon-button-radius\s*:/);
    expect(css).not.toMatch(/--blazon-accent-gradient\s*:/);
  });
});
