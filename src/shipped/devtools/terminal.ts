import { parseColor } from '../shared/color.js';
import type { Palette, Variant } from './ansi.js';
import { BASE, BRIGHT } from './options.js';

// Terminal themes from the palette: Ghostty, iTerm2, Windows Terminal and VS Code's integrated terminal. Each variant (light, and dark when
// the brand has a dark context) is its own theme. The same palette gives the same bytes.

const ANSI = [...BASE, ...BRIGHT] as const;
const label = (name: Variant['name']): string => (name === 'light' ? 'Light' : 'Dark');

/** A Ghostty theme file: `palette = N=#RRGGBB` for the 16 colors, then the surfaces */
export function ghosttyTheme(title: string, variant: Variant): string {
  const p = variant.palette;
  return [
    `# ${title} ${label(variant.name)}, written by blazon.devtools from brand.json`,
    ...ANSI.map((slot, at) => `palette = ${at}=${p[slot]}`),
    `background = ${p.background}`,
    `foreground = ${p.foreground}`,
    `cursor-color = ${p.cursor}`,
    `selection-background = ${p.selection}`,
    `selection-foreground = ${p.background}`,
    '',
  ].join('\n');
}

const component = (byte: number): string => String(Number((byte / 255).toFixed(6)));
const xml = (text: string): string => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function plistColor(key: string, hex: string): string {
  const [r, g, b] = parseColor(hex)!;
  return [
    `\t<key>${xml(key)}</key>`,
    '\t<dict>',
    '\t\t<key>Alpha Component</key>',
    '\t\t<real>1</real>',
    '\t\t<key>Blue Component</key>',
    `\t\t<real>${component(b)}</real>`,
    '\t\t<key>Color Space</key>',
    '\t\t<string>sRGB</string>',
    '\t\t<key>Green Component</key>',
    `\t\t<real>${component(g)}</real>`,
    '\t\t<key>Red Component</key>',
    `\t\t<real>${component(r)}</real>`,
    '\t</dict>',
  ].join('\n');
}

/** An iTerm2 color preset (.itermcolors): a plist with sRGB components from 0 to 1, keys in iTerm2's own sorted order */
export function itermColors(palette: Palette): string {
  const entries: [string, string][] = [
    ...ANSI.map((slot, at): [string, string] => [`Ansi ${at} Color`, palette[slot]]),
    ['Background Color', palette.background],
    ['Cursor Color', palette.cursor],
    ['Cursor Text Color', palette.background],
    ['Foreground Color', palette.foreground],
    ['Selected Text Color', palette.background],
    ['Selection Color', palette.selection],
  ];
  entries.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">',
    '<plist version="1.0">',
    '<dict>',
    ...entries.map(([key, hex]) => plistColor(key, hex)),
    '</dict>',
    '</plist>',
    '',
  ].join('\n');
}

/** Windows Terminal's name for a slot: it says purple where the others say magenta */
const windowsKey = (slot: string): string => slot.replace('magenta', 'purple').replace('Magenta', 'Purple');

/** The `schemes` Windows Terminal reads from settings.json: one per variant, named `<Title> Light` and `<Title> Dark` */
export function windowsTerminal(title: string, variants: Variant[]): string {
  const schemes = variants.map(({ name, palette }) => ({
    name: `${title} ${label(name)}`,
    background: palette.background,
    foreground: palette.foreground,
    cursorColor: palette.cursor,
    selectionBackground: palette.selection,
    ...Object.fromEntries(ANSI.map((slot) => [windowsKey(slot), palette[slot]])),
  }));
  return `${JSON.stringify({ schemes }, null, 2)}\n`;
}

const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** VS Code's `workbench.colorCustomizations` for its integrated terminal */
export function vscodeTerminal(palette: Palette): string {
  const colors: Record<string, string> = {
    'terminal.background': palette.background,
    'terminal.foreground': palette.foreground,
    'terminalCursor.foreground': palette.cursor,
    'terminal.selectionBackground': palette.selection,
  };
  for (const slot of ANSI) colors[`terminal.ansi${capital(slot)}`] = palette[slot];
  return `${JSON.stringify({ 'workbench.colorCustomizations': colors }, null, 2)}\n`;
}

/** Every terminal file, by path under the plugin's folder */
export function terminalFiles(title: string, name: string, variants: Variant[]): Map<string, string> {
  const files = new Map<string, string>();
  for (const variant of variants) {
    files.set(`terminal/ghostty/${name}-${variant.name}`, ghosttyTheme(title, variant));
    files.set(`terminal/iterm2/${name}-${variant.name}.itermcolors`, itermColors(variant.palette));
    files.set(`terminal/vscode-${variant.name}.json`, vscodeTerminal(variant.palette));
  }
  files.set('terminal/windows-terminal.json', windowsTerminal(title, variants));
  return files;
}
