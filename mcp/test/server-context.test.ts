// The `context` argument of can_use, get_token, list_tokens and measure_contrast: any context of any resolver modifier.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { surfaceProject } from '../../test/support/surface-project.js';
import { blazonFromSource, connect, installed, structured, textOf } from './support.js';

describe.skipIf(!installed)('blazon-mcp context', () => {
  let client: import('@modelcontextprotocol/sdk/client/index.js').Client;

  beforeAll(async () => {
    client = await connect({ bin: blazonFromSource(), brand: surfaceProject() });
  });
  afterAll(async () => {
    await client?.close();
  });

  const call = (name: string, args: Record<string, unknown> = {}) => client.callTool({ name, arguments: args });

  it('can_use judges in the context and names it', async () => {
    expect(structured(await call('can_use', { fg: 'color.ink', bg: 'color.paper' })).allowed).toBe(true);
    const landing = structured(await call('can_use', { fg: 'color.ink', bg: 'color.paper', context: 'surface=landing' }));
    expect(landing).toMatchObject({ allowed: false, context: 'surface=landing' });
  });

  it('get_token, list_tokens and measure_contrast take it, and list_tokens names every context', async () => {
    const token = structured(await call('get_token', { path: 'color.paper', context: 'surface=landing' }));
    expect(token.token).toMatchObject({ value: '#1a1a1a', defaultValue: '#ffffff', context: 'surface=landing' });
    const list = structured(await call('list_tokens', { group: 'color', context: 'surface=landing' }));
    expect(list).toMatchObject({ context: 'surface=landing', contexts: ['theme=light', 'theme=dark', 'surface=app', 'surface=landing'] });
    const measured = structured(await call('measure_contrast', { fg: 'color.ink', bg: 'color.paper', context: 'surface=landing' }));
    expect(measured.context).toBe('surface=landing');
  });

  it('refuses both theme and context, an unknown context and a malformed value', async () => {
    const both = await call('can_use', { fg: 'color.ink', bg: 'color.paper', theme: 'dark', context: 'surface=landing' });
    expect(both.isError).toBe(true);
    expect(textOf(both)).toMatch(/--theme and --context/);
    const unknown = await call('list_tokens', { context: 'surface=kiosk' });
    expect(unknown.isError).toBe(true);
    expect(textOf(unknown)).toContain('"surface=app", "surface=landing"');
    const malformed = await call('list_tokens', { context: 'landing' }).catch(() => ({ isError: true }));
    expect(malformed.isError).toBe(true);
  });
});
