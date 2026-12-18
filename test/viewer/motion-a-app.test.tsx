// @vitest-environment jsdom
import { describe, it, expect, beforeAll, afterEach, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { acmeProject } from '../support/acme-reference';
import { loadConfig } from '../../src/core/config/index.js';
import { compileBlazonData } from '../../src/core/index.js';
import { injectBlazonData } from '../../src/server/data-script.js';
import type { BlazonData } from '../../src/types/index.js';
import { App } from '../../src/viewer/App';

// The shell's motion as the app wires it: a change of page runs as a view transition, the print route and the keyboard do not, the mode
// switch reveals from the button, and the header rule draws once per session.

let data: BlazonData;

beforeAll(async () => {
  const root = acmeProject();
  data = await compileBlazonData(await loadConfig(root), root);
});

afterEach(() => {
  cleanup();
  document.head.innerHTML = '';
  localStorage.clear();
  sessionStorage.clear();
  delete (document as unknown as { startViewTransition?: unknown }).startViewTransition;
  document.documentElement.classList.remove('dark');
});

function openViewer(hash: string) {
  document.head.innerHTML = new DOMParser().parseFromString(injectBlazonData('<html><head></head><body></body></html>', data), 'text/html').head.innerHTML;
  window.location.hash = hash;
  return render(<App />);
}

function fakeViewTransitions() {
  const start = vi.fn((update: () => void) => {
    update();
    return { ready: new Promise<void>(() => undefined), finished: new Promise<void>(() => undefined), skipTransition: vi.fn() };
  });
  (document as unknown as { startViewTransition: unknown }).startViewTransition = start;
  return start;
}

async function goTo(hash: string) {
  await act(async () => {
    window.location.hash = hash;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
}

describe('a change of page', () => {
  it('runs inside a view transition and still shows the new page', async () => {
    const start = fakeViewTransitions();
    openViewer('#tokens/colors');
    window.dispatchEvent(new Event('pointerdown'));
    await goTo('#review');
    expect(start).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('heading', { level: 1, name: 'Review' })).toBeTruthy();
  });

  it('is instant for the print route, going in and coming out', async () => {
    const start = fakeViewTransitions();
    openViewer('#tokens/colors');
    window.dispatchEvent(new Event('pointerdown'));
    await goTo('#print');
    await goTo('#review');
    expect(start).not.toHaveBeenCalled();
  });

  it('is instant when the last input was a key', async () => {
    const start = fakeViewTransitions();
    openViewer('#tokens/colors');
    fireEvent.keyDown(window, { key: 'Enter' });
    await goTo('#review');
    expect(start).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { level: 1, name: 'Review' })).toBeTruthy();
  });
});

describe('the mode switch', () => {
  it('puts the dark class on the page inside the transition, and reveals from the button', async () => {
    const start = fakeViewTransitions();
    openViewer('#tokens/colors');
    window.dispatchEvent(new Event('pointerdown'));
    const toggle = screen.getByRole('button', { name: /viewer theme/i });
    toggle.getBoundingClientRect = () => ({ left: 100, top: 10, width: 20, height: 20 }) as DOMRect;
    await act(async () => {
      fireEvent.click(toggle, { detail: 1 });
    });
    expect(start).toHaveBeenCalledTimes(1);
    expect(document.documentElement.dataset.vt).toBe('reveal');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });

  it('stacks both icons and shows the one for the other mode', () => {
    openViewer('#tokens/colors');
    const icons = document.querySelectorAll('[data-theme-icon]');
    expect(icons).toHaveLength(2);
    expect([...icons].map((icon) => icon.getAttribute('data-shown'))).toEqual(['false', 'true']);
    expect([...icons].every((icon) => icon.hasAttribute('data-motion-ok'))).toBe(true);
  });
});

describe('the header rule', () => {
  it('draws in on the first load of a session and not on the next', () => {
    openViewer('#tokens/colors');
    expect(document.querySelector('[data-accent-rule]')?.hasAttribute('data-draw')).toBe(true);
    expect(document.querySelector('[data-accent-rule]')?.hasAttribute('data-motion-ok')).toBe(true);
    cleanup();
    render(<App />);
    expect(document.querySelector('[data-accent-rule]')?.hasAttribute('data-draw')).toBe(false);
  });
});
