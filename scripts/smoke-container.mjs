// Builds the example container (examples/mcp-container/Dockerfile) around a packed tarball, runs it, and checks what a deployment depends on:
// the health route, the token, the Host check, the tool list, a real tool call, no token in any image layer, a non-root user and a clean stop.
//   npm pack && node scripts/smoke-container.mjs iksnerd-blazon-<version>.tgz
// Needs Docker. It builds under the home folder and removes the image and the container it made.
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tarball = process.argv[2] ? path.resolve(process.argv[2]) : undefined;
if (!tarball || !fs.existsSync(tarball)) {
  console.error('usage: node scripts/smoke-container.mjs <package.tgz>');
  process.exit(1);
}
if (spawnSync('docker', ['version', '--format', '{{.Server.Version}}'], { encoding: 'utf-8' }).status !== 0) {
  console.error('Docker is not running.');
  process.exit(1);
}

const TOKEN = 'Acme-container-token-4f9a1c7e';
const MODERN = '2026-07-28';
const tag = `blazon-mcp-smoke-${process.pid}`;
const context = fs.realpathSync(fs.mkdtempSync(path.join(os.homedir(), 'blazon-container-smoke-')));
let failed = false;
const ok = (label, pass, detail = '') => {
  console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${pass ? '' : ` ${detail}`}`);
  if (!pass) failed = true;
};
const docker = (...args) => execFileSync('docker', args, { encoding: 'utf-8', maxBuffer: 64 * 1024 * 1024 }).trim();

/** One request to the published port. The Host header is set by hand: the server only answers names on its allow-list. */
function request(port, { method = 'POST', pathname = '/mcp', host = 'localhost', token, body }) {
  return new Promise((resolve, reject) => {
    const headers = { host, accept: 'application/json, text/event-stream', 'content-type': 'application/json' };
    if (token) headers.authorization = `Bearer ${token}`;
    if (body) {
      headers['mcp-protocol-version'] = MODERN;
      headers['mcp-method'] = body.method;
      if (body.params?.name) headers['mcp-name'] = body.params.name;
    }
    const req = http.request({ host: '127.0.0.1', port, method, path: pathname, headers }, (res) => {
      let text = '';
      res.on('data', (chunk) => (text += chunk));
      res.on('end', () => resolve({ status: res.statusCode, text }));
    });
    req.on('error', reject);
    req.end(body ? JSON.stringify(body) : undefined);
  });
}
const rpc = (method, params = {}) => ({
  jsonrpc: '2.0',
  id: 1,
  method,
  params: {
    ...params,
    _meta: {
      'io.modelcontextprotocol/protocolVersion': MODERN,
      'io.modelcontextprotocol/clientInfo': { name: 'smoke', version: '1' },
      'io.modelcontextprotocol/clientCapabilities': {},
    },
  },
});
/** The JSON-RPC message in a reply that is plain JSON or one server-sent event. */
const messageIn = (text) => JSON.parse(text.trimStart().startsWith('{') ? text : (text.match(/^data: (.*)$/m)?.[1] ?? 'null'));

let container;
try {
  fs.copyFileSync(tarball, path.join(context, 'blazon.tgz'));
  fs.copyFileSync(path.join(REPO, 'examples/mcp-container/Dockerfile'), path.join(context, 'Dockerfile'));
  execFileSync('tar', ['-xzf', tarball, '-C', context, 'package/template']);
  fs.renameSync(path.join(context, 'package/template'), path.join(context, 'brand'));
  const version = JSON.parse(execFileSync('tar', ['-xzOf', tarball, 'package/package.json'], { encoding: 'utf-8' })).version;

  docker('build', '--quiet', '--build-arg', 'BLAZON_PACKAGE=/ctx/blazon.tgz', '-t', tag, context);
  ok('the image builds', true);

  ok('blazon-mcp --version names the packed version', docker('run', '--rm', '--entrypoint', 'blazon-mcp', tag, '--version').includes(version));
  ok('the server runs as a user that is not root', docker('run', '--rm', '--entrypoint', 'id', tag, '-u') !== '0');

  container = docker('run', '-d', '-e', `MCP_SERVER_TOKEN=${TOKEN}`, '-p', '127.0.0.1::8081', tag);
  const port = Number(docker('port', container, '8081/tcp').split('\n')[0].split(':').pop());
  let health;
  for (let attempt = 0; attempt < 40 && !health; attempt++) {
    health = await request(port, { method: 'GET', pathname: '/healthz' }).catch(() => undefined);
    if (!health) await new Promise((r) => setTimeout(r, 250));
  }
  ok('/healthz answers {"ok":true} with no token', health?.status === 200 && health.text === '{"ok":true}', JSON.stringify(health));
  ok('a request without the token is refused with 401', (await request(port, { body: rpc('tools/list') })).status === 401);
  ok('a wrong token is refused with 401', (await request(port, { token: 'wrong', body: rpc('tools/list') })).status === 401);
  ok('a Host that is not allowed is refused with 403', (await request(port, { host: 'evil.example', token: TOKEN, body: rpc('tools/list') })).status === 403);

  const list = await request(port, { token: TOKEN, body: rpc('tools/list') });
  const names = (messageIn(list.text)?.result?.tools ?? []).map((tool) => tool.name);
  ok('tools/list with the token names the nine tools', list.status === 200 && names.length === 9 && names.includes('check_brand'), `${list.status} ${names}`);
  const call = await request(port, { token: TOKEN, body: rpc('tools/call', { name: 'list_tokens', arguments: {} }) });
  const answer = messageIn(call.text)?.result;
  ok(
    'a tool call runs blazon on the brand in the image',
    call.status === 200 && !answer?.isError && Object.keys(answer?.structuredContent ?? {}).length > 0,
    call.text.slice(0, 200),
  );

  const logs = spawnSync('docker', ['logs', container], { encoding: 'utf-8' });
  ok('the token is in no log line', !`${logs.stdout}${logs.stderr}`.includes(TOKEN));

  docker('stop', '-t', '5', container);
  ok('SIGTERM stops the container with exit code 0', docker('inspect', '--format', '{{.State.ExitCode}}', container) === '0');

  const saved = spawnSync('docker', ['save', tag], { maxBuffer: 2 * 1024 * 1024 * 1024 });
  ok('the token is in no image layer', saved.status === 0 && !saved.stdout.includes(TOKEN));
  ok('the token is not in the image history or config', !`${docker('history', '--no-trunc', tag)}${docker('inspect', tag)}`.includes(TOKEN));
} catch (error) {
  failed = true;
  console.error(
    String(error instanceof Error ? error.message : error)
      .split('\n')
      .slice(-20)
      .join('\n'),
  );
} finally {
  if (container) spawnSync('docker', ['rm', '-f', container]);
  spawnSync('docker', ['rmi', '-f', tag]);
  fs.rmSync(context, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
