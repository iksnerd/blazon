import { describe, it, expect } from 'vitest';
import { spawnSync } from '../../support/spawn';
import fs from 'node:fs';
import path from 'node:path';
import { REPO } from '../../support/paths';
import { pluginEntry } from '../../../src/core/plugin-name.js';
import { decodeManifest } from '../../../src/plugins/wire/manifest.js';
import { BLAZON_CORE_PROFILE } from '../../../src/plugins/wire/profile.js';

// Every shipped plugin describes its finding codes in its manifest (RFC 0005 section 3.8), so `blazon explain` can print them.
// Read from the built program, and compared with the code literals in the plugin's source and with the manual's tables.

const names = fs
  .readdirSync(path.join(REPO, 'plugins'), { withFileTypes: true })
  .filter((item) => item.isDirectory())
  .map((item) => item.name)
  .sort();

const sources = (folder: string): string =>
  fs
    .readdirSync(folder, { withFileTypes: true })
    .filter((item) => item.name !== 'codes.ts')
    .map((item) => (item.isDirectory() ? sources(path.join(folder, item.name)) : fs.readFileSync(path.join(folder, item.name), 'utf-8')))
    .join('\n');

/** The ways a shipped plugin writes a code of its own. */
const WRITTEN = [/\b(?:finding|warn)\(\s*'([a-z0-9-]+)'\s*,/g, /findingFor\(\w+\)\(\s*'([a-z0-9-]+)'/g, /\$\{(?:NAME|name)\}\/([a-z0-9-]+)`/g];

const manual = fs.readFileSync(path.join(REPO, 'docs/manual/14-shipped-plugins.md'), 'utf-8');

function described(name: string): string[] {
  const ran = spawnSync(process.execPath, [path.join(REPO, 'plugins', name, pluginEntry(name)), '--blazon-manifest'], { encoding: 'utf-8' });
  const codes = decodeManifest(ran.stdout, BLAZON_CORE_PROFILE).findingCodes ?? [];
  // None was left out as malformed
  expect(codes).toHaveLength((JSON.parse(ran.stdout) as { finding_codes: unknown[] }).finding_codes.length);
  return codes.map((item) => item.code);
}

describe.each(names)('the finding codes of %s', (name) => {
  const source = sources(path.join(REPO, 'src/shipped', name.replace(/^blazon\./, '')));

  it('are all in its manifest', () => {
    const codes = described(name);
    const written = WRITTEN.flatMap((pattern) => [...source.matchAll(pattern)].map((match) => match[1]!));
    const documented = [...manual.matchAll(new RegExp(`^\\| \`${name.replace('.', '\\.')}/([a-z0-9-]+)\``, 'gm'))].map((match) => match[1]!);
    expect(written.length).toBeGreaterThan(0);
    expect([...written, ...documented].filter((code) => !codes.includes(code))).toEqual([]);
  });
});
