// The server's size cap on resources, set by the caller of createServer. Stdio sets none.

import { describe, expect, it } from 'vitest';
import { tempDir } from '../../test/support/project.js';
import { fakeBlazon, installed, loadServer } from './support.js';

const PADDING = 5000;

async function clientWith(options?: { resourceLimit?: number }) {
  const { Client, InMemoryTransport } = await import('@modelcontextprotocol/client');
  const bin = fakeBlazon(`printf '{"kind":"brand","pad":"%s"}' "$(head -c ${PADDING} /dev/zero | tr '\\0' a)"`);
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  const createServer = await loadServer();
  await createServer({ bin, brand: tempDir('blazon-mcp-brand-'), cacheMs: 0 }, undefined, options).connect(serverSide);
  const client = new Client({ name: 'test', version: '0.0.0' });
  await client.connect(clientSide);
  return client;
}

const textsOf = (result: { contents: unknown[] }) => (result.contents as { text: string; mimeType: string }[]).map((entry) => entry.text);

describe.skipIf(!installed)('resourceLimit', () => {
  it.each(['blazon://brand', 'blazon://rules'])('cuts %s to the limit and says how to narrow', async (uri) => {
    const client = await clientWith({ resourceLimit: 1000 });
    const text = textsOf(await client.readResource({ uri }))[0]!;
    expect(text).toMatch(/^\{"kind":"brand","pad":"a+/);
    expect(text).toContain('Truncated');
    expect(text).toContain('limit is 1000');
    expect(text).toContain('get_rules');
    expect(text.length).toBeLessThan(1000 + 400);
    await client.close();
  });

  it.each(['blazon://brand', 'blazon://rules'])('leaves %s whole when no limit is set', async (uri) => {
    const client = await clientWith();
    const [text] = textsOf(await client.readResource({ uri }));
    expect(JSON.parse(text!).pad).toHaveLength(PADDING);
    await client.close();
  });

  it('leaves a resource that fits whole', async () => {
    const client = await clientWith({ resourceLimit: 100_000 });
    const [text] = textsOf(await client.readResource({ uri: 'blazon://rules' }));
    expect(JSON.parse(text!).pad).toHaveLength(PADDING);
    await client.close();
  });
});
