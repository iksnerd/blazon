#!/usr/bin/env node
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';
import { BlazonRunner, httpFlagsFrom, targetFrom, USAGE, type BlazonTarget, type HttpFlags } from './blazon.js';
import { startHttpServer } from './http/serve.js';
import { parentPidFrom, watchParent } from './parent.js';
import { createServer } from './server.js';
import { versionLine } from './version.js';

let runner: BlazonRunner | undefined;
let stopping = false;

/** Kills the blazon commands in flight and exits: on a signal, or when the client closes standard input. */
function stop(code: number): void {
  if (stopping) return;
  stopping = true;
  runner?.killAll();
  setTimeout(() => process.exit(code), 1000).unref();
  process.exitCode = code;
  process.stdin.pause();
}

const args = process.argv.slice(2);
if (args.length === 1 && (args[0] === '--version' || args[0] === '-v')) {
  console.log(versionLine());
  process.exit(0);
}

if (args.length === 1 && (args[0] === '--help' || args[0] === '-h')) {
  console.log(USAGE);
  process.exit(0);
}

/** Serves over HTTP until a signal: closes the listener, kills the blazon commands in flight and exits. */
async function serveHttp(target: BlazonTarget, flags: HttpFlags): Promise<void> {
  // Read once and removed, so no blazon child and no later code can see it.
  const token = process.env.MCP_SERVER_TOKEN || undefined;
  delete process.env.MCP_SERVER_TOKEN;
  const previousToken = process.env.MCP_SERVER_TOKEN_PREVIOUS || undefined;
  delete process.env.MCP_SERVER_TOKEN_PREVIOUS;
  const listener = await startHttpServer({
    target,
    host: flags.host,
    port: flags.port,
    token,
    previousToken,
    noAuth: flags.noAuth,
    allowedHosts: flags.allowedHosts,
    allowedOrigins: flags.allowedOrigins,
    legacy: flags.legacy,
    log: (line) => console.error(line),
  });
  const shutDown = () => {
    if (stopping) return;
    stopping = true;
    setTimeout(() => process.exit(0), 1000).unref();
    void listener.close().then(() => process.exit(0));
  };
  process.on('SIGTERM', shutDown);
  process.on('SIGINT', shutDown);
  const parentPid = parentPidFrom(process.env.BLAZON_MCP_PARENT_PID);
  if (parentPid !== undefined) watchParent(parentPid, shutDown);
  console.error(`blazon-mcp listening on ${listener.url}`);
}

try {
  // Inside @iksnerd/blazon this file is mcp/dist/index.js and the blazon program is bin/blazon.js two folders up.
  const own = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../bin/blazon.js');
  const target = targetFrom(args, process.env, process.cwd(), own);
  const httpFlags = httpFlagsFrom(args);
  if (httpFlags) {
    await serveHttp(target, httpFlags);
  } else {
    runner = new BlazonRunner(target);
    const server = createServer(target, runner);
    server.server.onclose = () => stop(0);
    process.on('SIGTERM', () => stop(0));
    process.on('SIGINT', () => stop(0));
    process.stdin.on('close', () => stop(0));
    process.stdin.on('end', () => stop(0));
    await server.connect(new StdioServerTransport());
  }
} catch (error) {
  console.error(`blazon-mcp: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(2);
}
