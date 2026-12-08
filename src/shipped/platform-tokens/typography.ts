import { readDimension } from './dimensions.js';

// Reading a text style for native apps: a `typography` token's parts, a `fontFamily` and a `fontWeight`. Nothing here writes a file. A part that is
// there and cannot be read is a reason (a string) and the token is left out; a part that is not there is left to the platform's default.

/** The CSS generic family names, which name no font file. Compared in lower case. */
const GENERIC = new Set([
  'serif',
  'sans-serif',
  'monospace',
  'cursive',
  'fantasy',
  'system-ui',
  'ui-serif',
  'ui-sans-serif',
  'ui-monospace',
  'ui-rounded',
  'emoji',
  'math',
  'fangsong',
  '-apple-system',
  'blinkmacsystemfont',
]);

export interface Family {
  /** The first name in the stack that is not a generic family; absent when the stack holds only generic ones */
  name?: string;
  /** The first generic family in the stack, in lower case: the platform's own face to fall back to */
  generic?: string;
}

/** The names of a fontFamily value (a list, or one string of names joined with commas) as a family; a reason when it has none */
export function readFamily(value: unknown): Family | string {
  const names = (Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : [])
    .map((item) =>
      typeof item === 'string'
        ? item
            .trim()
            .replace(/^(["'])(.*)\1$/, '$2')
            .trim()
        : '',
    )
    .filter(Boolean);
  if (!names.length) return `its font family is not a name or a list of names (${JSON.stringify(value)})`;
  const generic = names.find((name) => GENERIC.has(name.toLowerCase()))?.toLowerCase();
  const name = names.find((item) => !GENERIC.has(item.toLowerCase()));
  return { ...(name && { name }), ...(generic && { generic }) };
}

// The DTCG weight names, with the case, spaces, hyphens and underscores of a spelling left out
const WEIGHT_NAMES: Record<string, number> = {
  thin: 100,
  hairline: 100,
  extralight: 200,
  ultralight: 200,
  light: 300,
  normal: 400,
  regular: 400,
  book: 400,
  medium: 500,
  semibold: 600,
  demibold: 600,
  bold: 700,
  extrabold: 800,
  ultrabold: 800,
  black: 900,
  heavy: 900,
  extrablack: 900,
  ultrablack: 900,
};

/** The weight of a token as 100 to 900 in steps of 100: a number from 1 to 1000 rounded to the nearest hundred (a half goes up) and held to that range, or a DTCG weight name */
export function readWeight(value: unknown): number | undefined {
  const number = typeof value === 'number' ? value : typeof value === 'string' && /^\d+(\.\d+)?$/.test(value.trim()) ? Number(value) : undefined;
  if (number !== undefined) return Number.isFinite(number) && number >= 1 && number <= 1000 ? Math.min(900, Math.max(100, Math.round(number / 100) * 100)) : undefined;
  return typeof value === 'string' ? WEIGHT_NAMES[value.toLowerCase().replace(/[\s_-]/g, '')] : undefined;
}

/** Letter spacing as em, or as px (a rem is 16 px); undefined for a unit it cannot read. A bare 0 is 0 em; any other bare number has no unit, so it is not read. */
export function readSpacing(value: unknown): { em: number } | { px: number } | undefined {
  let amount: unknown = value;
  let unit: unknown;
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) ({ value: amount, unit } = value as { value?: unknown; unit?: unknown });
  else if (typeof value === 'string') {
    const match = /^(-?(?:\d+\.?\d*|\.\d+))(px|rem|em)?$/.exec(value.trim());
    if (!match) return undefined;
    amount = parseFloat(match[1]!);
    unit = match[2];
  }
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return undefined;
  if (unit === 'em' || (unit === undefined && amount === 0)) return { em: amount };
  return unit === 'px' ? { px: amount } : unit === 'rem' ? { px: amount * 16 } : undefined;
}

export interface TextStyle {
  family?: Family;
  /** The text size in sp (a px is 1 sp, a rem is 16) */
  size: number;
  /** 100 to 900 */
  weight?: number;
  spacing?: { em: number } | { px: number };
  /** The line height in sp: the multiplier times the size */
  lineHeight?: number;
}

const round = (n: number): number => Number(n.toFixed(4));

/** The parts of a typography token's resolved value, or the reason one cannot be used */
export function readTextStyle(resolved: unknown): TextStyle | string {
  if (typeof resolved !== 'object' || resolved === null || Array.isArray(resolved))
    return 'its value is not an object of parts (fontFamily, fontSize, fontWeight, letterSpacing, lineHeight)';
  const parts = resolved as Record<string, unknown>;
  const size = readDimension(parts.fontSize, undefined);
  if (size === undefined || size <= 0) return `its fontSize is missing or not a positive size in px or rem (${JSON.stringify(parts.fontSize)})`;
  const style: TextStyle = { size };
  if (parts.fontFamily !== undefined) {
    const family = readFamily(parts.fontFamily);
    if (typeof family === 'string') return family;
    style.family = family;
  }
  if (parts.fontWeight !== undefined) {
    style.weight = readWeight(parts.fontWeight);
    if (style.weight === undefined) return `its fontWeight is not a number from 1 to 1000 or a weight name (${JSON.stringify(parts.fontWeight)})`;
  }
  if (parts.letterSpacing !== undefined) {
    style.spacing = readSpacing(parts.letterSpacing);
    if (!style.spacing) return `its letterSpacing is not a number with the unit em, px or rem (${JSON.stringify(parts.letterSpacing)})`;
  }
  if (parts.lineHeight !== undefined) {
    // Unitless, a multiplier of the size (DTCG); a size in px or rem is taken as it is
    const raw = parts.lineHeight;
    const multiplier = typeof raw === 'number' ? raw : typeof raw === 'string' && /^(\d+\.?\d*|\.\d+)$/.test(raw.trim()) ? Number(raw) : undefined;
    const absolute = multiplier === undefined ? readDimension(raw, undefined) : undefined;
    const line = multiplier !== undefined ? multiplier * size : absolute;
    if (line === undefined || !Number.isFinite(line) || line <= 0)
      return `its lineHeight is not a positive number (a multiplier of the size) or a size in px or rem (${JSON.stringify(raw)})`;
    style.lineHeight = round(line);
  }
  return style;
}
