import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import type { ViteDevServer } from 'vite';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { REPO } from '../support/paths';
import { tempDir } from '../support/project';
import { starterProject } from '../support/init-project';
import { fakeMcpRoot, isAlive, pidOf } from '../support/fake-mcp';
import { runDev } from '../../src/cli/commands/dev.js';
import { startDevServer } from '../../src/server/dev-server.js';
import { startMcpCompanion } from '../../src/server/dev-mcp.js';

// `blazon dev --mcp` starts blazon-mcp as a child process for the same brand and ties its life to the dev server. A stand-in program
// takes the place of mcp/dist/index.js; one test builds the real bundle.

// The real function, watched, so a test can reach the server that `runDev` started and then threw away
vi.mock('../../src/server/dev-server.js', async (original) => {
  const real = await original<typeof import('../../src/server/dev-server.js')>();
  return { ...real, startDevServer: vi.fn(real.startDevServer) };
});

const servers: ViteDevServer[] = [];
const children: ChildProcess[] = [];
let brand: string;

beforeAll(async () => {
  brand = await starterProject();
}, 60_000);

afterEach(async () => {
  for (const server of servers.splice(0)) await server.close();
  for (const child of children.splice(0)) if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
  vi.restoreAllMocks();
});

/** The lines runDev prints while it starts. */
function captureOutput(): () => string {
  const lines: string[] = [];
  vi.spyOn(console, 'log').mockImplementation((...parts: unknown[]) => void lines.push(parts.join(' ')));
  return () => lines.join('\n');
}

async function dev(root: string): Promise<ViteDevServer> {
  const server = await runDev(brand, undefined, { mcp: { port: 0, root } });
  servers.push(server);
  return server;
}

describe('blazon dev --mcp', () => {
  it('prints the address blazon-mcp reported, after the dev server is ready', async () => {
    const { root } = fakeMcpRoot('listen');
    const output = captureOutput();
    await dev(root);
    const text = output();
    expect(text).toMatch(/MCP:\s+http:\/\/127\.0\.0\.1:43210\/mcp/);
    expect(text.indexOf('Local:')).toBeLessThan(text.indexOf('MCP:'));
  }, 60_000);

  it('starts blazon-mcp for this brand on loopback with no token, and asks for the port it was given', async () => {
    const { root, dir } = fakeMcpRoot('listen');
    captureOutput();
    const server = await runDev(brand, undefined, { mcp: { port: 4567, root } });
    servers.push(server);
    const { args } = JSON.parse(fs.readFileSync(path.join(dir, 'launch.json'), 'utf-8')) as { args: string[] };
    expect(args).toEqual(['--brand', path.resolve(brand), '--http', '--port', '4567', '--no-auth']);
  }, 60_000);

  it('passes the child only what it needs, and no token', async () => {
    const { root, dir } = fakeMcpRoot('listen');
    captureOutput();
    vi.stubEnv('GITHUB_TOKEN', 'Acme-secret');
    vi.stubEnv('MCP_SERVER_TOKEN', 'Acme-secret');
    vi.stubEnv('BLAZON_BIN', '/Acme/blazon.js');
    try {
      await dev(root);
    } finally {
      vi.unstubAllEnvs();
    }
    const { env } = JSON.parse(fs.readFileSync(path.join(dir, 'launch.json'), 'utf-8')) as { env: Record<string, string> };
    expect(env.PATH).toBeDefined();
    expect(env.BLAZON_BIN).toBe('/Acme/blazon.js');
    expect(Object.keys(env)).not.toContain('GITHUB_TOKEN');
    expect(Object.keys(env)).not.toContain('MCP_SERVER_TOKEN');
    // macOS adds __CF_USER_TEXT_ENCODING to every process it starts
    expect(Object.keys(env).filter((name) => !/^(PATH|HOME|TMPDIR|LANG|BLAZON_.*|__CF_USER_TEXT_ENCODING)$/.test(name))).toEqual([]);
  }, 60_000);

  it('reads the child output after the address line, so a chatty child never blocks', async () => {
    const { root, dir } = fakeMcpRoot('listen-and-flood');
    captureOutput();
    const output = vi.spyOn(process.stdout, 'write');
    await dev(root);
    await vi.waitFor(() => expect(fs.existsSync(path.join(dir, 'drained'))).toBe(true), { timeout: 20_000 });
    expect(output.mock.calls.some(([chunk]) => String(chunk).includes('xxxxxxxx'))).toBe(false);
  }, 60_000);

  it('ends blazon-mcp when the dev server is closed', async () => {
    const { root, dir } = fakeMcpRoot('listen');
    captureOutput();
    const server = await dev(root);
    const pid = pidOf(dir);
    expect(isAlive(pid)).toBe(true);
    await server.close();
    await vi.waitFor(() => expect(isAlive(pid)).toBe(false), { timeout: 20_000 });
  }, 60_000);

  it('ends blazon-mcp when the process that runs it is ended by a signal', async () => {
    const { root, dir } = fakeMcpRoot('listen');
    const main = spawn(process.execPath, ['--import', 'tsx', path.join(REPO, 'test/support/dev-mcp-main.ts'), brand, root], {
      cwd: REPO,
      env: { ...process.env, NO_COLOR: '1' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    children.push(main);
    let stdout = '';
    main.stdout!.on('data', (chunk) => (stdout += chunk));
    const exited = new Promise<number | null>((done) => main.on('exit', (code) => done(code)));
    await vi.waitFor(() => expect(stdout).toMatch(/MCP:\s+http:/), { timeout: 40_000 });
    const pid = pidOf(dir);
    expect(isAlive(pid)).toBe(true);
    main.kill('SIGTERM');
    await exited;
    await vi.waitFor(() => expect(isAlive(pid)).toBe(false), { timeout: 20_000 });
  }, 90_000);

  it('stops the dev server and says why when blazon-mcp exits at once', async () => {
    const { root } = fakeMcpRoot('exit-early');
    captureOutput();
    vi.mocked(startDevServer).mockClear();
    await expect(dev(root)).rejects.toThrow(/blazon-mcp: the brand folder is not readable\./);
    // Asked of the server itself, not of its port: once it is closed, another test's server may listen there
    const server = await (vi.mocked(startDevServer).mock.results[0]!.value as ReturnType<typeof startDevServer>);
    expect(server.httpServer!.listening).toBe(false);
  }, 60_000);

  it('refuses before it starts anything when the server file is missing, and names the build step', async () => {
    const root = tempDir('blazon-no-mcp-');
    fs.mkdirSync(path.join(root, 'mcp'));
    fs.writeFileSync(path.join(root, 'mcp/package.json'), '{}');
    const output = captureOutput();
    await expect(runDev(brand, undefined, { mcp: { port: 0, root } })).rejects.toThrow(/npm run build:mcp/);
    expect(output()).not.toContain('Local:');
  }, 60_000);
});

describe('startMcpCompanion', () => {
  it('gives up with the last line it heard when no address comes in time', async () => {
    const { dir } = fakeMcpRoot('silent');
    // The clock is the test's: the time runs out only after the child has started, however long a busy machine takes to start it
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    let pid = 0;
    try {
      const gaveUp = expect(startMcpCompanion(path.join(dir, 'index.js'), brand, { port: 0, startupTimeoutMs: 300 })).rejects.toThrow(/did not say where it listens/);
      await vi.waitUntil(() => fs.existsSync(path.join(dir, 'pid')) && (pid = pidOf(dir)) > 0, { timeout: 30_000 });
      vi.advanceTimersByTime(300);
      await gaveUp;
    } finally {
      vi.useRealTimers();
    }
    await vi.waitFor(() => expect(isAlive(pid)).toBe(false), { timeout: 20_000 });
  });
});

describe('blazon dev --mcp with the real server', () => {
  it('answers /healthz and lists its tools while the dev server runs', async () => {
    const { buildMcp } = await import('../../scripts/build-mcp.mjs');
    const root = tempDir('blazon-real-mcp-');
    await buildMcp(path.join(root, 'mcp/dist'));
    const output = captureOutput();
    const server = await dev(root);
    const url = /MCP:\s+(http:\/\/\S+)/.exec(output())![1]!;
    expect((await fetch(new URL('/healthz', url))).status).toBe(200);
    const { Client, StreamableHTTPClientTransport } = await import('@modelcontextprotocol/client');
    const client = new Client({ name: 'test', version: '0.0.0' }, { versionNegotiation: { mode: { pin: '2026-07-28' } } } as never);
    await client.connect(new StreamableHTTPClientTransport(new URL(url)));
    expect((await client.listTools()).tools.length).toBeGreaterThan(0);
    await client.close();
    await server.close();
  }, 120_000);

  it('ends the real blazon-mcp when the dev command is killed with SIGKILL', async () => {
    const { buildMcp } = await import('../../scripts/build-mcp.mjs');
    const root = tempDir('blazon-real-mcp-orphan-');
    await buildMcp(path.join(root, 'mcp/dist'));
    const main = spawn(process.execPath, ['--import', 'tsx', path.join(REPO, 'test/support/dev-mcp-main.ts'), brand, root], {
      cwd: REPO,
      env: { ...process.env, NO_COLOR: '1' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    children.push(main);
    let stdout = '';
    main.stdout!.on('data', (chunk) => (stdout += chunk));
    const exited = new Promise<void>((done) => main.once('exit', () => done()));
    await vi.waitFor(() => expect(stdout).toMatch(/MCP:\s+http:/), { timeout: 60_000 });
    // The pid of whatever listens on the printed MCP port: the first child of the dev command can be another helper (Vite's), which dies with its parent anyway.
    const mcpPort = /MCP:\s+http:\/\/127\.0\.0\.1:(\d+)\//.exec(stdout)![1]!;
    const mcpPid = Number(
      execFileSync('lsof', ['-nP', `-iTCP:${mcpPort}`, '-sTCP:LISTEN', '-t'], { encoding: 'utf-8' })
        .trim()
        .split('\n')[0],
    );
    expect(mcpPid).toBeGreaterThan(0);
    expect(mcpPid).not.toBe(main.pid);
    expect(isAlive(mcpPid)).toBe(true);
    main.kill('SIGKILL');
    await exited;
    try {
      await vi.waitFor(() => expect(isAlive(mcpPid)).toBe(false), { timeout: 15_000 });
    } finally {
      if (isAlive(mcpPid)) process.kill(mcpPid, 'SIGKILL');
    }
  }, 120_000);
});
