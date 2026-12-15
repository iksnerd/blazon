import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UsageError } from '../../src/cli/errors';
import { runPlugin, runPluginCheck, runPluginPin, runPluginProfile } from '../../src/cli/commands/plugin';
import { fileDigest, treeDigest } from '../../src/plugins/pins/pin.js';
import { LOCK_FILE } from '../../src/plugins/pins/lock.js';
import { BLAZON_PROFILE } from '../../src/plugins/wire/profile.js';
import { tempDir } from '../support/project';

// `blazon plugin pin` and `profile`, and the argument errors of `plugin`, called in this process (test/plugins/host/cli-*.test.ts run the real command).

let out: string[];
let err: string[];
beforeEach(() => {
  out = [];
  err = [];
  vi.stubEnv('NO_COLOR', '1');
  vi.spyOn(console, 'log').mockImplementation((...parts: unknown[]) => void out.push(parts.join(' ')));
  vi.spyOn(console, 'error').mockImplementation((...parts: unknown[]) => void err.push(parts.join(' ')));
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

const program = (dir: string, name = 'blazon-acme.lint'): string => {
  const file = path.join(dir, name);
  fs.writeFileSync(file, '#!/bin/sh\necho hi\n', { mode: 0o755 });
  return file;
};

const refusal = (run: () => unknown): UsageError => {
  try {
    run();
  } catch (error) {
    return error as UsageError;
  }
  throw new Error('did not throw');
};

describe('runPluginPin', () => {
  it('prints the sha256 digest of a file and writes no lock', () => {
    const dir = tempDir('blazon-pin-');
    const file = program(dir);
    expect(runPluginPin(file, {}, dir)).toBe(0);
    expect(out).toEqual([fileDigest(file)]);
    expect(out[0]).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(fs.existsSync(path.join(dir, LOCK_FILE))).toBe(false);
  });

  it('prints the t1 digest of a folder', () => {
    const dir = tempDir('blazon-pin-');
    const tree = path.join(dir, 'acme.lint');
    fs.mkdirSync(tree);
    program(tree);
    expect(runPluginPin(tree, {}, dir)).toBe(0);
    expect(out).toEqual([treeDigest(tree)]);
    expect(out[0]).toMatch(/^t1:[0-9a-f]{64}$/);
  });

  it('records the pin in the lock with --name, as computed, and says so', () => {
    const dir = tempDir('blazon-pin-');
    const file = program(dir);
    expect(runPluginPin(file, { name: 'acme.lint' }, dir)).toBe(0);
    expect(out).toEqual([`pinned acme.lint: ${fileDigest(file)} (computed) in ${LOCK_FILE}`]);
    const lock = JSON.parse(fs.readFileSync(path.join(dir, LOCK_FILE), 'utf-8'));
    expect(lock.plugins['acme.lint']).toMatchObject({ kind: 'file', path: 'blazon-acme.lint', digest: fileDigest(file), source: 'computed' });
  });

  it('records the pin as vouched when the digest given matches the bytes', () => {
    const dir = tempDir('blazon-pin-');
    const file = program(dir);
    expect(runPluginPin(file, { name: 'acme.lint', digest: fileDigest(file) }, dir)).toBe(0);
    expect(out[0]).toContain('(vouched)');
  });

  it('refuses a vouched digest that is not the bytes, exit 1, and leaves the lock unwritten', () => {
    const dir = tempDir('blazon-pin-');
    const file = program(dir);
    expect(runPluginPin(file, { name: 'acme.lint', digest: `sha256:${'0'.repeat(64)}` }, dir)).toBe(1);
    expect(err.join('\n')).toContain('you vouched for');
    expect(fs.existsSync(path.join(dir, LOCK_FILE))).toBe(false);
  });

  it('refuses a name that is not a plugin name', () => {
    const dir = tempDir('blazon-pin-');
    expect(runPluginPin(program(dir), { name: 'Not A Name' }, dir)).toBe(1);
    expect(err.join('\n')).toContain('is not a plugin name');
  });

  it('exits 2 and names the path when there is nothing there', () => {
    const dir = tempDir('blazon-pin-');
    expect(runPluginPin(path.join(dir, 'missing'), {}, dir)).toBe(2);
    expect(err).toEqual([`blazon plugin pin: there is nothing at ${path.join(dir, 'missing')}.`]);
  });

  it('is a usage error without a path, and with --digest or --entry but no --name', () => {
    const dir = tempDir('blazon-pin-');
    expect(refusal(() => runPluginPin(undefined)).code).toBe('missing-argument');
    const digest = refusal(() => runPluginPin(program(dir), { digest: 'x' }, dir));
    expect(digest.code).toBe('conflicting-options');
    expect(digest.message).toContain('need --name');
    expect(refusal(() => runPluginPin(program(dir), { entry: 'x' }, dir)).code).toBe('conflicting-options');
  });
});

describe('runPluginProfile', () => {
  it('prints the profile document as JSON, with the host name', () => {
    expect(runPluginProfile()).toBe(0);
    expect(JSON.parse(out.join('\n'))).toEqual(BLAZON_PROFILE);
    expect(JSON.parse(out.join('\n'))).toMatchObject({ v: 1, host: 'blazon', check_command: 'blazon plugin check' });
  });
});

describe('runPlugin', () => {
  it('sends each action to its command', async () => {
    expect(await runPlugin('profile')).toBe(0);
    expect(JSON.parse(out.join('\n')).host).toBe('blazon');
    out = [];
    const dir = tempDir('blazon-pin-');
    expect(await runPlugin('pin', program(dir))).toBe(0);
    expect(out[0]).toMatch(/^sha256:/);
  });

  it('refuses an action that does not exist, and none, with the usage line', async () => {
    for (const action of ['frobnicate', undefined]) {
      const error = (await runPlugin(action).catch((e: unknown) => e)) as UsageError;
      expect(error).toBeInstanceOf(UsageError);
      expect(error.message).toContain('usage: blazon plugin check <program> [--core] | blazon plugin manifest <program> | blazon plugin pin <path>');
      expect(error.message).toContain('docs/manual/14-shipped-plugins.md');
    }
  });

  it('refuses `check` without a program', async () => {
    const error = (await runPlugin('check').catch((e: unknown) => e)) as UsageError;
    expect(error).toBeInstanceOf(UsageError);
    expect(error.code).toBe('missing-argument');
    expect(error.message).toBe('usage: blazon plugin check <program> [--core]');
    expect(await runPluginCheck('', {}).catch((e: unknown) => e)).toBeInstanceOf(UsageError);
  });
});
