# blazon.copy

The plugin blazon ships to hold a brand book's text to the brand's copy rules: the terms it avoids, the case of its headings and the length of its sentences. It fills the `check` role, reads `brand.json` only (the pages' Markdown and the assets' sidecar text), writes nothing and needs only Node.

## Install and first run

Install blazon in the project, not globally: `npm install --save-dev @iksnerd/blazon`. Run it as `npx blazon <command>`. Without a local install, `npx blazon` fetches an unrelated package of that name.

1. Add the plugin to `plugins` in `blazon.json` and give it the rules (the snippet below). With no options it checks nothing.
2. Run `npx blazon doctor`. This plugin needs no Chrome and no tool outside Node, so doctor has nothing to check for it beyond what it checks for every plugin: your Node version, `blazon.json`, the folder blazon is installed in and `blazon.lock`.
3. Run `npx blazon check`. The plugin writes no file, so there is no output folder: its findings print with blazon's own, and `npx blazon tokens` and `npx blazon build` show them too. `npx blazon check --no-plugins` and the MCP `check_brand` tool do not run it.

```json
{
  "plugins": [
    {
      "name": "blazon.copy",
      "options": {
        "avoid": [{ "terms": ["powerful", "seamless", "robust", "effortless"], "say": "a number, or nothing" }],
        "headings": "sentence",
        "sentences": { "maxWords": 25 },
        "skip": ["11-voice.md"]
      }
    }
  ]
}
```

The manifest lists no environment variable, so the entry needs no `env`.

The options and the findings are in the [manual](../../docs/manual/14-shipped-plugins.md#blazoncopy), and the design is [RFC 0006](https://github.com/iksnerd/blazon/blob/main/docs/rfc/0006-copy-rules.md).

## What it checks

A page's title and description, and its Markdown outside code spans, code fences, HTML comments (the directives) and link targets. An asset's `title`, `description`, `traits`, `do` and `dont`. A group of terms may be scoped to some pages or assets with `only` and `skip` (a path ending in `*` is a prefix, so `social/*` is a category), and `headings` may be an object `{ case, maxWords, only, skip }` that also limits the words of a heading on the pages it names. A term ending in `*` is a stem that matches every form of a word (`решени*`). `ignoreQuoted: true` leaves text inside quotation marks out of the search for avoided terms. Sentences are split at a capital letter of any script, so Cyrillic text works. A term inside code is not flagged, so a counter-example written as code is safe; a page that quotes counter-examples as plain text goes in `skip`.

## Options

| Option | Default | Does |
|---|---|---|
| `avoid` | none | A list of groups: `terms` (matched case-insensitively as text, never as a pattern), `say` (the advice a finding quotes), and `only` and `skip` to scope the group |
| `headings` | `any` | `sentence` or `any`, or an object `{ case, maxWords, only, skip }`. `sentence` flags a heading of three or more words in which every word after the first, apart from those in `names`, starts with a capital letter |
| `ignoreQuoted` | `false` | `true` leaves text inside quotation marks out of the search for avoided terms |
| `names` | none | Words the brand writes in capitals, which the heading check leaves out |
| `sentences` | none | `{ maxWords }`: the longest sentence the brand allows |
| `skip` | none | Pages (by path from the docs folder) and assets (by id) that are not read |

Findings are `blazon.copy/avoided-term`, `heading-case`, `heading-length` and `sentence-length`, all warnings, and `option-invalid`, an error.

## What it does not do

It does not judge tone, spelling or meaning, and it does not rewrite a page. The checks are heuristics, so every finding but a wrong option is a warning. A term is a literal compared as text, never a pattern, so a term cannot make a check run away.

## Development (a blazon source checkout only)

This section is for people changing blazon. An installed package has no `src/` folder, so none of it applies there.

The source is `src/shipped/copy/`, and `npm run build:plugins` (which `npm run build` runs) bundles it, with the blazon code it uses, into `bin/blazon-blazon.copy.🔌`, the one file that holds the plugin's code and that `plugins/shipped.lock` pins. It loads nothing from `node_modules`, so the pin covers all the code it runs, apart from Node itself.
