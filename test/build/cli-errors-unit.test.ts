import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BlazonError, ERROR_CODES, UsageError, busyPort, errorText, failed, isUsageError, jsonError, jsonErrors, jsonMessage, refuse, sentence } from '../../src/cli/errors';

// The one shape every command error is printed in, called in this process (cli-json-errors.test.ts covers it through the CLI).

class Exit extends Error {
  constructor(readonly status: number) {
    super(`exit ${status}`);
  }
}

let stderr: string[];
let stdout: string[];
beforeEach(() => {
  stderr = [];
  stdout = [];
  vi.stubEnv('NO_COLOR', '1');
  vi.spyOn(console, 'error').mockImplementation((...parts: unknown[]) => void stderr.push(parts.join(' ')));
  vi.spyOn(process.stdout, 'write').mockImplementation((chunk: string | Uint8Array) => (stdout.push(String(chunk)), true));
  vi.spyOn(process, 'exit').mockImplementation(((status?: number) => {
    throw new Exit(status ?? 0);
  }) as never);
});
afterEach(() => {
  jsonErrors(undefined);
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

const exitOf = (run: () => void): number => {
  try {
    run();
  } catch (error) {
    if (error instanceof Exit) return error.status;
    throw error;
  }
  throw new Error('did not exit');
};

describe('the text of an error', () => {
  it('puts the fix on its own indented line, and the hint after it', () => {
    expect(errorText('build', 'no tokens', 'Run blazon init.', 'try the folder last')).toBe('blazon build: no tokens\n  Run blazon init.\n  try the folder last');
    expect(errorText('build', 'no tokens')).toBe('blazon build: no tokens');
    expect(errorText('', 'broken')).toBe('blazon: broken');
  });

  it('folds the fix into the one JSON sentence, lower-cased and without its full stop', () => {
    expect(jsonMessage('port 80 is in use', 'Pick another with --port.')).toBe('port 80 is in use; pick another with --port');
    expect(jsonMessage('port 80 is in use')).toBe('port 80 is in use');
  });

  it('carries the fix in the JSON error only when there is one', () => {
    expect(jsonError('no-file', 'gone')).toEqual({ code: 'no-file', message: 'gone' });
    expect(jsonError('no-file', 'gone', 'Make it.')).toEqual({ code: 'no-file', message: 'gone', fix: 'Make it.' });
  });

  it('rewrites the parser sentence into one that starts in lower case, with quotes for backticks', () => {
    expect(sentence('Unused args: `x`, `y`')).toBe('unused args: "x", "y"');
  });

  it('keeps the error codes a closed, sorted list with no repeats', () => {
    expect([...ERROR_CODES]).toEqual([...new Set(ERROR_CODES)].sort());
  });
});

describe('the errors blazon raises', () => {
  it('names a busy port with the way out, as a usage error', () => {
    const error = busyPort(4321);
    expect(error).toBeInstanceOf(UsageError);
    expect(error).toBeInstanceOf(BlazonError);
    expect(error.message).toBe('port 4321 is in use');
    expect(error.code).toBe('port-in-use');
    expect(error.fix).toContain('--strict-port');
  });

  it('takes the parser error for a usage error, and nothing else', () => {
    const parserError = Object.assign(new Error('Unknown option `--x`'), { name: 'CACError' });
    expect(isUsageError(parserError)).toBe(true);
    expect(isUsageError(new Error('plain'))).toBe(false);
    expect(isUsageError('CACError')).toBe(false);
  });
});

describe('refuse', () => {
  it('prints the text, exits 2 and prints no JSON when --json was not asked for', () => {
    expect(exitOf(() => refuse('blazon x: nope', 'unknown-key'))).toBe(2);
    expect(stderr).toEqual(['blazon x: nope']);
    expect(stdout).toEqual([]);
  });

  it('prints the stack after the text when it has one', () => {
    exitOf(() => refuse('blazon x: nope', 'error', { stack: 'STACK' }));
    expect(stderr).toEqual(['blazon x: nope', 'STACK']);
  });

  it('prints a JSON error on standard output once a command asked for JSON, without the `blazon <command>:` prefix', () => {
    jsonErrors('list');
    exitOf(() => refuse('blazon list: no folder here', 'no-folder', { fix: 'Pass a folder.' }));
    expect(JSON.parse(stdout.join(''))).toEqual({ command: 'list', passed: false, error: { code: 'no-folder', message: 'no folder here', fix: 'Pass a folder.' } });
  });

  it('prefers the JSON text it was given over the text it printed', () => {
    jsonErrors('get');
    exitOf(() => refuse('blazon get: long text\n  fix line', 'unknown-token', { json: 'long text; fix line' }));
    expect(JSON.parse(stdout.join('')).error.message).toBe('long text; fix line');
  });
});

describe('failed', () => {
  it('ends a usage error with exit 2, the fix and the hint under the message', () => {
    const error = new UsageError('unknown token "x"', 'Run blazon list.', 'unknown-token');
    error.hint = 'the folder goes last';
    expect(exitOf(() => failed('get', error, false))).toBe(2);
    expect(stderr).toEqual(['blazon get: unknown token "x"\n  Run blazon list.\n  the folder goes last']);
  });

  it('ends any other error with exit 1 and points a person at --debug', () => {
    expect(exitOf(() => failed('build', new Error('disk full'), false))).toBe(1);
    expect(stderr.join('\n')).toContain('blazon build: disk full');
    expect(stderr.join('\n')).toContain('Run again with --debug for the stack.');
  });

  it('prints the stack in place of that line under --debug', () => {
    const error = new Error('disk full');
    error.stack = 'STACK-OF-ERROR';
    exitOf(() => failed('build', error, true));
    expect(stderr.join('\n')).toContain('STACK-OF-ERROR');
    expect(stderr.join('\n')).not.toContain('--debug');
  });

  it('keeps the code of an error blazon raised on purpose in the JSON, and uses `error` for a surprise', () => {
    jsonErrors('build');
    exitOf(() => failed('build', new BlazonError('no site', 'Run blazon build.', 'no-built-site'), false));
    expect(JSON.parse(stdout.at(-1)!)).toMatchObject({
      command: 'build',
      passed: false,
      error: { code: 'no-built-site', message: 'no site; run blazon build', fix: 'Run blazon build.' },
    });
    exitOf(() => failed('build', 'a string was thrown', false));
    expect(JSON.parse(stdout.at(-1)!).error).toMatchObject({ code: 'error', message: 'a string was thrown' });
  });
});
