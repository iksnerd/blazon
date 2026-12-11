import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from '../support/spawn';
import { REPO } from '../support/paths';
import { starterProject } from '../support/init-project';

// The manual (03-checks.md, "For scripts and agents") promises that `check --json` prints one JSON document on standard output and
// nothing on standard error, so `2>&1` output still parses. That has to hold when the check does not pass too: that is when a script reads it.

const blazon = (cwd: string, args: string[]) =>
  spawnSync(process.execPath, ['--import', pathToFileURL(path.join(REPO, 'node_modules/tsx/dist/esm/index.mjs')).href, path.join(REPO, 'scripts/blazon-src.ts'), ...args], {
    encoding: 'utf-8',
    cwd,
    env: { ...process.env, NO_COLOR: '1' },
    input: '',
  });

describe('check --json when the check does not pass', () => {
  it('leaves standard error empty, so 2>&1 output is one JSON document', async () => {
    const brand = await starterProject();
    const file = path.join(brand, 'blazon.json');
    const json = JSON.parse(fs.readFileSync(file, 'utf-8')) as Record<string, unknown>;
    fs.writeFileSync(file, JSON.stringify({ ...json, assets: { shared: { dir: '../nowhere-approved' } } }));
    const result = blazon(brand, ['check', '--json']);
    expect(result.status).toBe(1);
    expect(result.stderr).toBe('');
    expect((JSON.parse(result.stdout) as { passed: boolean }).passed).toBe(false);
  }, 60_000);
});
