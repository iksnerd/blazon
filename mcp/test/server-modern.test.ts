// A client that speaks MCP revision 2026-07-28 against the server. The SDK's in-memory pair serves 2025-era clients only, so these tests serve the
// same `createServer` through `createMcpHandler` and reach it with the SDK's Streamable HTTP client, whose fetch is the handler: no port, no socket.
// The other server-*.test.ts files cover the 2025-era path; here each answer is compared with what that path gives.

import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type Content, installed, startShared, structured, textOf, loadServer } from './support.js';

const MODERN = '2026-07-28';
const ENDPOINT = 'http://test.local/mcp';

describe.skipIf(!installed)('blazon-mcp on protocol revision 2026-07-28', () => {
  let modern: import('@modelcontextprotocol/client').Client;
  let legacy: import('@modelcontextprotocol/client').Client;
  let handler: { fetch: (request: Request) => Promise<Response>; close: () => Promise<void> };
  let handlerFetch: (url: string | URL, init?: RequestInit) => Promise<Response>;

  beforeAll(async () => {
    const { Client, StreamableHTTPClientTransport } = await import('@modelcontextprotocol/client');
    const { createMcpHandler } = await import('@modelcontextprotocol/server');
    const shared = await startShared();
    legacy = shared.client;
    const createServer = await loadServer();
    handler = createMcpHandler(() => createServer({ bin: shared.bin, brand: shared.brand }));
    handlerFetch = (url, init) => handler.fetch(new Request(url, init));
    modern = new Client({ name: 'test', version: '0.0.0' }, { versionNegotiation: { mode: { pin: MODERN } } });
    await modern.connect(new StreamableHTTPClientTransport(new URL(ENDPOINT), { fetch: handlerFetch }));
  });
  afterAll(async () => {
    await modern?.close();
    await legacy?.close();
    await handler?.close();
  });

  /** A raw JSON-RPC POST, for the requests the Client refuses to build. */
  const post = (version: string, body: Record<string, unknown>) =>
    handlerFetch(ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'mcp-protocol-version': version },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, ...body }),
    });
  const envelope = (version: string) => ({
    'io.modelcontextprotocol/protocolVersion': version,
    'io.modelcontextprotocol/clientInfo': { name: 'test', version: '0.0.0' },
    'io.modelcontextprotocol/clientCapabilities': {},
  });

  it('negotiates the modern era with no initialize handshake', () => {
    expect(modern.getProtocolEra()).toBe('modern');
    expect(legacy.getProtocolEra()).toBe('legacy');
  });

  it('answers server/discover with revision 2026-07-28 among the supported ones and the server name blazon', async () => {
    const discovered = await modern.discover();
    expect(discovered.supportedVersions).toContain(MODERN);
    expect(discovered._meta?.['io.modelcontextprotocol/serverInfo']).toMatchObject({ name: 'blazon' });
  });

  it('lists the same nine tools and input schemas as the committed snapshot', async () => {
    const snapshot = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '__snapshots__/tools-list.json'), 'utf8')) as {
      name: string;
      inputSchema: unknown;
    }[];
    const { tools } = await modern.listTools();
    expect(tools).toHaveLength(9);
    expect(tools.map((t) => t.name).sort()).toEqual(snapshot.map((t) => t.name).sort());
    const schemas = (list: { name: string; inputSchema: unknown }[]) => Object.fromEntries(list.map((t) => [t.name, JSON.parse(JSON.stringify(t.inputSchema))]));
    expect(schemas(tools)).toEqual(schemas(snapshot));
  });

  it('answers get_token and can_use with the same structured content as the 2025-era client', async () => {
    const getToken = { name: 'get_token', arguments: { path: 'text.primary' } };
    const canUse = { name: 'can_use', arguments: { fg: 'text.primary', bg: 'surface.background' } };
    for (const request of [getToken, canUse]) {
      const modernResult = await modern.callTool(request);
      const legacyResult = await legacy.callTool(request);
      expect(modernResult.isError, request.name).toBeFalsy();
      expect(structured(modernResult), request.name).toEqual(structured(legacyResult));
    }
    expect(structured(await modern.callTool(getToken)).token.path).toBe('text.primary');
    expect(typeof structured(await modern.callTool(canUse)).allowed).toBe('boolean');
  });

  it("returns blazon's message as a tool error for an unknown token path, as the 2025-era client gets it", async () => {
    const request = { name: 'get_token', arguments: { path: 'no.such.token' } };
    const modernResult = await modern.callTool(request);
    const legacyResult = await legacy.callTool(request);
    expect(modernResult.isError).toBe(true);
    expect(textOf(modernResult)).toBe(textOf(legacyResult));
    expect(textOf(modernResult)).toMatch(/no\.such\.token/);
    expect((modernResult as { content: Content }).content[0]!.type).toBe('text');
  });

  it('refuses a request for a revision the server does not support, and lists the supported ones', async () => {
    const response = await post('2099-01-01', { method: 'tools/list', params: { _meta: envelope('2099-01-01') } });
    expect(response.status).toBe(400);
    const body = (await response.json()) as { error: { code: number; message: string; data: { supported: string[]; requested: string } } };
    expect(body.error.message).toMatch(/Unsupported protocol version: 2099-01-01/);
    expect(body.error.data.requested).toBe('2099-01-01');
    expect(body.error.data.supported).toContain(MODERN);
  });

  it('reads the blazon://brand resource', async () => {
    const { resources } = await modern.listResources();
    expect(resources.map((r) => r.uri)).toContain('blazon://brand');
    const read = await modern.readResource({ uri: 'blazon://brand' });
    const document = JSON.parse((read.contents[0] as { text: string }).text);
    expect(Object.keys(document).length).toBeGreaterThan(3);
    const legacyRead = await legacy.readResource({ uri: 'blazon://brand' });
    expect(document).toEqual(JSON.parse((legacyRead.contents[0] as { text: string }).text));
  });
});
