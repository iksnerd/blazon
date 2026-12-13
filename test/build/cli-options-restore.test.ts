import cac from 'cac';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { restoreOptionText } from '../../src/cli/options';

// The parser turns `--name 007` into 7 and `--name ""` into 0; restoreOptionText gives the text back, or refuses an empty value.

class Exit extends Error {
  constructor(readonly status: number) {
    super(`exit ${status}`);
  }
}

let stderr: string[];
beforeEach(() => {
  stderr = [];
  vi.stubEnv('NO_COLOR', '1');
  vi.spyOn(console, 'error').mockImplementation((...parts: unknown[]) => void stderr.push(parts.join(' ')));
  vi.spyOn(process, 'exit').mockImplementation(((status?: number) => {
    throw new Exit(status ?? 0);
  }) as never);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

const parse = (...words: string[]) => {
  const cli = cac('blazon');
  cli.command('init [dir]', 'make a brand').option('--name <name>', 'the brand name').option('--port <port>', 'a port').option('--out-dir <dir>', 'where');
  const argv = ['node', 'blazon', ...words];
  cli.parse(argv, { run: false });
  return { cli, argv };
};

describe('restoreOptionText', () => {
  it('does nothing when no command matched', () => {
    const { cli, argv } = parse('nothing');
    expect(() => restoreOptionText(cli, argv)).not.toThrow();
  });

  it('gives a number-like value back as the text that was typed', () => {
    const { cli, argv } = parse('init', '--name', '007');
    expect(cli.options.name).toBe(7);
    restoreOptionText(cli, argv);
    expect(cli.options.name).toBe('007');
  });

  it('reads the `--name=value` form too', () => {
    const { cli, argv } = parse('init', '--name=1e3');
    restoreOptionText(cli, argv);
    expect(cli.options.name).toBe('1e3');
  });

  it('finds an option typed in kebab case and filed in camel case', () => {
    const { cli, argv } = parse('init', '--out-dir', '12');
    restoreOptionText(cli, argv);
    expect(cli.options.outDir).toBe('12');
  });

  it('leaves a port as the number the parser made', () => {
    const { cli, argv } = parse('init', '--port', '8080');
    restoreOptionText(cli, argv);
    expect(cli.options.port).toBe(8080);
  });

  it('refuses an empty option value with exit 2 and says which flag', () => {
    const { cli, argv } = parse('init', '--name', '');
    expect(() => restoreOptionText(cli, argv)).toThrow(Exit);
    expect(stderr[0]).toBe('blazon init: --name needs a value, not an empty one.');
  });

  it('refuses an empty folder argument, and says what to do', () => {
    const { cli, argv } = parse('init', '');
    expect(() => restoreOptionText(cli, argv)).toThrow(Exit);
    expect(stderr[0]).toContain('the folder is an empty name');
  });
});
