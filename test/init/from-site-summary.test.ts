import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { runInit } from '../../src/cli/commands/init.js';
import { initAsJson } from '../../src/cli/json.js';
import { tempDir } from '../support/project';

// The end of `blazon init --from-dir`: what was read from the site and where, what is still the starter's, and what to run next.

afterEach(() => vi.restoreAllMocks());

const SHEET = `:root { --brand-primary: #4338ca; --brand-accent: #10b981; }
body { font-family: "Inter", system-ui, sans-serif; }
h1 { font-family: "Space Grotesk", sans-serif; }
`;
const LOGO = '<svg viewBox="0 0 40 10"><path fill="currentColor" d="M0 0h40v10H0z"/></svg>';

/** A saved Acme page: `body` is the markup inside <body>, `css` its one stylesheet (none when undefined), `head` extra <head> lines. */
function site(body: string, css: string | undefined = SHEET, head = '<title>Acme | Rockets for everyone</title>\n<meta name="description" content="Acme makes rockets.">'): string {
  const dir = path.join(tempDir(), 'acme-site');
  fs.mkdirSync(path.join(dir, 'files'), { recursive: true });
  fs.writeFileSync(
    path.join(dir, 'index.html'),
    `<!doctype html><html><head>${head}${css === undefined ? '' : '<link rel="stylesheet" href="files/site.css">'}</head><body>${body}</body></html>`,
  );
  if (css !== undefined) fs.writeFileSync(path.join(dir, 'files', 'site.css'), css);
  return dir;
}

async function init(from: string, extra: Parameters<typeof runInit>[1] = {}): Promise<{ code: number; out: string; dir: string }> {
  const dir = path.join(tempDir(), 'acme-brand');
  const lines: string[] = [];
  vi.spyOn(console, 'log').mockImplementation((...args: unknown[]) => void lines.push(args.join(' ')));
  vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => void lines.push(args.join(' ')));
  const code = await runInit(dir, { fromDir: from, tty: false, ...extra });
  vi.restoreAllMocks();
  return { code, out: lines.join('\n').replaceAll(dir, '<dir>'), dir };
}

/** The lines of one block of the output: from its heading to the next blank line. */
const block = (out: string, heading: string): string[] => {
  const lines = out.split('\n');
  const at = lines.findIndex((l) => l.startsWith(heading));
  if (at < 0) return [];
  const end = lines.findIndex((l, i) => i > at && l.trim() === '');
  return lines.slice(at + 1, end < 0 ? undefined : end).map((l) => l.trim());
};

describe('the summary of init --from-dir', () => {
  it('names each thing taken from the site and where it was read', async () => {
    const { code, out } = await init(site(`<nav><a href="./">${LOGO}</a></nav>`));
    expect(code).toBe(0);
    expect(block(out, 'Taken from the site:')).toEqual([
      '✔ name: Acme (the page <title>)',
      '✔ description: the page <meta name="description">',
      '✔ colors: --brand-primary #4338ca (primary), --brand-accent #10b981',
      '✔ fonts: Inter (body), Space Grotesk (headings), from the font-family rules',
      '✔ logo: an inline SVG in <nav>, saved as assets/logos/acme-site.svg and assets/logos/acme-site-white.svg',
    ]);
  });

  it('says <header> when the logo came from the header', async () => {
    const { out } = await init(site(`<header><a href="./">${LOGO}</a></header>`));
    expect(block(out, 'Taken from the site:')).toContain('✔ logo: an inline SVG in <header>, saved as assets/logos/acme-site.svg and assets/logos/acme-site-white.svg');
  });

  it('lists what still holds the starter value, each with its file', async () => {
    const { out } = await init(site(`<nav><a href="./">${LOGO}</a></nav>`));
    expect(block(out, "Still blazon's, replace these:")).toEqual([
      '! mono font: tokens/typography.json',
      '! pages: docs/02-logo.md to docs/12-web.md',
      '! artwork: assets/icons/, assets/backgrounds/, assets/construction/',
    ]);
  });

  it('names a color, font, logo, name and description the site did not give', async () => {
    const { out } = await init(site('<main>Hello</main>', 'a { color: #333; }', ''));
    expect(block(out, 'Taken from the site:')).toEqual([]);
    expect(block(out, "Still blazon's, replace these:")).toEqual(
      expect.arrayContaining([
        '! name: blazon.json (title)',
        '! description: blazon.json (description)',
        '! colors: tokens/colors.json',
        '! fonts: tokens/typography.json',
        '! logo: assets/logos/ and logo in blazon.json',
      ]),
    );
  });

  it('names the primary color when the site has colors but none for it', async () => {
    const { out } = await init(site(`<nav><a href="./">${LOGO}</a></nav>`, ':root { --brand-accent: #10b981; }\nbody { font-family: "Inter", sans-serif; }'));
    expect(block(out, 'Taken from the site:')).toContain('✔ colors: --brand-accent #10b981');
    expect(block(out, "Still blazon's, replace these:")).toContain('! primary color: tokens/colors.json (interactive.primary)');
  });

  it('ends with the commands to run and the skill for filling gaps', async () => {
    const { out } = await init(site(`<nav><a href="./">${LOGO}</a></nav>`));
    const next = out.slice(out.indexOf('Next steps:'));
    expect(next).toContain('Run blazon check <dir> to see what is left');
    expect(next).toContain('Run blazon dev <dir> to see the book');
    expect(next).toContain('skills/blazon-from-url/SKILL.md');
  });

  it('prints the same summary every time: no date, no timestamp', async () => {
    const page = site(`<nav><a href="./">${LOGO}</a></nav>`);
    const a = await init(page);
    const b = await init(page);
    expect(block(a.out, 'Taken from the site:')).toEqual(block(b.out, 'Taken from the site:'));
    expect(block(a.out, 'Taken from the site:').join('\n')).not.toMatch(/\d{4}-\d{2}-\d{2}/);
  });

  it('prints no summary without --from or --from-dir', async () => {
    const dir = path.join(tempDir(), 'plain');
    const lines: string[] = [];
    vi.spyOn(console, 'log').mockImplementation((...args: unknown[]) => void lines.push(args.join(' ')));
    await runInit(dir, { yes: true, tty: false });
    vi.restoreAllMocks();
    expect(lines.join('\n')).not.toContain('Taken from the site');
    expect(lines.join('\n')).not.toContain('blazon-from-url');
  });

  it('puts the summary in --json too, with the text on standard error', async () => {
    const dir = path.join(tempDir(), 'acme-brand');
    const written: string[] = [];
    vi.spyOn(process.stdout, 'write').mockImplementation((chunk: unknown) => (written.push(String(chunk)), true));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const code = await initAsJson(dir, { fromDir: site(`<nav><a href="./">${LOGO}</a></nav>`), yes: true });
    vi.restoreAllMocks();
    expect(code).toBe(0);
    const out = JSON.parse(written.join(''));
    expect(out.fromSite.took).toContainEqual({ what: 'logo', detail: expect.stringContaining('<nav>') });
    expect(out.fromSite.starter).toContainEqual({ what: 'mono font', file: 'tokens/typography.json' });
  });
});
