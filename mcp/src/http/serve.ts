import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { Readable } from 'node:stream';
import type { ReadableStream as WebReadableStream } from 'node:stream/web';
import { pipeline } from 'node:stream/promises';
import { BlazonRunner, type BlazonTarget } from '../blazon.js';
import { MAX_TEXT } from '../result.js';
import { createServer } from '../server.js';
import { createGuardedHandler } from './guard.js';

export interface HttpServerOptions {
  target: BlazonTarget;
  host: string;
  /** 0 picks a free port. */
  port: number;
  token?: string;
  previousToken?: string;
  noAuth?: boolean;
  allowedHosts?: string[];
  allowedOrigins?: string[];
  legacy?: 'stateless' | 'reject';
  /** One line per request. */
  log?: (line: string) => void;
}

export interface HttpServer {
  /** The address clients use, with the `/mcp` path. */
  url: string;
  close(): Promise<void>;
}

const LOOPBACK_HOSTS = new Set(['127.0.0.1', '::1', 'localhost']);
const REQUEST_TIMEOUT_MS = 60_000;
const HEADERS_TIMEOUT_MS = 10_000;
const KEEP_ALIVE_TIMEOUT_MS = 5_000;

/** The web-standard Request of a node request. Its signal aborts when the client closes the connection before the response is complete. */
function toWebRequest(req: http.IncomingMessage, res: http.ServerResponse): Request {
  const abort = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) abort.abort();
  });
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (Array.isArray(value)) for (const item of value) headers.append(name, item);
    else if (value !== undefined) headers.set(name, value);
  }
  const url = `http://${req.headers.host ?? 'invalid.local'}${req.url}`;
  const method = req.method ?? 'GET';
  if (method !== 'POST') return new Request(url, { method, headers, signal: abort.signal });
  return new Request(url, { method, headers, signal: abort.signal, body: Readable.toWeb(req) as WebReadableStream<Uint8Array>, duplex: 'half' } as RequestInit);
}

/** Writes a web-standard Response to a node response. The body is piped as it arrives, so a server-sent event reaches the client at once. */
async function writeWebResponse(response: Response, res: http.ServerResponse): Promise<void> {
  res.writeHead(response.status, [...response.headers].flat());
  if (!response.body) {
    res.end();
    return;
  }
  await pipeline(Readable.fromWeb(response.body as WebReadableStream<Uint8Array>), res);
}

/** Serves the blazon tools over Streamable HTTP: one shared runner, and every request through the guarded handler of RFC 0009. */
export async function startHttpServer(options: HttpServerOptions): Promise<HttpServer> {
  const runner = new BlazonRunner(options.target);
  const guarded = createGuardedHandler({
    createServer: () => createServer(options.target, runner, { resourceLimit: MAX_TEXT }),
    token: options.token,
    previousToken: options.previousToken,
    noAuth: options.noAuth,
    allowedHosts: options.allowedHosts,
    allowedOrigins: options.allowedOrigins,
    legacy: options.legacy,
    loopback: LOOPBACK_HOSTS.has(options.host),
    log: options.log,
  });

  const server = http.createServer(async (req, res) => {
    try {
      await writeWebResponse(await guarded.fetch(toWebRequest(req, res)), res);
    } catch {
      if (!res.headersSent) res.writeHead(500);
      res.end();
    }
  });
  server.requestTimeout = REQUEST_TIMEOUT_MS;
  server.headersTimeout = HEADERS_TIMEOUT_MS;
  server.keepAliveTimeout = KEEP_ALIVE_TIMEOUT_MS;

  await new Promise<void>((resolve, reject) => {
    server.once('error', (error: NodeJS.ErrnoException) => {
      runner.killAll();
      reject(error.code === 'EADDRINUSE' ? new Error(`port ${options.port} is already in use`, { cause: error }) : error);
    });
    server.listen(options.port, options.host, resolve);
  });

  const { port } = server.address() as AddressInfo;
  const hostName = options.host.includes(':') ? `[${options.host}]` : options.host;
  return {
    url: `http://${hostName}:${port}/mcp`,
    async close() {
      const closed = new Promise<void>((resolve) => server.close(() => resolve()));
      await guarded.close();
      runner.killAll();
      server.closeIdleConnections();
      await closed;
    },
  };
}
