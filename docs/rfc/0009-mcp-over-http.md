# RFC 0009: The brand MCP server over HTTP

Status: draft 1, nothing implemented · Scope: how `blazon-mcp` is served to clients that connect to a URL instead of starting a process, which SDK and protocol revision it follows, and what protects it
Numbering: blazon RFCs, starting at 0001. Builds on [RFC 0001](0001-data-model.md) (the data model, whose `brand.json` the tools read). The server itself is described in `mcp/README.md` and in the manual's chapter 20.

## Summary

`blazon-mcp` answers a coding agent's questions about a brand as read-only tool calls. It speaks stdio only, so a client has to start it on the machine that holds the brand folder. A team that deploys its brand book wants a client to connect to a URL instead. This RFC proposes:

1. **Move the server to the official TypeScript SDK v2** (`@modelcontextprotocol/server`), which implements the MCP revision **2026-07-28**. The server pins `@modelcontextprotocol/sdk` 1.32.2 today, the v1 line, which has no stateless HTTP entry for that revision.
2. **Add an HTTP mode to the same program**: `blazon-mcp --http`, built on the SDK's `createMcpHandler`, stateless, one fresh server instance per request, bound to loopback unless told otherwise.
3. **Put the checks the SDK leaves to the host in front of it**: `Host` and `Origin` validation, and a bearer token that the server refuses to start without. The tools, their arguments and their answers do not change.
4. **Treat a mount inside a web framework as a second step**, because the handler is a web-standard `fetch` function and could be mounted in a route, but the server runs the blazon command line and a hosting platform's function may not allow that. That is a question for a prototype, not for this text.

Nothing here is built. No source file changes with this RFC.

## Motivation

The facts below were read from the code and from the sources named in References on 2026-12-16.

| What | State |
|---|---|
| Transport | `mcp/src/index.ts` connects `StdioServerTransport` and nothing else. `mcp/README.md` says "Only the stdio transport. There is no HTTP server and no sign-in." |
| Program | `blazon-mcp` is a `bin` of `@iksnerd/blazon`, one built file `mcp/dist/index.js` with the SDK and zod bundled in |
| SDK | `mcp/package.json` pins `@modelcontextprotocol/sdk` 1.32.2 and `zod` 4.6.7 (exact versions, as the repository does everywhere) |
| What a call does | Each tool runs the blazon command line with `--json` in the brand folder (at most 2 at once, killed after 30 s, output capped at 16 MB, an answer reused for 2 s) and returns what blazon printed. The brand sources and a blazon install must be on disk |
| Tools | Nine tools, all with `readOnlyHint: true`; two resources (`blazon://rules`, `blazon://brand`); one prompt (`build_page`) |
| Trust | The server runs no plugin, refuses a path that leaves the brand folder, strips zero-width, bidirectional and tag characters from answers, and hands blazon only an allowlist of environment variables |
| Registered handlers | `server.ts` registers resources and the prompt through the SDK, and answers `tools/list` and `tools/call` itself with two `setRequestHandler` calls on the lower-level `server`, passing the v1 request schemas |
| Current MCP revision | **2026-07-28** (modelcontextprotocol.io, Versioning). Earlier revisions: 2025-11-25, 2025-06-18, 2025-03-26, 2024-11-05 |
| What 2026-07-28 changes | No `initialize` handshake and no session id. Every request carries its protocol version and the client's capabilities in `_meta`, and Streamable HTTP mirrors them into headers. A server does not send requests to a client. A client may call `server/discover` to learn what a server supports |
| The SDK line that follows it | `@modelcontextprotocol/server` 2.5.0 (released 2026-12-08, `latest` on npm), from the same repository as v1, whose README says v2 "implement[s] the 2026-07-28 MCP spec". Its HTTP entry is `createMcpHandler(factory)`, a web-standard `fetch` handler that builds a fresh server from the factory on every request and keeps nothing between requests |
| What the SDK handler does not do | It validates no `Host`, no `Origin` and no token. It passes along an `authInfo` the host gives it. The SDK documents this and supplies the helpers: `hostHeaderValidationResponse`, `originValidationResponse`, `requireBearerAuth` (for web-standard hosts) and, in `@modelcontextprotocol/node`, `toNodeHandler` with `localhostHostValidation` and `localhostOriginValidation` |
| What the spec requires of an HTTP server | Validate `Origin` on every connection and answer 403 when it is present and invalid (MUST); bind to 127.0.0.1 when running locally (SHOULD); authenticate every connection (SHOULD) |
| Who has asked | A downstream team that deploys its brand book as a container asked on 2026-12-16 for the MCP to be reachable from that deployment, with a token, and for the same answers as stdio |

## Conventions

The key words "MUST", "MUST NOT", "SHOULD", "SHOULD NOT" and "MAY" are to be interpreted as described in BCP 14 [RFC2119] [RFC8174] when, and only when, they appear in all capitals.

## The model

### 1. The library

**Proposed:** use the official SDK, at the v2 line, and no other MCP library.

- It is the reference implementation, published by the protocol's own organization, and the only one the specification's authors keep in step with each revision. The v2 line is the one that targets 2026-07-28.
- Blazon writes none of the transport. A hand-written Streamable HTTP endpoint on the v1 SDK would be sessionful (`Mcp-Session-Id`, one transport per session, a session map to expire), which is the older model and which 2026-07-28 removes.
- The migration touches `mcp/src/index.ts` (stdio entry), `mcp/src/server.ts` (the SDK import, and the two `setRequestHandler` calls, which take a method name such as `'tools/list'` in v2 and no longer a schema object) and the build script that bundles the SDK. The SDK ships a codemod (`@modelcontextprotocol/codemod`) and an upgrade guide for v1 to v2; neither was run for this text, so the size of the change is an estimate from reading `server.ts`, not a measurement.
- Versions are pinned exactly, as the repository does. The package is bundled into `mcp/dist/index.js`, so a consumer installs nothing new.

Third-party layers were considered and are not needed. `mcp-handler` (Vercel) wraps the same SDK for Next.js route handlers; `createMcpHandler` already returns a `fetch` function a route can export, so the wrapper adds a dependency and no capability. `fastmcp` brings its own conventions on top of the SDK. See Alternatives.

### 2. Stdio first, then HTTP, one program

The migration lands first and on its own. Its acceptance is that the stdio server answers every existing test unchanged (`mcp/test/`, including the `tools/list` snapshot), on the 2026-07-28 revision and, through the SDK's legacy posture, for clients that still speak a 2025 revision. Only then is an HTTP mode added.

The HTTP mode is a flag of the existing program, so there is one bundle and one place the tools are defined:

```
blazon-mcp --brand <dir> --http [--port 8081] [--host 127.0.0.1]
           [--allowed-host <name>]... [--allowed-origin <origin>]... [--no-auth]
```

| Part | Rule |
|---|---|
| Endpoint | `POST /mcp`. Any other method on `/mcp` answers 405. `GET /healthz` answers 200 with the server version and nothing else, and needs no token |
| Bind | `127.0.0.1` by default. A `--host` that is not a loopback address MUST come with at least one `--allowed-host`, and the server refuses to start without it |
| Instances | The SDK calls the factory once per request. The server MUST build the tool list and the runner once at start, and the factory MUST only wrap them. In particular the runner's limit of 2 commands at once and its 2-second answer reuse live in the process, so they hold across requests and across clients |
| Protocol | The SDK default: 2026-07-28, and a 2025-era client served statelessly from the same factory (`legacy: 'stateless'`). Every tool is read-only and independent, so a client that expects a session loses nothing. `--legacy reject` is not proposed; see open question 2 |
| Response shape | The SDK default (a JSON body, upgraded to SSE only when a handler sends progress). No tool sends progress today |
| Shutdown | On SIGTERM or SIGINT the server calls the handler's `close()`, kills the blazon commands in flight and exits, as the stdio mode does |

### 3. Authentication

**Proposed:** a shared bearer token, refused-to-start without one, and nothing wider.

- The token comes from the environment variable `BLAZON_MCP_TOKEN` and never from an argument, so it is not in a process listing or a shell history. An unset or empty variable is a start-up error, unless `--no-auth` is given **and** the bind is loopback. A start with `--no-auth` on any other bind is refused.
- The check is `requireBearerAuth` from the SDK, with a verifier that compares the presented token to the configured one in constant time and returns an `AuthInfo` with a fixed client id, the scope `mcp` and an expiry (the SDK answers 401 for a token whose `expiresAt` is unset). A missing or wrong token answers 401 with a `WWW-Authenticate: Bearer` challenge; the body names no part of the expected token.
- A token is read from the `Authorization` header only. It is never accepted in the URL or the body, and never written to a log, an error message or a finding.
- This is not the OAuth flow the specification describes for public servers. A client that can only discover and run OAuth cannot use it; a client that lets the user set a header can (`claude mcp add --transport http <name> <url> --header "Authorization: Bearer ..."` is the documented shape for Claude Code, to be confirmed against its current docs when this is built). The verifier is a single function in the SDK, so a deployment that needs real sign-in replaces it with a JWT or introspection check without changing the rest. Blazon does not become an authorization server and does not ship an identity provider.
- A token proves a caller may read the brand the server holds. It does not name a person. If a deployment needs to know who asked, it needs the OAuth step, and that is a different RFC.

### 4. `Host` and `Origin`

The specification makes `Origin` validation a MUST, and the SDK's handler does none, so the server does both checks before it calls the handler (the SDK helpers `hostHeaderValidationResponse` and `originValidationResponse`).

- On a loopback bind the allowed hosts are the SDK's `localhostAllowedHostnames()`, and the allowed origins its `localhostAllowedOrigins()`.
- On any other bind both lists are exactly what `--allowed-host` and `--allowed-origin` name. A request whose `Host` is not listed gets 403. A request with no `Origin` passes, as the SDK helper defines; a request with an `Origin` that is not listed gets 403.
- These run before the token check, so a request that fails them learns nothing about the token.

### 5. Where it runs

| Place | Fit |
|---|---|
| A process beside the static site, in the same pod or host, with the brand folder and a blazon install on disk, behind the site's reverse proxy | Fits the design as written: the server is a long-lived Node process and spawns the blazon command line as it does over stdio. The proxy forwards `/mcp` to the loopback port, turns response buffering off and sets a read timeout longer than the 30 s command limit |
| A route inside a web framework on a serverless platform (`export const POST = handler.fetch`) | **Not settled.** The handler is a `fetch` function and mounts there. The tools, though, spawn `bin/blazon.js` in a brand folder, so the function needs a Node runtime that may spawn a child process, the brand sources and blazon in its bundle, and a cold start that fits the platform's limit. None of this was tried. A prototype on the project website is the way to learn it |
| In-process, with no child process | Needs the tools to call blazon's core directly. `mcp/` does not import `src/` today (`scripts/layers.json`) and says why in its README: it must stay a thin client of the command line. Changing that is its own decision, not part of this RFC |

The program stays one file in `@iksnerd/blazon`. A deployment image copies the brand folder and installs `@iksnerd/blazon` at the version its build used, and the version line the server reports (`blazon-mcp --version`) is what a deployment compares with the one its static site publishes.

### 6. Compatibility

- `blazon-mcp` with no `--http` is the stdio server. The tools, arguments, answers, resources and prompt do not change, and the `tools/list` snapshot stays byte for byte.
- The npm package keeps its single entry, so a consumer sees a bigger bundle and no new install step. The bundle size before and after is measured when the migration lands and recorded in the changelog fragment.
- A client on an old SDK talks to the stdio server through the legacy posture. That posture is the SDK's, not blazon's, so its limits (no resumable sessions, no server-initiated requests) are the SDK's.

## Security considerations and threat model

A network listener is new for this package, and so is a caller that is not the user who owns the brand folder.

| An attacker who can... | Outcome |
|---|---|
| reach the port and send requests without a token | 401 on every request but `/healthz`, which reveals the version |
| reach the port from a web page in a victim's browser (DNS rebinding) | refused by the `Host` and `Origin` checks before the token check; on loopback the allowed lists are the loopback names only |
| guess or read the token | reads whatever the tools read: token values, rules, findings, fonts, logo data, and the text of a file the brand's outputs list. The tools are read-only and run no plugin, so the token does not give a way to write or run anything |
| send many requests with a valid token | at most 2 blazon commands run at once, each killed after 30 s; the rest wait. A queue with no bound is a way to hold memory, so the server MUST answer 503 when more than a fixed number wait (proposed: 16) |
| put an instruction in a brand's text | the existing defence is unchanged: answers are data, invisible characters are stripped, and the server's instructions say so. It lowers the odds and does not remove them, and it is the same over HTTP as over stdio |
| make `get_outputs` or an asset path read a file outside the brand folder | refused as today (`config-path-outside`); a test sends such a path over HTTP and expects the same refusal |
| run as the user who runs the server | wins, as with every blazon program (RFC 0005, section 10) |

What the HTTP mode does not defend: a token stolen from the environment of the process, a compromised proxy in front of it, and a brand folder that someone with write access has filled with hostile text. It is read-only access to the brand a team already publishes as a book, not a secrets store, and a deployment MUST NOT put a secret in a brand folder it serves.

Logging: the server writes one line per request to standard error (method, path, status, duration, the tool name when there is one) and never the token, a request body or a tool argument.

## Acceptance

Each is a test that runs against the built program.

1. `tools/list` over HTTP equals the existing `mcp/test/__snapshots__/tools-list.json`.
2. Without the token a call answers 401 with a `WWW-Authenticate: Bearer` header; with it, `get_token` and `can_use` answer the same JSON as the stdio server for the same arguments.
3. A request whose `Origin` is not listed answers 403, and a request whose `Host` is not listed answers 403, each with no token check run first.
4. The server refuses to start with no `BLAZON_MCP_TOKEN` and no `--no-auth`, and refuses `--no-auth` on a non-loopback bind.
5. The token never appears in standard error, in a response body or in `/healthz`, tested by sending a recognisable token and searching all three.
6. More than the queue bound of waiting requests answers 503, and the requests in flight finish.
7. A tool argument that names a path outside the brand folder is refused as it is over stdio.
8. `blazon-mcp --version` over stdio and the version in `/healthz` agree.
9. Killing the server leaves no blazon child process running.
10. A `server/discover` request and a request on revision 2026-07-28 are answered; a client on a 2025 revision gets the legacy posture, and the same tool call returns the same result.

## Drawbacks

- **A listener in a package that had none.** Even loopback-only, it is a thing to patch and to explain. The manual has to say who should and should not turn it on.
- **A bundle that follows an SDK in motion.** The v2 packages date from at least October 2026 (the first npm modification times seen are early October), 2.5.0 is eight days old on the date above, and the protocol revision is under five months old. The exact pin and the `tools/list` snapshot limit the surprise; they do not remove it.
- **A shared token is a weak identity.** It is enough for a private deployment and wrong for a public one.
- **A child process per call survives.** The tools still spawn the command line, so the HTTP mode is no faster than stdio, and a serverless mount may not be possible at all.

## Alternatives and prior art

1. **Stay stdio only.** A team that wants the answers runs the server from a checkout, as today. Costs nothing and keeps the package without a listener; it leaves every deployment of a brand book without a way for an agent to reach the deployed copy.
2. **A hand-written HTTP transport on SDK v1.** Rejected: it duplicates what the SDK does, targets an older protocol model with sessions, and would need rewriting at the migration.
3. **`mcp-handler` (Vercel Labs, Apache-2.0).** An adapter for Next.js route handlers, on top of `@modelcontextprotocol/server`. It makes a route a few lines shorter, only in that framework, and adds a dependency on a package that is not from the protocol's organization. Not needed while `createMcpHandler` already gives a `fetch` function. May be reconsidered if a prototype shows the mount is awkward.
4. **`fastmcp` and similar frameworks.** They replace the SDK's server definition with their own, so the nine tool definitions and the 2026-07-28 behaviour would depend on another maintainer. Rejected.
5. **A stdio-to-HTTP bridge process** run beside the unchanged server. Works with any SDK version; adds a second program to trust and ship and a place for the checks to be forgotten. Rejected for the shipped design, and usable by anyone today who does not want to wait.
6. **Full OAuth in the first version.** The specification's resource-server model fits the SDK's `requireBearerAuth` and its protected-resource metadata helpers. It needs an authorization server somebody operates, which blazon does not and should not. Deferred: the verifier is the seam.

## Status

As of 2026-12-16:

| Part | State |
|---|---|
| Stdio server on `@modelcontextprotocol/sdk` 1.32.2 | Built, in `mcp/` |
| Migration to `@modelcontextprotocol/server` 2.x | Not started. The SDK's codemod and upgrade guide were not run for this draft |
| `blazon-mcp --http`, the token, the `Host` and `Origin` checks, `/healthz` | Not built |
| Mount inside a web framework | Not tried |

## Open questions

1. **How large is the migration?** Run the codemod on a branch and record the diff and the bundle size before anything else. The answer decides whether the migration and the HTTP mode ship in one release or two.
2. **Legacy clients over HTTP.** The SDK default serves a 2025-era client statelessly. Should the HTTP mode instead answer them with the unsupported-version error (`legacy: 'reject'`), so a deployment never serves a revision nobody tests? The tools are read-only, so serving them costs little; the cost is a second revision in the test matrix.
3. **Serverless mount.** Can the server run inside a Node function on the platform the project website uses (brand sources and the blazon program in the bundle, a spawn allowed, a cold start under the limit)? A prototype answers it; this RFC does not assume it.
4. **A queue bound and its value.** Is 16 waiting requests the right bound, and should the 503 carry `Retry-After`?
5. **Where the token comes from for a deployment with several.** One token per deployment is enough for the first user. A list of tokens, so one can be rotated without downtime, is a small change if someone needs it.
6. **A published schema for `/healthz`.** It carries the version and nothing else today; a deployment that compares it with another endpoint needs to know the shape stays.

## References

- Model Context Protocol, specification 2026-07-28: Versioning, Transports (Streamable HTTP, "Security & Endpoint"), and the changelog. <https://modelcontextprotocol.io/specification/2026-07-28>
- MCP TypeScript SDK v2, documentation: "Serve over HTTP", "Serve on web-standard runtimes", "Require authorization", "Support legacy clients", "Sessions, state, and scaling", "Upgrading from v1.x to v2". <https://ts.sdk.modelcontextprotocol.io/v2/> (source: `docs/` in <https://github.com/modelcontextprotocol/typescript-sdk>)
- `@modelcontextprotocol/server` 2.5.0 and `@modelcontextprotocol/node` 2.1.2 on npm.
- [RFC 0001: Blazon data model](0001-data-model.md), section 12 `brand.json`.
- [RFC 0005: Plugin protocol](0005-plugin-protocol.md), section 10, the threat model this one follows in form.
- [RFC 2119] Bradner, "Key words for use in RFCs to Indicate Requirement Levels"; [RFC 8174] Leiba, "Ambiguity of Uppercase vs Lowercase in RFC 2119 Key Words".
