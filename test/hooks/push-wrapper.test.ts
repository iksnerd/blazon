import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from '../support/spawn';
import { REPO } from '../support/paths';
import { tempDir } from '../support/project';
import { git, counterFile, count, manifest, write, clone, commit, remoteHead, seeded } from '../support/hook-push';

// scripts/push.mjs (`npm run push`) runs the pre-push hook itself, before git opens its connection to the remote, so that the hook's passing
// steps are remembered for the tree and the hook git runs afterwards answers at once. Each test pushes from a throwaway clone to a throwaway
// bare repository, with the real hooks.

const SCRIPT = path.join(REPO, 'scripts/push.mjs');

const { BLAZON_HOOK_TEST_ARGS: _args, BLAZON_HOOK_NO_LOCK: _lock, BLAZON_HOOK_TEST_SLOTS: _slots, ...inherited } = process.env;
const wrapper = (dir: string, args: string[]) => {
  const result = spawnSync('node', [SCRIPT, ...args], { cwd: dir, encoding: 'utf-8', env: inherited });
  return { status: result.status, out: result.stdout + result.stderr };
};

/** Makes the remote write down the time of each connection that receives a push, which is when `git push` opens one. */
function logConnections(dir: string): string {
  const folder = tempDir('blazon-connections-');
  const log = path.join(folder, 'log');
  const script = path.join(folder, 'receive-pack.sh');
  fs.writeFileSync(script, `#!/bin/bash\nnode -e "require('fs').appendFileSync('${log}', Date.now() + '\\n')"\nexec git receive-pack "$@"\n`, { mode: 0o755 });
  git(dir, ['config', 'remote.origin.receivepack', script]);
  return log;
}
const lines = (file: string) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf-8').trim().split('\n').filter(Boolean) : []);

/** A suite that writes down the time of each run. */
function timedSuite(dir: string, counter: string, stamps: string, exit = 0) {
  const changed = JSON.parse(manifest(counter, exit));
  changed.scripts.test = `node -e "require('fs').appendFileSync('${stamps}', Date.now() + '\\n'); process.exit(${exit})" --`;
  commit(dir, { 'package.json': JSON.stringify(changed) });
}

describe('npm run push', () => {
  it('runs the hook before the connection is opened, and the hook git runs then finds its steps passed', () => {
    const counter = counterFile();
    const { dir, remote } = clone(counter);
    const stamps = path.join(tempDir('blazon-stamps-'), 'log');
    const connections = logConnections(dir);
    timedSuite(dir, counter, stamps);
    const sha = git(dir, ['rev-parse', 'HEAD']).stdout.trim();
    const result = wrapper(dir, ['origin', 'main']);
    expect(result.status, result.out).toBe(0);
    expect(remoteHead(remote)).toBe(sha);
    expect(lines(stamps)).toHaveLength(1);
    expect(Number(lines(stamps)[0])).toBeLessThan(Number(lines(connections)[0]));
    expect(result.out).toContain('(this tree passed before)');
  }, 120_000);

  it('gives the hook what git gives it: the same arguments and the same line, for a new branch and for an old one', () => {
    const counter = counterFile();
    const { dir, remote } = clone(counter);
    const record = path.join(tempDir('blazon-record-'), 'log');
    fs.writeFileSync(path.join(dir, '.githooks/pre-push'), `#!/bin/bash\n{ echo "args: $*"; cat; echo ---; } >> '${record}'\n`, { mode: 0o755 });
    commit(dir, { 'src/a.ts': 'export const a: number = 2;\n' });
    const blocks = () => fs.readFileSync(record, 'utf-8').split('---\n').filter(Boolean);
    expect(wrapper(dir, ['origin', 'main']).status).toBe(0);
    const first = git(dir, ['rev-parse', 'HEAD']).stdout.trim();
    expect(blocks()).toHaveLength(2);
    expect(blocks()[0]).toBe(blocks()[1]);
    expect(blocks()[0]).toContain(`args: origin ${remote}`);
    expect(blocks()[0]).toContain(`refs/heads/main ${first} refs/heads/main ${'0'.repeat(40)}`);

    commit(dir, { 'src/a.ts': 'export const a: number = 3;\n' });
    const second = git(dir, ['rev-parse', 'HEAD']).stdout.trim();
    expect(wrapper(dir, ['origin', 'main']).status).toBe(0);
    expect(blocks()).toHaveLength(4);
    expect(blocks()[2]).toBe(blocks()[3]);
    expect(blocks()[2]).toContain(`refs/heads/main ${second} refs/heads/main ${first}`);
  }, 120_000);

  it('stops at a hook that fails, before any connection and with nothing pushed', () => {
    const counter = counterFile();
    const { dir, remote } = clone(counter, 1);
    const connections = logConnections(dir);
    commit(dir, { 'src/a.ts': 'export const a: number = 4;\n' });
    const result = wrapper(dir, ['origin', 'main']);
    expect(result.status).not.toBe(0);
    expect(result.out).toContain('✗ tests: full suite');
    expect(result.out).toContain('nothing is pushed');
    expect(lines(connections)).toEqual([]);
    expect(remoteHead(remote)).toBe('');
  }, 120_000);

  it('pushes a tag, and tells the hook it is one', () => {
    const counter = counterFile();
    const { dir, remote } = seeded(counter);
    commit(dir, { 'src/a.ts': 'export const a: number = 5;\n' });
    git(dir, ['tag', 'v1']);
    const result = wrapper(dir, ['origin', 'refs/tags/v1']);
    expect(result.status, result.out).toBe(0);
    expect(result.out).toContain('the whole suite runs: a tag is pushed');
    expect(remoteHead(remote, 'refs/tags/v1')).toBe(git(dir, ['rev-parse', 'HEAD']).stdout.trim());
  }, 120_000);

  it('pushes the current branch when only the remote is named', () => {
    const counter = counterFile();
    const { dir, remote } = seeded(counter);
    const sha = commit(dir, { 'src/a.ts': 'export const a: number = 6;\n' });
    git(dir, ['branch', '--set-upstream-to=origin/main']);
    const result = wrapper(dir, ['origin']);
    expect(result.status, result.out).toBe(0);
    expect(remoteHead(remote)).toBe(sha);
  }, 120_000);

  it('hands --no-verify to git and runs no hook, the only way past it', () => {
    const counter = counterFile();
    const { dir, remote } = clone(counter, 1);
    const sha = commit(dir, { 'src/a.ts': 'export const a: number = 7;\n' });
    const result = wrapper(dir, ['--no-verify', 'origin', 'main']);
    expect(result.status, result.out).toBe(0);
    expect(count(counter)).toBe(0);
    expect(remoteHead(remote)).toBe(sha);
  }, 120_000);

  it('refuses a push of refs it cannot list beforehand, and sends nothing', () => {
    const counter = counterFile();
    const { dir, remote } = clone(counter);
    write(dir, { 'src/a.ts': 'export const a: number = 8;\n' });
    const result = wrapper(dir, ['--all', 'origin']);
    expect(result.status).not.toBe(0);
    expect(result.out).toContain('run git push');
    expect(remoteHead(remote)).toBe('');
  }, 120_000);
});
