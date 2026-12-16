import { flushSync } from 'react-dom';

/**
 * What a change of the page looks like: `route` fades the page container, `fade` crossfades the whole window, and `reveal` grows the new
 * window out of a point as a circle. The kind is set on the root as `data-vt` while the transition plays, and motion-a.css reads it.
 */
export type TransitionKind = 'route' | 'fade' | 'reveal';

export interface TransitionOptions {
  kind: TransitionKind;
  /** The point a `reveal` grows from, in viewport pixels. Without one it is a crossfade. */
  origin?: { x: number; y: number };
  /** True for a change that must be instant, such as one into or out of the print route. */
  skip?: boolean;
}

export type InputKind = 'keyboard' | 'pointer';

const REVEAL_DURATION_MS = 480;
/** The sidebar slide is 200 ms; the page stays marked instant a little longer than that. */
const INSTANT_MS = 400;
const INTRO_KEY = 'blazon-intro-drawn';

let lastInput: InputKind = 'pointer';
let activeTransition: ViewTransition | undefined;

export function lastInputKind(): InputKind {
  return lastInput;
}

/**
 * Follows whether the reader last used a key or the mouse, because a change made with a key stays instant. A key press that clicks a link
 * (Enter) fires a click with no detail, which is not the mouse. Ctrl or Cmd with B toggles the sidebar (in the generated sidebar.tsx, out
 * of reach), so it marks the page `data-instant` for a moment and motion-a.css holds the slide still.
 */
export function trackInput(target: Window): () => void {
  let instantTimer: ReturnType<typeof setTimeout> | undefined;
  const onKeyDown = (event: KeyboardEvent) => {
    lastInput = 'keyboard';
    if (event.key === 'b' && (event.ctrlKey || event.metaKey)) {
      document.documentElement.toggleAttribute('data-instant', true);
      clearTimeout(instantTimer);
      instantTimer = setTimeout(() => document.documentElement.removeAttribute('data-instant'), INSTANT_MS);
    }
  };
  const onPointer = () => {
    lastInput = 'pointer';
  };
  const onClick = (event: MouseEvent) => {
    if (event.detail > 0) lastInput = 'pointer';
  };
  target.addEventListener('keydown', onKeyDown, true);
  target.addEventListener('pointerdown', onPointer, true);
  target.addEventListener('click', onClick, true);
  return () => {
    target.removeEventListener('keydown', onKeyDown, true);
    target.removeEventListener('pointerdown', onPointer, true);
    target.removeEventListener('click', onClick, true);
    clearTimeout(instantTimer);
  };
}

export function isPrintRoute(hash: string): boolean {
  return hash === '#print' || hash.startsWith('#print/');
}

/** The print book has no shell and never animates, so a change into or out of it is a plain swap. */
export function routeTransitionIsSkipped(previous: string, next: string): boolean {
  return isPrintRoute(previous) || isPrintRoute(next);
}

function prefersReducedMotion(): boolean {
  // jsdom and old engines have no matchMedia
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

function reveal({ x, y }: { x: number; y: number }): void {
  const root = document.documentElement;
  root.animate(
    { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(150% at ${x}px ${y}px)`] },
    { duration: REVEAL_DURATION_MS, easing: getComputedStyle(root).getPropertyValue('--ease-in-out').trim(), pseudoElement: '::view-transition-new(root)' },
  );
}

/**
 * Runs `update` (a state change that swaps the page) inside a view transition, flushed so the new page is in the DOM when the browser takes
 * its snapshot. Where the browser has no view transitions, the reader used a key, or `skip` is set, it is called plainly. A transition
 * still playing is skipped first, so a second navigation never waits for the first.
 */
export function runViewTransition(update: () => void, { kind, origin, skip = false }: TransitionOptions): void {
  if (skip || lastInput === 'keyboard' || typeof document.startViewTransition !== 'function') {
    update();
    return;
  }
  activeTransition?.skipTransition();
  const root = document.documentElement;
  const resolved: TransitionKind = kind === 'reveal' && (!origin || prefersReducedMotion()) ? 'fade' : kind;
  root.dataset.vt = resolved;
  const transition = document.startViewTransition(() => flushSync(update));
  activeTransition = transition;
  if (resolved === 'reveal' && origin) {
    // A transition skipped before it is ready rejects `ready`: there is nothing left to draw
    void transition.ready.then(
      () => reveal(origin),
      () => undefined,
    );
  }
  const finish = () => {
    // A transition that replaced this one has set its own kind
    if (activeTransition !== transition) return;
    activeTransition = undefined;
    delete root.dataset.vt;
  };
  // A rejected `finished` repeats an error `updateCallbackDone` already reports
  void transition.finished.then(finish, finish);
}

/** True the first time it is asked in a browser session: the header rule draws in once, never on a route change. */
export function consumeFirstLoad(): boolean {
  try {
    if (sessionStorage.getItem(INTRO_KEY)) return false;
    sessionStorage.setItem(INTRO_KEY, '1');
    return true;
  } catch {
    // Storage can be refused; the rule is simply there
    return false;
  }
}
