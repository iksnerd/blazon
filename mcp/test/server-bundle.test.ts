// The server run on a bundle folder (`mcp.bundleDir`) answers the handshake and a tool call, which is what a container does with it.

import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { acmeChecksProject } from '../../test/support/acme-checks.js';
import { runBuild } from '../../src/cli/commands/build.js';
import { blazonFromSource, connect, installed, jsonOf } from './support.js';

describe.skipIf(!installed)('blazon-mcp on a bundle', () => {
  let client: import('@modelcontextprotocol/client').Client;
  let project: string;
  let bundle: string;

  beforeAll(async () => {
    project = acmeChecksProject();
    const config = JSON.parse(fs.readFileSync(path.join(project, 'blazon.json'), 'utf-8'));
    delete config.plugins;
    config.mcp = { bundleDir: 'dist/mcp-bundle' };
    fs.writeFileSync(path.join(project, 'blazon.json'), JSON.stringify(config, null, 2));
    await runBuild(project, undefined, { plugins: false });
    bundle = path.join(project, 'dist/mcp-bundle');
    client = await connect({ bin: blazonFromSource(), brand: path.join(bundle, 'brand') });
  }, 120_000);
  afterAll(async () => {
    await client?.close();
  });

  it('lists the tools and answers a token query with what the sources hold', async () => {
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name)).toContain('list_tokens');
    const answer = jsonOf(await client.callTool({ name: 'list_tokens', arguments: {} }));
    expect(JSON.stringify(answer)).toContain('interactive.primary');
  }, 60_000);

  it('answers the brand check on the bundle as it does on the project', async () => {
    const onBundle = jsonOf(await client.callTool({ name: 'check_brand', arguments: {} }));
    const onProject = jsonOf(await (await connect({ bin: blazonFromSource(), brand: project })).callTool({ name: 'check_brand', arguments: {} }));
    expect(onBundle.passed).toBe(onProject.passed);
    expect(onBundle.errors ?? onBundle.summary).toEqual(onProject.errors ?? onProject.summary);
  }, 60_000);
});
