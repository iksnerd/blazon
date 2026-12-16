// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { consumeFirstLoad, isPrintRoute, lastInputKind, routeTransitionIsSkipped, runViewTransition, trackInput } from '../../src/viewer/lib/theme/view-transition';

// The navigation helper that decides between a view transition and a plain swap. jsdom has no `document.startViewTransition`, so each test
// installs a fake that records what the helper asks of it.

interface FakeTransition {
  skipTransition: ReturnType<typeof vi.fn>;
  ready: Promise<void>;
  finished: Promise<void>;
  finish: () => void;
  becomeReady: () => void;
  failReady: () => void;
}

let transitions: FakeTransition[];
let stopTracking: () => void;

function installFake() {
  transitions = [];
  const start = vi.fn((update: () => void) => {
    update();
    let finish!: () => void;
    let becomeReady!: () => void;
    let failReady!: () => void;
    const finished = new Promise<void>((resolve) => (finish = resolve));
    const ready = new Promise<void>((resolve, reject) => {
      becomeReady = resolve;
      failReady = () => reject(new Error('skipped'));
    });
    const transition: FakeTransition = { skipTransition: vi.fn(), ready, finished, finish, becomeReady, failReady };
    transitions.push(transition);
    return transition;
  });
  (document as unknown as { startViewTransition: unknown }).startViewTransition = start;
  return start;
}

function setReducedMotion(isReduced: boolean) {
  window.matchMedia = ((query: string) => ({ matches: isReduced && query.includes('reduce'), media: query })) as typeof window.matchMedia;
}

beforeEach(() => {
  setReducedMotion(false);
  stopTracking = trackInput(window);
  window.dispatchEvent(new Event('pointerdown'));
});

afterEach(() => {
  stopTracking();
  delete (document as unknown as { startViewTransition?: unknown }).startViewTransition;
  delete (window as unknown as { matchMedia?: unknown }).matchMedia;
  document.documentElement.removeAttribute('data-vt');
  document.documentElement.removeAttribute('data-instant');
  sessionStorage.clear();
  vi.useRealTimers();
});

describe('a navigation without view transitions', () => {
  it('swaps the page plainly where the browser has none', () => {
    const update = vi.fn();
    runViewTransition(update, { kind: 'route' });
    expect(update).toHaveBeenCalledTimes(1);
    expect(document.documentElement.hasAttribute('data-vt')).toBe(false);
  });
});

describe('a navigation with view transitions', () => {
  it('runs the swap inside the transition and names its kind while it plays', async () => {
    const start = installFake();
    const update = vi.fn(() => expect(document.documentElement.dataset.vt).toBe('route'));
    runViewTransition(update, { kind: 'route' });
    expect(start).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledTimes(1);
    expect(document.documentElement.dataset.vt).toBe('route');

    transitions[0]!.finish();
    await transitions[0]!.finished;
    await Promise.resolve();
    expect(document.documentElement.hasAttribute('data-vt')).toBe(false);
  });

  it('skips the transition when the caller says so', () => {
    const start = installFake();
    const update = vi.fn();
    runViewTransition(update, { kind: 'route', skip: true });
    expect(start).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledTimes(1);
  });

  it('skips the old transition when a second navigation starts, and keeps the second one named', async () => {
    installFake();
    runViewTransition(() => undefined, { kind: 'route' });
    runViewTransition(() => undefined, { kind: 'fade' });
    expect(transitions[0]!.skipTransition).toHaveBeenCalledTimes(1);
    expect(transitions[1]!.skipTransition).not.toHaveBeenCalled();

    // The skipped one finishes late and must not clear what the second one set
    transitions[0]!.finish();
    await transitions[0]!.finished;
    await Promise.resolve();
    expect(document.documentElement.dataset.vt).toBe('fade');
  });
});

describe('the keyboard', () => {
  it('keeps a navigation made with a key instant', () => {
    const start = installFake();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(lastInputKind()).toBe('keyboard');
    const update = vi.fn();
    runViewTransition(update, { kind: 'route' });
    expect(start).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledTimes(1);
  });

  it('is not undone by the click a key press makes', () => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    window.dispatchEvent(new MouseEvent('click', { detail: 0 }));
    expect(lastInputKind()).toBe('keyboard');
  });

  it('gives way to the next press of the mouse', () => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    window.dispatchEvent(new Event('pointerdown'));
    expect(lastInputKind()).toBe('pointer');
  });

  it('marks the page instant for the length of a sidebar shortcut', () => {
    vi.useFakeTimers();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', ctrlKey: true }));
    expect(document.documentElement.hasAttribute('data-instant')).toBe(true);
    vi.advanceTimersByTime(500);
    expect(document.documentElement.hasAttribute('data-instant')).toBe(false);
  });

  it('does not mark the page instant for another key', () => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'b' }));
    expect(document.documentElement.hasAttribute('data-instant')).toBe(false);
  });
});

describe('the print route', () => {
  it('is recognised with and without a selection', () => {
    expect(isPrintRoute('#print')).toBe(true);
    expect(isPrintRoute('#print/pages=1')).toBe(true);
    expect(isPrintRoute('#printing')).toBe(false);
    expect(isPrintRoute('#doc/logo')).toBe(false);
  });

  it('skips a transition into it and out of it', () => {
    expect(routeTransitionIsSkipped('#doc/logo', '#print')).toBe(true);
    expect(routeTransitionIsSkipped('#print/x', '#doc/logo')).toBe(true);
    expect(routeTransitionIsSkipped('#doc/logo', '#review')).toBe(false);
  });
});

describe('the circular reveal', () => {
  const animate = vi.fn();
  beforeEach(() => {
    animate.mockClear();
    (document.documentElement as unknown as { animate: unknown }).animate = animate;
    document.documentElement.style.setProperty('--ease-in-out', 'cubic-bezier(0.77, 0, 0.175, 1)');
  });
  afterEach(() => {
    delete (document.documentElement as unknown as { animate?: unknown }).animate;
    document.documentElement.style.removeProperty('--ease-in-out');
  });

  it('grows a circle from the origin on the new view once the transition is ready', async () => {
    installFake();
    runViewTransition(() => undefined, { kind: 'reveal', origin: { x: 40, y: 12 } });
    expect(document.documentElement.dataset.vt).toBe('reveal');
    transitions[0]!.becomeReady();
    await transitions[0]!.ready;
    await Promise.resolve();
    expect(animate).toHaveBeenCalledWith(
      { clipPath: ['circle(0px at 40px 12px)', 'circle(150% at 40px 12px)'] },
      { duration: 480, easing: 'cubic-bezier(0.77, 0, 0.175, 1)', pseudoElement: '::view-transition-new(root)' },
    );
  });

  it('draws nothing when the transition was skipped before it was ready', async () => {
    installFake();
    runViewTransition(() => undefined, { kind: 'reveal', origin: { x: 1, y: 2 } });
    transitions[0]!.failReady();
    await transitions[0]!.ready.catch(() => undefined);
    await Promise.resolve();
    expect(animate).not.toHaveBeenCalled();
  });

  it('is a crossfade for a reader who asked for less motion', () => {
    setReducedMotion(true);
    installFake();
    runViewTransition(() => undefined, { kind: 'reveal', origin: { x: 1, y: 2 } });
    expect(document.documentElement.dataset.vt).toBe('fade');
    expect(animate).not.toHaveBeenCalled();
  });

  it('is a crossfade when there is no point to grow from', () => {
    installFake();
    runViewTransition(() => undefined, { kind: 'reveal' });
    expect(document.documentElement.dataset.vt).toBe('fade');
  });
});

describe('the first load of a session', () => {
  it('is true once, then false', () => {
    expect(consumeFirstLoad()).toBe(true);
    expect(consumeFirstLoad()).toBe(false);
  });

  it('is false where storage is refused', () => {
    const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    expect(consumeFirstLoad()).toBe(false);
    spy.mockRestore();
  });
});
