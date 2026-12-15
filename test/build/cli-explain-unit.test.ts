import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CHECKS } from '../../src/core/checker/catalogue.js';
import { fixFor } from '../../src/core/checker/fixes.js';
import { UsageError } from '../../src/cli/errors';
import { runExplain } from '../../src/cli/commands/explain';

// `blazon explain`, called in this process (cli-explain.test.ts runs it through the CLI).

let out: string;
beforeEach(() => {
  out = '';
  vi.stubEnv('NO_COLOR', '1');
  vi.spyOn(console, 'log').mockImplementation((...parts: unknown[]) => void (out += `${parts.join(' ')}\n`));
  vi.spyOn(process.stdout, 'write').mockImplementation((chunk: string | Uint8Array) => ((out += String(chunk)), true));
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

const code = 'contrast-insufficient';

describe('runExplain', () => {
  it('prints one code in full and returns 0', () => {
    expect(runExplain(code)).toBe(0);
    expect(out).toContain(`${code}  ${CHECKS[code].severity}`);
    expect(out).toContain(CHECKS[code].summary);
    expect(out).toContain(`docs/manual/${CHECKS[code].manual}.md, RFC 0001`);
  });

  it('writes the RFC section when the code names one', () => {
    const withSection = Object.entries(CHECKS).find(([, check]) => check.rfc.includes('#'))!;
    const [name, check] = withSection;
    runExplain(name);
    const [number, section] = check.rfc.split('#');
    expect(out).toContain(`RFC ${number!.padStart(4, '0')}, section ${section}`);
  });

  it('names the RFC folder on GitHub, since the package does not ship docs/rfc', () => {
    runExplain(code);
    expect(out).toContain('https://github.com/iksnerd/blazon/tree/main/docs/rfc');
  });

  it('prints the one JSON entry for a code, with its fix only when it has one', () => {
    const fixed = Object.keys(CHECKS).find((name) => fixFor(name) !== undefined)!;
    const bare = Object.keys(CHECKS).find((name) => fixFor(name) === undefined);
    runExplain(fixed, { json: true });
    expect(JSON.parse(out)).toMatchObject({ command: 'explain', passed: true, code: fixed, fix: fixFor(fixed), severity: CHECKS[fixed as keyof typeof CHECKS].severity });
    if (bare) {
      out = '';
      runExplain(bare, { json: true });
      expect(JSON.parse(out)).not.toHaveProperty('fix');
    }
  });

  it('lists every code, sorted, with a pointer to the one-code form', () => {
    expect(runExplain(undefined)).toBe(0);
    const lines = out.split('\n').filter((line) => /^ {2}\S/.test(line) && !line.includes('Run blazon explain'));
    expect(lines).toHaveLength(Object.keys(CHECKS).length);
    expect(lines.map((line) => line.trim().split(/\s+/)[0])).toEqual(Object.keys(CHECKS).sort());
    expect(out).toContain('Run blazon explain <code> for the fix and where to read more.');
  });

  it('lists every code in JSON', () => {
    runExplain(undefined, { json: true });
    expect(JSON.parse(out).codes.map((c: { code: string }) => c.code)).toEqual(Object.keys(CHECKS).sort());
  });

  it('refuses an unknown code, names the nearest ones and gives the way to the list', () => {
    let error: UsageError | undefined;
    try {
      runExplain('contrast-insuficient');
    } catch (caught) {
      error = caught as UsageError;
    }
    expect(error).toBeInstanceOf(UsageError);
    expect(error!.code).toBe('unknown-finding-code');
    expect(error!.message).toBe('unknown code "contrast-insuficient"');
    expect(error!.fix).toContain('"contrast-insufficient"');
    expect(error!.fix).toContain('Run blazon explain to list every code.');
  });

  it('does not take an inherited property name for a code', () => {
    expect(() => runExplain('constructor')).toThrow(UsageError);
    expect(() => runExplain('toString')).toThrow(UsageError);
  });
});
