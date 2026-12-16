// The guarded `fetch` of RFC 0009 (sections 2 to 4): the SDK's handler with the Host, Origin and token checks, the body cap and the open-request
// bound around it. Each test drives the guard in process with web-standard Requests: no port, no socket.

import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { tempDir } from '../../test/support/project.js';
import { fakeBlazon, installed, loadServer } from './support.js';

const TOKEN = 'Acme-secret-token-123';
const PREVIOUS = 'Acme-previous-token-456';
const MODERN = '2026-07-28';
const LEGACY = '2025-11-25';
const HOST = 'localhost:8081';

type Guarded = { fetch: (request: Request) => Promise<Response>; close: () => Promise<void> };
type Options = Record<string, unknown>;

const envelope = {
  'io.modelcontextprotocol/protocolVersion': MODERN,
  'io.modelcontextprotocol/clientInfo': { name: 'test', version: '0.0.0' },
  'io.modelcontextprotocol/clientCapabilities': {},
};
const rpc = (method: string, params: Record<string, unknown> = {}) => JSON.stringify({ jsonrpc: '2.0', id: 1, method, params: { ...params, _meta: envelope } });
const listTools = rpc('tools/list');
const callTool = (name: string, args: Record<string, unknown> = {}) => rpc('tools/call', { name, arguments: args });

function request(init: { method?: string; path?: string; headers?: Record<string, string>; token?: string | null; body?: BodyInit | null } = {}): Request {
  const headers: Record<string, string> = {
    host: HOST,
    'content-type': 'application/json',
    accept: 'application/json, text/event-stream',
    'mcp-protocol-version': MODERN,
    ...init.headers,
  };
  if (init.token !== null) headers.authorization = `Bearer ${init.token ?? TOKEN}`;
  const method = init.method ?? 'POST';
  const body = method === 'POST' ? (init.body === undefined ? listTools : init.body) : null;
  // Revision 2026-07-28 mirrors the method and the tool name into headers, and the SDK refuses a request where they disagree with the body.
  if (typeof body === 'string' && body.startsWith('{"jsonrpc"')) {
    const message = JSON.parse(body) as { method: string; params?: { name?: string } };
    headers['mcp-method'] = message.method;
    if (message.params?.name) headers['mcp-name'] = message.params.name;
  }
  return new Request(`http://localhost:8081${init.path ?? '/mcp'}`, { method, headers, body, ...(body && typeof body !== 'string' ? { duplex: 'half' } : {}) });
}

describe.skipIf(!installed)('the guarded handler', () => {
  const open: Guarded[] = [];
  const logs: string[] = [];
  const bin = installed ? fakeBlazon("echo '{}'") : '';

  async function guard(options: Options = {}): Promise<Guarded> {
    const { createGuardedHandler } = await import('../src/http/guard.js');
    const createServer = await loadServer();
    const guarded = createGuardedHandler({
      createServer: () => createServer({ bin: (options.bin as string | undefined) ?? bin, brand: process.cwd() }),
      token: TOKEN,
      loopback: true,
      log: (line: string) => logs.push(line),
      ...options,
    }) as Guarded;
    open.push(guarded);
    return guarded;
  }
  const build = async (options: Options) =>
    (await import('../src/http/guard.js')).createGuardedHandler({ createServer: (await loadServer()) as never, loopback: true, ...options });

  afterEach(async () => {
    logs.length = 0;
    await Promise.all(open.splice(0).map((g) => g.close()));
  });

  describe('routing', () => {
    it('answers GET /healthz with {"ok":true} and no version, with no token', async () => {
      const guarded = await guard();
      const response = await guarded.fetch(request({ method: 'GET', path: '/healthz', token: null }));
      expect(response.status).toBe(200);
      const text = await response.text();
      expect(JSON.parse(text)).toEqual({ ok: true });
      expect(text).not.toMatch(/version|\d+\.\d+\.\d+/);
    });

    it('still checks the Host on /healthz', async () => {
      const guarded = await guard();
      const response = await guarded.fetch(request({ method: 'GET', path: '/healthz', token: null, headers: { host: 'evil.example' } }));
      expect(response.status).toBe(403);
    });

    it.each(['GET', 'OPTIONS', 'DELETE', 'PUT'])('answers %s on /mcp with 405 and Allow: POST', async (method) => {
      const guarded = await guard();
      const response = await guarded.fetch(request({ method }));
      expect(response.status).toBe(405);
      expect(response.headers.get('allow')).toBe('POST');
    });

    it('answers any other path with 404', async () => {
      const guarded = await guard();
      for (const p of ['/', '/mcp/extra', '/admin']) expect((await guarded.fetch(request({ path: p }))).status, p).toBe(404);
    });
  });

  describe('the token', () => {
    it('lists tools with the right token', async () => {
      const guarded = await guard();
      const response = await guarded.fetch(request());
      expect(response.status).toBe(200);
      const body = (await response.json()) as { result: { tools: { name: string }[] } };
      expect(body.result.tools).toHaveLength(9);
    });

    it('answers 401 with a Bearer challenge for no token and for a wrong token', async () => {
      const guarded = await guard();
      for (const token of [null, 'Acme-wrong-token']) {
        const response = await guarded.fetch(request({ token }));
        expect(response.status, String(token)).toBe(401);
        expect(response.headers.get('www-authenticate')).toMatch(/^Bearer/);
      }
    });

    it('accepts the current token and the previous token, and refuses a third', async () => {
      const guarded = await guard({ previousToken: PREVIOUS });
      expect((await guarded.fetch(request({ token: TOKEN }))).status).toBe(200);
      expect((await guarded.fetch(request({ token: PREVIOUS }))).status).toBe(200);
      expect((await guarded.fetch(request({ token: 'Acme-third-token-789' }))).status).toBe(401);
      expect((await guarded.fetch(request({ token: `${PREVIOUS}x` }))).status).toBe(401);
    });

    it('refuses the previous token when none is configured', async () => {
      const guarded = await guard();
      expect((await guarded.fetch(request({ token: PREVIOUS }))).status).toBe(401);
    });

    it('never puts either token in a 401 body, a challenge or a log line', async () => {
      const guarded = await guard({ previousToken: PREVIOUS });
      const seen: string[] = [];
      for (const token of [null, 'Acme-third-token-789']) {
        const response = await guarded.fetch(request({ token }));
        expect(response.status).toBe(401);
        seen.push(await response.text(), ...[...response.headers.values()]);
      }
      const everything = [...seen, ...logs].join('\n');
      expect(logs.length).toBeGreaterThan(0);
      expect(everything).not.toContain(TOKEN);
      expect(everything).not.toContain(PREVIOUS);
    });

    it('answers 401 for a token that differs only in length or in the last character', async () => {
      const guarded = await guard();
      for (const token of [TOKEN.slice(0, -1), `${TOKEN}x`, `${TOKEN.slice(0, -1)}4`, '']) {
        expect((await guarded.fetch(request({ token }))).status, token).toBe(401);
      }
    });

    it('does not read the token from the URL or the body', async () => {
      const guarded = await guard();
      const viaUrl = new Request(`http://localhost:8081/mcp?token=${TOKEN}`, { method: 'POST', headers: { host: HOST, 'content-type': 'application/json' }, body: listTools });
      expect((await guarded.fetch(viaUrl)).status).toBe(401);
      expect((await guarded.fetch(request({ token: null, body: JSON.stringify({ token: TOKEN }) }))).status).toBe(401);
    });

    it('never puts the token in a response body, a challenge or a log line', async () => {
      const guarded = await guard();
      const seen: string[] = [];
      const record = async (response: Response) => {
        seen.push(await response.text(), ...[...response.headers.values()]);
      };
      await record(await guarded.fetch(request({ token: null })));
      await record(await guarded.fetch(request({ token: 'Acme-wrong-token' })));
      await record(await guarded.fetch(request({ token: `${TOKEN}x` })));
      await record(await guarded.fetch(request({ method: 'GET' })));
      await record(await guarded.fetch(request({ method: 'GET', path: '/healthz', token: null })));
      await record(await guarded.fetch(request({ headers: { host: 'evil.example' } })));
      await record(await guarded.fetch(request()));
      await record(await guarded.fetch(request({ body: callTool('get_token', { path: 'text.primary' }) })));
      const everything = [...seen, ...logs].join('\n');
      expect(logs.length).toBeGreaterThan(0);
      expect(everything).not.toContain(TOKEN);
      expect(everything).not.toContain('secret-token');
    });

    it('recomputes expiresAt on every request, so a second call is not refused as expired', async () => {
      const guarded = await guard();
      vi.useFakeTimers({ toFake: ['Date'] });
      try {
        vi.setSystemTime(new Date('2026-12-16T10:00:00Z'));
        expect((await guarded.fetch(request())).status).toBe(200);
        vi.setSystemTime(new Date('2026-12-16T10:30:00Z'));
        expect((await guarded.fetch(request())).status).toBe(200);
      } finally {
        vi.useRealTimers();
      }
    });
  });

  describe('Host and Origin', () => {
    it('answers 403 for a Host that is not a loopback name', async () => {
      const guarded = await guard();
      expect((await guarded.fetch(request({ headers: { host: 'evil.example' } }))).status).toBe(403);
    });

    it('answers 403 for a bad Host before it looks at the token', async () => {
      const guarded = await guard();
      expect((await guarded.fetch(request({ token: null, headers: { host: 'evil.example' } }))).status).toBe(403);
    });

    it('answers 403 for a bad Origin, and before it looks at the token', async () => {
      const guarded = await guard();
      expect((await guarded.fetch(request({ headers: { origin: 'https://evil.example' } }))).status).toBe(403);
      expect((await guarded.fetch(request({ token: null, headers: { origin: 'https://evil.example' } }))).status).toBe(403);
    });

    it('accepts a loopback Origin and no Origin on a loopback bind', async () => {
      const guarded = await guard();
      expect((await guarded.fetch(request({ headers: { origin: 'http://localhost:3000' } }))).status).toBe(200);
      expect((await guarded.fetch(request())).status).toBe(200);
    });

    it('refuses a Host the proxy rewrote to the upstream name when allowedHosts names only the public name', async () => {
      const guarded = await guard({ allowedHosts: ['brand.acme.example'] });
      expect((await guarded.fetch(request({ headers: { host: 'brand-mcp.internal:8081' } }))).status).toBe(403);
      expect((await guarded.fetch(request({ headers: { host: HOST } }))).status).toBe(403);
    });

    it('accepts the public name allowedHosts lists, on a loopback bind', async () => {
      const guarded = await guard({ allowedHosts: ['brand.acme.example'] });
      expect((await guarded.fetch(request({ headers: { host: 'brand.acme.example' } }))).status).toBe(200);
    });

    it('uses exactly the origins allowedOrigins lists', async () => {
      const guarded = await guard({ allowedHosts: ['brand.acme.example'], allowedOrigins: ['tools.acme.example'] });
      const host = { host: 'brand.acme.example' };
      expect((await guarded.fetch(request({ headers: { ...host, origin: 'https://tools.acme.example' } }))).status).toBe(200);
      expect((await guarded.fetch(request({ headers: { ...host, origin: 'http://localhost:3000' } }))).status).toBe(403);
    });
  });

  describe('start-up rules', () => {
    it('refuses no token and no noAuth', async () => {
      await expect(build({ token: undefined })).rejects.toThrow(/MCP_SERVER_TOKEN|token/);
      await expect(build({ token: '' })).rejects.toThrow(/token/);
    });

    it('names the command line flags as well as the options in its start-up errors', async () => {
      await expect(build({ token: undefined })).rejects.toThrow(/--no-auth/);
      await expect(build({ loopback: false, token: 'Acme-token-123' })).rejects.toThrow(/--allowed-host/);
      await expect(build({ noAuth: true, loopback: false, allowedHosts: ['brand.acme.example'] })).rejects.toThrow(/--no-auth/);
    });

    it('refuses a previous token with no current token', async () => {
      await expect(build({ token: undefined, previousToken: PREVIOUS })).rejects.toThrow(/previous/i);
      await expect(build({ token: undefined, noAuth: true, previousToken: PREVIOUS })).rejects.toThrow(/previous/i);
    });

    it('refuses a previous token equal to the current one', async () => {
      await expect(build({ token: TOKEN, previousToken: TOKEN })).rejects.toThrow(/previous.*(differ|same|equal)/i);
    });

    it('refuses noAuth on a bind that is not loopback', async () => {
      await expect(build({ noAuth: true, loopback: false, allowedHosts: ['brand.acme.example'] })).rejects.toThrow(/loopback/);
    });

    it('refuses noAuth together with allowedHosts or allowedOrigins', async () => {
      await expect(build({ noAuth: true, allowedHosts: ['brand.acme.example'] })).rejects.toThrow(/allowed/);
      await expect(build({ noAuth: true, allowedOrigins: ['tools.acme.example'] })).rejects.toThrow(/allowed/);
    });

    it('refuses a bind that is not loopback with no allowedHosts', async () => {
      await expect(build({ token: TOKEN, loopback: false })).rejects.toThrow(/allowedHosts|allowed host/);
      await expect(build({ token: TOKEN, loopback: false, allowedHosts: [] })).rejects.toThrow(/allowedHosts|allowed host/);
    });

    it('serves with noAuth on loopback and no lists, and needs no Authorization header', async () => {
      const guarded = await guard({ token: undefined, noAuth: true });
      const response = await guarded.fetch(request({ token: null }));
      expect(response.status).toBe(200);
    });
  });

  describe('legacy clients', () => {
    // A client of revision 2025-11-25 opens with `initialize` and sends no per-request envelope.
    const legacyInitialize = JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: LEGACY, capabilities: {}, clientInfo: { name: 'test', version: '0.0.0' } },
    });
    const legacyRequest = () => request({ body: legacyInitialize, headers: { 'mcp-protocol-version': LEGACY } });

    it('serves a client from before 2026-07-28 by default', async () => {
      const guarded = await guard();
      const response = await guarded.fetch(legacyRequest());
      expect(response.status).toBe(200);
      expect(await response.text()).toContain('"serverInfo"');
    });

    it('serves it with legacy stateless', async () => {
      const guarded = await guard({ legacy: 'stateless' });
      expect((await guarded.fetch(legacyRequest())).status).toBe(200);
    });

    it('answers it with an error and no server info with legacy reject, and still serves a current client', async () => {
      const guarded = await guard({ legacy: 'reject' });
      const response = await guarded.fetch(legacyRequest());
      expect(response.status).toBeGreaterThanOrEqual(400);
      const text = await response.text();
      expect(text).not.toContain('"serverInfo"');
      expect(text).toContain('2026-07-28');
      expect((await guarded.fetch(request())).status).toBe(200);
    });
  });

  describe('the body cap', () => {
    it('answers 413 for a Content-Length over the cap, without reading the body', async () => {
      const guarded = await guard({ maxBodyBytes: 100 });
      let pulled = 0;
      const body = new ReadableStream<Uint8Array>({
        pull(controller) {
          pulled += 1;
          controller.enqueue(new Uint8Array(50));
        },
      });
      const response = await guarded.fetch(request({ headers: { 'content-length': '5000' }, body }));
      expect(response.status).toBe(413);
      expect(pulled).toBeLessThanOrEqual(1);
    });

    it('answers 413 for a streamed body over the cap, and stops reading it', async () => {
      const guarded = await guard({ maxBodyBytes: 100 });
      let pulled = 0;
      const body = new ReadableStream<Uint8Array>({
        pull(controller) {
          pulled += 1;
          if (pulled > 1000) controller.close();
          else controller.enqueue(new Uint8Array(60));
        },
      });
      const response = await guarded.fetch(request({ body }));
      expect(response.status).toBe(413);
      expect(pulled).toBeLessThan(10);
    });

    it('accepts a body at the cap', async () => {
      const guarded = await guard({ maxBodyBytes: Buffer.byteLength(listTools) });
      expect((await guarded.fetch(request())).status).toBe(200);
    });

    it('checks the token before the cap', async () => {
      const guarded = await guard({ maxBodyBytes: 100 });
      expect((await guarded.fetch(request({ token: null, headers: { 'content-length': '5000' } }))).status).toBe(401);
    });
  });

  describe('the open-request bound', () => {
    it('answers 503 above maxOpenStreams while requests are in flight, and the requests in flight finish', async () => {
      const dir = tempDir('blazon-mcp-guard-hold-');
      const go = path.join(dir, 'go');
      const started = path.join(dir, 'started');
      fs.mkdirSync(started);
      const holding = fakeBlazon(`touch "${started}/$$"\nwhile [ ! -e "${go}" ]; do :; done\necho '{}'`);
      const guarded = await guard({ bin: holding, maxOpenStreams: 2 });
      const slow = (name: string) => guarded.fetch(request({ body: callTool('get_token', { path: name }) }));
      const first = slow('text.primary');
      const second = slow('surface.background');
      await vi.waitFor(() => expect(fs.readdirSync(started).length).toBeGreaterThanOrEqual(2));

      const refused = await guarded.fetch(request({ body: callTool('get_token', { path: 'text.secondary' }) }));
      expect(refused.status).toBe(503);

      fs.writeFileSync(go, '');
      expect((await first).status).toBe(200);
      expect((await second).status).toBe(200);
      expect((await guarded.fetch(request())).status).toBe(200);
    });

    it('counts a request whose body is still arriving', async () => {
      const guarded = await guard({ maxOpenStreams: 1 });
      let controller!: ReadableStreamDefaultController<Uint8Array>;
      const stalled = new ReadableStream<Uint8Array>({
        start(c) {
          controller = c;
        },
      });
      const first = guarded.fetch(request({ body: stalled }));
      await vi.waitFor(async () => expect((await guarded.fetch(request())).status).toBe(503));
      controller.close();
      await first;
      expect((await guarded.fetch(request())).status).toBe(200);
    });
  });

  describe('cancellation', () => {
    it('stops the blazon child when the request signal aborts', async () => {
      const dir = tempDir('blazon-mcp-guard-abort-');
      const started = path.join(dir, 'started');
      fs.mkdirSync(started);
      const holding = fakeBlazon(`touch "${started}/$$"\nwhile true; do :; done`);
      const guarded = await guard({ bin: holding });
      const controller = new AbortController();
      const pending = guarded.fetch(new Request(request({ body: callTool('get_token', { path: 'text.primary' }) }), { signal: controller.signal }));
      pending.catch(() => undefined);
      await vi.waitFor(() => expect(fs.readdirSync(started)).toHaveLength(1));
      const pid = Number(fs.readdirSync(started)[0]);
      controller.abort();
      await vi.waitFor(() => expect(() => process.kill(pid, 0)).toThrow());
      await pending;
    });
  });

  describe('the log', () => {
    it('writes one line per request with method, path, status and duration', async () => {
      const guarded = await guard();
      await guarded.fetch(request());
      await guarded.fetch(request({ token: null }));
      expect(logs).toHaveLength(2);
      expect(logs[0]).toMatch(/POST \/mcp 200 \d+ms/);
      expect(logs[1]).toMatch(/POST \/mcp 401 \d+ms/);
    });

    it('names the tool of a tools/call, cleaned and cut to 64 characters, and never the arguments', async () => {
      const guarded = await guard();
      await guarded.fetch(request({ body: callTool('get_token', { path: 'Acme-private-argument' }) }));
      await guarded.fetch(request({ body: callTool(`x\u0007\u001b[31m${'y'.repeat(100)}`) }));
      expect(logs[0]).toContain('get_token');
      expect(logs[0]).not.toContain('Acme-private-argument');
      // eslint-disable-next-line no-control-regex
      expect(logs[1]).not.toMatch(/[\u0000-\u001f\u007f]/);
      expect(logs[1]).toContain('y'.repeat(30));
      expect(logs[1]).not.toContain('y'.repeat(64));
    });

    it('does not name a tool for tools/list', async () => {
      const guarded = await guard();
      await guarded.fetch(request());
      expect(logs[0]).toMatch(/^POST \/mcp 200 \d+ms$/);
    });
  });

  it('close() resolves', async () => {
    const guarded = await guard();
    await expect(guarded.close()).resolves.toBeUndefined();
  });
});
