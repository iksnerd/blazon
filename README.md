# Blazon

Brand as code: design tokens, guidelines and brand assets in one repo, compiled into CSS, TypeScript and a brand book that looks like your brand.

After `npm install @iksnerd/blazon`, run `npx blazon init <folder>` and give that folder to every later command (`npx blazon build <folder>`, `npx blazon doctor <folder>`); `npx blazon` without the install runs an unrelated package.

[Website](https://blazon-dev.vercel.app) · [Manual](docs/manual/index.md) · [Blazon's own brand book, as source](https://github.com/iksnerd/blazon/tree/main/examples/blazon/) · [Plugins](#plugins) · [Architecture](https://github.com/iksnerd/blazon/blob/main/ARCHITECTURE.md) · [RFCs](https://github.com/iksnerd/blazon/tree/main/docs/rfc)

[![npm](https://img.shields.io/npm/v/@iksnerd/blazon.svg)](https://www.npmjs.com/package/@iksnerd/blazon) [![Release CI](https://github.com/iksnerd/blazon/actions/workflows/ci.yml/badge.svg)](https://github.com/iksnerd/blazon/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE) ![Node 24 or later](https://img.shields.io/badge/node-%3E%3D24-brightgreen.svg)

[![The colors page of blazon's own brand book: proportions of base, ink and signal color, with the page's sections listed at the right](https://raw.githubusercontent.com/iksnerd/blazon/main/docs/images/brand-book-colors.png)](https://blazon-dev.vercel.app)

The brand book above is built from blazon's own tokens, pages and assets ([the source](https://github.com/iksnerd/blazon/tree/main/examples/blazon/)). Click it to browse the live one.

Brand guidelines usually live in a PDF or a slide deck, and the values developers need are copied out of it by hand. Blazon keeps them in the repo as [DTCG](https://www.designtokens.org/TR/2025.10/format/) (Design Tokens Community Group) token files and Markdown. One build writes the CSS variables, a typed TypeScript module and a static brand book, and `blazon check` fails the build when a token breaks the brand's own rules. It reads the same DTCG files as Style Dictionary and Tokens Studio, and adds the rules, the checks and the book.

> **Status: pre-1.0, on npm as `@iksnerd/blazon`.** It is 0.x, so a minor version may break ([versioning](#versioning-and-stability)). The npm package named `blazon` is an unrelated project (a type checker): `npx blazon` in a folder where `@iksnerd/blazon` is not installed runs that one, not this tool. Run it with `npx @iksnerd/blazon <command>`, or install it and run `npx blazon` (the installed program wins) or `./node_modules/.bin/blazon`.

Jump to: [Quick start](#quick-start), [Set up with your agent](#set-up-with-your-agent), [A rule that fails the build](#a-rule-that-fails-the-build), [When not to use blazon](#when-not-to-use-blazon), [How it works](#how-it-works), [Plugins](#plugins), [Documentation](#documentation), [Contributing](#contributing).

## Quick start

Node 24 or later; macOS and Linux, and WSL on Windows is untried. Install blazon in the folder that holds your brand, then run it:

```bash
npm install @iksnerd/blazon
npx blazon init my-brand
npx blazon dev my-brand   # the book, with live reload, at http://localhost:3000
```

`blazon init` copies blazon's own brand book, [`examples/blazon/`](https://github.com/iksnerd/blazon/tree/main/examples/blazon/), into the folder: tokens, twelve pages, assets, fonts and an `AGENTS.md` for a coding agent ([what it creates](docs/manual/01-getting-started.md#what-blazon-init-creates)). Its `blazon.json` lists ten plugins (`blazon.copy`, `blazon.favicons`, `blazon.logo-kit`, `blazon.brand-deck`, `blazon.social-cards`, `blazon.press-kit`, `blazon.platform-tokens`, `blazon.tailwind`, `blazon.shadcn` and `blazon.office-template`); delete an entry to drop one, and add others such as `blazon.print-book` or `blazon.motion` from the [shipped plugins](docs/manual/14-shipped-plugins.md). A plugin that draws in Chrome needs the variables its manifest lists approved in the entry's `env`, and its README has the entry to copy. It asks a few short questions in a terminal; Enter accepts each default and `--yes` skips them. `npx blazon check my-brand` lists what is still the starter's, and `npx blazon build my-brand` writes `my-brand/dist/`; open the built site with `npx blazon preview my-brand`, because `dist/site/index.html` shows nothing when opened as a file. `npx blazon doctor my-brand` checks the machine and the folder when something does not work.

To set your own brand without the questions, pass `--name`, `--color` (the primary, as hex), `--font` (a Google Fonts name) and `--logo` (an SVG or PNG file), for example `blazon init acme-brand --yes --color 2563eb --font Inter --logo acme.svg`. A fresh starter passes `blazon check`, with a `starter-logo-unchanged` warning until you replace the logo; `blazon check --strict` fails on that warning, so use `--strict` once the starter's files are yours.

Other starts: `blazon init acme-brand --from https://acme.com` reads a site's colors, fonts and logo ([how](docs/manual/01-getting-started.md#starting-from-a-live-site)), and `--minimal` writes the smallest brand that passes `check` and `build` ([what it holds](docs/manual/01-getting-started.md#a-minimal-brand)). To look at a finished book first, clone the repository and run `npm run dev:blazon` ([CONTRIBUTING](https://github.com/iksnerd/blazon/blob/main/CONTRIBUTING.md#local-setup)).

After the install, `npx blazon` runs the installed program. Without an install, write `npx @iksnerd/blazon`, because `npx blazon` alone runs an unrelated package. The rest of this README writes `blazon` for either.

## Set up with your agent

Paste this into a coding agent (Claude Code, Codex, Cursor) in the folder where the brand should live. Give the agent your colors, fonts and logo, or a site address.

```text
Set up a blazon brand book here. Install it with `npm install @iksnerd/blazon` (never run `npx blazon`
before that: the npm package named `blazon` is an unrelated project), then run it as `npx blazon`.
Run `blazon init brand` (add `--from <site url>` to read a site's colors, fonts and logo).
Read brand/AGENTS.md and follow it. Replace the starter's tokens, docs and assets with my brand:
<my colors, fonts and logo, or the site address>. Ask me for any color, font or license you
do not have; do not guess one. Run `blazon check brand` and fix each finding until it reports no
errors, then run `blazon build brand` and tell me what is still marked needs-review.
Then run `blazon mcp --check --brand brand`; if it reports a failed check or `registered: false`,
run the `fix` it names, and register the server with `blazon mcp --print-config --brand brand`.
```

To let an agent ask blazon about the brand as tool calls (`check_brand`, `get_token`, `can_use` and six more, all read-only), register the MCP server that ships in the package: `npx blazon mcp --print-config --brand my-brand`, then `npx blazon mcp --check --brand my-brand`. See [Blazon for agents](docs/manual/20-blazon-for-agents.md) for the tools, the clients and the skills ([`blazon`](skills/blazon/SKILL.md), [`blazon-moodboard`](skills/blazon-moodboard/SKILL.md), [`blazon-from-url`](skills/blazon-from-url/SKILL.md), [`blazon-motion`](skills/blazon-motion/SKILL.md)).

## A rule that fails the build

The rules of a brand sit next to its values. In blazon's own tokens, the signal colors are never body text:

```json
"signal": {
  "$extensions": { "dev.blazon": { "usage": { "deny": ["text"] } } },
  "orange": { "$value": "#FF5A1F" }
}
```

A token that sets text in Signal Orange breaks that rule, and `blazon check` says so:

```text
ERROR  tokens/colors.json:155  text.warning: Used as text, but {color.signal.orange} is not allowed as text [usage-violated]
```

`blazon tokens` and `blazon build` run the check first and stop on an error, so the brand's rules hold in CI as well as in review.

## When not to use blazon

- **You need a stable interface.** Blazon is 0.x: a minor version may break a stable surface, and the CHANGELOG lists it under "Breaking". Pin the version you build with ([chapter 15](docs/manual/15-maintaining-a-brand-book.md#pin-the-blazon-you-build-with)).
- **You need many output formats.** Blazon writes CSS, TypeScript and JSON, the Tailwind and shadcn/ui plugins write a Tailwind v4 theme and the shadcn/ui variables, and the platform plugin writes Android, Swift and Kotlin for colors, dimensions, typography, gradients and motion. [Style Dictionary](https://styledictionary.com) has a general system of custom transforms and formats.
- **You want rules enforced in a design tool.** Blazon reads token files in the repo and does not sync with Figma or Tokens Studio. A file exported from them works if it is DTCG 2025.10, but the `usage` roles and `tier` names are blazon's, so the editor will not enforce them.
- **You are on Windows.** It is tested on macOS and Linux with Node 24; WSL is untried.

## How it works

```mermaid
flowchart LR
  T["tokens/<br>DTCG JSON"] --> C[compile]
  D["docs/<br>Markdown"] --> C
  A["assets/<br>files and sidecars"] --> C
  C --> K{"blazon check"}
  K -->|errors| X[build stops]
  K -->|passes| O1["theme.css, tokens.ts,<br>tokens.json"]
  K -->|passes| O2[static brand book]
  K -->|passes| O3[brand.json]
  O2 --> P["build plugins<br>deck, press kit, favicons ..."]
```

The same compile feeds the dev server, so a change to a token, a page or the config reloads in the browser.

## Plugins

A plugin is a program, in any language, that blazon runs for a check or a build step. Blazon ships sixteen, so there is nothing to install: name one in `blazon.json` and run `blazon build`. A plugin starts with an empty environment and gets only the variables its manifest lists and you approve in its entry's `env`.

[`blazon.brand-deck`](docs/manual/14-shipped-plugins.md#blazonbrand-deck), [`blazon.print-book`](docs/manual/14-shipped-plugins.md#blazonprint-book), [`blazon.container`](docs/manual/14-shipped-plugins.md#blazoncontainer), [`blazon.copy`](docs/manual/14-shipped-plugins.md#blazoncopy), [`blazon.devtools`](docs/manual/14-shipped-plugins.md#blazondevtools), [`blazon.favicons`](docs/manual/14-shipped-plugins.md#blazonfavicons), [`blazon.logo-geometry`](docs/manual/14-shipped-plugins.md#blazonlogo-geometry), [`blazon.logo-kit`](docs/manual/14-shipped-plugins.md#blazonlogo-kit), [`blazon.motion`](docs/manual/14-shipped-plugins.md#blazonmotion), [`blazon.motion-3d`](docs/manual/14-shipped-plugins.md#blazonmotion-3d) ([quick start](plugins/blazon.motion-3d/README.md)), [`blazon.office-template`](docs/manual/14-shipped-plugins.md#blazonoffice-template), [`blazon.platform-tokens`](docs/manual/14-shipped-plugins.md#blazonplatform-tokens), [`blazon.press-kit`](docs/manual/14-shipped-plugins.md#blazonpress-kit), [`blazon.social-cards`](docs/manual/14-shipped-plugins.md#blazonsocial-cards), [`blazon.tailwind`](docs/manual/14-shipped-plugins.md#blazontailwind) and [`blazon.shadcn`](docs/manual/14-shipped-plugins.md#blazonshadcn). What each writes, which need Chrome and the `env` each needs are in [Shipped plugins](docs/manual/14-shipped-plugins.md); for a logo animation, follow [Make your first motion clip](docs/manual/14-shipped-plugins.md#make-your-first-motion-clip); to write your own, see [Writing a plugin](docs/manual/13-writing-a-plugin.md).

## Documentation

- [Manual](docs/manual/index.md): how to use blazon, chapter by chapter. Start with [getting started](docs/manual/01-getting-started.md), which also lists every [command](docs/manual/01-getting-started.md#commands). Then [tokens](docs/manual/02-tokens.md), [checks](docs/manual/03-checks.md), [theme and configuration](docs/manual/07-theme-and-config.md) (`blazon.json`) and [using the outputs](docs/manual/08-using-the-outputs.md) (CSS, TypeScript, Tailwind, native apps). The [glossary](docs/manual/16-glossary.md) defines every word, and [troubleshooting](docs/manual/10-troubleshooting.md) covers the errors.
- [Examples](https://github.com/iksnerd/blazon/tree/main/examples/): [`blazon`](https://github.com/iksnerd/blazon/tree/main/examples/blazon/) is blazon's own brand book and the starter `blazon init` copies, [`lantern-notes`](https://github.com/iksnerd/blazon/tree/main/examples/lantern-notes/) is a made-up app's finished brand, and [`conformance`](https://github.com/iksnerd/blazon/tree/main/examples/conformance/) is the test fixture. Other companies' guidelines are not shipped ([CONTRIBUTING](https://github.com/iksnerd/blazon/blob/main/CONTRIBUTING.md#reference-material-maintainers-only)).
- [Architecture](https://github.com/iksnerd/blazon/blob/main/ARCHITECTURE.md): the layers of `src/`, a code map and the invariants, for someone about to change blazon. The functions the CLI uses are exported for scripts (see `src/index.ts`).
- RFCs, each with a Status table of what is built:
  [0001 data model](https://github.com/iksnerd/blazon/blob/main/docs/rfc/0001-data-model.md),
  [0002 extension model](https://github.com/iksnerd/blazon/blob/main/docs/rfc/0002-extension-model.md),
  [0003 adopting blazon](https://github.com/iksnerd/blazon/blob/main/docs/rfc/0003-adopting-blazon.md),
  [0004 format rules](https://github.com/iksnerd/blazon/blob/main/docs/rfc/0004-format-rules.md),
  [0005 plugin protocol](https://github.com/iksnerd/blazon/blob/main/docs/rfc/0005-plugin-protocol.md),
  [0006 copy rules](https://github.com/iksnerd/blazon/blob/main/docs/rfc/0006-copy-rules.md),
  [0007 recommended contents](https://github.com/iksnerd/blazon/blob/main/docs/rfc/0007-recommended-contents.md),
  [0008 print units and brand rules](https://github.com/iksnerd/blazon/blob/main/docs/rfc/0008-print-units-and-brand-rules.md),
  [0009 the brand MCP server over HTTP](https://github.com/iksnerd/blazon/blob/main/docs/rfc/0009-mcp-over-http.md).

## Versioning and stability

While blazon is 0.x, a breaking change to a stable surface raises the minor version and is listed under "Breaking" in the [CHANGELOG](CHANGELOG.md). [Chapter 18](docs/manual/18-stability.md) says which surfaces are stable, what each kind of release may contain, and what 1.0 will require (a plan, not yet met).

## Security

To report a vulnerability, read [SECURITY.md](https://github.com/iksnerd/blazon/blob/main/SECURITY.md). Do not open a public issue.

## Contributing

```bash
npm test                 # vitest, including golden-file conformance for examples/conformance
npm run check            # typecheck, ESLint, Ruff and Prettier
npm run dev:blazon        # blazon's own brand book from source, with live reload
```

[ARCHITECTURE](https://github.com/iksnerd/blazon/blob/main/ARCHITECTURE.md) maps the code. [CONTRIBUTING](https://github.com/iksnerd/blazon/blob/main/CONTRIBUTING.md) lists the test layout and what the commit and push hooks run. After a deliberate output change, regenerate the golden files with `UPDATE_GOLDEN=1 npx vitest run test/core/tokens/conformance.test.ts` and review the diff. `test/docs/manual.test.ts` fails when a command, flag, config key, directive, `dev.blazon` field or finding code is not documented in `docs/manual/`, so document what you add.

## License

MIT, see [LICENSE](LICENSE). The plugin conformance corpus in `test/spec/` is a copy of a plugin specification's, licensed Apache-2.0 (`test/spec/LICENSE`, `test/spec/NOTICE`); `test/spec/SOURCE.json` names the commit it came from. Another company's brand guidelines are not part of this repository. Blazon's own brand book, `examples/blazon/`, holds hand-drawn SVG and no generated images.
