import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { acmeChecksProject } from '../support/acme-checks';
import { BLAZON_VERSION } from '../../src/core/version.js';
import { runBuild } from '../../src/cli/commands/build.js';

// The bundle folder as a Docker build context (RFC 0009 section 8). Docker is not run: the tests read the files and what the Dockerfile copies.

const BUNDLE = 'dist/mcp-bundle';
const GENERATED = ['.dockerignore', 'Dockerfile', 'README.txt', 'pod.example.yaml', 'proxy/Caddyfile.snippet', 'proxy/nginx.conf.snippet'];

let project: string;
const at = (...parts: string[]) => path.join(project, BUNDLE, ...parts);
const read = (file: string) => fs.readFileSync(at(file), 'utf-8');
const filesUnder = (folder: string): string[] =>
  fs
    .readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(folder, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'))
    .sort();

async function build(): Promise<void> {
  const config = JSON.parse(fs.readFileSync(path.join(project, 'blazon.json'), 'utf-8'));
  delete config.plugins;
  config.mcp = { bundleDir: BUNDLE };
  fs.writeFileSync(path.join(project, 'blazon.json'), JSON.stringify(config, null, 2));
  await runBuild(project, undefined, { plugins: false });
}

beforeEach(() => {
  project = acmeChecksProject();
});

describe('the build context in the MCP bundle', () => {
  it('writes the Dockerfile, the proxy snippets, the pod example and the README, the same bytes in two builds', async () => {
    await build();
    for (const file of GENERATED) expect(fs.existsSync(at(file)), file).toBe(true);
    const first = new Map(filesUnder(at()).map((file) => [file, fs.readFileSync(at(file))]));
    await build();
    expect(filesUnder(at())).toEqual([...first.keys()]);
    for (const [file, bytes] of first) expect(fs.readFileSync(at(file)).equals(bytes), file).toBe(true);
  }, 120_000);

  it('pins the blazon that built the book and holds no date, no absolute path and no token', async () => {
    await build();
    expect(read('Dockerfile')).toContain(`\nARG BLAZON_PACKAGE=@iksnerd/blazon@${BLAZON_VERSION}\n`);
    for (const file of GENERATED) {
      const text = read(file);
      expect(text, file).not.toContain(project);
      expect(text, file).not.toMatch(/\b\d{4}-\d{2}-\d{2}\b/);
      expect(text, file).not.toMatch(/\/Users\/|\/home\/|\/private\/|\/var\/folders/);
    }
    expect(read('Dockerfile')).not.toMatch(/^(ENV|ARG)\s+\S*TOKEN/m);
    expect(read('pod.example.yaml')).toMatch(/secretKeyRef:/);
    expect(read('pod.example.yaml')).not.toMatch(/value:\s*\S*token/i);
  }, 60_000);

  it('holds every file the Dockerfile copies, and the .dockerignore keeps the manifest and drops the notes', async () => {
    await build();
    const copies = [...read('Dockerfile').matchAll(/^COPY\s+(?:--\S+\s+)*(\S+)\s+\S+$/gm)].map((match) => match[1]);
    expect(copies).toEqual(['brand/']);
    const manifest = JSON.parse(read('blazon-mcp-bundle.json'));
    for (const file of manifest.files) expect(fs.existsSync(at('brand', file)), file).toBe(true);
    const ignored = read('.dockerignore')
      .split('\n')
      .filter((line) => line && !line.startsWith('#'));
    expect(ignored).toEqual(['README.txt', 'proxy/', 'pod.example.yaml']);
    expect(ignored).not.toContain('blazon-mcp-bundle.json');
  }, 60_000);

  it('routes /mcp to port 8081 with the original Host, long requests and no buffering', async () => {
    await build();
    const nginx = read('proxy/nginx.conf.snippet');
    for (const line of ['proxy_set_header Host $host;', 'proxy_buffering off;', 'proxy_read_timeout 300s;', 'proxy_http_version 1.1;', 'proxy_pass http://127.0.0.1:8081;'])
      expect(nginx).toContain(line);
    const caddy = read('proxy/Caddyfile.snippet');
    for (const line of ['reverse_proxy 127.0.0.1:8081', 'header_up Host {host}', 'flush_interval -1', 'read_timeout 300s']) expect(caddy).toContain(line);
  }, 60_000);

  it('tells how to build, run and keep the folder private', async () => {
    await build();
    const readme = read('README.txt');
    for (const text of [
      'docker build -t acme-brand-mcp .',
      'docker run -e MCP_SERVER_TOKEN -p 8081:8081 acme-brand-mcp --allowed-host brand.acme.example',
      'MCP_SERVER_TOKEN_PREVIOUS',
      '--build-arg BLAZON_PACKAGE=',
      'Never serve this folder',
      'Caddyfile.snippet',
      'nginx.conf.snippet',
    ])
      expect(readme).toContain(text);
  }, 60_000);
});
