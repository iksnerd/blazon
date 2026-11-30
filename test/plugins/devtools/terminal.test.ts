import { describe, it, expect } from 'vitest';
import { ghosttyTheme, itermColors, terminalFiles, vscodeTerminal, windowsTerminal } from '../../../src/shipped/devtools/terminal.js';
import type { Palette, Variant } from '../../../src/shipped/devtools/ansi.js';
import { SLOTS } from '../../../src/shipped/devtools/options.js';

// The terminal themes, each from a palette: the 16 colors in ANSI order, the surfaces, and each app's own key names.

const palette = (seed: number): Palette => Object.fromEntries(SLOTS.map((slot, at) => [slot, `#${(seed + at).toString(16).padStart(2, '0').toUpperCase()}0000`])) as Palette;
const light: Variant = { name: 'light', palette: { ...palette(0), background: '#FFFFFF', foreground: '#111111', selection: '#0055CC', cursor: '#FF0000' } };
const dark: Variant = { name: 'dark', palette: { ...palette(32), background: '#000000', foreground: '#EEEEEE' } };

describe('ghosttyTheme', () => {
  it('writes palette 0..15 in ANSI order, then the surfaces', () => {
    const text = ghosttyTheme('Acme', light);
    const lines = text.trimEnd().split('\n');
    expect(lines[0]).toBe('# Acme Light, written by blazon.devtools from brand.json');
    expect(lines.slice(1, 17)).toEqual(SLOTS.slice(0, 16).map((slot, at) => `palette = ${at}=${light.palette[slot]}`));
    expect(lines.slice(17)).toEqual(['background = #FFFFFF', 'foreground = #111111', 'cursor-color = #FF0000', 'selection-background = #0055CC', 'selection-foreground = #FFFFFF']);
  });
});

describe('itermColors', () => {
  it('is a plist with every key once, sRGB components from 0 to 1', () => {
    const text = itermColors(light.palette);
    expect(text.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist')).toBe(true);
    const keys = [...text.matchAll(/^\t<key>([^<]+)<\/key>/gm)].map((m) => m[1]);
    expect(keys).toEqual([...keys].sort());
    for (let at = 0; at < 16; at++) expect(keys).toContain(`Ansi ${at} Color`);
    for (const key of ['Background Color', 'Foreground Color', 'Cursor Color', 'Selection Color']) expect(keys).toContain(key);
    expect(text).toMatch(/<key>Background Color<\/key>\n\t<dict>\n\t\t<key>Alpha Component<\/key>\n\t\t<real>1<\/real>\n\t\t<key>Blue Component<\/key>\n\t\t<real>1<\/real>/);
    expect(text).toMatch(/<key>Selection Color<\/key>[^]*?<key>Blue Component<\/key>\n\t\t<real>0\.8<\/real>[^]*?<key>Green Component<\/key>\n\t\t<real>0\.333333<\/real>[^]*?<key>Red Component<\/key>\n\t\t<real>0<\/real>/);
    expect(text).toContain('<string>sRGB</string>');
  });
});

describe('windowsTerminal', () => {
  it('writes one scheme per variant, with purple for magenta', () => {
    const { schemes } = JSON.parse(windowsTerminal('Acme', [light, dark]));
    expect(schemes.map((s: { name: string }) => s.name)).toEqual(['Acme Light', 'Acme Dark']);
    expect(Object.keys(schemes[0])).toEqual([
      'name', 'background', 'foreground', 'cursorColor', 'selectionBackground',
      'black', 'red', 'green', 'yellow', 'blue', 'purple', 'cyan', 'white',
      'brightBlack', 'brightRed', 'brightGreen', 'brightYellow', 'brightBlue', 'brightPurple', 'brightCyan', 'brightWhite',
    ]);
    expect(schemes[0].purple).toBe(light.palette.magenta);
    expect(schemes[1].background).toBe('#000000');
  });
});

describe('vscodeTerminal', () => {
  it('writes the terminal keys of workbench.colorCustomizations', () => {
    const colors = JSON.parse(vscodeTerminal(light.palette))['workbench.colorCustomizations'];
    expect(colors).toMatchObject({ 'terminal.background': '#FFFFFF', 'terminal.foreground': '#111111', 'terminalCursor.foreground': '#FF0000', 'terminal.selectionBackground': '#0055CC' });
    expect(colors['terminal.ansiBrightMagenta']).toBe(light.palette.brightMagenta);
    expect(Object.keys(colors)).toHaveLength(20);
  });
});

describe('terminalFiles', () => {
  it('names each file by the theme name and variant, and writes only light without a dark variant', () => {
    expect([...terminalFiles('Acme', 'acme', [light, dark]).keys()].sort()).toEqual([
      'terminal/ghostty/acme-dark',
      'terminal/ghostty/acme-light',
      'terminal/iterm2/acme-dark.itermcolors',
      'terminal/iterm2/acme-light.itermcolors',
      'terminal/vscode-dark.json',
      'terminal/vscode-light.json',
      'terminal/windows-terminal.json',
    ]);
    expect([...terminalFiles('Acme', 'acme', [light]).keys()].sort()).toEqual(['terminal/ghostty/acme-light', 'terminal/iterm2/acme-light.itermcolors', 'terminal/vscode-light.json', 'terminal/windows-terminal.json']);
  });
});
