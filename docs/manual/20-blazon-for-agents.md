# Blazon for agents (MCP)

← [Manual index](index.md)

A coding agent that builds a site from a brand can ask blazon questions as tool calls over the Model Context Protocol (MCP), instead of running commands and reading their output. The server is a small program of its own, `blazon-mcp`, that ships inside the blazon package. It runs the read commands of [chapter 19](19-building-a-website.md) with `--json` and returns what they print. It is one file (`mcp/dist/index.js` in the package) with the MCP SDK and zod bundled in at build time, so `npm install @iksnerd/blazon` adds no package for it, and `blazon-mcp` is one more program npm links next to `blazon`. The npm package `@iksnerd/blazon-mcp` is not published; the server is part of `@iksnerd/blazon`.

## Start the server

Install blazon, and the server is there:

```bash
npm install @iksnerd/blazon
npx blazon mcp --check --brand ./my-brand
```

A clone of the repository builds it with `npm ci && npm run build`, which writes `mcp/dist/index.js` (or `npm run build -w mcp` for the server alone).

Then let blazon print the config for your client. `blazon mcp --print-config` writes no file; it prints what to paste or run:

```bash
blazon mcp --print-config --client claude-code --brand ./my-brand
```

`--client` is `claude-code` (the default), `claude-desktop`, `cursor` or `vscode`; an unknown client exits 2. `--brand` is the brand folder, written into the config as an absolute path; without it the server reads the folder the client starts it in. `--json` prints the same as one document, `command` and `passed` first, with a `snippets` list of `{ kind, label, text }`.

`--name` is the name the client lists the server under, and the prefix of its tool names. By default it is the brand's title as a slug with `-brand` (a brand titled `Acme` or `Acme Brand Book`, the title a new project gets, is `acme-brand`; a title that already says brand in another way, such as `Acme Brand Guidelines`, is kept as `acme-brand-guidelines`). Two brands then sit side by side in one client's config, and an agent sees whose tools it calls. A brand with no title of its own, no `blazon.json`, or a config that does not load gets `blazon`. `--name` takes letters, digits, hyphens and underscores, 64 at most, starting with a letter or digit, and exits 2 for anything else.

What each client takes (checked against the clients' documentation on 2026-11-09):

| Client | What blazon prints |
|---|---|
| Claude Code | a `claude mcp add --scope project ... --transport stdio <name> -- ...` command, which writes `.mcp.json` at the project root, and the `.mcp.json` entry (`mcpServers`) |
| Claude Desktop | an entry for `claude_desktop_config.json` (`mcpServers`; macOS `~/Library/Application Support/Claude/`, Windows `%APPDATA%\Claude\`) |
| Cursor | an entry for `.cursor/mcp.json`, or `~/.cursor/mcp.json` for every project (`mcpServers`, with `type`) |
| VS Code | a `code --add-mcp` command, and an entry for `.vscode/mcp.json` (`servers`, with `type`) |

The command is the same from an npm install and from a clone: `node`, the server file of the blazon that runs the command (`<blazon>/mcp/dist/index.js`), `--brand`, and `BLAZON_BIN` naming that blazon's `bin/blazon.js`. If that file is missing from an install (a stale or damaged install), `blazon mcp --print-config` prints no command: it says that the install is incomplete and to reinstall, and exits 1 (`--json` answers `passed: false` with the same `note`). `blazon mcp --check` fails the `built` check with the same words. In a clone that has not built the server, it prints the command with a note to run `npm run build -w mcp`.

A registration made earlier against a source clone keeps running that clone after `npm install` moves a book to a newer blazon, so an agent can keep getting the old tool schemas. `blazon mcp --check` now says when the registered file is not this install's, and `blazon mcp --print-config` prints the command that registers this one. To see what changed between versions, read `CHANGELOG.md` in the installed package (`node_modules/@iksnerd/blazon/CHANGELOG.md`).

To start the server without writing a config, `npx -y -p @iksnerd/blazon blazon-mcp --brand ./my-brand` runs it from the package. `blazon-mcp --version` prints blazon's version and the versions of the MCP SDK and zod that the file carries.

`blazon dev` shows the same snippets in the brand book: the "Connect your agent" button in the top bar opens a panel with a tab for each client and a copy button on each snippet, with this project's folder as the brand. The dev server provides them at `/__blazon/mcp-config`. A static site has no such answer, so it has no button.

A hand-written entry looks like this (Cursor and other clients that read a JSON file):

```json
{
  "mcpServers": {
    "blazon": {
      "type": "stdio",
      "command": "node",
      "args": ["/path/to/node_modules/@iksnerd/blazon/mcp/dist/index.js", "--brand", "/path/to/brand"],
      "env": { "BLAZON_BIN": "/path/to/node_modules/@iksnerd/blazon/bin/blazon.js" }
    }
  }
}
```

VS Code's `.vscode/mcp.json` uses `servers` in place of `mcpServers`. Leave out `env` when `blazon` is on the client's `PATH`.

The server talks over standard input and output. `--brand <folder>` or `--brand=<folder>` (or the environment variable `BLAZON_BRAND`) names the brand folder; it defaults to the folder the client starts the server in. `BLAZON_BIN` names the blazon program; without it the server runs the `bin/blazon.js` of the package it ships in, and only when that file is not there, `blazon` on `PATH`.

**Use a brand folder you trust.** The server runs no plugin: `check_brand` is `blazon check --no-plugins`, and the other tools run read commands that never start one, so the plugins `blazon.json` names are not run, and `blazon.json` is plain JSON that is read as data. What the brand says does reach your agent, as tool results: token names and values, rule text and finding messages. A brand can try to put instructions there. The server's instructions tell the model to read that text as data, and the server removes zero-width, bidirectional and Unicode tag characters from every answer and says how many in `warnings`. That makes an instruction harder to hide; it does not stop a plain sentence in a rule. The server hands the blazon program only an allowlist of the environment (`PATH`, `HOME`, `USERPROFILE`, `TMPDIR`, `TEMP`, `TMP`, `LANG`, `LC_*`, `BLAZON_*`, `NO_COLOR` and a few Windows names), so secrets in the client's environment do not reach it.

## Check that it works

An agent can learn in one command whether the server is ready. `blazon mcp --check` writes no file and changes no config:

```bash
blazon mcp --check --brand ./my-brand
```

It runs four checks, and each one that does not pass names a `fix` command:

| Check | What it tests | Fix when it fails |
|---|---|---|
| `built` | `mcp/dist/index.js` exists in this blazon's package (an npm install ships it; a clone builds it; an install that lost it says it is incomplete) | `npm install @iksnerd/blazon` for an install, `npm ci && npm run build -w mcp` at the root of a clone |
| `blazon` | the server can find blazon: `BLAZON_BIN` when set, else this package's `bin/blazon.js`, else `blazon` on `PATH`; the answer says which was used | `export BLAZON_BIN=<this blazon's bin/blazon.js>` |
| `handshake` | the server starts on the brand, answers `initialize` and `tools/list` with every tool by name, and answers `check_brand` with a limit of 1. The server is stopped afterwards, and killed after 30 seconds if it does not answer | rebuild, then run the check again |
| `registered` | the chosen client's config has a server named for this brand (`acme-brand`, or the `--name` given) or the older name `blazon` (`--client`, default `claude-code`) and the entry runs this install's `mcp/dist/index.js`. Of an entry it keeps one thing, the script file it runs (the first argument that names an existing `.js` or `.mjs` file, with `~`, relative parts and symlinks resolved); no other argument, no environment value and no token is kept or printed | `blazon mcp --print-config --client <client> --brand <dir>` |

`registered` has four states. `same`: the entry runs this install's file, and the check passes. `different`: it runs another file (a clone you built by hand, an older install), and the finding names the client, that file and this install's file. `unknown`: no script path could be read from the entry (an `npx` or `blazon-mcp` form, a file that is not there), and it says "could not tell which file it runs" rather than guess; nothing is run to find out. `none`: no server named for this brand (or `--name`), and none named `blazon`, in the client's config. Only `same` passes, and none of the four changes the exit status: it is a finding, not a failure. The server works, and the client has not been told about this install yet. `passed` covers the first three checks only. `--brand` defaults to the current folder. It looks for the client's files in the current folder and the brand folder (`.mcp.json`, `.cursor/mcp.json`, `.vscode/mcp.json`) and in the user's files (`~/.claude.json`, Claude Desktop's `claude_desktop_config.json`, `~/.cursor/mcp.json`, VS Code's user `mcp.json`).

`--json` prints one document, `command` and `passed` first, then `mode`, `client`, `brand`, `runsPlugins` (always `false`), `trust`, `registered` (true when an entry named for the brand, or `blazon`, exists, in any state) and the `checks` list of `{ name, passed, detail, fix }`. The `registered` check also holds `state` (`same`, `different`, `unknown` or `none`), `sameServer` (`true`, `false`, or `null` when the state is `unknown` or `none`), `found`, `files`, and, once the entry is read, `installPath` (this install's server file) and, for `different`, `registeredPath` (the file the entry runs). Exit status: 0 when the server is ready, 1 when it is not, 2 for an unknown client, a brand folder that does not exist, or `--check` given with `--print-config` or with neither flag.

**The check reads the brand.** The handshake makes the server compile the brand and check it without plugins. It starts no plugin, but run `--check` only on a brand folder you trust, as described above.

## The tools

All nine are read-only (`readOnlyHint: true`) and write nothing.

| Tool | Runs | Use it to |
|---|---|---|
| `check_brand` | `blazon check --no-plugins` | see the findings and counts (`severity` keeps only findings at that level or worse; the counts stay whole), once per session, before you trust a value; the server's instructions put it first. Plugins do not run, so the counts can be lower than `blazon check` prints, but only for a plugin with a `check` role (of the plugins blazon ships, `blazon.copy`, `blazon.favicons` and `blazon.shadcn`); build-only plugins such as `blazon.tailwind` add no finding. When `blazon.json` lists plugins, `pluginsSkipped` and a line in `warnings` name all of them, since a role is known only by starting the plugin, and `rulesNotRun` gives the code pattern of each (`blazon.copy/*` for `blazon.copy`): a plugin's finding codes start with its name and a slash, so a rule that matches one did not run, and its absence from `findings` does not mean the brand is clean of it. `byRule` groups the findings by code, worst severity first and then the larger count, each with its `count` and one `example` (`path` and `message`, cut to 80 and 120 characters), so a brand with many warnings is readable without reading the list. It counts every finding the check returned, not only the `limit` kept. Not for reading a value |
| `list_tokens` | `blazon list [group] [--type t] [--tier t] [--theme name] [--context modifier=name]` | find a token path, or read many values at once, for the brand, a group, one type or one tier (`primitive`, `semantic`, `component`); `theme` gives the values in a resolver theme and `context` in a context of any modifier, such as `surface=landing`; `themes` and `contexts` in the answer name what the brand has |
| `get_token` | `blazon get <path> [--theme name] [--context modifier=name]` | read the value, type, CSS variable names and rules of one token whose path you know, optionally as a resolver theme or any other context resolves it |
| `get_rules` | `blazon rules [path]` | learn what a token, a group or the whole brand allows and forbids |
| `can_use` | `blazon can <fg> <bg>` or `--pair fg:bg` | ask whether one color token may be text on another (`role: "ui"` for a border or focus ring), with the rule behind the answer. `pairs` takes up to 50 `{ fg, bg }` in one call and answers `results`, one for each in order; `alpha` (0 to 1) measures the foreground at that opacity. `verbose: false` leaves out the `checks` of an allowed answer. `context` (`surface=landing`) judges the pair in a context of any modifier. Pairs are only those a token group lists in `pairs`; component tokens are not read for them |
| `measure_contrast` | `blazon contrast <fg> <bg>` | measure the contrast of one color token on another, optionally with one translucent token blended over the background (`with` and `withAlpha`, together), for a tint or glow no token names. `alpha` is the foreground's own opacity, not the tint's. `context` measures in a context of any modifier. It is a measurement, not a verdict: the answer has `ratio`, `level`, `nonText`, `seen` and `brandPairs` (the pairs listed for the base background) and never `allowed`. Only `can_use` says whether the brand allows a pair. A gradient is not measured: pass its strongest point as `with` and `withAlpha` |
| `get_fonts` | `blazon fonts` | find the stylesheets and font files to load, and whether each family a token names is loaded; with `css` (and `base`, the URL prefix) also `fontFace`, the `@font-face` rules |
| `get_logo` | `blazon logo` | read the logo variants and their rules before you place a logo. Give `on`, a background color token (`--on` on the command line), and the answer has `pick`: the file to place there, or a `refused` that says why none is. `lockup` (`--lockup`) limits the choice to one lockup |
| `get_outputs` | `blazon outputs` | find the files `blazon tokens` or `blazon build` wrote (the generated CSS, `tokens.json`, each plugin's folder) with their absolute paths and whether each is `fresh` or `stale`, and which configured plugins have no folder, and the command that fixes a stale or empty folder. `file` (a path under the outputs folder, as listed) also returns that file's `text`, cut at 40 000 characters with `truncated`; a file that is not text, or that leaves the outputs folder, is refused. It only reads: it starts no plugin, writes nothing and computes no CSS, so a missing or stale file is fixed by running the command it names. Use it to read generated CSS instead of copying hex values or gradient strings by hand |

Every tool returns blazon's JSON twice: as structured content that matches the tool's output schema, and as the same compact JSON in a text block. Differences from the command line:

- A denied `can_use` is a normal answer with `allowed: false` and the reason. The command exits 1 for it; the tool does not fail. A pair whose contrast cannot be measured is an error, not a denial, unless a usage rule already denies it: a translucent background, or a token that is not a color.
- `get_outputs` is the only tool that reads files blazon wrote earlier and not the brand: its `fresh` and `stale` compare timestamps, and an answer with `fix` means a person or agent with permission runs that command; the server runs nothing.
- `measure_contrast` is never a denial: it has no `allowed`, and what it cannot measure (a translucent background, a `with` that is not a color, an opacity outside 0 to 1) is an error.
- An error, such as a token that does not exist, comes back as a tool error with blazon's own message and the next step: `list_tokens` finds a path. A group path given to `get_token` is refused, and the error names `list_tokens`.
- When the brand has errors, a read command says so on standard error. The tool returns that as a leading text block and as `warnings` in the structured result, with `brandHasErrors: true`. Values from such a brand may be wrong; run `check_brand` and fix the errors first.
- `brandHasErrors` means the same in every tool: the brand's own data has error findings, so a value may be wrong. A `blazon.lock` that names another blazon build is not that. It is reported on its own as `pinMismatch` (`pinned`, `running`, `message`; absent when the pin is met), the same way in every tool, and `check_brand` lists the `pin-mismatch` finding but its `passed` stays true when that is the only error. The book and the blazon build disagree; no value is wrong because of it, so do not re-check values, tell the user. A read command prints it as one warning line and exits 0; `blazon check`, `build` and `tokens` still refuse until the pin is met.
- A number or boolean sent as a string (`"5"`, `"true"`) is accepted when it reads as one.
- An answer over 40 000 characters (about 10 000 tokens) is cut and says so, with the way to narrow it ("narrow with a path" for `get_rules`; a tool with no argument that narrows it says that). `check_brand` takes `limit` (default 50, at most 500) and keeps its `counts` and `passed` whole. `list_tokens` keeps whole tokens and says how many it left out; narrow it with `group`, `type` or `tier`. A `can_use` batch is cut to whole `results` the same way: send fewer pairs, or set `verbose` to false.

The server also offers two resources, `blazon://rules` (every rule of the brand) and `blazon://brand` (the compiled brand), and a prompt, `build_page`, that carries the workflow of [chapter 19](19-building-a-website.md) for a page you describe. The server's instructions are short: the order `check_brand`, `list_tokens`, `get_token`, `can_use` (and `measure_contrast` for a color no token names), and the two limits above.

## What blazon judges and what it only publishes

| Blazon judges (`blazon check`, and the `can_use` verdict) | Blazon publishes, and the agent follows |
|---|---|
| `usage` rules on tokens | A logo's `placement` |
| Listed contrast `pairs` | `do` and `dont` lines |
| A logo's `colorways` | `misuse` figures |
| `logo.deny` and logo contrast | Clear space (the social-cards plugin checks it on its cards) |
| The shape of a sidecar | A token's `$description` |

Blazon does not check an app's layout. A right-hand cell is data in `brand.json` and the tool answers: the agent reads it and keeps to it.

## A skill for the agent

The blazon repository holds an Agent Skill, `skills/blazon/SKILL.md`, that teaches an agent the working loop on a brand book: `blazon check`, `blazon can` for contrast, the tools above and when to use each, where tokens live, what never to edit, how to read a finding and how to add a token or a page. It points at this manual instead of repeating it. To install it, copy the `skills/blazon` folder into the agent's skills directory (for Claude Code, `.claude/skills/` in the project or `~/.claude/skills/` for every project). It works with or without the MCP server.

A second skill, `skills/blazon-moodboard/SKILL.md`, starts a brand book from inspiration images. The agent sorts the images by surface, such as a landing page and an app or dashboard. It reads color, type character, scale, density, shape and tone from what the images share, and writes them into a brand book from `blazon init`, each value marked `needs-review` with the images it came from. A surface whose images differ becomes a context of a `surface` modifier ([chapter 4](04-contexts.md)), holding only what that surface changes. The images stay out of the brand book, and the agent names no font it reads from an image: it picks an openly licensed family with the same character. Install it the same way.

A third skill, `skills/blazon-from-url/SKILL.md`, starts a brand book from a company's live website. It runs `blazon init --from`, then reads what that command misses (a logo in a nav bar, fonts, button style, the tone of the copy, legal text) from the rendered page with a browser MCP server. It replaces the starter's own identity and writes pages that name the source of each claim. The site is the source of truth, so values carry no review mark. What the site leaves out is derived from what it shows, and the token's source says `Derived:` with the rule. Where the site's own color pair fails AA, the book records the ratio and sets the role to a passing color the site already uses. Install it the same way as the others.

A fourth skill, `skills/blazon-motion/SKILL.md`, produces brand motion. It teaches the options, output paths and findings of the `blazon.motion` and `blazon.motion-3d` plugins, the 60 second plugin limit and what it means for 1080p and 3D looks, the Cinematic Studio and how a saved `settings.json` reaches the plugin through the `settings` option, and the programs the plugins need (`BLAZON_CHROME`, `BLAZON_FFMPEG`, `BLAZON_GODOT`). Install it the same way.

## A folder outside the brand

A category's `dir` outside the brand folder is read only when you approve it. The server passes `BLAZON_*` variables from its own environment to blazon, so set `BLAZON_ALLOW_DIRS` in the `env` of the server's entry in your client's config, with absolute folders (blazon runs in the brand folder): `"env": { "BLAZON_ALLOW_DIRS": "/path/to/shared" }`. The server's environment is yours, not the brand's and not the agent's: nothing the agent or the brand sends can add a folder. See [An extra folder](06-assets-and-icons.md#an-extra-folder).

## Limits

A blazon command is stopped after 30 seconds and its output is capped at 16 MB. At most 2 run at once. An answer is reused for 2 seconds for the same arguments. On SIGTERM, SIGINT or when the client closes standard input, the server kills the commands in flight and exits.

## Serving over HTTP

`blazon-mcp --brand <folder> --http` serves the same tools over Streamable HTTP (MCP revision 2026-07-28) at `POST /mcp`, for a deployment where agents reach one shared server. It listens on `127.0.0.1:8081` unless told otherwise.

| Flag | Meaning |
|---|---|
| `--http` | serve HTTP instead of stdio |
| `--port <n>` | port, default 8081; `0` picks a free one and the server prints it |
| `--host <addr>` | bind address, default `127.0.0.1` |
| `--allowed-host <name>` | a host name clients use to reach the server; repeat for several. Required with a bind that is not loopback |
| `--allowed-origin <origin>` | an Origin a browser client may send; repeat for several |
| `--no-auth` | serve with no token. Only on a loopback bind, and not with an allow-list |
| `--legacy <stateless\|reject>` | what a client from before revision 2026-07-28 gets. `stateless` (default) serves it; `reject` answers with the unsupported-version error, so the server serves only the revision that is tested |

The token comes from the environment variable `MCP_SERVER_TOKEN`, never from an argument. The server reads it once and removes it from its own environment, so no blazon child sees it. Without a token the server refuses to start unless `--no-auth` is set. Clients send `Authorization: Bearer <token>`.

A client that is not an MCP client library makes the same call with curl. The protocol revision 2026-07-28 has no `initialize` step: every request names the revision in a header and in `params._meta`, and names its method (and, for `tools/call`, the tool) in a header. A request without one of these is refused with a message that names it.

```sh
curl -s http://127.0.0.1:3100/mcp \
  -H "Authorization: Bearer $MCP_SERVER_TOKEN" \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -H 'MCP-Protocol-Version: 2026-07-28' \
  -H 'Mcp-Method: tools/call' \
  -H 'Mcp-Name: get_token' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"get_token","arguments":{"path":"color.signal.orange"},"_meta":{"io.modelcontextprotocol/protocolVersion":"2026-07-28","io.modelcontextprotocol/clientInfo":{"name":"curl","version":"1"},"io.modelcontextprotocol/clientCapabilities":{}}}}'
```

For `tools/list` send `Mcp-Method: tools/list`, leave out `Mcp-Name`, and use `"method":"tools/list"` with `"params":{"_meta":{...}}`. An answer can come back as a plain JSON body or as an event stream (`event: message`), so the `Accept` header lists both.

To rotate the token without downtime, the server accepts a second one, `MCP_SERVER_TOKEN_PREVIOUS`, read and removed the same way. A request passes with either. The server refuses to start with a previous token and no current one, or with two equal tokens, and `--no-auth` is never allowed because of it.

1. Set the new token as `MCP_SERVER_TOKEN` and the old one as `MCP_SERVER_TOKEN_PREVIOUS`.
2. Redeploy.
3. Move the clients to the new token.
4. Remove `MCP_SERVER_TOKEN_PREVIOUS` at the next deploy.

The server checks the `Host` header on every request and the `Origin` header on `/mcp`, answers 413 for a body over 1 MB, and answers 503 above 32 requests in flight. `GET /healthz` answers `{"ok":true}` with no token and no version. Over HTTP the two resources are cut to the same size limit as the tools. A client that disconnects stops its blazon command unless another caller shares the answer, and more than 16 calls waiting for a free slot get a tool error asking the caller to try again. Here is a Dockerfile for a deployment. Put your brand folder next to it as `brand/`, and build it as the first comment says.

```dockerfile
# The brand MCP server for a deployment: blazon-mcp over HTTP, in a container.
#
# Build from the folder that holds this file and a `brand/` folder (your tokens, guidelines and assets):
#   docker build --build-arg BLAZON_PACKAGE=@iksnerd/blazon@<version> -t acme-brand-mcp .
# Run it with the token from your platform's secret store, never from a build argument or an ENV line:
#   docker run -e MCP_SERVER_TOKEN -p 8081:8081 acme-brand-mcp --allowed-host brand.acme.example
#
# The arguments after the image name replace CMD, so name every host clients use to reach the server with --allowed-host.
FROM node:24-slim

# Pin the version. It should be the one that built the static site, so the two agree on the brand.
ARG BLAZON_PACKAGE=@iksnerd/blazon
# The bind mount lets a build install a tarball from the build context (BLAZON_PACKAGE=/ctx/blazon.tgz) without keeping it in a layer.
RUN --mount=type=bind,source=.,target=/ctx npm install --global --omit=dev --no-audit --no-fund "${BLAZON_PACKAGE}" \
 && npm cache clean --force

COPY --chown=node:node brand/ /srv/brand/

USER node
WORKDIR /srv/brand
EXPOSE 8081
HEALTHCHECK --interval=30s --timeout=3s CMD node -e "fetch('http://127.0.0.1:8081/healthz',{headers:{host:'localhost'}}).then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"

ENTRYPOINT ["blazon-mcp", "--brand", "/srv/brand", "--http", "--host", "0.0.0.0", "--port", "8081"]
CMD ["--allowed-host", "localhost"]
```

## In a web framework route

A framework route can serve the server in its own process, with no listener of its own. `@iksnerd/blazon/mcp` exports `createBrandMcp`, which returns a web-standard `fetch(request)` with the same checks as `blazon-mcp --http`: the token, the `Host` check, the size limit and the bound on open requests. A route is never served open, so `token` and `allowedHosts` are required, and the function reads no environment variable itself: the route below reads them. The options `previousToken` (a second token accepted while you rotate, which must differ from `token`) and `legacy` (`'stateless'` or `'reject'`, as the `--legacy` flag) are optional.

```ts
// lib/mcp.ts, in a Next.js app
import path from 'node:path';
import { createBrandMcp, type BrandMcp } from '@iksnerd/blazon/mcp';

let server: BrandMcp | undefined;

/** Made on the first request. Undefined when no token is set: a route is never served open. */
export function brandMcp(env = process.env): BrandMcp | undefined {
  const token = env.BRAND_MCP_TOKEN;
  if (!token) return undefined;
  server ??= createBrandMcp({
    brand: path.join(process.cwd(), 'brand-book'),
    blazonBin: path.join(process.cwd(), 'node_modules/@iksnerd/blazon/bin/blazon.js'),
    token,
    allowedHosts: (env.BRAND_MCP_HOSTS ?? '')
      .split(',')
      .map((host) => host.trim())
      .filter(Boolean),
    log: console.error,
  });
  return server;
}
```

```ts
// app/mcp/route.ts
import { brandMcp } from '@/lib/mcp';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const handle = (request: Request) => {
  const server = brandMcp();
  return server ? server.fetch(request) : new Response(null, { status: 404 });
};

export const GET = handle;
export const POST = handle;
```

`allowedHosts` are bare host names without a port (`brand.acme.example`). `fetch` checks the `Host` header of each request against them. A framework passes that header on with every request. A `Request` you build by hand has none, so set one: `new Request(url, { headers: { host: 'brand.acme.example' } })`.

### In one Docker image with the site

The project website runs this as its `/mcp` route in a Docker image of a Next.js standalone server (`output: 'standalone'`), so a company that deploys its brand book as one container also gets the MCP, with no second process. What that needs:

- **The brand sources are in the image.** Every tool call runs the blazon command line on a folder of sources (tokens, `blazon.json`, assets), not on the built site. Keep them in the repository, in `brand-book/`, and name that folder in `outputFileTracingIncludes` for `/mcp`.
- **Blazon's own dependencies are in the image.** The standalone trace copies `@iksnerd/blazon` but not the packages the command line imports, because the route starts it as a child process and nothing imports them by name. Without them a tool call fails with `Cannot find package 'cac'`. Add the package's dependency closure, taken from `package-lock.json`, to `outputFileTracingIncludes` for `/mcp`.
- **The token comes from the environment at run time.** Pass `BRAND_MCP_TOKEN` to `docker run` from your secret store. Never put it in a build argument or an `ENV` line: an image layer keeps both. With no token the route answers 404, so the site runs and nothing else is served.
- **The host names are read at run time.** Set `BRAND_MCP_HOSTS` to the names clients use, separated by commas. Do not build them from a `NEXT_PUBLIC_` variable: Next.js inlines those at build time, so one image would serve one host name only.
- **A reverse proxy passes the original `Host` header** (nginx: `proxy_set_header Host $host;`), and allows requests of 300 seconds or more with response buffering off. nginx's default sends its upstream's name as `Host`, which answers 403. `maxDuration` does nothing in a container; the proxy's read timeout and Node's own request timeout apply.
- **The process is not root.** The website's image runs as the `node` user. That user also owns the copied sources, so make them root-owned and read-only if you want a compromised process unable to rewrite the brand.

On 2026-12-16 the website's smoke test (`npm run smoke:docker` in that repository) built the image (616 MiB) and checked, against the real brand, that the page answers, `/mcp` without a token header answers 401, a container without the token answers 404, `tools/list` names the tools, a real tool call runs blazon on the brand, and the token is in no container log line, no image history and no image layer.

A team connects a client with a shared `.mcp.json` that holds only the name of the variable each developer exports:

```json
{
  "mcpServers": {
    "brand-acme": {
      "type": "http",
      "url": "https://brand.acme.example/mcp",
      "headers": { "Authorization": "Bearer ${BRAND_MCP_TOKEN}" }
    }
  }
}
```

Claude Code adds the same server for one user with `claude mcp add --transport http --scope user brand-acme https://brand.acme.example/mcp --header "Authorization: Bearer $BRAND_MCP_TOKEN"`. Use the user scope for that command: the shell fills in the token, so a project scope would write it into a file you commit.

This has been run in a container on one machine. It has not been run on a serverless platform or behind a reverse proxy, and cancellation when a client disconnects has not been checked under `next start`. On a serverless platform, check that the function may start a process, that the sources and the dependency closure fit its bundle limit, and that a cold start fits its time limit.

### In one image next to the static site

A brand book that is a static site and an MCP server in a container can be built from one `blazon build`. Two optional keys in `blazon.json` ask for it:

```json
{ "mcp": { "bundleDir": "dist/mcp-bundle", "url": "https://brand.acme.example/mcp" } }
```

With `bundleDir`, `blazon build` empties that folder and writes into it a copy of the source files the server reads (tokens, pages, assets, the resolver, the logo and font files, `blazon.json`) and `blazon-mcp-bundle.json`, which records the blazon version that built it, the list of files and a digest of their paths and bytes. The sources go in `brand/` inside the folder, and the paths in the manifest are relative to `brand/`. The same sources give the same bytes. An icon set's package in `node_modules` and `blazon.lock` are not copied: install the package in the image.

The folder is also a complete Docker build context. Next to `brand/` the build writes:

- `Dockerfile`: the Dockerfile above, with `ARG BLAZON_PACKAGE` set to `@iksnerd/blazon@<the version that built the book>`, so the image cannot run another version. The token is never in it: it comes from the environment at run time.
- `.dockerignore`, which leaves `README.txt`, `proxy/` and `pod.example.yaml` out of the build context. The manifest stays.
- `proxy/Caddyfile.snippet` and `proxy/nginx.conf.snippet`: a route for `/mcp` to the container on port 8081 that passes the original `Host`, allows requests of 300 seconds and switches response buffering off. Caddy passes the client's `Host` to the upstream unchanged by default; the snippet sets `header_up Host {host}` to say so. nginx does not, so its snippet sets `proxy_set_header Host $host;`.
- `pod.example.yaml`: a Kubernetes Pod that runs the image with `MCP_SERVER_TOKEN` from a Secret (`secretKeyRef`), `/healthz` probes, `runAsNonRoot: true` and `runAsUser: 1000` (the image runs as the `node` user, and Kubernetes cannot check a user name against `runAsNonRoot`).
- `README.txt`: the build and run lines and these notes.

Build the image and run it with the token from your secret store:

```sh
docker build -t acme-brand-mcp dist/mcp-bundle
docker run -e MCP_SERVER_TOKEN -p 8081:8081 acme-brand-mcp --allowed-host brand.acme.example
```

The image installs the pinned blazon from the npm registry unless `--build-arg BLAZON_PACKAGE=/ctx/blazon.tgz` names a tarball you copied into the folder as `blazon.tgz`. The server needs a moment to start, so wait for `GET /healthz` before the first call. The generated image was built and run in Docker on one machine, with a tarball of this blazon named by `--build-arg BLAZON_PACKAGE=`. The install from the registry has not been tried, and the Caddy and nginx snippets and the pod example have not been run. One image that runs both Caddy and the MCP server is not built: put the proxy in front of the two.

With `url`, the build writes `api/mcp.json` into the site, so an agent that reads the site finds the server: its address, `"transport": "streamable-http"`, the protocol revision and `"auth": { "scheme": "bearer" }`. The file holds no token.

> **The bundle holds your source files. Never serve it.** Keep it out of the static site: blazon refuses a `bundleDir` inside `outDir`, or one that is, holds or sits inside an input folder. Copy it into the container image, not to the static host.

`blazon mcp --print-config --url https://brand.acme.example/mcp` prints the matching client entry for Claude Code, listed under the name `blazon` unless you pass `--name`: the `.mcp.json` form with a `${BRAND_MCP_TOKEN}` header, and the `claude mcp add --transport http --scope user` command. It reads no secret.

## While you edit the brand

`blazon dev --mcp` starts the dev server as usual and also starts the MCP server over HTTP for the same brand folder, so an agent can query the brand while you edit it. Nothing starts without the flag. After the dev server's own address it prints one line:

```text
  ➜  MCP:     http://127.0.0.1:52341/mcp
```

The server listens on this machine only and asks for no token, which `blazon-mcp --no-auth` allows on a loopback bind. It takes a free port; `--mcp-port <port>` asks for a fixed one, and needs `--mcp`. Point an agent's HTTP client at the printed address. The MCP server is a child process of the dev command: it ends when the dev server does, including on Ctrl-C and on SIGTERM. It also ends if the dev command is killed with SIGKILL. If the server file `mcp/dist/index.js` is missing, `blazon dev --mcp` exits 2 before it starts anything and says to run `npm run build:mcp`. If the MCP server exits or does not report its address within 10 seconds, the dev server stops too and the command exits 1 with the last line the MCP server wrote.

## What is not built

There is no separate npm package: the server ships inside `@iksnerd/blazon`. The server has no sign-in: HTTP uses one shared token, and OAuth is not built. No tool writes, builds or runs a plugin. A list has no paging: it is cut to whole items and says how many were left out. An `offset` argument is proposed, not built.

## What the server will not do

It writes nothing and does not build. It runs the blazon program without a shell, passes the arguments as a list, and accepts a token path only when it is dot-separated segments of ASCII letters, digits, `_` and `-`, each starting with a letter, digit or `_`, so an argument cannot become a flag. A tool refuses any argument it does not list. It stops a blazon command after 30 seconds, runs at most two at once, and reuses an answer for two seconds. It does not start blazon plugins: `check_brand` is `blazon check --no-plugins`, so findings that only a plugin raises, such as those of `blazon.copy`, `blazon.favicons` or `blazon.shadcn`, are not in its answer. When `blazon.json` lists plugins, the answer says so: `pluginsSkipped` holds their names and `warnings` carries the line "N plugin(s) in blazon.json did not run". Run `blazon check` yourself for the full counts.
