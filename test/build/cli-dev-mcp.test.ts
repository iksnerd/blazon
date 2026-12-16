import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { REPO } from '../support/paths';
import { starterProject } from '../support/init-project';

// `--mcp-port` only means something with `--mcp`, and a port is checked the way `--port` is: exit 2, one line, nothing started.

function blazon(...args: string[]): { status: number; stderr: string; stdout: string } {
  try {
    const stdout = execFileSync(process.execPath, ['--import', 'tsx', path.join(REPO, 'scripts/blazon-src.ts'), ...args], {
      cwd: REPO,
      env: { ...process.env, NO_COLOR: '1' },
      encoding: 'utf-8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    return { status: 0, stderr: '', stdout };
  } catch (error) {
    const failure = error as { status: number; stderr: string; stdout: string };
    return { status: failure.status, stderr: failure.stderr, stdout: failure.stdout };
  }
}

describe('blazon dev --mcp flags', () => {
  it('refuses --mcp-port without --mcp', async () => {
    const root = await starterProject();
    const run = blazon('dev', root, '--mcp-port', '4000');
    expect(run.status).toBe(2);
    expect(run.stderr).toContain('blazon dev: --mcp-port needs --mcp');
    expect(run.stdout).not.toContain('Local:');
  }, 60_000);

  it.each(['0', 'abc', '70000'])(
    'refuses the --mcp-port value %s',
    async (value) => {
      const root = await starterProject();
      const run = blazon('dev', root, '--mcp', '--mcp-port', value);
      expect(run.status).toBe(2);
      expect(run.stderr).toContain(`blazon dev: the port must be a whole number from 1 to 65535, not "${value}".`);
      expect(run.stdout).not.toContain('Local:');
    },
    60_000,
  );
});
