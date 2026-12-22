import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { runInit } from '../../src/cli/commands/init.js';
import { PLAIN } from '../../src/cli/init-ui.js';
import { applyAnswers } from '../../src/core/init/answers.js';
import { scriptedPrompter } from '../../src/core/init/prompts.js';
import { nearestPassing } from '../../src/core/init/palette.js';
import { tempDir } from '../support/project';

// First-run papercuts of `blazon init`: a color no ink reaches AA on, a logo with no lockup, the wording of the starter steps,
// and the font a `--font` writes (its stylesheet weights and its metadata).

afterEach(() => vi.restoreAllMocks());

const SVG = '<svg viewBox="0 0 10 10"><path fill="currentColor" d="M0 0h10v10z"/></svg>';
const project = () => path.join(tempDir(), 'acme-brand');
const json = (dir: string, file: string) => JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
const logoFile = () => {
  const file = path.join(tempDir(), 'acme-logo.svg');
  fs.writeFileSync(file, SVG);
  return file;
};
const files = (dir: string, folder: string): string[] =>
  fs
    .readdirSync(path.join(dir, folder), { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => e.name);

async function capture(dir: string, options: Parameters<typeof runInit>[1]): Promise<{ code: number; out: string; err: string }> {
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const code = await runInit(dir, { yes: true, ...options });
  const text = (spy: typeof log) => spy.mock.calls.map((c) => c.join(' ')).join('\n');
  const result = { code, out: text(log), err: text(error) };
  log.mockRestore();
  error.mockRestore();
  return result;
}

describe('--color no ink reaches AA on', () => {
  it('keeps the color, exits 0 and prints the nearest passing one', async () => {
    const dir = project();
    const { code, out } = await capture(dir, { color: '#d9480f' });
    expect(code).toBe(0);
    expect(json(dir, 'tokens/colors.json').color.signal.primary.$value).toBe('#d9480f');
    expect(out).toContain(`Nearest passing: ${nearestPassing('#d9480f')}. Keeping #d9480f; blazon check will report it.`);
  });
});

describe('--logo-lockup', () => {
  it('writes the lockup into the sidecar only when given', () => {
    for (const lockup of ['mark', undefined]) {
      const dir = tempDir();
      fs.mkdirSync(path.join(dir, 'assets/logos'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'blazon.json'), '{}');
      applyAnswers(dir, { logo: logoFile(), logoLockup: lockup }, new Set(['blazon.json']));
      const sidecar = json(dir, 'assets/logos/acme-logo.json');
      if (lockup) expect(sidecar.lockup).toBe('mark');
      else expect(sidecar).not.toHaveProperty('lockup');
    }
  });
  it('exits 2 before copying anything on an unknown name', async () => {
    const dir = project();
    const { code, err } = await capture(dir, { logo: logoFile(), logoLockup: 'badge' });
    expect(code).toBe(2);
    expect(err).toContain('--logo-lockup');
    expect(fs.existsSync(dir)).toBe(false);
  });
  it('exits 2 before copying anything when there is no --logo to put it on', async () => {
    const dir = project();
    const { code, err } = await capture(dir, { logoLockup: 'mark' });
    expect(code).toBe(2);
    expect(err).toContain('--logo-lockup needs --logo');
    expect(fs.existsSync(dir)).toBe(false);
  });
  it('is accepted with a standard name and leaves no favicon step', async () => {
    const dir = project();
    const { code, out } = await capture(dir, { logo: logoFile(), logoLockup: 'mark' });
    expect(code).toBe(0);
    expect(json(dir, 'assets/logos/acme-logo.json').lockup).toBe('mark');
    expect(out).not.toContain('--logo-lockup mark');
  });
  it('names the real sidecar in the next steps without the flag', async () => {
    const { out } = await capture(project(), { logo: logoFile() });
    expect(out).toContain('add "lockup": "mark" to assets/logos/acme-logo.json (or pass --logo-lockup mark); blazon.favicons needs it');
  });
  it('names the real sidecar in the guided next steps', async () => {
    const prompter = scriptedPrompter(['', '', 'manual', '', '', logoFile(), false, false]);
    await runInit(project(), { prompter, tty: true, look: PLAIN });
    expect(prompter.output.join('\n')).toContain('assets/logos/acme-logo.json (or pass --logo-lockup mark)');
  });
});

describe('the starter step wording', () => {
  it('counts the pages and files that were written', async () => {
    const dir = project();
    const { out } = await capture(dir, {});
    const docs = files(dir, 'docs').length;
    const assets = files(dir, 'assets').length;
    expect(out).toMatch(
      new RegExp(
        `The ${docs} pages in .*docs/ and ${assets} files in .*assets/ are placeholders: replace or delete each one \\(blazon check lists them as starter-file-unchanged\\)`,
      ),
    );
  });
  it('does not count placeholder files in assets when the logo replaced them all', async () => {
    const { out } = await capture(project(), { logo: logoFile(), logoLockup: 'mark' });
    expect(out).toMatch(/The 6 pages in \S*docs\/ are placeholders: replace or delete each one/);
    expect(out).not.toContain('0 files');
  });
  it('is the same text in the guided note', async () => {
    const dir = project();
    const prompter = scriptedPrompter(['', '', 'manual', '', '', '', false, false]);
    await runInit(dir, { prompter, tty: true, look: PLAIN });
    const out = prompter.output.join('\n');
    expect(out).toContain(`The ${files(dir, 'docs').length} pages in `);
  });
  it('is left out of a minimal brand', async () => {
    const { out } = await capture(project(), { minimal: true });
    expect(out).not.toContain('are placeholders');
  });
});

describe('--font', () => {
  it('asks the stylesheet for every weight the typography tokens use', async () => {
    const dir = project();
    await capture(dir, { font: 'Inter' });
    const used = new Set<number>();
    const walk = (node: unknown): void => {
      if (typeof node !== 'object' || node === null) return;
      for (const [key, value] of Object.entries(node)) {
        if (key === 'fontWeight' && typeof value === 'number') used.add(value);
        else walk(value);
      }
    };
    walk(json(dir, 'tokens/typography.json'));
    expect(used.has(700)).toBe(true);
    const url = json(dir, 'blazon.json').fonts[0] as string;
    const asked = new Set(/wght@([\d;]+)/.exec(url)![1]!.split(';').map(Number));
    for (const weight of used) expect(asked.has(weight)).toBe(true);
  });
  it('asks a known static family only for weights it offers', async () => {
    const dir = project();
    await capture(dir, { font: 'IBM Plex Sans' });
    const asked = /wght@([\d;]+)/
      .exec(json(dir, 'blazon.json').fonts[0] as string)![1]!
      .split(';')
      .map(Number);
    expect(Math.max(...asked)).toBe(700);
  });
  it('links a family it has no list entry for, spelled as Google Fonts spells it, and says how to take it back', async () => {
    const dir = project();
    const { out } = await capture(dir, { font: 'fraunces' });
    expect(json(dir, 'blazon.json').fonts).toEqual(['https://fonts.googleapis.com/css2?family=Fraunces:wght@400;500;600;700&display=swap']);
    expect(out).toContain('if it is not a Google Fonts family');
  });
  it('links no stylesheet for a system family', async () => {
    const dir = project();
    await capture(dir, { font: 'Georgia' });
    expect(json(dir, 'blazon.json')).not.toHaveProperty('fonts');
  });
});
