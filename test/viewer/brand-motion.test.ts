// @vitest-environment jsdom
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, afterEach } from 'vitest';
import { applyTheme } from '../../src/viewer/lib/theme/theme';
import type { BlazonData } from '../../src/types/index.js';

// A brand's own motion (how long a move takes, and its curve) reaches the viewer's transitions through Tailwind's two default transition
// variables. Without the roles they keep the values Tailwind sets: 150ms and cubic-bezier(0.4, 0, 0.2, 1).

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
    expect(css).toMatch(/:root\s*\{[^}]*--default-transition-duration:\s*var\(--blazon-motion-duration,\s*150ms\)/);
    expect(css).toMatch(/:root\s*\{[^}]*--default-transition-timing-function:\s*var\(--blazon-motion-easing,\s*cubic-bezier\(0\.4,\s*0,\s*0\.2,\s*1\)\)/);
  });

  it('do not change what reduced motion does: the demo pauses and every other animation and transition finishes at once, whatever the roles say', () => {
    const blocks = [...css.matchAll(/@media \(prefers-reduced-motion: reduce\)\s*\{([^]*?)\n\}/g)].map((match) => match[1]!.replace(/\s+/g, ' ').trim());
    expect(blocks).toEqual([
      '.blazon-demo-slide { animation-play-state: paused; } *, ::before, ::after { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important; scroll-behavior: auto !important; }',
    ]);
  });
});
