import { createHash, timingSafeEqual } from 'node:crypto';
import {
  createMcpHandler,
  hostHeaderValidationResponse,
  localhostAllowedHostnames,
  localhostAllowedOrigins,
  OAuthError,
  OAuthErrorCode,
  originValidationResponse,
  requireBearerAuth,
  type AuthInfo,
  type McpServer,
} from '@modelcontextprotocol/server';

// The checks the SDK handler leaves to its host, in front of it (RFC 0009, sections 2 to 4). This file imports nothing from src/: mcp/ stays a thin package.

const DEFAULT_MAX_BODY_BYTES = 1_048_576;
const DEFAULT_MAX_OPEN_STREAMS = 32;
const TOKEN_LIFETIME_SECONDS = 60;
const TOOL_NAME_MAX_CHARS = 64;
const CLIENT_ID = 'shared';
const SCOPE = 'mcp';

export interface GuardOptions {
  /** Called once per request: the SDK handler builds a fresh server from it every time. */
  createServer: () => McpServer;
  /** The shared bearer token. Required unless `noAuth` is set. */
  token?: string;
  /** The token being retired: a request that carries it is accepted as well, so a deployment can rotate `token` without downtime. Needs `token`, and must differ from it. */
  previousToken?: string;
  /** Serve with no token. Only on a loopback bind with no `allowedHosts` and no `allowedOrigins`. */
  noAuth?: boolean;
  /** Host names a request may carry. Replaces the loopback names when given. */
  allowedHosts?: string[];
  /** Origin host names a request may carry. Replaces the loopback names when given. */
  allowedOrigins?: string[];
  /** Whether the listener binds a loopback address. */
  loopback: boolean;
  maxBodyBytes?: number;
  /** Requests that may be in flight at once; one more answers 503. */
  maxOpenStreams?: number;
  /** What a client from before revision 2026-07-28 gets: `stateless` serves it, `reject` answers with the SDK's unsupported-version error. Default `stateless`. */
  legacy?: 'stateless' | 'reject';
  /** One line per request: method, path, status, duration and the tool name. Never the token, the body or an argument. */
  log?: (line: string) => void;
}

export interface GuardedHandler {
  fetch(request: Request): Promise<Response>;
  close(): Promise<void>;
}

const sha256 = (value: string): Buffer => createHash('sha256').update(value).digest();

function refuseUnsafeStartUp(options: GuardOptions): void {
  const hasLists = (options.allowedHosts?.length ?? 0) > 0 || (options.allowedOrigins?.length ?? 0) > 0;
  if (options.previousToken) {
    if (!options.token) throw new Error('A previous token (MCP_SERVER_TOKEN_PREVIOUS, previousToken) needs a current token: set MCP_SERVER_TOKEN.');
    if (options.previousToken === options.token)
      throw new Error('The previous token (MCP_SERVER_TOKEN_PREVIOUS, previousToken) must differ from the current one: there is nothing to rotate.');
  }
  if (options.noAuth) {
    if (!options.loopback) throw new Error('--no-auth (noAuth) is only allowed on a loopback bind. Bind to 127.0.0.1, or set MCP_SERVER_TOKEN.');
    if (hasLists) {
      throw new Error(
        '--no-auth (noAuth) cannot be combined with --allowed-host or --allowed-origin (allowedHosts, allowedOrigins): a proxy that rewrites Host would make an open server public. Drop the allowed lists, or set MCP_SERVER_TOKEN.',
      );
    }
  } else if (!options.token) {
    throw new Error('No token: set MCP_SERVER_TOKEN, or pass --no-auth (noAuth) on a loopback bind.');
  }
  if (!options.loopback && (options.allowedHosts?.length ?? 0) === 0) {
    throw new Error('A bind that is not loopback needs at least one --allowed-host (allowedHosts) name, the host name clients use to reach the server.');
  }
}

/** The tool name of a `tools/call`, cleaned for a log line. Anything else, including a body that is not JSON (the handler answers that itself), gives none. */
function toolNameOf(body: Uint8Array): string | undefined {
  let message: unknown;
  try {
    message = JSON.parse(Buffer.from(body).toString('utf8'));
  } catch {
    return undefined;
  }
  if (typeof message !== 'object' || message === null) return undefined;
  const { method, params } = message as { method?: unknown; params?: { name?: unknown } | null };
  if (method !== 'tools/call' || typeof params?.name !== 'string') return undefined;
  // eslint-disable-next-line no-control-regex
  return params.name.replace(/[\u0000-\u001f\u007f-\u009f]/g, '').slice(0, TOOL_NAME_MAX_CHARS);
}

/** The body as bytes, or undefined once it passes `maxBytes`: the rest is never read. */
async function readCapped(request: Request, maxBytes: number): Promise<Uint8Array<ArrayBuffer> | undefined> {
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      const bytes = new Uint8Array(total);
      let offset = 0;
      for (const chunk of chunks) {
        bytes.set(chunk, offset);
        offset += chunk.byteLength;
      }
      return bytes;
    }
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      return undefined;
    }
    chunks.push(value);
  }
}

export function createGuardedHandler(options: GuardOptions): GuardedHandler {
  refuseUnsafeStartUp(options);
  const maxBodyBytes = options.maxBodyBytes ?? DEFAULT_MAX_BODY_BYTES;
  const maxOpenStreams = options.maxOpenStreams ?? DEFAULT_MAX_OPEN_STREAMS;
  const allowedHosts = options.allowedHosts?.length ? options.allowedHosts : localhostAllowedHostnames();
  const allowedOrigins = options.allowedOrigins?.length ? options.allowedOrigins : options.allowedHosts?.length ? [] : localhostAllowedOrigins();
  const handler = createMcpHandler(options.createServer, { maxRequestBodySize: maxBodyBytes, legacy: options.legacy });
  const log = options.log ?? (() => {});

  const acceptedDigests = [options.token, options.previousToken].filter((token): token is string => !!token).map(sha256);
  const requireToken = requireBearerAuth({
    requiredScopes: [SCOPE],
    verifier: {
      async verifyAccessToken(presented): Promise<AuthInfo> {
        const presentedDigest = sha256(presented);
        // Every digest is compared, so the time taken does not say which token matched.
        const matches = acceptedDigests.map((digest) => timingSafeEqual(presentedDigest, digest));
        if (!matches.includes(true)) {
          throw new OAuthError(OAuthErrorCode.InvalidToken, 'Invalid token');
        }
        // The SDK refuses a token with no expiry, and a fixed one would run out for everyone, so every request gets a fresh one.
        return { token: presented, clientId: CLIENT_ID, scopes: [SCOPE], expiresAt: Math.floor(Date.now() / 1000) + TOKEN_LIFETIME_SECONDS };
      },
    },
  });

  let openRequests = 0;

  async function serve(request: Request, seen: { tool?: string }): Promise<Response> {
    const rejected = hostHeaderValidationResponse(request, allowedHosts);
    if (rejected) return rejected;
    const { pathname } = new URL(request.url);
    if (pathname === '/healthz') {
      if (request.method !== 'GET') return new Response(null, { status: 405, headers: { Allow: 'GET' } });
      return Response.json({ ok: true });
    }
    if (pathname !== '/mcp') return new Response(null, { status: 404 });
    if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });

    const wrongOrigin = originValidationResponse(request, allowedOrigins);
    if (wrongOrigin) return wrongOrigin;

    let authInfo: AuthInfo | undefined;
    if (!options.noAuth) {
      const checked = await requireToken(request);
      if (checked instanceof Response) return checked;
      authInfo = checked;
    }

    // The slot is taken before the body is read: a caller that sends a body slowly, or many at once, must count against the bound too.
    if (openRequests >= maxOpenStreams) return Response.json({ error: 'Too many open requests' }, { status: 503 });
    openRequests += 1;
    try {
      const declaredLength = Number(request.headers.get('content-length'));
      if (declaredLength > maxBodyBytes) {
        await request.body?.cancel();
        return Response.json({ error: 'Request body too large' }, { status: 413 });
      }
      const body = await readCapped(request, maxBodyBytes);
      if (body === undefined) return Response.json({ error: 'Request body too large' }, { status: 413 });
      seen.tool = toolNameOf(body);
      const buffered = new Request(request.url, { method: request.method, headers: request.headers, body, signal: request.signal });
      return await handler.fetch(buffered, { authInfo });
    } finally {
      openRequests -= 1;
    }
  }

  return {
    async fetch(request) {
      const startedAt = performance.now();
      const seen: { tool?: string } = {};
      let status = 500;
      try {
        const response = await serve(request, seen);
        status = response.status;
        return response;
      } finally {
        const { pathname } = new URL(request.url);
        const elapsedMs = Math.round(performance.now() - startedAt);
        log(`${request.method} ${pathname} ${status} ${elapsedMs}ms${seen.tool === undefined ? '' : ` ${seen.tool}`}`);
      }
    },
    close: () => handler.close(),
  };
}
