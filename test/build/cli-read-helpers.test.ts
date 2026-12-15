import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LookupError } from '../../src/core/read/index.js';
import { UsageError } from '../../src/cli/errors';
import { asked, contextNote, printJson, printRows, readBrand, readContext } from '../../src/cli/read';
import { starterProject } from '../support/init-project';

// The helpers every read command shares, called in this process.

let stdout: string[];
let stderr: string[];
beforeEach(() => {
  stdout = [];
  stderr = [];
  vi.stubEnv('NO_COLOR', '1');
  vi.spyOn(process.stdout, 'write').mockImplementation((chunk: string | Uint8Array) => (stdout.push(String(chunk)), true));
  vi.spyOn(console, 'log').mockImplementation((...parts: unknown[]) => void stdout.push(`${parts.join(' ')}\n`));
  vi.spyOn(console, 'error').mockImplementation((...parts: unknown[]) => void stderr.push(parts.join(' ')));
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

const codeOf = (run: () => unknown): string | undefined => {
  try {
    run();
  } catch (error) {
    return (error as UsageError).code;
  }
  return undefined;
};

describe('readContext', () => {
  it('is undefined when neither --theme nor --context was typed', () => {
    expect(readContext(undefined, undefined)).toBeUndefined();
  });

  it('reads --theme dark as the theme context', () => {
    expect(readContext('dark', undefined)).toEqual({ modifier: 'theme', name: 'dark' });
  });

  it('splits --context at the first equals sign only', () => {
    expect(readContext(undefined, 'surface=landing')).toEqual({ modifier: 'surface', name: 'landing' });
    expect(readContext(undefined, 'surface=a=b')).toEqual({ modifier: 'surface', name: 'a=b' });
  });

  it('reads a repeated --context as one context per modifier', () => {
    expect(readContext(undefined, ['theme=dark', 'product=mobile'])).toEqual([
      { modifier: 'theme', name: 'dark' },
      { modifier: 'product', name: 'mobile' },
    ]);
  });

  it('refuses both together, a repeat, and a value that is not modifier=name', () => {
    expect(codeOf(() => readContext('dark', 'surface=x'))).toBe('conflicting-options');
    expect(codeOf(() => readContext(undefined, ['a=b', 'a=d']))).toBe('invalid-option-value');
    expect(codeOf(() => readContext(undefined, 'surface'))).toBe('invalid-option-value');
    expect(codeOf(() => readContext(undefined, '=landing'))).toBe('invalid-option-value');
    expect(codeOf(() => readContext(undefined, 'surface='))).toBe('invalid-option-value');
  });
});

describe('contextNote', () => {
  it('names the theme or the context, and nothing for the default tokens', () => {
    expect(contextNote({ theme: 'dark' })).toBe(' (theme dark)');
    expect(contextNote({ context: 'surface=landing' })).toBe(' (context surface=landing)');
    expect(contextNote({})).toBe('');
  });
});

describe('asked', () => {
  it('returns what the lookup returns', () => {
    expect(asked(() => 42)).toBe(42);
  });

  it('turns a lookup error into an unknown-token usage error', () => {
    expect(
      codeOf(() =>
        asked(() => {
          throw new LookupError('no such token');
        }),
      ),
    ).toBe('unknown-token');
  });

  it('lets any other error through unchanged', () => {
    expect(() =>
      asked(() => {
        throw new TypeError('bug');
      }),
    ).toThrow(TypeError);
  });
});

describe('printJson and printRows', () => {
  it('prints command and passed first, then the body, as one indented document', () => {
    printJson('can', false, { allowed: false });
    expect(JSON.parse(stdout.join(''))).toEqual({ command: 'can', passed: false, allowed: false });
    expect(Object.keys(JSON.parse(stdout.join('')))).toEqual(['command', 'passed', 'allowed']);
    expect(stdout.join('')).toMatch(/\n$/);
  });

  it('leaves passed out for a command that only measures', () => {
    printJson('contrast', undefined, { ratio: 4.5 });
    expect(JSON.parse(stdout.join(''))).toEqual({ command: 'contrast', ratio: 4.5 });
  });

  it('lines the labels up and drops a row with no value', () => {
    printRows([
      ['ink', 'dark'],
      ['clear space', '2 units'],
      ['unit', undefined],
    ]);
    expect(stdout).toEqual(['  ink          dark\n', '  clear space  2 units\n']);
  });
});

describe('readBrand', () => {
  it('reads a healthy brand without a word on standard error', async () => {
    const root = await starterProject();
    const { config, data } = await readBrand(root);
    expect(config.tokensDir).toBeTruthy();
    expect(data.tokens.byPath.size).toBeGreaterThan(0);
    expect(stderr).toEqual([]);
  }, 120_000);

  it('warns on standard error when the brand has errors, and still reads it', async () => {
    const root = await starterProject();
    const fs = await import('node:fs');
    const path = await import('node:path');
    const file = path.join(root, 'tokens/colors.json');
    const text = fs.readFileSync(file, 'utf-8').replace(/"\$value":\s*"[^"]*"/, '"$value": "notacolor"');
    fs.writeFileSync(file, text);
    const { data } = await readBrand(root);
    expect(data.tokens.byPath.size).toBeGreaterThan(0);
    expect(stderr.join('\n')).toMatch(/blazon: this brand has \d+ error\(s\), so a value below may be wrong; run blazon check\./);
  }, 120_000);
});
