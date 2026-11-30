import { describe, it, expect } from 'vitest';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from '../../support/spawn';
import { NAME } from '../../../src/shipped/devtools/request.js';
import { ROOT_DIR } from '../support/spec.js';
import { tempDir } from '../../support/project';

// blazon.devtools run as blazon runs it: one build request on standard input, the files read back from out_dir. The pure parts have their
// own files (options, ansi, terminal, cli, banner, badges); here are the wiring, the skips and their findings, and the bytes.

const ENTRY = path.join(ROOT_DIR, 'src/shipped/devtools/main.ts');
const TSX = pathToFileURL(path.join(ROOT_DIR, 'node_modules/tsx/dist/esm/index.mjs')).href;

const color = (p: string, value: string) => ({ path: p, type: 'color', value, resolvedValue: value });
const brandOf = (over: object = {}) => ({
  format: 'blazon-brand',
  version: 2,
  brand: { title: 'Acme' },
  theme: {
    roles: { background: '#FFFFFF', text: '#111111', accent: '#0055CC', accentText: '#FFFFFF', inverse: '#111111', inverseText: '#FFFFFF', fontBody: 'Inter, sans-serif' },
    tokens: { background: 'surface.background', text: 'text.primary', accent: 'interactive.primary' },
  },
  logo: { onLight: 'logos/acme-light.svg', onDark: 'logos/acme-dark.svg' },
  tokens: [
    color('surface.background', '#FFFFFF'),
    color('text.primary', '#111111'),
    color('text.muted', '#666666'),
    color('interactive.primary', '#0055CC'),
    color('status.destructive', '#B00020'),
    color('status.success', '#1B6E2E'),
    color('status.warning', '#8A5300'),
    color('status.info', '#00658A'),
    color('syntax.function', '#6A1B9A'),
    color('color.neutral.950', '#0A0A0A'),
    color('color.neutral.100', '#F5F5F5'),
    color('color.pale', '#FAFAFA'),
  ],
  modifiers: [{ name: 'theme', default: 'light', contexts: ['light', 'dark'] }],
  contexts: [
    {
      modifier: 'theme',
      context: 'dark',
      selector: '[data-theme="dark"]',
      // Only the tokens dark changes, as brand.json stores a context; status.destructive stays #B00020, too dark on black
      tokens: [color('surface.background', '#000000'), color('text.primary', '#F5F5F5'), color('text.muted', '#A0A0A0'), color('interactive.primary', '#66AAFF'), color('status.success', '#4ADE80'), color('status.warning', '#FBBF24'), color('status.info', '#38BDF8'), color('syntax.function', '#D1B0FF')],
    },
  ],
  ...over,
});
const ANSI = {
  background: 'surface.background', foreground: 'text.primary', cursor: 'interactive.primary', selection: 'interactive.primary',
  black: 'color.neutral.950', red: 'status.destructive', green: 'status.success', yellow: 'status.warning', blue: 'interactive.primary',
  magenta: 'syntax.function', cyan: 'status.info', white: 'color.neutral.100', brightBlack: 'text.muted',
};
const FULL = { ansi: ANSI, banner: { tagline: 'Acme, in your terminal.' }, badges: [{ id: 'license', label: 'license', message: 'MIT' }, { id: 'mcp', label: 'MCP', message: 'server', color: 'interactive.primary' }] };

const site = tempDir('blazon-devtools-site-');
fs.writeFileSync(path.join(site, 'index.html'), '<!doctype html>');
fs.mkdirSync(path.join(site, 'logos'));
for (const [name, fill] of [['light', '#111111'], ['dark', '#F5F5F5']])
  fs.writeFileSync(path.join(site, 'logos', `acme-${name}.svg`), `<?xml version="1.0"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 20"><rect width="100" height="20" fill="${fill}"/></svg>\n`);

interface Ran {
  status: number | null;
  answer: { findings: { code: string; severity: string; path: string; message: string }[] };
  stdout: string;
  files: Record<string, string>;
}

function run(options: object, brand: object = brandOf(), withSite = true): Ran {
  const out = tempDir('blazon-devtools-out-');
  const input = JSON.stringify({ v: 2, type: 'build', ...(withSite && { site_dir: site }), out_dir: out, brand, options });
  const ran = spawnSync(process.execPath, ['--import', TSX, ENTRY], { input, encoding: 'utf-8', env: { PATH: '/usr/bin:/bin', HOME: os.homedir() } });
  const files: Record<string, string> = {};
  const walk = (dir: string) => {
    for (const item of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      if (item.isDirectory()) walk(path.join(dir, item.name));
      else files[path.relative(out, path.join(dir, item.name))] = fs.readFileSync(path.join(dir, item.name), 'utf-8');
    }
  };
  walk(out);
  return { status: ran.status, answer: ran.status === 0 ? JSON.parse(ran.stdout) : { findings: [] }, stdout: ran.stdout, files };
}
const codes = (ran: Ran) => ran.answer.findings.map((f) => f.code);

describe('the entry', () => {
  it('prints its manifest: build role, no environment', () => {
    const ran = spawnSync(process.execPath, ['--import', TSX, ENTRY, '--blazon-manifest'], { encoding: 'utf-8', env: { PATH: '/usr/bin:/bin' } });
    expect(JSON.parse(ran.stdout)).toMatchObject({ v: 2, roles: ['build'], env: [] });
  });

  it('is skipped under blazon tokens: no site_dir is one needs-site finding and nothing written', () => {
    const ran = run(FULL, brandOf(), false);
    expect(ran.status).toBe(0);
    expect(ran.answer.findings).toMatchObject([{ code: `${NAME}/needs-site`, severity: 'info' }]);
    expect(ran.files).toEqual({});
  });

  it('refuses a build request of version 1', () => {
    const out = tempDir('blazon-devtools-out-');
    const ran = spawnSync(process.execPath, ['--import', TSX, ENTRY], { input: JSON.stringify({ v: 1, type: 'build', site_dir: site, out_dir: out, brand: brandOf(), options: {} }), encoding: 'utf-8', env: { PATH: '/usr/bin:/bin' } });
    expect(ran.status).toBe(2);
    expect(ran.stdout.split('\n')[0]).toBe('the request is version 1; this plugin speaks version 2');
  });

  it('writes every output, light and dark, with a README.txt', () => {
    const ran = run(FULL);
    expect(ran.status).toBe(0);
    expect(Object.keys(ran.files)).toEqual([
      'README.txt',
      'badges/license.svg',
      'badges/mcp.svg',
      'banner/README-snippet.md',
      'banner/banner-dark.svg',
      'banner/banner-light.svg',
      'cli/palette.go',
      'cli/palette.json',
      'cli/palette.ts',
      'terminal/ghostty/acme-dark',
      'terminal/ghostty/acme-light',
      'terminal/iterm2/acme-dark.itermcolors',
      'terminal/iterm2/acme-light.itermcolors',
      'terminal/vscode-dark.json',
      'terminal/vscode-light.json',
      'terminal/windows-terminal.json',
    ]);
    for (const folder of ['terminal/', 'cli/', 'banner/', 'badges/']) expect(ran.files['README.txt']).toMatch(new RegExp(`^${folder} `, 'm'));
    expect(ran.files['banner/README-snippet.md']).toContain('srcset="banner/banner-dark.svg"');
  });

  it('reads a semantic token the dark context overrides as its dark value, and one it does not as the default', () => {
    const palette = JSON.parse(run(FULL).files['cli/palette.json']!);
    expect(palette.light).toMatchObject({ background: '#FFFFFF', foreground: '#111111', blue: '#0055CC', red: '#B00020' });
    expect(palette.dark).toMatchObject({ background: '#000000', foreground: '#F5F5F5', blue: '#66AAFF', red: '#B00020', brightBlue: '#66AAFF', cursor: '#66AAFF' });
    const files = run(FULL).files;
    expect(files['banner/banner-dark.svg']).toContain('fill="#000000"');
    expect(files['banner/banner-light.svg']).toContain('fill="#FFFFFF"');
  });

  it('warns about a slot under minContrast, naming slot and variant', () => {
    const contrast = run(FULL).answer.findings.filter((f) => f.code === `${NAME}/ansi-contrast`);
    expect(contrast.map((f) => f.path)).toEqual(['options.ansi.red', 'options.ansi.brightRed']);
    expect(contrast.every((f) => f.severity === 'warning' && f.message.includes('dark background'))).toBe(true);
  });

  it('writes the same bytes for the same brand', () => {
    expect(run(FULL).files).toEqual(run(FULL).files);
  });

  it('without ansi, banner or badges skips each with one info finding, and writes nothing', () => {
    const ran = run({});
    expect(ran.status).toBe(0);
    expect(ran.answer.findings.map((f) => [f.code, f.severity])).toEqual([
      [`${NAME}/ansi-unset`, 'info'],
      [`${NAME}/banner-unset`, 'info'],
      [`${NAME}/badges-unset`, 'info'],
    ]);
    expect(ran.files).toEqual({});
  });

  it('writes only the outputs asked for, and says nothing about the others', () => {
    const ran = run({ outputs: ['cli'], ansi: ANSI, minContrast: 1 });
    expect(codes(ran)).toEqual([]);
    expect(Object.keys(ran.files)).toEqual(['README.txt', 'cli/palette.go', 'cli/palette.json', 'cli/palette.ts']);
  });

  it('a wrong option is an error finding and the rest is still written; a wrong ansi is not also ansi-unset', () => {
    const ran = run({ ...FULL, ansi: { ...ANSI, red: 'nope' }, name: 'acme-cli' });
    expect(codes(ran)).toEqual([`${NAME}/option-invalid`]);
    expect(Object.keys(ran.files).some((file) => file.startsWith('terminal/') || file.startsWith('cli/'))).toBe(false);
    expect(Object.keys(ran.files)).toContain('banner/banner-light.svg');
  });

  it('with no dark context writes the light variant only', () => {
    const ran = run({ ...FULL, minContrast: 1 }, brandOf({ contexts: [], modifiers: [] }));
    expect(codes(ran)).toEqual([]);
    expect(Object.keys(ran.files).filter((file) => file.includes('dark'))).toEqual([]);
    expect(Object.keys(JSON.parse(ran.files['cli/palette.json']!))).toEqual(['light']);
    expect(ran.files['banner/README-snippet.md']).toContain('srcset="banner/banner-light.svg"');
  });

  it('warns with logo-missing for a variant with no logo file, and draws the other', () => {
    const ran = run({ banner: FULL.banner, outputs: ['banner'] }, brandOf({ logo: { onLight: 'logos/acme-light.svg', onDark: 'logos/gone.svg' } }));
    expect(ran.answer.findings).toMatchObject([{ code: `${NAME}/logo-missing`, severity: 'warning', path: 'logo.onDark' }]);
    expect(Object.keys(ran.files)).toEqual(['README.txt', 'banner/README-snippet.md', 'banner/banner-light.svg']);
    expect(codes(run({ banner: FULL.banner, outputs: ['banner'] }, brandOf({ logo: {} })))).toEqual([`${NAME}/logo-missing`, `${NAME}/logo-missing`]);
  });

  it('warns about badge text under 4.5:1', () => {
    const ran = run({ outputs: ['badges'], badges: [{ id: 'pale', label: 'Acme', message: 'pale', color: 'color.pale' }] });
    expect(ran.answer.findings).toMatchObject([{ code: `${NAME}/badge-contrast`, severity: 'warning', path: 'options.badges[0]' }]);
    expect(Object.keys(ran.files)).toEqual(['README.txt', 'badges/pale.svg']);
  });
});
