import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import { BlazonRunner, type BlazonTarget } from './blazon.js';
import { createGuardedHandler } from './http/guard.js';
import { MAX_TEXT } from './result.js';
import { createServer } from './server.js';

// The in-process entry of the package, `@iksnerd/blazon/mcp` (RFC 0009, section 5): the guarded handler of `blazon-mcp --http`, for a web
// framework route. It imports no listener, reads no environment variable and never serves without a token.

export interface BrandMcpOptions {
  /** The brand folder, as an absolute path. */
  brand: string;
  /** The shared bearer token. A route is never served open, so it is required. Read it from your platform's secret store. */
  token: string;
  /** The token being retired. A request that carries it is accepted as well as `token`, so you can rotate without downtime. It must differ from `token`. */
  previousToken?: string;
  /** The host names the route is served under. A request with another Host is refused with 403. */
  allowedHosts: string[];
  /** Origins a browser client may send. By default none is allowed, and requests without an Origin pass. */
  allowedOrigins?: string[];
  /** The blazon program. Default: the one inside this package. */
  blazonBin?: string;
  /** What a client from before MCP revision 2026-07-28 gets: `stateless` serves it, `reject` answers with an unsupported-version error. Default `stateless`. */
  legacy?: 'stateless' | 'reject';
  /** One line per request: method, path, status, time and tool name. Never the token or the body. */
  log?: (line: string) => void;
}

export interface BrandMcp {
  /** Answers a request to `/mcp` or `/healthz`. A Route Handler returns its result. */
  fetch(request: Request): Promise<Response>;
  /** Stops the blazon commands in flight. */
  close(): Promise<void>;
}

/** The blazon program shipped next to this file: mcp/dist/handler.js sits two folders below bin/blazon.js. */
function ownBin(): string {
  const own = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../bin/blazon.js');
  return fs.existsSync(own) ? own : 'blazon';
}

export function createBrandMcp(options: BrandMcpOptions): BrandMcp {
  if (typeof options.token !== 'string' || options.token === '') throw new Error('createBrandMcp needs a token: a route is never served without one.');
  if (!Array.isArray(options.allowedHosts) || options.allowedHosts.length === 0) throw new Error('createBrandMcp needs allowedHosts: the host names the route is served under.');
  const target: BlazonTarget = { bin: options.blazonBin ?? ownBin(), brand: options.brand };
  const runner = new BlazonRunner(target);
  const guarded = createGuardedHandler({
    createServer: () => createServer(target, runner, { resourceLimit: MAX_TEXT }),
    token: options.token,
    previousToken: options.previousToken,
    allowedHosts: options.allowedHosts,
    allowedOrigins: options.allowedOrigins,
    legacy: options.legacy,
    loopback: false,
    log: options.log,
  });
  return {
    fetch: (request) => guarded.fetch(request),
    async close() {
      await guarded.close();
      runner.killAll();
    },
  };
}
