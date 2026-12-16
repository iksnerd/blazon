// @vitest-environment jsdom
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, afterEach } from 'vitest';
import { applyTheme } from '../../src/viewer/lib/theme/theme';
import type { BlazonData } from '../../src/types/index.js';

// A brand's own motion (how long a move takes, and its curve) reaches the viewer's transitions through Tailwind's two default transition
// variables. Without the roles they fall back to the viewer's own tokens: --dur-2 and --ease-out.

afterEach(() => {
  document.documentElement.removeAttribute('style');
});

const css = fs.readFileSync(path.resolve(process.cwd(), 'src/viewer/index.css'), 'utf8');
const data = (theme: Record<string, string>) => ({ theme, fonts: [], title: 'Acme' }) as unknown as BlazonData;
const root = () => document.documentElement.style;

describe('the motion duration and easing roles', () => {
  it('are set as --blazon-motion-duration and --blazon-motion-easing', () => {
    applyTheme(data({ motionDuration: '240ms', motionEasing: 'cubic-bezier(0.2, 0, 0, 1)' }));
    expect(root().getPropertyValue('--blazon-motion-duration')).toBe('240ms');
    expect(root().getPropertyValue('--blazon-motion-easing')).toBe('cubic-bezier(0.2, 0, 0, 1)');
  });

  it('set no variable for a brand without them', () => {
    applyTheme(data({ motionDuration: '240ms', motionEasing: 'ease' }));
    applyTheme(data({}));
    expect(root().cssText).toBe('');
  });

  it('are what the default transition reads, with the values Tailwind sets as the fallback', () => {
    expect(css).toMatch(/:root\s*\{[^}]*--dur-2:\s*150ms/);
    expect(css).toMatch(/:root\s*\{[^}]*--ease-out:\s*cubic-bezier\(0\.23,\s*1,\s*0\.32,\s*1\)/);
    expect(css).toMatch(/:root\s*\{[^}]*--default-transition-duration:\s*var\(--blazon-motion-duration,\s*var\(--dur-2\)\)/);
    expect(css).toMatch(/:root\s*\{[^}]*--default-transition-timing-function:\s*var\(--blazon-motion-easing,\s*var\(--ease-out\)\)/);
  });

  it('reduced motion is gentler, not zero (changed on purpose from "everything finishes at once"): the demo pauses, popups fade in place, and only opted-in elements, spinners and pulses keep their duration, whatever the roles say', () => {
    const blocks = [...css.matchAll(/@media \(prefers-reduced-motion: reduce\)\s*\{([^]*?)\n\}/g)].map((match) => match[1]!.replace(/\s+/g, ' ').trim());
    expect(blocks).toEqual([
      '.blazon-demo-slide { animation-play-state: paused; } *, ::before, ::after { --tw-enter-translate-x: 0; --tw-enter-translate-y: 0; --tw-enter-scale: 1; --tw-enter-rotate: 0; --tw-exit-translate-x: 0; --tw-exit-translate-y: 0; --tw-exit-scale: 1; --tw-exit-rotate: 0; scroll-behavior: auto !important; } *:not(.animate-spin, .animate-pulse), *:not(.animate-spin, .animate-pulse)::before, *:not(.animate-spin, .animate-pulse)::after { animation-iteration-count: 1 !important; } *:not([data-motion-ok], .animate-spin, .animate-pulse), *:not([data-motion-ok], .animate-spin, .animate-pulse)::before, *:not([data-motion-ok], .animate-spin, .animate-pulse)::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }',
    ]);
  });
});
