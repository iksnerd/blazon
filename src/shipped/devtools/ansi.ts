import { contrast, parseColor } from '../shared/color.js';
import { colorsIn, type BrandRead, type Rgba } from './brand.js';
import { BASE, BRIGHT, finding, SLOTS, type Finding, type Slot } from './options.js';

// The terminal palette: each slot's token read in the default context and in the dark one, as `#RRGGBB`, and the contrast of the text
// slots against the background of each variant.

/** Every slot as `#RRGGBB` */
export type Palette = Record<Slot, string>;

export type VariantName = 'light' | 'dark';

export interface Variant {
  name: VariantName;
  palette: Palette;
}

const hex2 = (n: number): string => n.toString(16).padStart(2, '0').toUpperCase();
export const hexOf = ({ r, g, b }: { r: number; g: number; b: number }): string => `#${hex2(r)}${hex2(g)}${hex2(b)}`;

/** `top` drawn over the opaque `under`: what a color with alpha looks like on that background */
export const over = (top: Rgba, under: Rgba): Rgba => {
  const blend = (a: number, b: number) => Math.round(a * top.a + b * (1 - top.a));
  return { r: blend(top.r, under.r), g: blend(top.g, under.g), b: blend(top.b, under.b), a: 1 };
};

const WHITE: Rgba = { r: 255, g: 255, b: 255, a: 1 };
const BLACK: Rgba = { r: 0, g: 0, b: 0, a: 1 };

/**
 * The palette of one variant: each slot's token read in `context` (the default's tokens when undefined, or when the context does not
 * change it). A background with alpha is flattened over white (light) or black (dark); every other slot is flattened over that background.
 * The paths were checked against the default context when the options were read, so each one has a color.
 */
export function paletteOf(brand: BrandRead, ansi: Record<Slot, string>, name: VariantName, context?: string): Palette {
  const colors = colorsIn(brand, context);
  const background = over(colors.get(ansi.background)!, name === 'light' ? WHITE : BLACK);
  const palette = {} as Palette;
  for (const slot of SLOTS) palette[slot] = hexOf(slot === 'background' ? background : over(colors.get(ansi[slot])!, background));
  return palette;
}

/** The light variant, and the dark one when there is a dark context */
export function variantsOf(brand: BrandRead, ansi: Record<Slot, string>, dark: string | undefined): Variant[] {
  return [
    { name: 'light' as const, palette: paletteOf(brand, ansi, 'light') },
    ...(dark === undefined ? [] : [{ name: 'dark' as const, palette: paletteOf(brand, ansi, 'dark', dark) }]),
  ];
}

/** The text slots held to `minContrast`: the foreground and the six colors in both brightnesses. black, white and brightWhite are surfaces, not text. */
export const CHECKED: readonly Slot[] = ['foreground', ...BASE.slice(1, 7), ...BRIGHT.slice(1, 7)];
/** brightBlack is dim text (comments, hints): it is held to 3:1, the WCAG floor for large text and UI */
export const DIM_FLOOR = 3;

/** The contrast of `a` on `b`, both `#RRGGBB` */
export const ratioOf = (a: string, b: string): number => contrast(parseColor(a)!, parseColor(b)!);

/** A warning for each text slot of each variant whose contrast against that variant's background is under the floor */
export function contrastFindings(variants: Variant[], minContrast: number): Finding[] {
  const findings: Finding[] = [];
  for (const { name, palette } of variants) {
    const checks: [Slot, number][] = [...CHECKED.map((slot): [Slot, number] => [slot, minContrast]), ['brightBlack', DIM_FLOOR]];
    for (const [slot, floor] of checks) {
      const ratio = ratioOf(palette[slot], palette.background);
      if (ratio < floor)
        findings.push(
          finding(
            'ansi-contrast',
            'warning',
            `options.ansi.${slot}`,
            `${slot} (${palette[slot]}) is ${ratio.toFixed(2)}:1 against the ${name} background (${palette.background}), under ${floor}:1; pick a token with more contrast for the ${name} theme`,
          ),
        );
    }
  }
  return findings;
}
