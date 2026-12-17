import type { ViewerMotion } from '../../../types/index.js';

/** The media rules the viewer's stylesheets gate their motion with, as they were written: a rewritten rule is restored from here. */
const writtenMedia = new WeakMap<CSSMediaRule, string>();

const NO_PREFERENCE = /\(prefers-reduced-motion:\s*no-preference\)/g;
const REDUCE = /\(prefers-reduced-motion:\s*reduce\)/g;
/** A condition no window meets, and one every window meets: they stand in for the two answers the operating system gives */
const NEVER = '(width: 0px)';
const ALWAYS = '(min-width: 0px)';

function mediaRules(rules: CSSRuleList): CSSMediaRule[] {
  return [...rules].flatMap((rule) => {
    const inner = 'cssRules' in rule ? mediaRules((rule as CSSGroupingRule).cssRules) : [];
    return 'media' in rule && 'conditionText' in rule ? [rule as CSSMediaRule, ...inner] : inner;
  });
}

/** The brand's own style sheets: a font stylesheet from another origin cannot be read, and holds no motion. */
function ownSheets(): CSSStyleSheet[] {
  return [...document.styleSheets].filter((sheet) => !sheet.href || new URL(sheet.href, location.href).origin === location.origin);
}

/**
 * Sets how the web book moves (`viewer.motion`). `gentle` answers the operating system's question the way `prefers-reduced-motion: reduce` does,
 * so every rule written for that setting applies and the rules for `no-preference` do not: fades and no movement. `off` is `gentle` plus
 * `html[data-motion='off']` in index.css, which ends every remaining animation and transition at once. `full` leaves the stylesheets as written,
 * and the reader's own setting still applies on top of it.
 */
export function applyMotion(motion: ViewerMotion): void {
  document.documentElement.dataset.motion = motion;
  for (const sheet of ownSheets()) {
    for (const rule of mediaRules(sheet.cssRules)) {
      const written = writtenMedia.get(rule) ?? rule.media.mediaText;
      if (!written.includes('prefers-reduced-motion')) continue;
      writtenMedia.set(rule, written);
      rule.media.mediaText = motion === 'full' ? written : written.replace(NO_PREFERENCE, NEVER).replace(REDUCE, ALWAYS);
    }
  }
}

/** True when the reader asked for less motion, or the brand's `viewer.motion` is not `full`: what code that animates by itself asks. */
export function prefersReducedMotion(): boolean {
  const motion = document.documentElement.dataset.motion;
  return motion === 'gentle' || motion === 'off' || (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
}

/** True for `viewer.motion` `off`: not even a fade, so a view transition is not started. */
export const isMotionOff = (): boolean => document.documentElement.dataset.motion === 'off';
