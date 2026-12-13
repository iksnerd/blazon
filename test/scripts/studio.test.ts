import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';

// The Cinematic Studio (scripts/cinematic/) keeps its own tests in node:test files next to its code, which vitest does not collect.
// This runs them, so a change to the Studio fails the same gates as the rest of the repository.

const ROOT = path.resolve(import.meta.dirname, '../..');
const STUDIO = path.join(ROOT, 'scripts/cinematic');
const files = fs
  .readdirSync(STUDIO)
  .filter((name) => name.endsWith('.test.mjs'))
  .sort();

// The Studio needs `three`, which is a dev dependency: a machine whose install predates it skips the run, while CI never does
const hasThree = (() => {
  try {
    createRequire(path.join(ROOT, 'package.json')).resolve('three');
    return true;
  } catch {
    return false;
  }
})();
if (!hasThree && process.env.CI) throw new Error('the Studio tests need the `three` package, and it is not installed');
if (!hasThree) console.warn('studio tests: skipped, `three` is not installed (run npm ci)');

describe.skipIf(!hasThree)('the Cinematic Studio tests', () => {
  it('has test files to run', () => {
    expect(files.length).toBeGreaterThan(0);
  });

  it('pass under node:test', () => {
    const run = spawnSync(process.execPath, ['--test', ...files.map((name) => path.join(STUDIO, name))], { cwd: ROOT, encoding: 'utf-8', timeout: 120_000 });
    expect(run.status, `${run.stdout}\n${run.stderr}`.slice(-2000)).toBe(0);
  });
});
