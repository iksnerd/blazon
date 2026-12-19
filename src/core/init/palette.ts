// Color math for the guided start: contrast. Pure functions, no output.

export const WHITE = '#ffffff';
export const NEAR_BLACK = '#0b1120';

type Rgb = [number, number, number];

/** #rgb or #rrggbb (the # optional) as channels 0 to 1; undefined for anything else. */
export function hexToRgb(hex: string): Rgb | undefined {
  const m = hex.trim().match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!m) return undefined;
  const full = m[1]!.length === 3 ? [...m[1]!].map((c) => c + c).join('') : m[1]!;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255) as Rgb;
}

const toLinear = (c: number): number => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

function must(hex: string): Rgb {
  const rgb = hexToRgb(hex);
  if (!rgb) throw new Error(`not a hex color: ${hex}`);
  return rgb;
}

export function luminance(hex: string): number {
  const [r, g, b] = must(hex).map(toLinear) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio, 1 to 21. */
export function contrast(a: string, b: string): number {
  const [la, lb] = [luminance(a), luminance(b)];
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

export type Level = 'AAA' | 'AA' | 'AA-large' | 'fail';
export const level = (ratio: number): Level => (ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : ratio >= 3 ? 'AA-large' : 'fail');

export interface Contrast {
  onWhite: { ratio: number; level: Level };
  onNearBlack: { ratio: number; level: Level };
  /** True when white button text on this color reaches 4.5:1 */
  carriesWhiteText: boolean;
}

export function contrastOf(hex: string): Contrast {
  const w = contrast(hex, WHITE);
  const b = contrast(hex, NEAR_BLACK);
  return { onWhite: { ratio: w, level: level(w) }, onNearBlack: { ratio: b, level: level(b) }, carriesWhiteText: w >= 4.5 };
}

/** Blazon's two inks, the colors of `text.onSignal` a new book can choose between: graphite and bone. */
export const GRAPHITE = '#1E1F21';
export const BONE = '#F2F0EB';

/** Near-black (NEAR_BLACK), the last resort ink: used only where graphite and bone fail AA and white reaches it less well. */
export const BLACK = NEAR_BLACK;

export type LabelInk = 'graphite' | 'bone' | 'white' | 'black';

/**
 * Which ink reads best as a label on this color, and whether it reaches AA (4.5:1). Blazon's own inks, graphite and bone, come
 * first; only when neither reaches AA are white and black tried, and the one that does (the higher ratio) wins. When nothing
 * reaches AA, the best of graphite and bone is returned with `aa: false`.
 */
export function labelOn(hex: string): { ink: LabelInk; ratio: number; aa: boolean } {
  const g = contrast(hex, GRAPHITE);
  const b = contrast(hex, BONE);
  const starter = g >= b ? { ink: 'graphite' as const, ratio: g, aa: g >= 4.5 } : { ink: 'bone' as const, ratio: b, aa: b >= 4.5 };
  if (starter.aa) return starter;
  const w = contrast(hex, WHITE);
  const k = contrast(hex, BLACK);
  const extra = w >= k ? { ink: 'white' as const, ratio: w, aa: w >= 4.5 } : { ink: 'black' as const, ratio: k, aa: k >= 4.5 };
  return extra.aa ? extra : starter;
}

/** The best of all four inks on this color, whether or not any reaches AA. */
export function bestInk(hex: string): { ink: LabelInk; ratio: number } {
  const inks: [LabelInk, string][] = [
    ['graphite', GRAPHITE],
    ['bone', BONE],
    ['white', WHITE],
    ['black', BLACK],
  ];
  return inks.map(([ink, color]) => ({ ink, ratio: contrast(hex, color) })).reduce((best, next) => (next.ratio > best.ratio ? next : best));
}

const toHexColor = (rgb: Rgb): string =>
  `#${rgb
    .map((c) =>
      Math.round(c * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;

function toHsl([r, g, b]: Rgb): [number, number, number] {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}

function fromHsl(h: number, s: number, l: number): Rgb {
  const a = s * Math.min(l, 1 - l);
  const channel = (n: number): number => {
    const k = (n + h / 30) % 12;
    return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [channel(0), channel(8), channel(4)];
}

/**
 * The color closest to `hex` (by luminance) that a label reaches AA on: hue and saturation stay, HSL lightness moves in steps of
 * one percent, darker and lighter, until `labelOn` passes. A color that already passes is returned as it is.
 */
export function nearestPassing(hex: string): string {
  if (labelOn(hex).aa) return hex;
  const [h, s, l] = toHsl(must(hex));
  const search = (direction: 1 | -1): string | undefined => {
    for (let lightness = l + direction * 0.01; lightness >= 0 && lightness <= 1; lightness += direction * 0.01) {
      const candidate = toHexColor(fromHsl(h, s, Math.min(1, Math.max(0, lightness))));
      if (labelOn(candidate).aa) return candidate;
    }
    return undefined;
  };
  const target = luminance(hex);
  const found = [search(1), search(-1)].filter((c): c is string => c !== undefined);
  return found.reduce((best, next) => (Math.abs(luminance(next) - target) < Math.abs(luminance(best) - target) ? next : best), found[0]!);
}

/** What is said when no ink reaches AA on the color: the real best ink and the nearest color that passes. The color itself is never changed. */
export function noInkNote(hex: string): string {
  const { ink, ratio } = bestInk(hex);
  return `None of graphite, bone, white or black reaches AA (4.5:1) as a label on ${hex} (best is ${ink} at ${ratio.toFixed(1)}:1). Nearest passing: ${nearestPassing(hex)}. Keeping ${hex}; blazon check will report it.`;
}
