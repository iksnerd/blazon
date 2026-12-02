import { describe, it, expect, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { check, setPointer, type CheckResult } from '../../../src/plugins/host/check.js';
import { runPluginCheck } from '../../../src/cli/commands/plugin.js';
import { TEST_ROLE, caseFiles, loadCase, name, notApplicable } from '../support/spec.js';
import { tempDir } from '../../support/project';

// RFC 0005 section 9: the check command starts a plugin the way the host does and runs the core cases. Each
// corpus plugin breaks exactly one rule, so the check must fail on that case and on no other.

function program(script: string): string {
  const file = path.join(tempDir(), 'plugin');
  fs.writeFileSync(file, script);
  fs.chmodSync(file, 0o755);
  return file;
}

const failed = (results: CheckResult[]) => results.filter((r) => !r.passed && !r.skipped).map((r) => r.case).sort();

// The corpus runs through `blazon plugin check --core --json` (runPluginCheck), the command a plugin author runs: blazon's profile, its requests
// and its settings, never the test's. Its JSON names each case and whether it passed, failed or was skipped.
async function blazonPluginCheck(file: string): Promise<{ case: number; status: string }[]> {
  let out = '';
  const write = vi.spyOn(process.stdout, 'write').mockImplementation((chunk: string | Uint8Array) => {
    out += chunk.toString();
    return true;
  });
  try {
    await runPluginCheck(file, { json: true, core: true });
  } finally {
    write.mockRestore();
  }
  return (JSON.parse(out) as { cases: { case: number; status: string }[] }).cases;
}

/**
 * The cases blazon's profile says its roles cannot take (RFC 0002 section 14, step 5), as docs/manual/13-writing-a-plugin.md writes them. The
 * command must still skip them, which the test checks, and the report lists them with the reason instead of as passes.
 */
const NOT_APPLICABLE: { applies: (found: Record<string, unknown>) => boolean; case: number; reason: string }[] = [
  {
    applies: (found) => 'data_request' in found,
    case: 4,
    reason: "blazon's check and build roles answer with findings that repeat brand data by design, so a plugin without a secret has no case 4 (RFC 0002 section 9; blazon docs/manual/13-writing-a-plugin.md)",
  },
  {
    applies: (found) => (found.expect as { case?: number }).case === 5,
    case: 5,
    reason: "blazon's roles have no validation, so case 5 does not apply (RFC 0002 section 9; blazon docs/manual/13-writing-a-plugin.md)",
  },
];

describe('blazon plugin check, against the corpus', () => {
  for (const file of caseFiles('check')) {
    it(`agrees with ${name(file)}`, async () => {
      // Read without recording first: a case the profile cannot take is not run and must not count as read
      const raw = JSON.parse(fs.readFileSync(file, 'utf-8')) as Record<string, unknown>;
      const skip = NOT_APPLICABLE.find((rule) => rule.applies(raw));
      const found = skip ? raw : loadCase(file, ['about', 'rfc', 'program', 'check_env', 'data_request', 'marked_fields', 'request', 'expect']);
      const cases = await blazonPluginCheck(program((found.program as string).replaceAll('$role', 'check')));
      if (skip) {
        expect(cases.filter((c) => c.case === skip.case).map((c) => c.status), `${String(found.about)}: ${JSON.stringify(cases)}`).toEqual(['skip']);
        notApplicable(file, skip.reason);
        return;
      }
      const failing = cases.filter((c) => c.status === 'fail').map((c) => c.case);
      const expected = found.expect as { check: string; case?: number };
      expect(failing, `${String(found.about)}: ${JSON.stringify(cases)}`).toEqual(expected.check === 'pass' ? [] : [expected.case]);
    }, 60_000);
  }
});

describe('the check function, against corpus/fields', () => {
  // corpus/fields runs here through this test's own profile (secretFields from the case). Blazon's profile marks no request field, so these
  // files are not read from its entry point and spec.ts does not record them (RFC 0002 section 14, step 5).
  for (const file of caseFiles('check', 'fields')) {
    it(`agrees with ${name(file)}`, async () => {
      const found = loadCase(file, ['about', 'rfc', 'program', 'check_env', 'data_request', 'marked_fields', 'request', 'expect']);
      const results = await check({
        host: 'corpus',
        profile: { roles: [TEST_ROLE], secretFields: found.marked_fields ?? [] },
        program: program(found.program.replaceAll('$role', TEST_ROLE)),
        validate: true,
        env: found.check_env ?? {},
        requests: { [TEST_ROLE]: found.request ?? '{"v":1}' },
        dataRequests: 'data_request' in found ? { [TEST_ROLE]: found.data_request } : {},
      });
      if (found.expect.check === 'pass') expect(failed(results), `${found.about}: ${JSON.stringify(results)}`).toEqual([]);
      else {
        expect(found.expect.check).toBe('fail');
        expect(failed(results), `${found.about}: ${JSON.stringify(results)}`).toEqual([found.expect.case]);
      }
    }, 60_000);
  }
});

describe('a conforming plugin', () => {
  const PLUGIN = `#!/bin/sh
case "$1" in
  --blazon-manifest) printf '%s' '{"v":2,"roles":["check"],"env":["BLAZON_SECRET_TOKEN"],"secret_env":["BLAZON_SECRET_TOKEN"]}'; exit 0;;
esac
in=$(cat)
case "$in" in
  '{'*) ;;
  *) echo 'the request is not JSON'; exit 2;;
esac
if printf '%s' "$in" | grep -Eq '"v" *: *1[,}]'; then
  echo '{"findings":[]}'
  exit 0
fi
echo 'unsupported record version'; exit 2
`;

  it('passes every case, and says which it ran', async () => {
    const results = await check({ host: 'blazon', profile: { roles: ['check', 'build'] }, program: program(PLUGIN), requests: { check: '{"v":1,"type":"check"}' } });
    expect(failed(results), JSON.stringify(results)).toEqual([]);
    expect(results.map((r) => r.case)).toEqual([1, 2, 3, 5, 4]);
    expect(results.find((r) => r.case === 5)).toMatchObject({ skipped: true });
  });

  it('fails case 1 and runs no other when the manifest is not one the host loads', async () => {
    const results = await check({ host: 'blazon', profile: { roles: ['check'] }, program: program('#!/bin/sh\necho \'{"v":3}\'\n') });
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ case: 1, passed: false });
  });

  it('fails case 1 when the manifest call does not exit 0, and says how it ended', async () => {
    const results = await check({ host: 'blazon', profile: { roles: ['check'] }, program: program('#!/bin/sh\nexit 3\n') });
    expect(results[0]!.detail).toContain('exited with 3');
  });

  it('skips case 4 for a role with no secret and no request data to put a canary in, and says why', async () => {
    const plain = PLUGIN.replace(',"env":["BLAZON_SECRET_TOKEN"],"secret_env":["BLAZON_SECRET_TOKEN"]', '');
    const results = await check({ host: 'blazon', profile: { roles: ['check'] }, program: program(plain) });
    expect(results.find((r) => r.case === 4)).toMatchObject({ skipped: true });
    expect(results.find((r) => r.case === 4)!.detail).toContain('no secret_env');
  });
});

describe('setting a secret into a request at a JSON Pointer', () => {
  const put = (doc: unknown, pointer: string) => JSON.parse(setPointer(Buffer.from(JSON.stringify(doc)), pointer, 'V').toString());

  it('adds a key an object lacks, and an object on the way', () => {
    expect(put({ a: 1 }, '/b')).toEqual({ a: 1, b: 'V' });
    expect(put({}, '/auth/token')).toEqual({ auth: { token: 'V' } });
  });

  it('replaces a value that is there, and unescapes ~1 and ~0', () => {
    expect(put({ a: { b: 1 } }, '/a/b')).toEqual({ a: { b: 'V' } });
    expect(put({}, '/a~1b')).toEqual({ 'a/b': 'V' });
    expect(put({}, '/a~0b')).toEqual({ 'a~b': 'V' });
  });

  it('reaches an array element that exists', () => {
    expect(put({ list: ['x', 'y'] }, '/list/1')).toEqual({ list: ['x', 'V'] });
  });

  it.each([
    ['an array element that does not exist', { list: [] }, '/list/0'],
    ['a value that is neither an object nor an array', { a: 5 }, '/a/b'],
    ['a pointer that is not one', {}, 'a'],
  ])('refuses %s', (_name, doc, pointer) => {
    expect(() => setPointer(Buffer.from(JSON.stringify(doc)), pointer, 'V')).toThrow();
  });

  it('refuses when the role gives no valid request, or one that is not JSON', () => {
    expect(() => setPointer(undefined, '/a', 'V')).toThrow(/no valid request/);
    expect(() => setPointer(Buffer.from('not json'), '/a', 'V')).toThrow(/not JSON/);
  });
});
