// The colors the book paints, from the brand's theme roles: the holes of a partial block filled from what the brand did say, and a
// color that would not be seen replaced. A brand's own colors stay wherever they read.

import Color from 'colorjs.io';
import type { BrandTheme as Roles } from '../types/index.js';
import { inkForPaint, paintContrast, parseColor } from './checker/contrast.js';

/** The contrast ratio a graphic, such as a logo, needs against its background (WCAG 1.4.11). */
export const GRAPHIC_CONTRAST = 3;

/** WCAG AA for body text. */
export const TEXT_CONTRAST = 4.5;

/** The contrast ratio of white on a color or a gradient: core's `paintContrast`, which judges a gradient by the average luminance of its stops. */
export const whiteContrast = (paint: string): number | undefined => paintContrast('#ffffff', paint);

/** The contrast ratio of black on a color or a gradient, measured as whiteContrast is. */
export const blackContrast = (paint: string): number | undefined => paintContrast('#000000', paint);

/** Black or white, whichever reads better on a color or a gradient (judged by its average luminance). */
export const inkOnPaint = (paint: string): '#000' | '#fff' | 'currentColor' => inkForPaint(paint) ?? 'currentColor';

/** `color` moved `amount` (0 to 1) of the way to `toward`, as hex; undefined when either is not a color blazon can read. */
function mix(color: string, toward: string, amount: number): string | undefined {
  const [from, to] = [parseColor(color), parseColor(toward)];
  if (!from || !to) return undefined;
  return new Color(Color.mix(from, to, amount, { space: 'oklab', outputSpace: 'srgb' })).toGamut().toString({ format: 'hex' });
}

/** Whether `fg` reaches `minimum` on `bg`. A pair blazon cannot measure is the brand's call, so it passes. */
const reads = (fg: string, bg: string, minimum: number): boolean => (paintContrast(fg, bg) ?? minimum) >= minimum;

/** `color` as it is where it reaches `minimum` on `ground`, else the nearest step from it to `toward` that does. */
function reaching(color: string, ground: string, toward: string, minimum: number): string {
  if (reads(color, ground, minimum)) return color;
  for (let step = 1; step < 20; step++) {
    const candidate = mix(color, toward, step / 20);
    if (candidate && reads(candidate, ground, minimum)) return candidate;
  }
  return toward;
}

/**
 * Whether a color or gradient is a dark ground, judged first by the ink the brand pairs with it (light text means a dark ground), where
 * that ink can be seen on it at all, then by white reaching graphic contrast (3:1) on the ground itself. A role the brand does not map
 * is the viewer's default, which is dark for the accent and the inverse.
 */
export function isDarkBackground(background: string | undefined, ink: string | undefined): boolean {
  if (ink && (!background || reads(ink, background, GRAPHIC_CONTRAST))) {
    const onWhite = blackContrast(ink);
    const onBlack = whiteContrast(ink);
    if (onWhite !== undefined && onBlack !== undefined) return onWhite > onBlack;
  }
  const white = background ? whiteContrast(background) : undefined;
  return white === undefined ? true : white >= GRAPHIC_CONTRAST;
}

/** A surface and the ink on it. A missing side comes from the other one, and both missing from the fallback pair. */
function pair(paint: string | undefined, ink: string | undefined, fallbackPaint?: string, fallbackInk?: string): [string | undefined, string | undefined] {
  const surface = paint ?? (ink ? inkOnPaint(ink) : fallbackPaint);
  if (ink || !surface) return [surface, ink];
  return [surface, !paint && fallbackInk ? fallbackInk : inkOnPaint(surface)];
}

/** The roles with the holes filled. A brand that maps neither a background nor a text color keeps the stylesheet's page. */
function filledRoles(theme: Roles): Roles {
  const [background, text] = pair(theme.background, theme.text);
  const [inverse, inverseText] = pair(theme.inverse, theme.inverseText, text, background);
  const roles: Roles = { ...theme, ...(inverse && { inverse, inverseText }) };
  if (!background || !text) return roles;
  Object.assign(roles, { background, text });
  // A canvas the text is not seen on, or a muted text that is not seen, is a light value left under a dark theme or the reverse
  if (!roles.canvas || !reads(text, roles.canvas, GRAPHIC_CONTRAST)) roles.canvas = mix(background, text, 0.06);
  if (!roles.muted || !reads(roles.muted, background, GRAPHIC_CONTRAST)) {
    const muted = mix(text, background, 0.32);
    roles.muted = muted && reaching(muted, background, text, TEXT_CONTRAST);
  }
  roles.border ??= mix(background, text, 0.18);
  return roles;
}

export interface BrandPalette {
  /** Every role the book paints with: the brand's own, the filled holes and the corrected text on the accent */
  roles: Roles;
  /** The brand's own page is dark, so no mode turns it light */
  isDarkFirst: boolean;
  /** The accent for marks (a bar, a rule, a ring) on each mode's page; undefined where the accent itself reaches 3:1 there */
  accentUi: { light?: string; dark?: string };
}

/** `isModeThemed`: the mode switch drives the brand's own dark theme, so `theme` already holds the colors of the mode shown. */
export function brandPalette(theme: Roles, isModeThemed = false): BrandPalette {
  const roles = filledRoles(theme);
  const { accent, background, text } = roles;
  // index.css writes white on an accent the brand pairs no text with, which stays where it reads
  if (accent && !reads(roles.accentText ?? '#ffffff', accent, TEXT_CONTRAST)) roles.accentText = inkOnPaint(accent);
  const isDarkFirst = background !== undefined && isDarkBackground(background, text);
  const markOn = (ground: string, ink: string): string | undefined => {
    if (!accent) return undefined;
    const mark = reaching(accent, ground, ink, GRAPHIC_CONTRAST);
    return mark === accent ? undefined : mark;
  };
  // The fallbacks are index.css's own page and inverse
  const light = markOn(background ?? '#ffffff', text ?? '#000000');
  const dark = isModeThemed || isDarkFirst ? light : markOn(roles.inverse ?? '#000000', roles.inverseText ?? '#ffffff');
  return { roles, isDarkFirst, accentUi: { light, dark } };
}
