import fs from 'node:fs';
import { contrast, GRAPHITE, labelOn, NEAR_BLACK, noInkNote, type LabelInk } from './palette.js';

// The token names `blazon init` writes: the starter (`examples/starter/`) is a neutral placeholder brand with the vocabulary
// `inferTheme` already reads (surface.*, text.*, interactive.*, rule.*). One signal color is the brand's action color:
// `interactive.primary` aliases it, and `text.onSignal` is the ink on it. There is no hover state, secondary color,
// accent or gradient in the starter, so init writes none.

type Json = Record<string, unknown>;

/** The starter's signal color. */
export const SIGNAL = 'color.signal.primary';

export const isToken = (node: unknown): node is Json => typeof node === 'object' && node !== null && '$value' in node;

export function tokenAt(root: Json, dotted: string): Json | undefined {
  let node: unknown = root;
  for (const part of dotted.split('.')) {
    if (typeof node !== 'object' || node === null) return undefined;
    node = (node as Json)[part];
  }
  return isToken(node) ? node : undefined;
}

/** Marks a token as needing a person's review, unless it already says so. */
export function flagReview(token: Json, note: string): void {
  const ext = (token['$extensions'] ??= {}) as Json;
  const blazon = (ext['dev.blazon'] ??= {}) as Json;
  if (blazon['review'] === undefined) blazon['review'] = { status: 'needs-review', note };
}

/**
 * Gives the brand's own color to the signal primitive. The ink on it, `text.onSignal`, becomes bone when graphite would not
 * reach AA on the color and bone would. Returns what the user still has to know.
 */
export function setSignal(tree: Json, hex: string): { hints: string[]; label: LabelInk } {
  const primary = tokenAt(tree, SIGNAL);
  if (!primary) throw new Error(`${SIGNAL} is not in the tokens`);
  primary['$value'] = hex;
  primary['$description'] = 'Primary signal color';
  return setLabelInk(tree, hex, `{${SIGNAL}}`);
}

/** The base token an extra ink is written as. White and black are not in the starter: they are added when a brand needs them. */
const EXTRA_INKS = {
  white: { hex: '#FFFFFF', note: 'White: the label on the brand color, because graphite and bone are under AA there' },
  black: { hex: NEAR_BLACK, note: 'Near-black: the label on the brand color, because graphite, bone and white are under AA there' },
} as const;

/** Adds `color.base.white` or `color.base.black` to the tree when the brand needs it as a label ink, and returns its alias. */
function baseInk(tree: Json, ink: 'white' | 'black'): string | undefined {
  const base = (tree['color'] as Json | undefined)?.['base'] as Json | undefined;
  if (!base) return undefined;
  if (!isToken(base[ink])) base[ink] = { $value: EXTRA_INKS[ink].hex, $description: EXTRA_INKS[ink].note };
  return `{color.base.${ink}}`;
}

/**
 * Chooses the ink on a color: the starter's labels are graphite; bone when graphite fails AA on the brand's color and bone does
 * not; white or black, added as base tokens, when neither starter ink reaches AA and one of them does. `text.onSignal`
 * follows, and so does its contrast pair, which named every signal color (`{color.signal.*}`): it now names `ref` alone
 * (always with `pairAlways`, else only when the ink changed, because the new ink on hazard yellow would fail).
 */
export function setLabelInk(tree: Json, hex: string, ref: string, pairAlways = false): { hints: string[]; label: LabelInk } {
  const hints: string[] = [];
  const pick = labelOn(hex);
  const onSignal = tokenAt(tree, 'text.onSignal');
  let label: LabelInk = 'graphite';
  if (pick.aa && pick.ink !== 'graphite' && onSignal !== undefined) {
    const alias = pick.ink === 'bone' ? '{color.base.bone}' : baseInk(tree, pick.ink);
    if (alias) {
      label = pick.ink;
      onSignal['$value'] = alias;
      onSignal['$description'] = `Labels on the brand color are ${pick.ink}`;
      hints.push(`Labels on ${hex} are ${pick.ink}, because graphite is ${contrast(hex, GRAPHITE).toFixed(1)}:1 there`);
    }
  }
  if (!pick.aa) hints.push(noInkNote(hex));
  if (label !== 'graphite' || pairAlways) {
    const blazon = ((tree['text'] as Json | undefined)?.['$extensions'] as Json | undefined)?.['dev.blazon'] as Json | undefined;
    for (const pair of (blazon?.['pairs'] ?? []) as Json[]) if (pair['bg'] === '{color.signal.*}') pair['bg'] = ref;
  }
  return { hints, label };
}

/** Reads a JSON file as an object. */
export const readJson = (file: string): Json => JSON.parse(fs.readFileSync(file, 'utf-8')) as Json;
/** Writes an object as JSON the way every file blazon writes is: two-space indent, a final newline. */
export const writeJson = (file: string, value: unknown): void => fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);

/**
 * The config's `fonts` list with these stylesheets first, and the starter's own font files (`{ family, file }` entries) kept: a brand that sets
 * its display and body fonts has not set the mono one, and the file in `fonts/` is the font that token names.
 */
export function withFontStylesheets(fonts: unknown, urls: string[]): unknown[] {
  return [...urls, ...(Array.isArray(fonts) ? fonts.filter((entry) => typeof entry === 'object' && entry !== null) : [])];
}

/** The starter's placeholder logos on light and on dark, which a brand's logo replaces: the sidecar of the first holds the rules the starter has. */
export const STARTER_LOGOS = ['placeholder-dark', 'placeholder-light'];

/** Every logo asset the starter has: the two above and the mark alone. A brand's own logo replaces all of them. */
export const STARTER_LOGO_FILES = [...STARTER_LOGOS, 'placeholder-mark'];

/**
 * A clear space for a logo that replaces the placeholder: 0.3 of the artwork's height in px, or 16px when the file has no readable height
 * (a raster). It is a stand-in, not a rule: the sidecar says so. The placeholder's numbers are never carried, and the starter's logo page
 * needs some clear space or minimum size in a sidecar to draw.
 */
export function estimateClearSpace(file: { svg: boolean; text?: string }): { value: number; unit: 'px' } {
  const art = file.svg ? ((file.text ?? '').match(/<svg\b[^>]*>/i)?.[0] ?? '') : '';
  const box = art.match(/viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+[\d.]+[\s,]+([\d.]+)/i)?.[1] ?? art.match(/\sheight\s*=\s*["']?([\d.]+)/i)?.[1];
  return { value: box && Number(box) > 0 ? Math.max(1, Math.round(Number(box) * 0.3 * 100) / 100) : 16, unit: 'px' };
}

/** What a sidecar says of the clear space and minimum size it holds in place of the placeholder's. */
export const LOGO_RULES_NOTE = 'Clear space is a stand-in: 0.3 of the artwork height, or 16px for a raster. Minimum size is not set. Set both.';
