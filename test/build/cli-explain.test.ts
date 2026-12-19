import { describe, it, expect } from 'vitest';
import { spawnSync } from '../support/spawn';
import fs from 'node:fs';
import path from 'node:path';
import { REPO } from '../support/paths';
import { CHECKS } from '../../src/core/checker/catalogue.js';
import { fixFor } from '../../src/core/checker/fixes.js';

// `blazon explain <code>` says what a finding code means and what to do about it, from the catalogue.

const blazon = (...args: string[]) =>
  spawnSync(process.execPath, ['--import', 'tsx', path.join(REPO, 'scripts/blazon-src.ts'), ...args], {
    encoding: 'utf-8',
    cwd: REPO,
    env: { ...process.env, NO_COLOR: '1' },
    input: '',
  });

describe('blazon explain <code>', () => {
  it('prints the severity, the summary and the place to read for a code', () => {
    const ran = blazon('explain', 'contrast-insufficient');
    expect(ran.status).toBe(0);
    expect(ran.stdout).toContain('contrast');
    expect(ran.stdout).toContain(CHECKS['contrast-insufficient'].severity);
    expect(ran.stdout).toContain(CHECKS['contrast-insufficient'].summary);
    expect(ran.stdout).toContain('docs/manual/03-checks.md');
    expect(ran.stdout).toMatch(/RFC 0001/);
  });

  it('prints the fix for a code that has one, and no fix line for one that has none', () => {
    const withFix = Object.keys(CHECKS).find((code) => fixFor(code) !== undefined)!;
    expect(blazon('explain', withFix).stdout).toContain(fixFor(withFix)!);
    const without = Object.keys(CHECKS).find((code) => fixFor(code) === undefined);
    if (without) expect(blazon('explain', without).stdout).not.toMatch(/^\s*Fix/m);
  });

  it('prints the same as an object under --json', () => {
    const ran = blazon('explain', 'contrast-insufficient', '--json');
    expect(ran.status).toBe(0);
    expect(JSON.parse(ran.stdout)).toMatchObject({
      command: 'explain',
      passed: true,
      code: 'contrast-insufficient',
      severity: CHECKS['contrast-insufficient'].severity,
      summary: CHECKS['contrast-insufficient'].summary,
      rfc: CHECKS['contrast-insufficient'].rfc,
      manual: CHECKS['contrast-insufficient'].manual,
    });
  });

  it('names the closest codes for an unknown one, and exits 2', () => {
    const ran = blazon('explain', 'contrast-insuficient');
    expect(ran.status).toBe(2);
    expect(ran.stdout).toBe('');
    expect(ran.stderr).toContain('blazon explain: unknown code "contrast-insuficient"');
    expect(ran.stderr).toContain('contrast');
  });

  it('prints a JSON error with a code and a fix for an unknown code', () => {
    const ran = blazon('explain', 'contrast-insuficient', '--json');
    expect(ran.status).toBe(2);
    expect(JSON.parse(ran.stdout)).toEqual({
      command: 'explain',
      passed: false,
      error: { code: 'unknown-finding-code', message: expect.stringContaining('unknown code "contrast-insuficient"'), fix: expect.stringContaining('contrast') },
    });
  });

  it('treats a code from before the naming rule as any other unknown code, with no alias', () => {
    for (const old of ['contrast', 'needs-review', 'unresolved-alias', 'invalid-json']) {
      const ran = blazon('explain', old, '--json');
      expect(ran.status).toBe(2);
      expect(JSON.parse(ran.stdout).error.code).toBe('unknown-finding-code');
    }
  });

  it('lists every code with no argument', () => {
    const ran = blazon('explain');
    expect(ran.status).toBe(0);
    for (const code of Object.keys(CHECKS)) expect(ran.stdout).toContain(code);
  });

  it('lists every code as objects under --json with no argument', () => {
    const report = JSON.parse(blazon('explain', '--json').stdout);
    expect(report).toMatchObject({ command: 'explain', passed: true });
    expect(report.codes.map((c: { code: string }) => c.code)).toEqual(Object.keys(CHECKS).sort());
  });

  it('points a shipped plugin finding code at the plugin manual section, and still exits 2 for an unknown plugin', () => {
    const ran = blazon('explain', 'blazon.favicons/adaptive-safe-zone');
    expect(ran.status).toBe(0);
    expect(ran.stdout).toContain('docs/manual/14-shipped-plugins.md#blazonfavicons');
    expect(blazon('explain', 'blazon.nothing/adaptive-safe-zone').status).toBe(2);
  });

  it('names the manual file by a path that exists in the installed package, since the reader is not in the blazon folder', () => {
    const ran = blazon('explain', 'blazon.favicons/contrast');
    expect(ran.status).toBe(0);
    const file = path.join(REPO, 'docs/manual/14-shipped-plugins.md');
    expect(ran.stdout).toContain(`${file}#blazonfavicons`);
    expect(fs.existsSync(file)).toBe(true);
    expect(ran.stdout).not.toContain('not in the catalogue');
    const report = JSON.parse(blazon('explain', 'blazon.favicons/contrast', '--json').stdout);
    expect(report).toMatchObject({ code: 'blazon.favicons/contrast', plugin: 'blazon.favicons', manual: 'docs/manual/14-shipped-plugins.md#blazonfavicons' });
  });
});
