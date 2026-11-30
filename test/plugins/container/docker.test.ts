import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from '../../support/spawn';
import { tempDir } from '../../support/project';
import { makeSite, run } from './fixture';

// The folder blazon.container writes, built into an image and run, where Docker runs. Without Docker the test says it was skipped and
// why; it never passes without running. It pulls caddy:2-alpine the first time, so it runs only when BLAZON_TEST_DOCKER=1: the suite
// stays offline in the hooks and in CI. It removes the container and the image it made, by their exact name, even when it fails.

const docker = (args: string[], timeout = 240_000) => spawnSync('docker', args, { encoding: 'utf-8', timeout });
const optedIn = process.env.BLAZON_TEST_DOCKER === '1';
const info = optedIn ? docker(['info', '--format', '{{.ServerVersion}}'], 20_000) : undefined;
const noDocker = !info
  ? 'BLAZON_TEST_DOCKER is not 1 (the test pulls caddy:2-alpine), so the image was not built'
  : info.status === 0
    ? undefined
    : `docker info failed (${(info.error?.message ?? info.stderr ?? '').trim().split('\n')[0] || `exit ${info.status}`}), so the image was not built`;

interface Response {
  status: number;
  headers: Record<string, string>;
  body: Buffer;
}

/** One GET through curl, which waits for the server to start (connection refused is retried) */
function get(url: string, acceptEncoding?: string): Response {
  const dir = tempDir('blazon-container-curl-');
  const [head, body] = [path.join(dir, 'head'), path.join(dir, 'body')];
  const ran = spawnSync(
    'curl',
    ['-s', '--retry', '30', '--retry-delay', '1', '--retry-connrefused', '--retry-all-errors', '-D', head, '-o', body, ...(acceptEncoding ? ['-H', `Accept-Encoding: ${acceptEncoding}`] : []), url],
    { encoding: 'utf-8', timeout: 60_000 },
  );
  if (ran.status !== 0) throw new Error(`curl ${url} failed with exit ${ran.status}: ${ran.stderr}`);
  const lines = fs.readFileSync(head, 'utf-8').trim().split(/\r?\n/);
  const headers = Object.fromEntries(lines.slice(1).map((line) => [line.slice(0, line.indexOf(':')).toLowerCase(), line.slice(line.indexOf(':') + 1).trim()]));
  return { status: Number(lines[0]!.split(' ')[1]), headers, body: fs.readFileSync(body) };
}

describe('the image', () => {
  it('builds, runs as its own user that is not root, listens on PORT and serves the book', { timeout: 300_000 }, (context) => {
    context.skip(noDocker !== undefined, noDocker);
    const ran = run({ site: makeSite() });
    expect(ran.status).toBe(0);

    const name = `blazon-container-test-${process.pid}-${Date.now()}`;
    const tag = `${name}:test`;
    try {
      const built = docker(['build', '-q', '-t', tag, ran.out]);
      expect(built.status, built.stderr).toBe(0);
      expect(docker(['image', 'inspect', '--format', '{{.Config.User}}', tag]).stdout.trim()).toBe('10001:10001');

      const started = docker(['run', '-d', '--rm', '--name', name, '-e', 'PORT=9000', '-p', '127.0.0.1::9000', tag]);
      expect(started.status, started.stderr).toBe(0);
      expect(docker(['exec', name, 'id', '-u']).stdout.trim()).toBe('10001');
      const port = docker(['port', name, '9000/tcp']).stdout.trim().split('\n')[0]!.split(':').pop();
      const base = `http://127.0.0.1:${port}`;

      const page = get(`${base}/`);
      expect(page.status).toBe(200);
      expect(page.headers['content-type']).toBe('text/html; charset=utf-8');
      expect(page.headers['cache-control']).toBe('no-cache');
      expect(page.headers['x-content-type-options']).toBe('nosniff');
      expect(page.headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
      expect(page.body.toString()).toContain('<div id="root"></div>');

      const logo = get(`${base}/brand-assets/logos/acme.svg`, 'zstd, gzip');
      expect(logo.status).toBe(200);
      expect(logo.headers['content-type']).toBe('image/svg+xml');
      expect(['zstd', 'gzip']).toContain(logo.headers['content-encoding']);
      expect(logo.headers['cache-control']).toBe('public, max-age=86400');

      const font = get(`${base}/assets/geist-latin-wght-normal-BgDaEnEv.woff2`);
      expect(font.status).toBe(200);
      expect(font.headers['content-type']).toBe('font/woff2');
      expect(font.headers['cache-control']).toBe('public, max-age=31536000, immutable');

      expect(get(`${base}/no-such-page`).status).toBe(404);
    } finally {
      docker(['rm', '-f', name], 60_000);
      docker(['image', 'rm', '-f', tag], 60_000);
    }
  });
});
