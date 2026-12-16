import { describe, it, expect, beforeEach } from 'vitest';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { acmeChecksProject } from '../support/acme-checks';
import { BLAZON_VERSION } from '../../src/core/version.js';
import { resolveConfig } from '../../src/core/config/validate.js';
import { outputDirProblems } from '../../src/core/outputs.js';
import { loadConfig } from '../../src/core/config/index.js';
import { mcpBundleFiles } from '../../src/builder/mcp-bundle.js';
import { buildSite } from '../../src/builder/site-builder.js';
import { runBuild } from '../../src/cli/commands/build.js';

// `mcp.bundleDir` and `mcp.url` (RFC 0009): the bundle of sources next to the site, and the discovery file in it.

const BUNDLE = 'dist/mcp-bundle';

let project: string;
const at = (...parts: string[]) => path.join(project, ...parts);
const setMcp = (mcp: Record<string, string> | undefined) => {
  const config = JSON.parse(fs.readFileSync(at('blazon.json'), 'utf-8'));
  delete config.plugins;
  if (mcp) config.mcp = mcp;
  fs.writeFileSync(at('blazon.json'), JSON.stringify(config, null, 2));
};
const build = () => runBuild(project, undefined, { plugins: false });
const filesUnder = (folder: string): string[] =>
  fs
    .readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(folder, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'))
    .sort();

beforeEach(() => {
  project = acmeChecksProject();
});

describe('a build with mcp.bundleDir', () => {
  it('writes the sources the tools read under brand/ and a manifest with the version, the files and a digest', async () => {
    setMcp({ bundleDir: BUNDLE });
    // Things a copy must never take, in the places a copy would look
    fs.writeFileSync(at('.env'), 'TOKEN=secret');
    fs.mkdirSync(at('tokens/node_modules'), { recursive: true });
    fs.writeFileSync(at('tokens/node_modules/x.json'), '{}');
    fs.writeFileSync(at('tokens/.env.local'), 'TOKEN=secret');
    await build();

    const manifest = JSON.parse(fs.readFileSync(at(BUNDLE, 'blazon-mcp-bundle.json'), 'utf-8'));
    expect(Object.keys(manifest)).toEqual(['blazon', 'files', 'digest']);
    expect(manifest.blazon).toBe(BLAZON_VERSION);
    expect(manifest.files).toEqual([...manifest.files].sort());
    expect(manifest.files).toEqual(expect.arrayContaining(['blazon.json', 'blazon.resolver.json', 'tokens/colors.json', 'docs/01-intro.md', 'assets/logos/acme-black.svg']));
    for (const left of ['.env', 'tokens/.env.local', 'tokens/node_modules/x.json']) expect(manifest.files, left).not.toContain(left);
    expect(manifest.files.some((file: string) => file.startsWith('dist/'))).toBe(false);
    expect(filesUnder(at(BUNDLE, 'brand'))).toEqual(manifest.files);
    expect(fs.existsSync(at(BUNDLE, 'blazon-mcp-bundle.json'))).toBe(true);

    const hash = crypto.createHash('sha256');
    for (const file of manifest.files)
      hash
        .update(file)
        .update('\0')
        .update(fs.readFileSync(at(file)))
        .update('\0');
    expect(manifest.digest).toBe(hash.digest('hex'));
    expect(JSON.stringify(manifest)).not.toContain(project);
  }, 60_000);

  it('leaves out blazon.lock, which pins a commit a container running the recorded version cannot be at', async () => {
    setMcp({ bundleDir: BUNDLE });
    fs.writeFileSync(at('blazon.lock'), '{"v":1,"commit":"0000000000000000000000000000000000000000"}');
    fs.writeFileSync(at('blazon.plugins.lock'), '{}');
    const files = mcpBundleFiles(await loadConfig(project), project);
    expect(files).not.toContain('blazon.lock');
    expect(files).toContain('blazon.plugins.lock');
  });

  it('gives the same bytes for the same brand, and empties the folder each build', async () => {
    setMcp({ bundleDir: BUNDLE });
    await build();
    const first = new Map(filesUnder(at(BUNDLE)).map((file) => [file, fs.readFileSync(at(BUNDLE, file))]));
    fs.writeFileSync(at(BUNDLE, 'stale.txt'), 'left over');
    await build();
    const second = filesUnder(at(BUNDLE));
    expect(second).toEqual([...first.keys()]);
    for (const file of second) expect(fs.readFileSync(at(BUNDLE, file)).equals(first.get(file)!), file).toBe(true);
  }, 60_000);

  it('follows a changed source: another file, another digest', async () => {
    setMcp({ bundleDir: BUNDLE });
    await build();
    const before = JSON.parse(fs.readFileSync(at(BUNDLE, 'blazon-mcp-bundle.json'), 'utf-8')).digest;
    fs.appendFileSync(at('docs/01-intro.md'), '\nAcme is a small company.\n');
    await build();
    expect(JSON.parse(fs.readFileSync(at(BUNDLE, 'blazon-mcp-bundle.json'), 'utf-8')).digest).not.toBe(before);
  }, 60_000);

  it('is not written by blazon tokens, only by build', async () => {
    setMcp({ bundleDir: BUNDLE });
    const { runTokens } = await import('../../src/cli/commands/tokens.js');
    await runTokens(project);
    expect(fs.existsSync(at(BUNDLE))).toBe(false);
  }, 60_000);

  it.each([
    ['tokens/bundle', 'is inside'],
    ['docs', 'is'],
    ['.', 'holds'],
    ['dist/site/bundle', 'is inside outDir'],
    ['dist/site', 'is inside outDir'],
    ['dist', 'holds outDir'],
  ])(
    'refuses %s and writes nothing',
    async (bundleDir, wording) => {
      setMcp({ bundleDir });
      const problems = outputDirProblems(await loadConfig(project), project).filter((problem) => problem.startsWith('mcp.bundleDir'));
      expect(problems.join('\n')).toContain(wording);
      expect(problems.join('\n')).toMatch(/Put (the bundle|it) /);
      await expect(build()).rejects.toThrow(/blazon check found/);
      await expect(buildSite(await loadConfig(project), project)).rejects.toThrow(/mcp\.bundleDir/);
      expect(fs.existsSync(at('dist/site'))).toBe(false);
      expect(fs.existsSync(at(BUNDLE))).toBe(false);
    },
    60_000,
  );

  it('refuses a folder outside the project when the config loads', async () => {
    setMcp({ bundleDir: '../acme-bundle' });
    await expect(loadConfig(project)).rejects.toThrow(/mcp\.bundleDir/);
  });
});

describe('a build without the mcp key', () => {
  it('writes no bundle and no discovery file', async () => {
    setMcp(undefined);
    await build();
    expect(fs.existsSync(at(BUNDLE))).toBe(false);
    expect(fs.existsSync(at('dist/site/api'))).toBe(false);
  }, 60_000);
});

describe('a build with mcp.url', () => {
  it('writes api/mcp.json with sorted keys, no token and no date, and no bundle', async () => {
    setMcp({ url: 'https://brand.acme.example/mcp' });
    await build();
    const text = fs.readFileSync(at('dist/site/api/mcp.json'), 'utf-8');
    expect(JSON.parse(text)).toEqual({
      auth: { scheme: 'bearer' },
      format: 'blazon-mcp',
      protocolVersion: '2026-07-28',
      transport: 'streamable-http',
      url: 'https://brand.acme.example/mcp',
      version: 1,
    });
    expect(Object.keys(JSON.parse(text))).toEqual(['auth', 'format', 'protocolVersion', 'transport', 'url', 'version']);
    expect(fs.existsSync(at(BUNDLE))).toBe(false);
  }, 60_000);
});

describe('mcp in blazon.json', () => {
  const problems = (mcp: unknown) => resolveConfig({ mcp }).problems.map((finding) => `${finding.path}: ${finding.message}`);

  it.each(['https://brand.acme.example/mcp', 'https://acme.example/brand/mcp', 'http://localhost:3333/mcp', 'http://127.0.0.1/mcp'])('accepts %s', (url) => {
    expect(problems({ url })).toEqual([]);
  });

  it.each([
    'http://brand.acme.example/mcp',
    'https://brand.acme.example/',
    'https://brand.acme.example/mcp?x=1',
    'https://user:pass@brand.acme.example/mcp',
    'brand.acme.example/mcp',
    'ftp://brand.acme.example/mcp',
  ])('refuses the url %s on the key, with the shape in the message', (url) => {
    const found = problems({ url });
    expect(found).toHaveLength(1);
    expect(found[0]).toMatch(/^mcp\.url: .*https URL ending in \/mcp/);
  });

  it('refuses an unknown field, a bundleDir that is not text and a value that is not an object', () => {
    expect(problems({ other: 1 })[0]).toContain('mcp.other');
    expect(problems({ bundleDir: '' })[0]).toContain('mcp.bundleDir');
    expect(problems('dist')[0]).toContain('mcp must be');
  });

  it('leaves a wrong field out and keeps the right one', () => {
    const { config } = resolveConfig({ mcp: { bundleDir: 'dist/mcp-bundle', url: 'http://brand.acme.example/mcp' } });
    expect(config.mcp).toEqual({ bundleDir: 'dist/mcp-bundle' });
  });
});
