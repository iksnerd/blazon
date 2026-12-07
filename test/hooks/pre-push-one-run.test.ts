import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { tempDir } from '../support/project';
import { git, counterFile, manifest, write, clone, commit, push } from '../support/hook-push';

// The pre-push hook makes one vitest run of the related run, the manual and RFC tests and the tests that read a hook, a script or a plugin
// by name when more than one of them is asked for, so a test file two of them name runs once and the global setup runs once. The stand-ins
// for the vitest scripts write down their arguments, one line a run, in a file of their own.

const DOCS = ['test/docs/a.test.ts', 'test/docs/b.test.ts'];
const PLUGIN_TESTS = ['test/plugins/shipped/shipped.test.ts', 'test/plugins/shipped/conformance-a.test.ts', 'test/plugins/shipped/conformance-b.test.ts'];

const recorder = (file: string) => `node -e "require('fs').appendFileSync('${file}', process.argv.slice(1).join(' ') + '\\n')" --`;
const lines = (file: string) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf-8').trim().split('\n').filter(Boolean) : []);

/** A clone whose remote holds a base with the test files above and stand-in suites that record their arguments. */
function seeded() {
  const folder = tempDir('blazon-one-run-');
  const logs = { related: path.join(folder, 'related'), files: path.join(folder, 'files') };
  const made = clone(counterFile());
  const changed = JSON.parse(manifest(counterFile()));
  changed.scripts['test:related'] = recorder(logs.related);
  changed.scripts['test:files'] = recorder(logs.files);
  // The hook reads the files of the manual and RFC run from this script, so it stays a plain `vitest run <files>`; no test here runs it
  changed.scripts['test:docs'] = `vitest run ${DOCS.join(' ')}`;
  write(made.dir, Object.fromEntries([...DOCS, ...PLUGIN_TESTS].map((name) => [name, '// a test\n'])));
  commit(made.dir, { 'package.json': JSON.stringify(changed) });
  expect(git(made.dir, ['push', '--no-verify', '-q', 'origin', 'main']).status).toBe(0);
  return { ...made, logs };
}

const occurrences = (line: string, file: string) => line.split(' ').filter((word) => word === file).length;

describe('the pre-push hook: one vitest run', () => {
  it('runs the related, manual and RFC, and hooks-and-scripts tests as one run, with each file once', () => {
    const { dir, logs } = seeded();
    commit(dir, { 'src/a.ts': 'export const a: number = 2;\n', 'plugins/p/README.md': '# p\n' });
    const result = push(dir);
    expect(result.status, result.out).toBe(0);
    expect(result.out).toContain('✓ tests: related to the changed files, manual and RFC, hooks and scripts');
    const [run, ...more] = lines(logs.related);
    expect(more).toEqual([]);
    expect(occurrences(run!, 'src/a.ts')).toBe(1);
    for (const file of [...DOCS, ...PLUGIN_TESTS]) expect(occurrences(run!, file), file).toBe(1);
    expect(lines(logs.files)).toEqual([]);
  }, 120_000);

  it('runs the manual and RFC tests and the tests of a plugin folder as one run when nothing is related', () => {
    const { dir, logs } = seeded();
    commit(dir, { 'docs/note.md': '# note\n', 'plugins/p/README.md': '# p\n' });
    const result = push(dir);
    expect(result.status, result.out).toBe(0);
    expect(result.out).toContain('✓ tests: manual and RFC, hooks and scripts');
    const [run, ...more] = lines(logs.files);
    expect(more).toEqual([]);
    for (const file of [...DOCS, ...PLUGIN_TESTS]) expect(occurrences(run!, file), file).toBe(1);
    expect(lines(logs.related)).toEqual([]);
  }, 120_000);
});
