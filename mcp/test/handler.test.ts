// The in-process entry, `@iksnerd/blazon/mcp` (RFC 0009, section 5): a web framework route serves the brand MCP through `createBrandMcp`.
// The source is driven with web-standard Requests; the built mcp/dist/handler.js is imported from a folder with no node_modules.

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { tempDir } from '../../test/support/project.js';
import { fakeBlazon, installed } from './support.js';

const TOKEN = 'Acme-route-token-123';
const MODERN = '2026-07-28';
const HOST = 'brand.acme.example';
const envelope = {
  'io.modelcontextprotocol/protocolVersion': MODERN,
  'io.modelcontextprotocol/clientInfo': { name: 'test', version: '0.0.0' },
  'io.modelcontextprotocol/clientCapabilities': {},
};
const rpc = (method: string, params: Record<string, unknown> = {}) => JSON.stringify({ jsonrpc: '2.0', id: 1, method, params: { ...params, _meta: envelope } });

function request(options: { host?: string; token?: string | null; body?: string; path?: string } = {}): Request {
  const body = options.body ?? rpc('tools/list');
  const message = JSON.parse(body) as { method: string; params?: { name?: string } };
  const headers: Record<string, string> = {
    host: options.host ?? HOST,
    'content-type': 'application/json',
    accept: 'application/json, text/event-stream',
    'mcp-protocol-version': MODERN,
    'mcp-method': message.method,
  };
  if (message.params?.name) headers['mcp-name'] = message.params.name;
  if (options.token !== null) headers.authorization = `Bearer ${options.token ?? TOKEN}`;
  return new Request(`https://${HOST}${options.path ?? '/mcp'}`, { method: 'POST', headers, body });
}

type Brand = { fetch: (request: Request) => Promise<Response>; close: () => Promise<void> };
type Create = (options: Record<string, unknown>) => Brand;

/** Both the source and the built file must behave the same, so the cases run against each. */
function behaviour(label: string, load: () => Promise<Create>, ready: () => boolean) {
  describe.skipIf(!installed)(label, () => {
    const brand = tempDir('blazon-mcp-route-brand-');
    const open: Brand[] = [];
    const make = async (options: Record<string, unknown> = {}) => {
      const create = await load();
      const created = create({ brand, token: TOKEN, allowedHosts: [HOST], blazonBin: fakeBlazon("echo '{}'"), ...options });
      open.push(created);
      return created;
    };
    afterAll(async () => {
      await Promise.all(open.map((created) => created.close()));
    });

    it('refuses to be created without a token, with an empty one, or without a host name', async () => {
      const create = await load();
      expect(() => create({ brand, allowedHosts: [HOST] })).toThrow(/token/i);
      expect(() => create({ brand, token: '', allowedHosts: [HOST] })).toThrow(/token/i);
      expect(() => create({ brand, token: TOKEN })).toThrow(/allowedHosts/);
      expect(() => create({ brand, token: TOKEN, allowedHosts: [] })).toThrow(/allowedHosts/);
    });

    it('accepts the previous token as well as the current one', async () => {
      const route = await make({ previousToken: 'Acme-previous-token-456' });
      expect((await route.fetch(request())).status).toBe(200);
      expect((await route.fetch(request({ token: 'Acme-previous-token-456' }))).status).toBe(200);
      expect((await route.fetch(request({ token: 'Acme-third-token-789' }))).status).toBe(401);
    });

    it('refuses a previous token equal to the token', async () => {
      const create = await load();
      expect(() => create({ brand, token: TOKEN, previousToken: TOKEN, allowedHosts: [HOST] })).toThrow(/previous/i);
    });

    it('answers 401 without the token and 403 for a host that is not listed', async () => {
      const route = await make();
      expect((await route.fetch(request({ token: null }))).status).toBe(401);
      expect((await route.fetch(request({ token: 'wrong' }))).status).toBe(401);
      expect((await route.fetch(request({ host: 'evil.example' }))).status).toBe(403);
    });

    it('lists the nine tools for a request with the token', async () => {
      const route = await make();
      const response = await route.fetch(request());
      expect(response.status).toBe(200);
      const message = JSON.parse((await response.text()).replace(/^data: /m, '').trim()) as { result: { tools: { name: string }[] } };
      expect(message.result.tools.map((tool) => tool.name)).toContain('check_brand');
      expect(message.result.tools).toHaveLength(9);
    });

    it('serves /healthz to a listed host with no token, and nothing else under another path', async () => {
      const route = await make();
      const health = await route.fetch(new Request(`https://${HOST}/healthz`, { headers: { host: HOST } }));
      expect(health.status).toBe(200);
      expect(await health.json()).toEqual({ ok: true });
      expect((await route.fetch(request({ path: '/other' }))).status).toBe(404);
    });

    it('stops a blazon command in flight when it is closed', async () => {
      const dir = tempDir('blazon-mcp-route-hold-');
      const go = path.join(dir, 'go');
      const pidFile = path.join(dir, 'pid');
      const holding = fakeBlazon(`echo $$ > "${pidFile}"\nwhile [ ! -e "${go}" ]; do :; done\necho '{}'`);
      const route = await make({ blazonBin: holding });
      const pending = route.fetch(request({ body: rpc('tools/call', { name: 'get_token', arguments: { path: 'text.primary' } }) })).catch(() => undefined);
      await vi.waitFor(() => expect(fs.existsSync(pidFile)).toBe(true));
      const pid = Number(fs.readFileSync(pidFile, 'utf-8').trim());
      await route.close();
      await vi.waitFor(() => expect(() => process.kill(pid, 0)).toThrow());
      fs.writeFileSync(go, '');
      await pending;
    });
    void ready;
  });
}

behaviour(
  'createBrandMcp from the source',
  async () => (await import('../src/handler.js')).createBrandMcp as unknown as Create,
  () => true,
);

describe.skipIf(!installed)('the built mcp/dist/handler.js', () => {
  let run: string;
  beforeAll(async () => {
    const { buildMcp } = await import('../../scripts/build-mcp.mjs');
    const built = await buildMcp(tempDir('blazon-mcp-handler-build-'));
    run = tempDir('blazon-mcp-handler-run-');
    for (const name of ['handler.js', 'handler.d.ts']) fs.copyFileSync(path.join(path.dirname(built), name), path.join(run, name));
  }, 120_000);

  it('is imported from a folder with no node_modules and answers a request', async () => {
    const { createBrandMcp } = (await import(pathToFileURL(path.join(run, 'handler.js')).href)) as { createBrandMcp: Create };
    const route = createBrandMcp({ brand: tempDir('blazon-mcp-route-built-'), token: TOKEN, allowedHosts: [HOST], blazonBin: fakeBlazon("echo '{}'") });
    try {
      expect((await route.fetch(request())).status).toBe(200);
      expect((await route.fetch(request({ token: null }))).status).toBe(401);
    } finally {
      await route.close();
    }
  });

  it('declares the options and the return type', () => {
    const types = fs.readFileSync(path.join(run, 'handler.d.ts'), 'utf-8');
    for (const word of ['createBrandMcp', 'BrandMcpOptions', 'BrandMcp', 'allowedHosts', 'token', 'brand']) expect(types).toContain(word);
  });
});
