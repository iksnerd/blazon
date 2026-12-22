import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, install, script } from '../support/fixtures';
import { runExplain } from '../../../src/cli/commands/explain';

// `blazon explain <plugin>/<code>`, from the manifest of a plugin the project lists or that ships with blazon.

const manifest = { v: 2, roles: ['check'], finding_codes: [{ code: 'heading-font', summary: 'A heading is not set in the Acme font', fix: 'Set type.heading to Acme Sans' }] };

async function explain(cwd: string, code: string, options: { json?: boolean } = {}): Promise<{ status: number; out: string }> {
  let out = '';
  vi.stubEnv('NO_COLOR', '1');
  vi.spyOn(console, 'log').mockImplementation((...parts: unknown[]) => void (out += `${parts.join(' ')}\n`));
  vi.spyOn(process.stdout, 'write').mockImplementation((chunk: string | Uint8Array) => ((out += String(chunk)), true));
  vi.spyOn(process, 'cwd').mockReturnValue(cwd);
  try {
    return { status: await runExplain(code, options), out };
  } finally {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  }
}

afterEach(cleanup);

describe('explain of a plugin finding code', () => {
  it('prints the summary and the fix a plugin of the project states in its manifest', async () => {
    const { cwd } = project({ 'acme.a': script(manifest, 'exit 0') });
    const ran = await explain(cwd, 'acme.a/heading-font');
    expect(ran.status).toBe(0);
    expect(ran.out).toContain('a finding of the plugin acme.a');
    expect(ran.out).toContain('A heading is not set in the Acme font');
    expect(ran.out).toContain('Set type.heading to Acme Sans');
    const json = await explain(cwd, 'acme.a/heading-font', { json: true });
    expect(JSON.parse(json.out)).toEqual({ command: 'explain', passed: true, code: 'acme.a/heading-font', plugin: 'acme.a', summary: 'A heading is not set in the Acme font', fix: 'Set type.heading to Acme Sans' });
  });

  it('says so when the manifest does not describe the code', async () => {
    const { cwd } = project({ 'acme.a': script({ v: 2, roles: ['check'] }, 'exit 0') });
    const ran = await explain(cwd, 'acme.a/heading-font');
    expect(ran.status).toBe(0);
    expect(ran.out).toContain('a finding of the plugin acme.a, which does not describe this code');
  });

  it('says why when the manifest cannot be read', async () => {
    const { cwd } = project({ 'acme.a': '#!/bin/sh\nexit 3\n' });
    const ran = await explain(cwd, 'acme.a/heading-font');
    expect(ran.status).toBe(0);
    expect(ran.out).toContain('could not read its manifest');
  });

  it('starts no plugin that the config does not list, and refuses the code', async () => {
    const { cwd } = project({ 'acme.a': script(manifest, 'exit 0') }, { plugins: [] });
    await expect(explain(cwd, 'acme.a/heading-font')).rejects.toMatchObject({ code: 'unknown-finding-code' });
  });

  it('explains a shipped plugin code from the manifest blazon ships, outside a project too', async () => {
    const { cwd } = project({});
    const ran = await explain(cwd, 'blazon.tailwind/variable-duplicate', { json: true });
    expect(JSON.parse(ran.out)).toMatchObject({ plugin: 'blazon.tailwind', summary: expect.any(String), fix: expect.any(String), manual: 'docs/manual/14-shipped-plugins.md#blazontailwind' });
  });
});

/** A project with these unpinned plugins and tokens, as `loadProject` needs. */
function project(scripts: Record<string, string>, override: { plugins?: [] } = {}) {
  const made = install(Object.fromEntries(Object.entries(scripts).map(([name, body]) => [name, { script: body }])));
  fs.mkdirSync(path.join(made.cwd, 'tokens'));
  const plugins = override.plugins ?? Object.keys(scripts).map((name) => ({ name }));
  fs.writeFileSync(path.join(made.cwd, 'blazon.json'), JSON.stringify({ plugins }));
  return made;
}
