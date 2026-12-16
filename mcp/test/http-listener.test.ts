import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { REPO } from '../../test/support/paths.js';
import { tempDir } from '../../test/support/project.js';
import { starterProject } from '../../test/support/init-project.js';
import { blazonFromSource, fakeBlazon, structured } from './support.js';

// RFC 0009 as a program: the built bundle started with --http, run from a folder with no node_modules, and spoken to over a real socket.
// Fake blazon programs are held on a file the test writes, never on a timer.

const TOKEN = 'Acme-secret-token-123';
const PREVIOUS = 'Acme-previous-token-456';
const MODERN = '2026-07-28';

let run: string;
let brand: string;
let source: string;

beforeAll(async () => {
  const { buildMcp } = await import('../../scripts/build-mcp.mjs');
  const built = await buildMcp(tempDir('blazon-mcp-listener-build-'));
  run = tempDir('blazon-mcp-listener-run-');
  fs.copyFileSync(built, path.join(run, 'index.js'));
  brand = await starterProject();
  source = blazonFromSource();
}, 120_000);

const entry = () => path.join(run, 'index.js');
const baseEnv = (extra: Record<string, string> = {}): Record<string, string> => ({ PATH: process.env.PATH ?? '', HOME: os.homedir(), ...extra });

interface Started {
  child: ChildProcess;
  stderr: () => string;
  exited: Promise<number | null>;
}

const children: ChildProcess[] = [];

function spawnServer(args: string[], env: Record<string, string>): Started {
  const child = spawn(process.execPath, [entry(), '--brand', brand, ...args], { cwd: run, env, stdio: ['ignore', 'ignore', 'pipe'] });
  children.push(child);
  let text = '';
  child.stderr!.on('data', (chunk: Buffer) => {
    text += chunk.toString('utf8');
  });
  const exited = new Promise<number | null>((resolve) => child.on('exit', (code) => resolve(code)));
  return { child, stderr: () => text, exited };
}

/** Starts `blazon-mcp --http --port 0` and waits for its "listening" line. */
async function startHttp(env: Record<string, string>, extra: string[] = []): Promise<Started & { url: string; port: number }> {
  const started = spawnServer(['--http', '--port', '0', ...extra], baseEnv(env));
  let url = '';
  await vi.waitFor(
    () => {
      const match = /blazon-mcp listening on (http:\/\/\S+)/.exec(started.stderr());
      if (!match) throw new Error(`not listening yet: ${started.stderr()}`);
      url = match[1]!;
    },
    { timeout: 20_000 },
  );
  return { ...started, url, port: Number(new URL(url).port) };
}

afterEach(() => {
  for (const child of children.splice(0)) if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
});
afterAll(() => undefined);

const envelope = {
  'io.modelcontextprotocol/protocolVersion': MODERN,
  'io.modelcontextprotocol/clientInfo': { name: 'test', version: '0.0.0' },
  'io.modelcontextprotocol/clientCapabilities': {},
};
const rpc = (method: string, params: Record<string, unknown> = {}) => JSON.stringify({ jsonrpc: '2.0', id: 1, method, params: { ...params, _meta: envelope } });
const listTools = rpc('tools/list');
const callTool = (name: string, args: Record<string, unknown> = {}) => rpc('tools/call', { name, arguments: args });

interface Sent {
  request: http.ClientRequest;
  result: Promise<{ status: number; text: string }>;
}

/** A raw request over node:http, so a test can set the Host header and drop the socket. */
function send(port: number, init: { method?: string; path?: string; token?: string | null; headers?: Record<string, string>; body?: string } = {}): Sent {
  const method = init.method ?? 'POST';
  const body = method === 'POST' ? (init.body ?? listTools) : undefined;
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    accept: 'application/json, text/event-stream',
    'mcp-protocol-version': MODERN,
    ...init.headers,
  };
  if (init.token !== null) headers.authorization = `Bearer ${init.token ?? TOKEN}`;
  if (body?.startsWith('{"jsonrpc"')) {
    const message = JSON.parse(body) as { method: string; params?: { name?: string } };
    headers['mcp-method'] = message.method;
    if (message.params?.name) headers['mcp-name'] = message.params.name;
  }
  let request!: http.ClientRequest;
  const result = new Promise<{ status: number; text: string }>((resolve, reject) => {
    request = http.request({ host: '127.0.0.1', port, method, path: init.path ?? '/mcp', headers }, (response) => {
      let text = '';
      response.setEncoding('utf8');
      response.on('data', (chunk: string) => (text += chunk));
      response.on('end', () => resolve({ status: response.statusCode ?? 0, text }));
    });
    request.on('error', reject);
    request.end(body);
  });
  return { request, result };
}

async function modernClient(url: string, token = TOKEN) {
  const { Client, StreamableHTTPClientTransport } = await import('@modelcontextprotocol/client');
  const client = new Client({ name: 'test', version: '0.0.0' }, { versionNegotiation: { mode: { pin: MODERN } } } as never);
  await client.connect(new StreamableHTTPClientTransport(new URL(url), { requestInit: { headers: { Authorization: `Bearer ${token}` } } }));
  return client;
}

/** A blazon program that records its environment, then runs the real CLI. */
function recordingBlazon(dump: string): string {
  return fakeBlazon(`env >> "${dump}"\nexec "${source}" "$@"`);
}

/** A blazon program that writes its pid into `started`, then waits for the file `go`. */
function heldBlazon(dir: string): { bin: string; go: string; started: string } {
  const go = path.join(dir, 'go');
  const started = path.join(dir, 'started');
  fs.mkdirSync(started);
  return { bin: fakeBlazon(`touch "${started}/$$"\nwhile [ ! -e "${go}" ]; do :; done\necho '{}'`), go, started };
}

const isGone = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return false;
  } catch {
    return true;
  }
};
const pidsIn = (dir: string): number[] => fs.readdirSync(dir).map(Number);

describe('blazon-mcp --http, the built program', () => {
  it('answers GET /healthz with {"ok":true} and no token', async () => {
    const server = await startHttp({ BLAZON_BIN: source, MCP_SERVER_TOKEN: TOKEN });
    const response = await send(server.port, { method: 'GET', path: '/healthz', token: null }).result;
    expect(response.status).toBe(200);
    expect(JSON.parse(response.text)).toEqual({ ok: true });
  }, 60_000);

  it('refuses no token and a wrong token, and lists the nine tools of the snapshot with the right one', async () => {
    const server = await startHttp({ BLAZON_BIN: source, MCP_SERVER_TOKEN: TOKEN });
    expect((await send(server.port, { token: null }).result).status).toBe(401);
    expect((await send(server.port, { token: 'Acme-wrong-token' }).result).status).toBe(401);
    const client = await modernClient(server.url);
    try {
      const snapshot = JSON.parse(fs.readFileSync(path.join(REPO, 'mcp/test/__snapshots__/tools-list.json'), 'utf8')) as { name: string }[];
      const names = (await client.listTools()).tools.map((tool) => tool.name).sort();
      expect(names).toHaveLength(9);
      expect(names).toEqual(snapshot.map((tool) => tool.name).sort());
    } finally {
      await client.close();
    }
  }, 60_000);

  it('answers get_token with the same structuredContent as the stdio server', async () => {
    const server = await startHttp({ BLAZON_BIN: source, MCP_SERVER_TOKEN: TOKEN });
    const over = await modernClient(server.url);
    const { Client } = await import('@modelcontextprotocol/client');
    const { StdioClientTransport } = await import('@modelcontextprotocol/client/stdio');
    const stdio = new Client({ name: 'test', version: '0.0.0' });
    await stdio.connect(new StdioClientTransport({ command: process.execPath, args: [entry(), '--brand', brand], env: baseEnv({ BLAZON_BIN: source }), cwd: run }));
    try {
      const request = { name: 'get_token', arguments: { path: 'text.primary' } };
      const http = structured(await over.callTool(request));
      expect(http.token.path).toBe('text.primary');
      expect(http).toEqual(structured(await stdio.callTool(request)));
    } finally {
      await over.close();
      await stdio.close();
    }
  }, 60_000);

  it('never shows the token on standard error, in a response, or in a blazon child environment', async () => {
    const dump = path.join(tempDir('blazon-mcp-listener-env-'), 'env.txt');
    const server = await startHttp({ BLAZON_BIN: recordingBlazon(dump), MCP_SERVER_TOKEN: TOKEN, MCP_SERVER_TOKEN_PREVIOUS: PREVIOUS });
    const bodies: string[] = [];
    for (const init of [
      { token: null },
      { token: 'Acme-wrong-token' },
      { method: 'GET', path: '/healthz', token: null },
      { method: 'GET' },
      { headers: { host: 'evil.example' } },
      {},
      { body: callTool('get_token', { path: 'text.primary' }) },
    ]) {
      const response = await send(server.port, init).result;
      bodies.push(response.text);
    }
    expect(bodies.join('\n')).toContain('text.primary');
    expect(fs.readFileSync(dump, 'utf8')).toMatch(/^NO_COLOR=1$/m);
    expect(fs.readFileSync(dump, 'utf8')).not.toContain(TOKEN);
    expect(fs.readFileSync(dump, 'utf8')).not.toContain('MCP_SERVER_TOKEN');
    expect(fs.readFileSync(dump, 'utf8')).not.toContain(PREVIOUS);
    expect(bodies.join('\n')).not.toContain(TOKEN);
    expect(bodies.join('\n')).not.toContain(PREVIOUS);
    expect(server.stderr()).not.toContain(TOKEN);
    expect(server.stderr()).not.toContain(PREVIOUS);
    expect(server.stderr()).toMatch(/POST \/mcp 401 \d+ms/);
  }, 60_000);

  it('accepts the previous token over the real listener, and refuses a third', async () => {
    const server = await startHttp({ BLAZON_BIN: source, MCP_SERVER_TOKEN: TOKEN, MCP_SERVER_TOKEN_PREVIOUS: PREVIOUS });
    expect((await send(server.port, { token: PREVIOUS }).result).status).toBe(200);
    expect((await send(server.port, { token: TOKEN }).result).status).toBe(200);
    expect((await send(server.port, { token: 'Acme-third-token-789' }).result).status).toBe(401);
  }, 60_000);

  it('serves with --legacy reject', async () => {
    const server = await startHttp({ BLAZON_BIN: source, MCP_SERVER_TOKEN: TOKEN }, ['--legacy', 'reject']);
    expect((await send(server.port).result).status).toBe(200);
  }, 60_000);

  it('answers 403 for a Host that is not listed', async () => {
    const server = await startHttp({ BLAZON_BIN: source, MCP_SERVER_TOKEN: TOKEN });
    expect((await send(server.port, { headers: { host: 'evil.example' } }).result).status).toBe(403);
  }, 60_000);

  it('exits 0 on SIGTERM and leaves no blazon child', async () => {
    const held = heldBlazon(tempDir('blazon-mcp-listener-term-'));
    const server = await startHttp({ BLAZON_BIN: held.bin, MCP_SERVER_TOKEN: TOKEN });
    const pending = send(server.port, { body: callTool('get_token', { path: 'text.primary' }) });
    pending.result.catch(() => undefined);
    await vi.waitFor(() => expect(fs.readdirSync(held.started).length).toBe(1));
    const [pid] = pidsIn(held.started);
    server.child.kill('SIGTERM');
    expect(await server.exited).toBe(0);
    await vi.waitFor(() => expect(isGone(pid!)).toBe(true));
  }, 60_000);

  it('stops the blazon child of a client that disconnects mid-call', async () => {
    const held = heldBlazon(tempDir('blazon-mcp-listener-drop-'));
    const server = await startHttp({ BLAZON_BIN: held.bin, MCP_SERVER_TOKEN: TOKEN });
    const pending = send(server.port, { body: callTool('get_token', { path: 'text.primary' }) });
    pending.result.catch(() => undefined);
    await vi.waitFor(() => expect(fs.readdirSync(held.started).length).toBe(1));
    const [pid] = pidsIn(held.started);
    pending.request.destroy();
    await vi.waitFor(() => expect(isGone(pid!)).toBe(true));
  }, 60_000);

  it('reports the blazon version that --version prints', async () => {
    const printed = /^blazon-mcp (\S+) /.exec(execFileSync(process.execPath, [entry(), '--version'], { encoding: 'utf8', cwd: run }))![1];
    const server = await startHttp({ BLAZON_BIN: source, MCP_SERVER_TOKEN: TOKEN });
    const client = await modernClient(server.url);
    try {
      expect(client.getServerVersion()).toMatchObject({ name: 'blazon', version: printed });
    } finally {
      await client.close();
    }
  }, 60_000);
});

describe('blazon-mcp --http start-up refusals', () => {
  const refuses = async (args: string[], env: Record<string, string>, message: RegExp) => {
    const server = spawnServer(args, baseEnv({ BLAZON_BIN: source, ...env }));
    expect(await server.exited).toBe(2);
    expect(server.stderr()).toMatch(message);
    expect(server.stderr()).not.toContain(TOKEN);
  };

  it('refuses no token and no --no-auth', async () => {
    await refuses(['--http', '--port', '0'], {}, /^blazon-mcp: .*MCP_SERVER_TOKEN/m);
  }, 30_000);

  it('refuses --no-auth off loopback', async () => {
    await refuses(['--http', '--port', '0', '--host', '0.0.0.0', '--allowed-host', 'brand.acme.example', '--no-auth'], {}, /^blazon-mcp: .*loopback/m);
  }, 30_000);

  it('refuses --no-auth with --allowed-host or --allowed-origin', async () => {
    await refuses(['--http', '--port', '0', '--no-auth', '--allowed-host', 'brand.acme.example'], {}, /^blazon-mcp: .*allowed/m);
    await refuses(['--http', '--port', '0', '--no-auth', '--allowed-origin', 'tools.acme.example'], {}, /^blazon-mcp: .*allowed/m);
  }, 30_000);

  it('refuses a bind that is not loopback with no --allowed-host', async () => {
    await refuses(['--http', '--port', '0', '--host', '0.0.0.0'], { MCP_SERVER_TOKEN: TOKEN }, /^blazon-mcp: .*allowedHosts/m);
  }, 30_000);

  it('refuses a previous token with no current token, and one equal to it', async () => {
    await refuses(['--http', '--port', '0'], { MCP_SERVER_TOKEN_PREVIOUS: PREVIOUS }, /^blazon-mcp: .*previous/im);
    await refuses(['--http', '--port', '0', '--no-auth'], { MCP_SERVER_TOKEN_PREVIOUS: PREVIOUS }, /^blazon-mcp: .*previous/im);
    await refuses(['--http', '--port', '0'], { MCP_SERVER_TOKEN: TOKEN, MCP_SERVER_TOKEN_PREVIOUS: TOKEN }, /^blazon-mcp: .*previous/im);
  }, 30_000);

  it('refuses --legacy with another value, and without --http', async () => {
    await refuses(['--http', '--port', '0', '--legacy', 'x'], { MCP_SERVER_TOKEN: TOKEN }, /^blazon-mcp: --legacy needs stateless or reject\.$/m);
    await refuses(['--http', '--port', '0', '--legacy'], { MCP_SERVER_TOKEN: TOKEN }, /^blazon-mcp: --legacy needs/m);
    await refuses(['--legacy', 'reject'], { MCP_SERVER_TOKEN: TOKEN }, /^blazon-mcp: --legacy only applies with --http\.$/m);
  }, 30_000);

  it('refuses the HTTP flags without --http', async () => {
    await refuses(['--port', '8081'], { MCP_SERVER_TOKEN: TOKEN }, /^blazon-mcp: .*--http/m);
    await refuses(['--no-auth'], {}, /^blazon-mcp: .*--http/m);
  }, 30_000);

  it('refuses a port that is already in use', async () => {
    const occupied = net.createServer();
    await new Promise<void>((resolve) => occupied.listen(0, '127.0.0.1', resolve));
    try {
      const port = (occupied.address() as net.AddressInfo).port;
      await refuses(['--http', '--port', String(port)], { MCP_SERVER_TOKEN: TOKEN }, new RegExp(`^blazon-mcp: port ${port} is already in use$`, 'm'));
    } finally {
      await new Promise((resolve) => occupied.close(resolve));
    }
  }, 30_000);
});
