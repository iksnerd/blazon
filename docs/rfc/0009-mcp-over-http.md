# RFC 0009: The brand MCP server over HTTP

Status: implemented in 0.17.0 and later, except what the Status table lists as not built or not tried · Scope: how `blazon-mcp` is served to clients that connect to a URL instead of starting a process, which SDK and protocol revision it follows, and what protects it
Numbering: blazon RFCs, starting at 0001. Builds on [RFC 0001](0001-data-model.md) (the data model, whose `brand.json` the tools read). The server itself is described in `mcp/README.md` and in the manual's chapter 20.

## Summary

`blazon-mcp` answers a coding agent's questions about a brand as read-only tool calls. Before this RFC it spoke stdio only, so a client had to start it on the machine that holds the brand folder. A team that deploys its brand book wants a client to connect to a URL instead. This RFC proposes:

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
| What 2026-07-28 changes | No `initialize` handshake and no session id. Every request carries its protocol version and the client's capabilities in `_meta`, and Streamable HTTP mirrors the protocol version, the method and the name into headers (`MCP-Protocol-Version`, `Mcp-Method`, `Mcp-Name`). A server does not send requests to a client. A client may call `server/discover` to learn what a server supports |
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
- The codemod (`@modelcontextprotocol/codemod` 2.5.0, run on a branch on 2026-12-16) made 6 changes in two files, `mcp/src/index.ts` and `mcp/src/server.ts`: the imports, the two `setRequestHandler` calls (which take a method name such as `'tools/list'` in v2, not a schema object) and the prompt's `argsSchema`. It does not see the repository's own tooling that names the v1 package: `mcp/src/version.ts`, `scripts/build-mcp.mjs`, `scripts/typecheck-mcp.mjs`, `THIRD-PARTY-NOTICES.md`, `SECURITY.md`, and 14 files in `mcp/test` that build a v1 `Client` and its transports. Those are part of the migration.
- Versions are pinned exactly, as the repository does. The package is bundled into `mcp/dist/index.js`, so a consumer installs nothing new.

Third-party layers were considered and are not needed. `mcp-handler` (Vercel) wraps the same SDK for Next.js route handlers; `createMcpHandler` already returns a `fetch` function a route can export, so the wrapper adds a dependency and no capability. `fastmcp` brings its own conventions on top of the SDK. See Alternatives.

### 2. Stdio first, then HTTP, one program

The migration lands first and on its own, as a release with the stdio server only. Its acceptance is that the existing tests pass on the new SDK and that the `tools/list` snapshot differs by one thing: the `execution.taskSupport` member is gone, because revision 2026-07-28 removed tasks and the member with them. The server also advertises `tools.listChanged: false`, since the list never changes. The tests in `mcp/test` build a v1-style client, which reaches the server only through the SDK's legacy posture for 2025-era clients, so they prove that path; the migration adds tests with a v2 client for the modern revision. `blazon mcp --check` (`src/cli/commands/mcp-check.ts`) sends a 2025 `initialize` and passes only through the same legacy path, so it is named in the acceptance list. The stdio entry's `server.server.onclose = () => stop(0)` stays as it is. Only then is an HTTP mode added.

The HTTP mode is a flag of the existing program, so there is one bundle and one place the tools are defined:

```
blazon-mcp --brand <dir> --http [--port 8081] [--host 127.0.0.1]
           [--allowed-host <name>]... [--allowed-origin <origin>]... [--no-auth]
           [--legacy <stateless|reject>]
```

| Part | Rule |
|---|---|
| Endpoint | `POST /mcp`. Any other method on `/mcp`, `OPTIONS` included, answers 405: there is no CORS, so a browser client is not supported (section 4). `GET /healthz` answers 200 with `{"ok":true}` and nothing else, no version, and needs no token |
| Bind | `127.0.0.1` by default. A `--host` that is not a loopback address MUST come with at least one `--allowed-host`, and the server refuses to start without it. `--allowed-host` is also accepted on a loopback bind, for a reverse proxy that forwards the public name |
| Instances | The SDK calls the factory once per request. The server MUST build the tool list and the runner once at start, and the factory MUST only wrap them. In particular the runner's limit of 2 commands at once and its 2-second answer reuse live in the process, so they hold across requests and across clients. The factory MUST NOT set `onclose` on the instance it returns: the stdio entry stops the process when its one instance closes, and per-request instances close all the time. The server advertises `tools.listChanged: false` |
| Protocol | The SDK default: 2026-07-28, and a 2025-era client served statelessly from the same factory (`legacy: 'stateless'`). Every tool is read-only and independent, so a client that expects a session loses nothing. `--legacy reject` answers such a client with the SDK's unsupported-version error, for a deployment that serves only the tested revision (open question 2) |
| Response shape | The SDK default (a JSON body, upgraded to SSE only when a handler sends progress). No tool sends progress today |
| Body | A request body over 1 MB is refused with 413 before it is read in full, after the `Host`, `Origin` and token checks |
| Streams | The list never changes, so no client has a reason to hold a stream open. The server MUST bound the open connections, and answers 503 above the bound (proposed: 32) |
| Resources | `blazon://brand` and `blazon://rules` are cut to the same size limit as a tool answer (40 000 characters) over HTTP, with the same notice. Over stdio they stay as they are |
| Cancellation | A client that disconnects stops the blazon child it was waiting for, unless another caller shares the cached answer. The runner takes an `AbortSignal` for this. Per-caller limits wait for per-caller tokens |
| Listener | `node:http` with a short conversion between its request and response and the web-standard `Request` and `Response` the handler takes (about 30 lines in `mcp/src`, tested). `@modelcontextprotocol/node` is not used: it brings `hono` and `@hono/node-server` into a bundle that blazon cannot patch between releases. The one new bundled dependency is the SDK's own `@opentelemetry/api`, listed in `THIRD-PARTY-NOTICES.md` |
| Shutdown | On SIGTERM or SIGINT the server calls the handler's `close()`, kills the blazon commands in flight and exits, as the stdio mode does |

### 3. Authentication

A shared bearer token, refused-to-start without one, and nothing wider. Built: `mcp/src/http/guard.ts`.

- The token comes from the environment variable `MCP_SERVER_TOKEN` and never from an argument, so it is not in a process listing or a shell history. The name is deliberately outside the `BLAZON_*` family, which the server hands to every blazon child (`ENV_ALLOWED` in `mcp/src/blazon.ts`); the server also deletes the variable from `process.env` once it has read it, and a test searches a child's environment for the token. A second variable, `MCP_SERVER_TOKEN_PREVIOUS`, is read and removed the same way, so one token can be rotated without downtime (open question 5): a request is accepted when it carries either, and the server refuses to start with a previous token and no current one, or with two equal tokens. The previous token never makes `--no-auth` legal. An unset or empty variable is a start-up error, unless `--no-auth` is given **and** the bind is loopback **and** no `--allowed-host` or `--allowed-origin` is set. Any other `--no-auth` is refused, because a reverse proxy that rewrites `Host` to the upstream's would otherwise turn an unauthenticated loopback server into a public one.
- The check is `requireBearerAuth` from the SDK, with a verifier that hashes the presented token and each configured token and compares the digests in constant time (`timingSafeEqual` throws on unequal lengths); it compares every digest and does not stop at the first match, and returns an `AuthInfo` with a fixed client id, the scope `mcp` and an `expiresAt` set to now plus a short interval on every request (the SDK answers 401 for a token whose `expiresAt` is unset, and a fixed value would expire for everyone). A missing or wrong token answers 401 with a `WWW-Authenticate: Bearer` challenge; the body names no part of the expected token.
- A token is read from the `Authorization` header only. It is never accepted in the URL or the body, and never written to a log, an error message or a finding.
- This is not the OAuth flow the specification describes for public servers. A client that can only discover and run OAuth cannot use it; a client that lets the user set a header can (`claude mcp add --transport http <name> <url> --header "Authorization: Bearer ..."` is the documented shape for Claude Code, to be confirmed against its current docs when this is built). The verifier is a single function in the SDK, so a deployment that needs real sign-in replaces it with a JWT or introspection check without changing the rest. Blazon does not become an authorization server and does not ship an identity provider.
- A token proves a caller may read the brand the server holds. It does not name a person. If a deployment needs to know who asked, it needs the OAuth step, and that is a different RFC.

### 4. `Host` and `Origin`

The specification makes `Origin` validation a MUST, and the SDK's handler does none, so the server does both checks before it calls the handler (the SDK helpers `hostHeaderValidationResponse` and `originValidationResponse`).

- On a loopback bind the allowed hosts are the SDK's `localhostAllowedHostnames()`, and the allowed origins its `localhostAllowedOrigins()`.
- On any other bind, and on a loopback bind where `--allowed-host` is given, the lists are exactly what `--allowed-host` and `--allowed-origin` name. The server sends no CORS headers and answers `OPTIONS` with 405, so a browser client cannot pass a preflight: that is out of scope for this RFC, and the manual says so. `--allowed-origin` is for non-browser tools that send an `Origin` header. A request whose `Host` is not listed gets 403. A request with no `Origin` passes, as the SDK helper defines; a request with an `Origin` that is not listed gets 403.
- These run before the token check, so a request that fails them learns nothing about the token.

### 5. Where it runs

| Place | Fit |
|---|---|
| Local development, beside `blazon dev` | `blazon-mcp --http --no-auth` on loopback fits as written. Each call runs the blazon command line against the brand folder, so an agent sees an edit as soon as it is saved; only the 2-second answer reuse sits between. A client that can start a process already has stdio, so this is for clients that connect to a URL and for several agents sharing one server. `blazon dev --mcp` starts the same listener on loopback beside the dev server, prints its URL, and stops with it. It is off unless the flag is given: blazon starts nothing by itself |
| A container image built and deployed by a pipeline (for example Azure DevOps), with the static site in an nginx image | Needs a second container, because the site's runner has no Node. On Kubernetes that is a sidecar in the same pod with the reverse proxy forwarding `/mcp` to its loopback port (response buffering off, a read timeout longer than the 30 s command limit). On a platform without pods (App Service, Container Apps) it is a separate small app and a separate URL. The image is a Dockerfile stage on `node:24` that installs `@iksnerd/blazon` at the version the site build used, copies the brand folder and runs `blazon-mcp --http` as a non-root user. The token comes from the platform's secret store at run time (a Key Vault reference or a pipeline variable group), never from a build argument or an `ENV` line, which an image layer keeps. The pipeline compares the MCP image's blazon version with the one the static site published, so they cannot drift |
| A route inside a web framework, as in a brand book built on Next.js and deployed in one container image (a route that exports one guarded `fetch`, the checks of sections 3 and 4 around `handler.fetch`, never the bare handler) | **Tried in a container, not settled on a serverless platform.** The handler is a `fetch` function and mounts there. The tools spawn `bin/blazon.js` in a brand folder, so the process needs Node, the brand sources and blazon with its whole dependency closure. On 2026-12-16 the project website ran this as `/mcp` in a Docker image of a Next.js standalone server, and its smoke test passed: a page, 401 without a token header, 404 with no token set, `tools/list`, a real tool call, and the token in no image layer. The standalone trace copies the blazon package but not the packages it imports, so the closure is added to `outputFileTracingIncludes` from `package-lock.json`. On a serverless platform the questions of whether a function may start a process, how large its bundle may be and whether a cold start fits the limit are still open |
| In-process, with no child process | Needs the tools to call blazon's core directly. `mcp/` does not import `src/` today: its README says it must stay a thin client of the command line, and `npm run gen:mcp` copies the operations list because the package cannot import `src/`. Changing that is its own decision, not part of this RFC |

The program stays one file in `@iksnerd/blazon`. A deployment image copies the brand folder and installs `@iksnerd/blazon` at the version its build used, and the version line the server reports (`blazon-mcp --version`) is what a deployment compares with the one its static site publishes.

### 6. One definition of the tools

The nine tools are not defined again for HTTP. They come from one list, `src/core/operations/list.ts`, from which the command line, the stdio server and the skills' tests are all read: an operation has its tool name, title, description and `inputSchema`, a `cli` entry for the command, and one check of the arguments (`checkAgainst`) that runs on both surfaces. `mcp/` cannot import `src/`, so `npm run gen:mcp` writes a copy of what it needs into `mcp/src/generated/`, and `test/core/operations-mcp.test.ts` fails when the copy is stale. HTTP is a third way of carrying the same server, not a third definition.

What this RFC adds is one more thing to keep single: the guarded `fetch` of sections 2 to 4 (the SDK handler with the `Host`, `Origin` and token checks, the body cap and the queue bound around it). The command line's listener and a framework route both use it, so a security rule is written once.

- **Packaging.** A framework route imports the guarded `fetch`; the bundled `mcp/dist/index.js` is a command line with no exports. The package therefore needs a second entry, for example `@iksnerd/blazon/mcp`, built from the same sources, with the SDK in the bundle for the command line and as a dependency for the import (open question 7).
- **Hand-written copies.** The tool tables in `mcp/README.md` and in the manual's chapter 20 repeat the list by hand, and their text is not generated. A test that every tool of the list appears in each, and a table written from the list as `npm run checks-docs` writes the finding tables, would close that. It is a separate small change and does not block this RFC.
- **The sibling specification.** The operation shape here is the one a specification the maintainers also keep describes for hosts that offer the same operation as a command and as an MCP tool. That text is pinned to MCP revision 2025-11-25; moving blazon to 2026-07-28 (the removed `execution` member in particular) is a reason to give it a new draft, in its own repository, and not a change to this one.

### 7. Compatibility

- `blazon-mcp` with no `--http` is the stdio server. The tools, arguments, answers, resources and prompt do not change, and the `tools/list` snapshot stays byte for byte.
- The npm package keeps its single entry, so a consumer sees a bigger bundle and no new install step. The bundle size before and after is measured when the migration lands and recorded in the changelog fragment.
- A client on an old SDK talks to the stdio server through the legacy posture. That posture is the SDK's, not blazon's, so its limits (no resumable sessions, no server-initiated requests) are the SDK's.

### 8. The bundle and the discovery file

A deployment that serves the brand book as a static site and runs `blazon-mcp` in a container needs the same sources and the same blazon in both. Two optional keys of `blazon.json` (RFC 0001 section 14) make `blazon build` write what the container needs. A build plugin cannot do it: it receives `brand.json`, never the source files.

- `mcp.bundleDir`, a folder of the project, is emptied and rewritten by every `blazon build` (not `blazon tokens`), after the site and the build plugins. It holds, in a `brand/` folder, a copy of each file the build reads (the inputs of RFC 0001 section 4: the config file, the token, doc and asset folders, the resolver and the files it names, the logo and font files, an icon set's categories file) and, next to `brand/`, `blazon-mcp-bundle.json` (its `files` are relative to `brand/`): `{ "blazon": "<version>", "files": [sorted paths], "digest": "<sha256 over the sorted paths and bytes>" }`. It leaves out `.git`, `node_modules`, `.env*`, anything outside the project, the build outputs and `blazon.lock`, which pins a commit that a container running the recorded version cannot be at. An icon set's package in `node_modules` is not copied: the container installs it. The same sources give the same bytes: the manifest has no date and no absolute path. The container runs `blazon-mcp --brand <bundle>/brand` with the blazon version the manifest names.
- The folder is a Docker build context. The build also writes into it a `Dockerfile` (the example of section 5 with `ARG BLAZON_PACKAGE` pinned to `@iksnerd/blazon@<the version that built the book>`, `COPY brand/ /srv/brand/`, the token only from the environment at run time), a `.dockerignore` (leaves out `README.txt`, `proxy/` and `pod.example.yaml`, not the manifest), `proxy/Caddyfile.snippet` and `proxy/nginx.conf.snippet` (a `/mcp` route to port 8081 that passes the original `Host`, allows 300 seconds and switches buffering off), `pod.example.yaml` (a Pod with the token from a `secretKeyRef`, `/healthz` probes, `runAsNonRoot` and `runAsUser: 1000`) and `README.txt`. They have no date, absolute path or token. One image that runs the proxy and the server together is not built.
- The bundle holds private source files. `blazon build` refuses a `bundleDir` that is, holds or sits inside an input folder, that sits inside the site folder (a static host would serve it), or that holds the site or the token outputs (`output-dirs-overlap`).
- `mcp.url`, the public address of the server (https, ending in `/mcp`; http for localhost), makes `blazon build` write `api/mcp.json` into the site: `{ "auth": { "scheme": "bearer" }, "format": "blazon-mcp", "protocolVersion": "2026-07-28", "transport": "streamable-http", "url": "<url>", "version": 1 }`. It holds no token. An agent that reads the site finds the server from it.
- `blazon mcp --print-config --url <url>` prints the HTTP client entry for Claude Code (`.mcp.json` with `"type": "http"` and an `Authorization: Bearer ${BRAND_MCP_TOKEN}` header, and the `claude mcp add --transport http --scope user` command). It reads no secret.

With neither key a build writes none of this.

## Security considerations and threat model

A network listener is new for this package, and so is a caller that is not the user who owns the brand folder.

| An attacker who can... | Outcome |
|---|---|
| reach the port and send requests without a token | 401 on every request but `/healthz`, which reveals the version |
| reach the port from a web page in a victim's browser (DNS rebinding) | refused by the `Host` and `Origin` checks before the token check; on loopback the allowed lists are the loopback names only |
| guess or read the token | reads whatever the tools read: token values, rules, findings, fonts, logo data, and the text of a file the brand's outputs list. The tools are read-only and run no plugin, so the token does not give a way to write or run anything |
| read a blazon child's environment | the child gets only the allowlist, and `MCP_SERVER_TOKEN` is outside it and deleted from the server's own environment after start-up |
| put the server behind a proxy that rewrites `Host` | on a loopback bind with `--no-auth` this would make an open server public, so `--no-auth` is refused whenever `--allowed-host` or `--allowed-origin` is set |
| ask for a very large resource or hold many streams open | resources are cut to the tool answer limit over HTTP, bodies are capped at 1 MB, and open connections are bounded |
| send many requests with a valid token | at most 2 blazon commands run at once, each killed after 30 s; the rest wait. A caller that disconnects stops its child, so repeated cancelled slow calls do not hold the slots. A queue with no bound is a way to hold memory, so the server MUST refuse a call when more than a fixed number wait (16): the call fails with a tool error that asks the caller to try again, not an HTTP 503 |
| put an instruction in a brand's text | the existing defence is unchanged: answers are data, invisible characters are stripped, and the server's instructions say so. It lowers the odds and does not remove them, and it is the same over HTTP as over stdio |
| make `get_outputs` or an asset path read a file outside the brand folder | refused as today: `get_outputs` answers `invalid-option-value` ("leaves the outputs folder", `src/core/read/outputs.ts`) and a config path that leaves the brand folder is `config-path-outside`; a test sends each over HTTP and expects the same refusal |
| run as the user who runs the server | wins, as with every blazon program (RFC 0005, section 10) |

What the HTTP mode does not defend: a token stolen from the environment of the process, a compromised proxy in front of it, and a brand folder that someone with write access has filled with hostile text. It is read-only access to the brand a team already publishes as a book, not a secrets store, and a deployment MUST NOT put a secret in a brand folder it serves.

Logging: the server writes one line per request to standard error (method, path, status, duration, the tool name when there is one) and never the token, a request body or a tool argument. The tool name comes from the parsed request after validation, not from the client-controlled `Mcp-Name` header, and is truncated.

## Acceptance

Each is a test that runs against the built program.

1. `tools/list` over HTTP equals the refreshed `mcp/test/__snapshots__/tools-list.json`, which differs from today's only by the removed `execution` member.
2. Without the token a call answers 401 with a `WWW-Authenticate: Bearer` header; with it, `get_token` and `can_use` answer the same parsed `structuredContent` as the stdio server for the same arguments (the wire encoding of a structured result differs by protocol era, so the bytes are not compared).
3. A request whose `Origin` is not listed answers 403, and a request whose `Host` is not listed answers 403, each with no token check run first.
4. The server refuses to start with no `MCP_SERVER_TOKEN` and no `--no-auth`, refuses `--no-auth` on a non-loopback bind, and refuses `--no-auth` together with `--allowed-host` or `--allowed-origin`.
5. The token never appears in standard error, in a response body, in `/healthz` or in the environment of a blazon child, tested by sending a recognisable token and searching all four.
6. With a stub blazon program that answers slowly (`BLAZON_BIN`) and requests that differ in their arguments, so the 2-second cache does not merge them, more than the queue bound of waiting calls fails the extra call with a try-again tool error and the calls in flight finish.
7. `get_outputs` with a file that leaves the outputs folder answers `invalid-option-value`, and a config path that leaves the brand folder is refused with `config-path-outside`, as over stdio.
8. A call through `initialize`-less revision 2026-07-28 reports the same server version as `blazon-mcp --version` over stdio; `/healthz` carries no version.
9. After SIGTERM or SIGINT no blazon child process is left running. (SIGKILL of the server cannot be covered: the children are orphaned.)
10. A `server/discover` request and a request on revision 2026-07-28 are answered; a client on a 2025 revision gets the legacy posture, and the same tool call returns the same parsed result.
11. `blazon mcp --check` passes against the migrated stdio server (it uses the legacy path).
12. A request with a `Host` the proxy rewrote to the upstream name is refused 403 when `--allowed-host` names only the public name.
13. A body over 1 MB answers 413; a request above the open-request bound answers 503; a client that disconnects mid-call stops its blazon child.
14. `mcp/test` includes a client of the modern revision, not only the v1-style client the tests use today.

## Drawbacks

- **A listener in a package that had none.** Even loopback-only, it is a thing to patch and to explain. The manual has to say who should and should not turn it on.
- **A bundle that follows an SDK in motion.** `@modelcontextprotocol/server` was first published on 2026-04-01 (npm), 2.5.0 is eight days old on the date above, and the protocol revision is under five months old. The exact pin and the `tools/list` snapshot limit the surprise; they do not remove it.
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
| Stdio server on `@modelcontextprotocol/server` 2.5.0, tested with a client on 2026-07-28 | Built, in `mcp/` (`mcp/test/server-modern.test.ts`) |
| `blazon-mcp --http`, the token, the `Host` and `Origin` checks, `/healthz`, body cap, open-request bound | Built: `mcp/src/http/guard.ts`, `mcp/src/http/serve.ts` |
| A second token for rotation (`MCP_SERVER_TOKEN_PREVIOUS`, `previousToken`) and `--legacy <stateless\|reject>` (`legacy`) | Built: `mcp/src/http/guard.ts` |
| Cancellation on disconnect, bound on waiting calls, resource cut over HTTP | Built: `mcp/src/blazon.ts`, `mcp/src/server.ts` |
| Container image | Built as an example, checked by `scripts/smoke-container.mjs`: `examples/mcp-container/Dockerfile` |
| Package entry `@iksnerd/blazon/mcp` (`createBrandMcp`) | Built: `mcp/src/handler.ts`, `mcp/dist/handler.js`. Not tried on a hosting platform |
| `blazon dev --mcp`, `--mcp-port` | Built: `src/server/dev-mcp.ts` (the child process of `blazon-mcp --http --no-auth` on loopback) |
| `mcp.bundleDir`: the bundle of sources and `blazon-mcp-bundle.json` (section 8) | Built: `src/builder/mcp-bundle.ts`, refusals in `src/core/outputs.ts` (`test/build/mcp-bundle.test.ts`). The server answers the handshake and a tool call on a bundle (`mcp/test/server-bundle.test.ts`). Not tried in a container image (see the next row) |
| The bundle as a Docker build context: `Dockerfile` with the pinned version, `.dockerignore`, `proxy/` snippets, `pod.example.yaml`, `README.txt` (section 8) | Built: `src/builder/mcp-context.ts` (`test/build/mcp-context.test.ts`; `test/docs/mcp-container-documented.test.ts` holds the Dockerfile to the example). The generated image was built and run in Docker on one machine, with a tarball of this checkout as `BLAZON_PACKAGE`: no token and a wrong token gave 401, a wrong `Host` gave 403, `tools/list`, `get_token` and `check_brand` answered on the bundled sources, the token was in no log line or image layer, and a rotated token pair worked. It was not built from the npm package, and the snippets and the pod were not run against Caddy, nginx or a cluster. One image with the proxy and the server in it: not built |
| `mcp.url`: `api/mcp.json` in the site (section 8) | Built: `src/builder/mcp-bundle.ts`, `src/builder/site-builder.ts`. No client reads the file yet |
| `blazon mcp --print-config --url` (section 8) | Built: `src/core/mcp-config.ts`. Claude Code only |
| Mount inside a web framework | Built and tried in a Docker image of a Next.js standalone server (the project website, `npm run smoke:docker` there; image 616 MiB). Not tried on a serverless platform, behind a reverse proxy, or for cancellation on disconnect under `next start` |

## Open questions

1. ~~**How large is the migration?**~~ Decided on 2026-12-16: the codemod made 6 changes in two files, and the repository's own tooling and 14 tests need hand changes (section 1). The migration ships alone, as a stdio-only release, before the HTTP mode.
2. ~~**Legacy clients over HTTP.**~~ Decided on 2026-12-16: the default stays `legacy: 'stateless'`, so a 2025-era client is served. `--legacy reject` (option `legacy` of `createBrandMcp`) answers such a client with the SDK's unsupported-version error, for a deployment that serves only the revision that is tested. Original question: should the HTTP mode answer them with the unsupported-version error, so a deployment never serves a revision nobody tests? The tools are read-only, so serving them costs little; the cost is a second revision in the test matrix.
3. **Serverless mount.** Answered for a container image on 2026-12-16 (section 5). Still open for a Node function on a serverless platform: a spawn allowed, the brand sources and the blazon program with its dependencies inside the bundle limit, and a cold start under the limit. This RFC does not assume it.
4. ~~**A queue bound and its value.**~~ Decided on 2026-12-16: 16 waiting calls, refused with a tool error. The 503 is kept for the bound on open requests.
5. ~~**Where the token comes from for a deployment with several.**~~ Decided on 2026-12-16: accept two, the current token in `MCP_SERVER_TOKEN` and the one being retired in `MCP_SERVER_TOKEN_PREVIOUS` (option `previousToken`), not a list. Rotation is four steps: set both, redeploy, move the clients, drop the previous token at the next deploy. Original question: a list of tokens, so one can be rotated without downtime, is a small change if someone needs it.
6. ~~**A published schema for `/healthz`.**~~ Decided on 2026-12-16: `/healthz` answers `{"ok":true}` and no version, so a probe learns nothing it can use against the server. The version is in the server info an authenticated client receives.
7. ~~**A second package entry.**~~ Decided on 2026-12-16: a subpath export, `@iksnerd/blazon/mcp`, which keeps one version number and one release. The entry imports no framework.
8. ~~**`blazon dev --mcp` and the dev server's port.**~~ Decided on 2026-12-16: a free port by default, printed on the `MCP:` line, and `--mcp-port <n>` for a fixed one. Original question: Should the listener pick a free port and print it, or take `--mcp-port`? A fixed default would collide with a second dev server on the same machine.

## References

- Model Context Protocol, specification 2026-07-28: Versioning, Transports (Streamable HTTP, "Security & Endpoint"), and the changelog. <https://modelcontextprotocol.io/specification/2026-07-28>
- MCP TypeScript SDK v2, documentation: "Serve over HTTP", "Serve on web-standard runtimes", "Require authorization", "Support legacy clients", "Sessions, state, and scaling", "Upgrading from v1.x to v2". <https://ts.sdk.modelcontextprotocol.io/v2/> (source: `docs/` in <https://github.com/modelcontextprotocol/typescript-sdk>)
- `@modelcontextprotocol/server` 2.5.0 and `@modelcontextprotocol/node` 2.1.2 on npm.
- [RFC 0001: Blazon data model](0001-data-model.md), section 12 `brand.json`.
- [RFC 0005: Plugin protocol](0005-plugin-protocol.md), section 10, the threat model this one follows in form.
- [RFC 2119] Bradner, "Key words for use in RFCs to Indicate Requirement Levels"; [RFC 8174] Leiba, "Ambiguity of Uppercase vs Lowercase in RFC 2119 Key Words".
