import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { runInit } from '../../src/cli/commands/init.js';
import { REPO } from '../support/paths';
import { tempDir } from '../support/project';
import { spawnSync } from '../support/spawn';
import { acmeSavedSite } from './fixtures/acme-saved-site.js';

// A first-time user's first build: `blazon init --from-dir <saved site>`, then `blazon build`. The site's body and heading `font-weight`
// become tokens next to the font families `font.family.body` and `.display`, and the brand must still build.

const blazon = (...args: string[]) =>
  spawnSync(process.execPath, ['--import', 'tsx', path.join(REPO, 'scripts/blazon-src.ts'), ...args], { encoding: 'utf-8', cwd: REPO, env: { ...process.env, NO_COLOR: '1' } });

describe('blazon init --from-dir, then blazon build', () => {
  it('builds a brand whose weights come from the site, with no Tailwind variable or utility collision', async () => {
    const dir = path.join(tempDir(), 'acme');
    expect(await runInit(dir, { fromDir: acmeSavedSite() })).toBe(0);
    const typography = JSON.parse(fs.readFileSync(path.join(dir, 'tokens/typography.json'), 'utf8'));
    // the site's weights were written (the saved site's body is 400 and its headings 700)
    const weights = Object.values(typography.font.weight as Record<string, { $value?: number }>).map((w) => w.$value);
    expect(weights).toContain(700);

    const built = blazon('build', dir);
    expect(built.status, built.stdout + built.stderr).toBe(0);
    expect(built.stdout + built.stderr).not.toContain('variable-duplicate');
    expect(fs.readFileSync(path.join(dir, 'dist/tokens/blazon.tailwind/tailwind.css'), 'utf8')).toContain('--font-weight-');
  }, 120_000);
});
