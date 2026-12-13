import cac from 'cac';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { commandOperations, OPERATIONS, type CliSpec, type Operation } from '../../src/core/operations/index.js';
import { flagOf, JSON_COMMANDS, rawName, registerOperations } from '../../src/cli/operations';
import { starterProject } from '../support/init-project';

// How operations become cac commands, in this process (cli-operations.test.ts checks the help text through the CLI).

const byName = (name: string): Operation => OPERATIONS.find((op) => op.name === name)!;
const specOf = (op: Operation) => op.cli as CliSpec;

describe('rawName and flagOf', () => {
  it('writes a required positional in angle brackets and an optional one in square brackets', () => {
    expect(rawName(byName('can_use'))).toMatch(/^can (<fg>|\[fg\]) (<bg>|\[bg\])/);
    const required = new Set(byName('get_token').inputSchema.required ?? []);
    const spec = specOf(byName('get_token'));
    expect(rawName(byName('get_token'))).toBe([...spec.command, ...spec.positional.map((p) => (required.has(p) ? `<${p}>` : `[${p}]`))].join(' '));
  });

  it('writes --json bare, a boolean flag bare, and a value flag with its placeholder', () => {
    const can = byName('can_use');
    const options = specOf(can).options;
    const jsonOption = options.find((o) => o.property === 'json')!;
    expect(flagOf(can, jsonOption)).toBe('--json');
    for (const option of options.filter((o) => o.property !== 'json')) {
      const flag = flagOf(can, option);
      const isBoolean = can.inputSchema.properties[option.property]?.type === 'boolean';
      expect(flag.startsWith('--')).toBe(true);
      expect(flag.includes('<')).toBe(!isBoolean);
    }
  });

  it('turns a camel-case property into a kebab-case flag', () => {
    const op = byName('can_use');
    expect(flagOf(op, { property: 'someLongName', description: '' } as never)).toMatch(/^--some-long-name( <some-long-name>)?$/);
  });
});

describe('JSON_COMMANDS', () => {
  it('is the first word of each command that has --json', () => {
    const expected = commandOperations(OPERATIONS)
      .filter((op) => specOf(op).options.some((o) => o.property === 'json'))
      .map((op) => specOf(op).command[0]);
    expect(JSON_COMMANDS).toEqual(expected);
    expect(JSON_COMMANDS).toEqual(expect.arrayContaining(['can', 'rules', 'fonts', 'logo']));
  });
});

describe('registerOperations', () => {
  let out: string[];
  let err: string[];
  beforeEach(() => {
    out = [];
    err = [];
    vi.stubEnv('NO_COLOR', '1');
    vi.spyOn(console, 'log').mockImplementation((...parts: unknown[]) => void out.push(parts.join(' ')));
    vi.spyOn(console, 'error').mockImplementation((...parts: unknown[]) => void err.push(parts.join(' ')));
    vi.spyOn(process.stdout, 'write').mockImplementation((chunk: string | Uint8Array) => (out.push(String(chunk)), true));
    vi.spyOn(process, 'exit').mockImplementation(((status?: number) => {
      throw new Error(`exit ${status}`);
    }) as never);
  });
  afterEach(() => {
    process.exitCode = undefined;
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  const run = async (...words: string[]) => {
    const cli = cac('blazon');
    registerOperations(cli, false);
    cli.parse(['node', 'blazon', ...words], { run: false });
    return cli.runMatchedCommand();
  };

  it('registers one command for each operation that has one', () => {
    const cli = cac('blazon');
    registerOperations(cli, false);
    expect(cli.commands.map((c) => c.rawName)).toEqual(commandOperations(OPERATIONS).map(rawName));
  });

  it('runs the handler, prints its text and sets the exit status', async () => {
    const dir = await starterProject();
    out.length = 0;
    await run('can', 'text.primary', 'surface.canvas', dir);
    expect(out.join('\n')).toContain('allowed  text.primary as text on surface.canvas');
    expect(process.exitCode).toBe(0);
    out.length = 0;
    await run('can', 'color.signal.orange', 'surface.canvas', dir);
    expect(out.join('\n')).toContain('denied');
    expect(process.exitCode).toBe(1);
  }, 120_000);

  it('prints one JSON document with --json instead of the text', async () => {
    const dir = await starterProject();
    out.length = 0;
    await run('rules', 'text', dir, '--json');
    const printed = JSON.parse(out.join(''));
    expect(printed).toMatchObject({ command: 'rules', passed: true, kind: 'group', path: 'text' });
  }, 120_000);

  it('reads a folder given in place of the path as the folder', async () => {
    const dir = await starterProject();
    out.length = 0;
    // an absolute folder has a slash, so it is the brand, and the rules are the whole brand's
    await run('rules', dir, '--json');
    expect(JSON.parse(out.join(''))).toMatchObject({ command: 'rules', kind: 'brand', path: '' });
  }, 120_000);

  it('ends a failed lookup in the one error shape, with the folder-first hint when a brand folder was typed first', async () => {
    const dir = await starterProject();
    err.length = 0;
    await expect(run('get', dir)).rejects.toThrow('exit 2');
    const text = err.join('\n');
    expect(text).toMatch(/^blazon get: /);
    expect(text).toContain(`"${dir}" was read as the path, not a folder; the folder goes last:`);
  }, 120_000);
});
