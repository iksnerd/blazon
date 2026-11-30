import type { Variant } from './ansi.js';
import { SLOTS } from './options.js';

// The palette for a command-line program to print in the brand's colors: JSON, a TypeScript module and a Go package, each with the light
// variant and the dark one when the brand has a dark context, slots in the fixed order.

const ordered = (variant: Variant): Record<string, string> => Object.fromEntries(SLOTS.map((slot) => [slot, variant.palette[slot]]));

/** `{"light": {slot: "#RRGGBB"}, "dark": {...}}` */
export function paletteJson(variants: Variant[]): string {
  return `${JSON.stringify(Object.fromEntries(variants.map((variant) => [variant.name, ordered(variant)])), null, 2)}\n`;
}

/** `export const light = {...} as const;`, the same for dark, and `Slot`, the names of the slots */
export function paletteTs(variants: Variant[]): string {
  const blocks = variants.map((variant) => `export const ${variant.name} = {\n${SLOTS.map((slot) => `  ${slot}: '${variant.palette[slot]}',`).join('\n')}\n} as const;\n`);
  return `// Written by blazon.devtools from brand.json.\n\n${blocks.join('\n')}\nexport type Slot = keyof typeof light;\n`;
}

/** A Go package `palette`: `Slots` in the fixed order (a map has none), then `Light` and `Dark`, laid out as gofmt does */
export function paletteGo(variants: Variant[]): string {
  // The quotes, the colon and one space after the longest key: gofmt lines the values up in one column
  const width = Math.max(...SLOTS.map((slot) => slot.length)) + 4;
  const block = (variant: Variant): string => {
    const exported = variant.name === 'light' ? 'Light' : 'Dark';
    const lines = SLOTS.map((slot) => `\t${`"${slot}":`.padEnd(width)}"${variant.palette[slot]}",`);
    return `// ${exported} is the ${variant.name} variant, by slot.\nvar ${exported} = map[string]string{\n${lines.join('\n')}\n}\n`;
  };
  return [
    "// Package palette holds the brand's terminal colors. Written by blazon.devtools from brand.json.\npackage palette\n",
    `// Slots names the slots in order.\nvar Slots = []string{\n${SLOTS.map((slot) => `\t"${slot}",`).join('\n')}\n}\n`,
    ...variants.map(block),
  ].join('\n');
}

export function cliFiles(variants: Variant[]): Map<string, string> {
  return new Map([
    ['cli/palette.go', paletteGo(variants)],
    ['cli/palette.json', paletteJson(variants)],
    ['cli/palette.ts', paletteTs(variants)],
  ]);
}
