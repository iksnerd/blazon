// Color helpers for the viewer's own rendering (ink on a swatch, RGB labels).

import { inkForPaint, paintContrast } from '../../../core/checker/contrast';

export { blackContrast, GRAPHIC_CONTRAST, inkOnPaint, TEXT_CONTRAST, whiteContrast } from '../../../core/palette';

type Rgb = [number, number, number];

function parseRgb(css: string): Rgb | undefined {
  const hex = css.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i)?.[1];
  if (hex) {
    const full = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex.slice(0, 6);
    return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as Rgb;
  }
  const rgb = css.trim().match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i);
  return rgb ? [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])] : undefined;
}

/** Black or white, whichever has more contrast on the given color (core's `inkForPaint`). */
export const inkOn = (color: string): string => inkForPaint(color) ?? 'currentColor';

/** The WCAG contrast ratio between two paints (colors or gradients): core's `paintContrast`, the one measure. */
export const contrastBetween = paintContrast;

/**
 * What a badge says for a paint: a color is its own text; a gradient is its stops ("#FF4F40 → #FF44DD"),
 * since the CSS is too long for a pill. A gradient with fewer than two readable stops keeps its CSS.
 */
export function paintLabel(paint: string): string {
  if (!/gradient\(/i.test(paint)) return paint;
  const stops = paint.match(/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)/gi) ?? [];
  return stops.length >= 2 ? stops.join(' → ') : paint;
}

export function rgbText(color: string): string | undefined {
  return parseRgb(color)?.join(' ');
}
