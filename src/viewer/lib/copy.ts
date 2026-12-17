import { toast } from '@/components/ui/toast';
import { isMotionOff, prefersReducedMotion } from '@/lib/theme/motion';

/** The element a pointer click landed on, until the copy it started has read it. A key press or a script click leaves it empty: `detail` is 0. */
let pointerClickTarget: Element | null = null;

// Capture phase, so it runs before React's handler on the same click: the copy helper is called from inside that handler and cannot see the event
if (typeof document !== 'undefined') {
  document.addEventListener(
    'click',
    (event) => {
      pointerClickTarget = event.detail > 0 && event.target instanceof Element ? event.target : null;
    },
    true,
  );
}

/** What the copy feedback is drawing: stopped and replaced when another copy starts. */
let running: { animations: Animation[]; overlay: HTMLElement } | null = null;

function stopFeedback(): void {
  if (!running) return;
  for (const animation of running.animations) animation.cancel();
  running.overlay.remove();
  running = null;
}

function easing(name: string, fallback: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

function checkIcon(): SVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '16');
  svg.setAttribute('height', '16');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '3');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', 'M5 12.5l4.5 4.5L19 7.5');
  svg.append(path);
  return svg;
}

/**
 * A ring that grows off the token and fades, and a check that pops in over its middle and fades after a moment. The overlay sits on the
 * page, not in the token, so a clipped parent (a ramp's rounded strip) cannot cut it and React's tree is left alone. A reader who asked for
 * less motion gets a short flash of the ring and no check. Starting another stops this one.
 */
export function pulseToken(element: Element): void {
  stopFeedback();
  const rect = element.getBoundingClientRect();
  if (!element.isConnected || typeof element.animate !== 'function' || rect.width === 0 || isMotionOff()) return;
  const isReduced = prefersReducedMotion();

  const overlay = document.createElement('div');
  overlay.setAttribute('aria-hidden', 'true');
  overlay.dataset.copyFeedback = '';
  Object.assign(overlay.style, {
    position: 'fixed',
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    pointerEvents: 'none',
    zIndex: '60',
  });

  const ring = document.createElement('div');
  Object.assign(ring.style, { position: 'absolute', inset: '0', borderRadius: getComputedStyle(element).borderRadius, boxShadow: '0 0 0 2px var(--primary)', opacity: '0' });
  overlay.append(ring);
  const ringAnimation = ring.animate(
    isReduced
      ? [{ opacity: 0.5 }, { opacity: 0 }]
      : [
          { opacity: 0.5, transform: 'scale(1)' },
          { opacity: 0, transform: 'scale(1.12)' },
        ],
    { duration: isReduced ? 200 : 450, easing: isReduced ? 'linear' : easing('--ease-out', 'ease-out'), fill: 'both' },
  );
  const animations = [ringAnimation];

  if (!isReduced) {
    const check = document.createElement('div');
    Object.assign(check.style, {
      position: 'absolute',
      left: '50%',
      top: '50%',
      width: '28px',
      height: '28px',
      marginLeft: '-14px',
      marginTop: '-14px',
      display: 'grid',
      placeItems: 'center',
      borderRadius: '9999px',
      background: 'var(--primary)',
      color: 'var(--primary-foreground)',
      opacity: '0',
    });
    check.append(checkIcon());
    overlay.append(check);
    // 450 ms of spring, a hold of about 700 ms, then a fade: one animation, so the three parts cannot drift apart
    const hold = 700;
    const fade = 200;
    const popMs = 450;
    const total = popMs + hold + fade;
    animations.push(
      check.animate(
        [
          { opacity: 0, transform: 'scale(0.6)', offset: 0, easing: easing('--ease-spring', 'ease-out') },
          { opacity: 1, transform: 'scale(1)', offset: popMs / total },
          { opacity: 1, transform: 'scale(1)', offset: (popMs + hold) / total },
          { opacity: 0, transform: 'scale(1)', offset: 1 },
        ],
        { duration: total, fill: 'both' },
      ),
    );
  }

  document.body.append(overlay);
  const session = { animations, overlay };
  running = session;
  const last = animations[animations.length - 1]!;
  last.onfinish = () => {
    if (running !== session) return;
    stopFeedback();
  };
}

export function copy(text: string, label = `Copied ${text}`): void {
  const token = pointerClickTarget?.closest('[data-token]');
  pointerClickTarget = null;
  // Started before the clipboard answers: a browser that refuses the write still shows the reader their click landed
  if (token) pulseToken(token);
  navigator.clipboard.writeText(text).then(
    () => toast.add({ title: label }),
    () => toast.add({ title: 'Copy failed', type: 'error' }),
  );
}

export function notify(title: string): void {
  toast.add({ title });
}
