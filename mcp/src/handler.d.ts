// The declarations of `@iksnerd/blazon/mcp`, copied next to mcp/dist/handler.js by scripts/build-mcp.mjs. Keep them in step with handler.ts.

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

/** Serves the brand MCP over Streamable HTTP inside the calling process. Throws without a token or without allowedHosts. */
export function createBrandMcp(options: BrandMcpOptions): BrandMcp;
