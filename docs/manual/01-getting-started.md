# Getting started

← [Manual index](index.md)

Blazon is on npm as `@iksnerd/blazon`. It is 0.x, so a minor version may break ([chapter 18](18-stability.md)). The npm package named `blazon` is an unrelated project, so `npx blazon` in a folder where `@iksnerd/blazon` is not installed runs the wrong package. `package.json` asks for Node 24 or later (`engines`). It is tested on macOS and Linux; Windows (WSL) is untried.

## Install

In the folder that holds your brand, or in the project that builds it:

```bash
npm install @iksnerd/blazon
npx blazon --version       # prints blazon/<version>, then your platform and Node version
npx blazon init my-brand
npx blazon dev my-brand
```

In an empty folder, `npm install` creates a `package.json` first. In a terminal, `blazon init` asks four short questions and Enter accepts each default ([The guided start](#the-guided-start)); `--yes` skips them. Once the book is open, `npx blazon check my-brand` lists what is left to replace and `npx blazon build my-brand` writes `my-brand/dist/`.

A project is any folder that holds `blazon.json`, with `tokens/` beside it; the folder name does not matter.

After the install, `npx blazon` runs the installed program, and so does `./node_modules/.bin/blazon`. To run it once without installing, write `npx @iksnerd/blazon <command>`. The rest of this manual writes `blazon` for either; the bare word is not a command in your shell unless you installed blazon globally or ran `npm link`, so type `npx blazon`. If port 3000 is busy, the dev server takes the next free port and prints it; `--strict-port` exits 2 instead.

## Former names

Blazon was called folio before it was renamed. A `<!-- folio: -->` directive in a page and a `dev.folio` extension on a token are ignored, and `blazon check` warns about each (`directive-deprecated` and `token-extension-deprecated`, see [chapter 3](03-checks.md)). Rename them to `blazon:` and `dev.blazon`.

## Install from a clone

To work on blazon, or to see a finished brand first, clone the repository. `npm run dev:blazon` serves blazon's own brand book from source at <http://localhost:3000>.

```bash
git clone https://github.com/iksnerd/blazon.git
cd blazon
npm install
npm run build              # compiles dist/, which bin/blazon.js runs
node bin/blazon.js init my-brand
node bin/blazon.js dev my-brand
```

`npm link` in the clone puts `blazon` on your PATH; without it, write `node bin/blazon.js` in its place, run from the clone.

## What `blazon init` creates

`blazon init` copies blazon's own brand book, `examples/blazon/`, into the folder. A new book starts as blazon's brand and becomes yours as you replace it, one file at a time.

For a small brand without the pages, fonts and dark theme, use [`--minimal`](#a-minimal-brand) instead.

The `blazon.json` it writes lists ten plugins: `blazon.copy` (the house-style copy rules), `blazon.favicons`, `blazon.logo-kit`, `blazon.brand-deck`, `blazon.social-cards`, `blazon.press-kit`, `blazon.platform-tokens`, `blazon.tailwind`, `blazon.shadcn` and `blazon.office-template`. To drop one, delete its entry from `plugins` in `blazon.json`; to add another, such as `blazon.print-book`, see [Shipped plugins](14-shipped-plugins.md). A plugin that draws in Chrome needs the variables its manifest lists approved in the entry's `env`, and each section there has the entry to copy.

```text
my-brand/
├── tokens/        colors.json, typography.json, spacing.json, form.json, social.json, and theme/dark.json (the dark theme)
├── docs/          twelve pages, 01-principles.md to 12-web.md: principles, logo, color, type, form, layout, icons, diagrams, social, applications, voice and tone, web
├── assets/        logos/ (three logos: blazon's mark on light, on dark, and the mark alone, each with a sidecar), construction/ (the figure that shows how the mark is built),
│                  backgrounds/ (one background), icons/ (six icons, each with a sidecar)
├── fonts/         IBMPlexMono-Regular-latin.woff2, IBMPlexMono-SemiBold-latin.woff2 and their licence, OFL.txt: the example of a font file the brand carries
├── AGENTS.md      notes for a coding agent that edits the brand
├── CLAUDE.md      one line that points Claude Code to AGENTS.md
├── blazon.json
├── blazon.resolver.json   loads the dark theme as a context
└── .gitignore
```

The brand book is named after the project folder: `blazon init acme-brand` titles it "Acme Brand Book": a folder name that ends in `brand`, `book`, `guide` or `guidelines` is not repeated. Its description is a plain line, not blazon's. `AGENTS.md` tells a coding agent how the folder works: the check-and-fix loop on `blazon check --json`, where the brand data lives and what is safe to change, the MCP server and its tools, what not to touch and when to ask you for a fact. It names the manual by the `docs/manual/` folder, which is in the installed package at `node_modules/@iksnerd/blazon/docs/manual/`, and each chapter by its title. It is guidance, not brand text, so `blazon check` does not note it as a starter file; keep it, edit it or delete it. Existing files are kept, so running `blazon init` in a project that has some of them is safe.

Everything in the copy that is blazon's identity is blazon's until you replace it: its logo, its type scale and fonts, its colors and the pages written about blazon. `blazon check` notes each such file as `starter-file-unchanged` while it is byte for byte what `init` wrote, so the notes are the list of what is left to replace. The config is not noted: `init` sets its title and description, and the rest is yours to edit. It lists three plugins, all of which need only Node: `blazon.copy`, which holds the pages to blazon's own word rules (edit its `options` to your brand's, or remove it), `blazon.tailwind`, which writes a Tailwind v4 theme from the tokens, and `blazon.shadcn`, which writes the shadcn/ui variables, with a `variables` option that maps the shadcn variables the brand has no role for to tokens in the starter. Remove either of the last two if the site does not use it. The example's other plugins (the deck, social cards, favicons, logo kit, press kit, platform tokens and Office template) mostly draw in Google Chrome or write kits, and a first `blazon build` should not need a browser, so the config leaves them out; add the ones you want by name once Chrome is installed ([chapter 14](14-shipped-plugins.md)).

The starter is not a second copy kept beside the example. From a clone, `blazon init` reads `examples/blazon/`. The npm package, which is what `npm install @iksnerd/blazon` gives you, carries a `template/` folder that `npm pack` makes from the example (`npm run build-starter`, run by `prepack`) and git does not track.

The starter tokens are blazon's own, and later chapters use these names when they say "the starter":

| File | Defines |
|---|---|
| `colors.json` | `color.*`, the raw palette (`color.base.*` surfaces, `color.ink.*` text and rules (with `color.base.carbon` and `color.ink.zinc` for the dark theme), `color.signal.*` the action colors, `color.pigment.*` six accent hues); `syntax.*`, the six code colors; and the roles that alias the palette: `text.*`, `surface.*`, `interactive.primary` and `rule.*` |
| `typography.json` | `font.family.display`, `.body` and `.mono`, `font.weight.*` and the text styles `type.display` to `type.label` and `type.code` |
| `spacing.json` | `space.*` |
| `form.json` | `radius.*`, `border.*`, `shadow.plate`, `shadow.shim` and `shadow.recess`, and `motion.*` |
| `social.json` | `social.format.*`, three social post sizes |
| `theme/dark.json` | The dark theme: new values for `text.*`, `surface.*`, `rule.*`, `syntax.*` and the three shadows. `blazon.resolver.json` loads it as the `dark` context of the `theme` modifier ([chapter 4](04-contexts.md)), and loads the five files above as the base |

The brand has one signal color. `interactive.primary` is it, `text.onSignal` is the ink on it, and the viewer's theme reads these names without a `theme` block ([chapter 7](07-theme-and-config.md)). There is no hover color, secondary color, accent or gradient to replace.

## The first run

`blazon init acme-brand` lists what it wrote and the next steps:

```text
  ✔ Created tokens/ (6 files: colors.json, form.json, social.json, spacing.json, theme/dark.json, typography.json)
  ✔ Created assets/ (24 files in 5 folders: backgrounds, construction, diagrams, icons, logos)
  ✔ Created docs/ (12 pages, 01-principles.md to 12-web.md)
  ✔ Created fonts/ (3 files: IBMPlexMono-Regular-latin.woff2, IBMPlexMono-SemiBold-latin.woff2, OFL.txt)
  ✔ Created blazon.json
  ✔ Created blazon.resolver.json
  ✔ Created AGENTS.md
  ✔ Created CLAUDE.md
  ✔ Created .gitignore (dist/)

Next steps:
  1. Edit acme-brand/tokens/colors.json with your colors
  2. Run blazon dev acme-brand to see the book
  3. Replace blazon's artwork in acme-brand/assets/ and the text in acme-brand/docs/
  4. Run blazon check acme-brand to see what is left
  5. Point a coding agent at acme-brand/AGENTS.md: it is the guide for editing this brand
  6. The 12 pages in acme-brand/docs/ and 24 files in acme-brand/assets/ are blazon's sample text and artwork: replace or delete each one (blazon check lists them as starter-file-unchanged)
  7. blazon.copy checks pages against blazon's word rules: set its options in blazon.json to the brand's own, or remove it
  8. Run blazon build acme-brand, then blazon preview acme-brand to open the built site: it must be served, a double-clicked index.html shows nothing

  This folder is your project: the one holding blazon.json. Run blazon here, or give its path.
```

The list names every top-level folder and file `init` wrote. `.gitignore` keeps the build output (`dist/`) out of git: a folder that has one gets the line added at the end, once, and nothing else in it changes. Each step works from the folder you ran `blazon init` in. With `--color`, the first step says the primary color is set and the rest of the palette is still blazon's.

Run `blazon check acme-brand` straight away and it exits 0: it reports 0 errors, 2 warnings and 45 notes. The notes are every starter file in `docs/`, `tokens/`, `assets/` and `fonts/`, grouped by folder. `AGENTS.md` and `CLAUDE.md` get none. The warnings are `starter-logo-unchanged`: the two logos in `blazon.json` are still blazon's own mark, and the book would show it under your name until you replace them. It then repeats the first three steps under `Next:`. The list shrinks as you replace files. [Chapter 3](03-checks.md#how-the-findings-are-printed) explains the grouping.

## A minimal brand

`blazon init my-brand --minimal` copies only what the smallest brand needs, 12 files:

```text
my-brand/
├── tokens/        colors.json, form.json, spacing.json, typography.json
├── assets/        logos/ (blazon's mark on light and on dark and the mark alone, each with a sidecar)
├── blazon.json    `sections` is empty; there is no `fonts` list and no resolver
└── .gitignore     dist/
```

There are no pages, no fonts, no dark theme (`blazon.resolver.json` and `tokens/theme/dark.json`), no icons, backgrounds or social formats, and no `AGENTS.md` or `CLAUDE.md`: that guide describes the pages, the resolver and the dark theme a minimal brand does not have. `form.json` stays because the theme's `radius` role names a token in it; without it `blazon check` reports `theme-unresolved`. The three plugins of the full starter stay, because they read tokens and need no pages or fonts: `blazon.copy`, `blazon.tailwind` and `blazon.shadcn`, so a web app still gets its Tailwind theme and shadcn/ui variables from `blazon build`.

`blazon check` on it exits 0 with the two `starter-logo-unchanged` warnings and the `starter-file-unchanged` notes, and `blazon build` writes the tokens and the plugin files. Every other option works with it: `--color`, `--font`, `--logo`, `--name`, `--description` and `--from` edit the files that are there (`--font` adds a `fonts` list with the stylesheet, and the mono font in `typography.json` then needs a file or stylesheet of its own: `font-family-missing` says so). To add pages later, create `docs/` and name its sections in `sections` ([chapter 5](05-pages.md)).

## The smallest project

Blazon needs less than the starter. Three small files make a brand book: a token file, a page and a `blazon.json` that names a logo, which every brand must have. In a new folder, write `tokens/colors.json`:

```json
{
  "color": {
    "$type": "color",
    "brand": { "$value": "#2563EB" },
    "ink": { "$value": "#0F172A" }
  }
}
```

and `docs/01-intro.md`:

```markdown
---
title: Hello
---

## Colors

The brand color is `color.brand`.

<!-- blazon:tokens color -->
```

and `blazon.json`, with any SVG or PNG of yours as `logo.svg` beside it (a brand with no `logo` fails `blazon check` with `logo-missing`):

```json
{ "logo": "./logo.svg" }
```

Then run `blazon dev` in that folder. The page shows both colors as cards, and `color.brand` in the text links to its token and is drawn with a dot in its color. `blazon check` prints one note, `theme-missing`: with no `theme` and no conventionally named tokens, the book uses blazon's neutral colors until you set one ([chapter 7](07-theme-and-config.md#theme-roles)).


## Starting from a live site

`blazon init acme-brand --from https://acme.com` copies the starter as usual, then replaces blazon's colors, fonts and logo with what the company's site shows, so the first `blazon dev` already wears the brand's colors, fonts and logo. It is a starting point: the brand owner has not confirmed any of it.

It reads the page and up to 20 of its stylesheets (5 MB and 10 s each, http and https only, the same limits as `blazon drift`; see [What blazon fetches](#what-blazon-fetches)), and writes:

- **Colors.** The first 40 custom properties whose name has `brand`, `primary`, `secondary`, `accent`, `background`, `foreground` or `surface` in it, when the value is an opaque CSS color in any form blazon's color parser reads: hex, `rgb()`, `hsl()`, `hwb()`, `lab()`, `lch()`, `oklab()`, `oklch()`, `color()` or a name (all but hex converted to hex, and a color outside sRGB mapped into it). A Tailwind v4 `@theme` block counts like any other rule, so `--color-primary: oklch(0.55 0.2 264)` becomes `color.primary`. A color with alpha is an overlay and is skipped, and so is a property that holds the text on a color: a name ending in `-foreground` (but not `--foreground` itself), `-on-dark` or `-on-light`. `--brand-primary` becomes the token `color.brand.primary`. The starter's `interactive.primary` then aliases the site's primary, and keeps blazon's orange when the site names none. The site's other brand colors are kept as primitives that nothing aliases: the starter has no secondary or accent role to point at them.
- **Fonts.** The first family that is not generic in the `font-family` of `body` and of the headings, as `font.family.body` and `font.family.display` (the body family fills both when the headings name none). `font.family.mono` stays blazon's and is marked `needs-review`. A family from a short built-in list of common Google Fonts gets its stylesheet added to `fonts` in `blazon.json`. For any other family the token says in its review note that the stylesheet must be added.
- **Logo.** The SVG in the header's link to `/` (inline, or an `<img>` of an `.svg`), else the first SVG in the header, else an SVG favicon. A page with no `<header>` is read in its first `<nav>` the same way. An inline SVG that draws in `currentColor` is saved twice, `assets/logos/<name>.svg` in dark and `<name>-white.svg` in white, and `logo` gets `onLight` and `onDark`. With no SVG, a PNG, JPG, GIF, WebP or AVIF favicon or `apple-touch-icon` is saved instead, and the output says it is not a logo.
- **Radii.** Each custom property named for a radius (`--radius`, `--radius-md`, `--border-radius-lg`) whose value is one length in `px` or `rem` becomes `radius.<name>` in `tokens/form.json` (`--radius` is `radius.base`), with its `cssVar`. The starter's `radius.none` and `radius.hairline` stay. A value such as `calc()` is skipped and named in the output. The `border-radius` values the rules use are counted in [extract.json](#the-record-extractjson), never written as tokens.
- **Weights.** The `font-weight` of the `body` rule and of the headings (`h1` first) become `font.weight.text` and `font.weight.heading` in `tokens/typography.json`, next to the starter's named weights. They are not named `body` and `display` like the families: `font.weight.body` and `font.family.body` would both generate the Tailwind utility `font-body`, which `blazon.tailwind` reports as `variable-duplicate`.
- **Title and description.** The site's own name as the config `title`: `og:site_name`, `application-name`, or the short name in its web app manifest (`<link rel="manifest">`); failing those, the page's `<title>` up to the first ` | `, ` - ` or ` : `. The page's `<meta name="description">`, if it has one, becomes the config `description`.

Each token that came from a stylesheet variable names it in `source.cssVar`, so `blazon drift https://acme.com` compares it afterwards. A color that was not written as hex is written without a `cssVar`, because the hex form would never match the variable, and so are fonts. The page's `<meta name="theme-color">` is recorded in [extract.json](#the-record-extractjson) and not written as a token: blazon has no role for it. Every new color group, alias, radius, font token and logo sidecar is marked `needs-review` with the note "Read from <url> on <date>. A person confirms it with the brand owner. Then record the approval in this review: status ok, by (who) and at (the date). blazon approvals prints the fingerprint for value.", so `blazon check` lists them until someone confirms each one and records who and when ([chapter 2](02-tokens.md), `review`). Init approves nothing.

Then it tidies the starter. A starter color that no token aliases (followed through other aliases) and that no page or `blazon.json` names is deleted: with a site primary, that is blazon's orange and hazard yellow. `text.primary`, `surface.background` and `surface.canvas` move to a site color named for the role (`foreground`, `background`, `card`) and stay as they were without one. The contrast pair for `text.onSignal` follows the site's primary, and the ink on it is graphite, or bone when graphite is under AA (4.5:1) on that color and bone is not, or, when neither reaches it, white or near-black if one does (written as a new `color.base.white` or `color.base.black` token that `text.onSignal` aliases); when none of the four reaches it, the output says so and `blazon check` reports the pair. When a logo was written, blazon's `blazon-graphite` and `blazon-bone` files (`.svg` and `.json`) are deleted, none of the numbers in their sidecars (clear space 24px, minimum size 32px) are carried over: the site logo's sidecar gets a clear space of 0.3 of the artwork's height as a stand-in, no minimum size, and a description that says both are to be set, and `docs/01-principles.md` is rewritten with the site's name, description, address and the date. Each removal and change is printed on its own line.

### The ending: what was read, what is still blazon's

After the list of files, init prints two short blocks and then its next steps. This is the end of a run on a saved copy of a made-up site (`blazon init acme-brand --from-dir acme-site --yes`), where the logo sits in the page's `<nav>`:

```text
Taken from the site:
  ✔ name: Acme (the page <title>)
  ✔ description: the page <meta name="description">
  ✔ colors: --brand-primary #4338ca (primary), --brand-accent #10b981
  ✔ fonts: Inter (body), Space Grotesk (headings), from the font-family rules
  ✔ logo: an inline SVG in <nav>, saved as assets/logos/acme-site.svg and assets/logos/acme-site-white.svg

Still blazon's, replace these:
  ! mono font: tokens/typography.json
  ! pages: docs/02-logo.md to docs/12-web.md
  ! artwork: assets/icons/, assets/backgrounds/, assets/construction/
```

The first block has one line for each thing taken from the site and where it was read: the name from `og:site_name`, `application-name`, the manifest or the `<title>`, the colors with the custom property each came from (at most five, then a count), the fonts with their role, and the logo with the element it was found in (`<header>` or `<nav>`), or the site icon. The second has one line for each thing that still holds blazon's value, with the file to edit. A thing the site did not give appears there instead of in the first block: `name` and `description` (`blazon.json`), `colors` or `primary color` (`tokens/colors.json`), `fonts` (`tokens/typography.json`) and `logo` (`assets/logos/` and `logo` in `blazon.json`). The pages and the icon, background and construction artwork are always listed, and so is the mono font when no font was read (a `fonts` line stands in for it otherwise), because a stylesheet cannot say them. A file that already existed before the run is the person's own and is not listed. The lines hold no date, so the same site gives the same lines.

The next steps then include running `blazon check` and `blazon dev`, and point at the agent skill `skills/blazon-from-url/SKILL.md` in the blazon repository ([chapter 20](20-blazon-for-agents.md)) for what the site did not show. With `--json`, the same two lists are in the result as `fromSite` (`readFrom`, `took` with `what` and `detail`, `starter` with `what` and `file`), and the text goes to standard error.

It never overwrites: it changes only the files `blazon init` created in the same run, and a logo file that already exists is kept. It sends no cookies, runs no script from the site and never makes up a logo. It prints each file it wrote and each thing it could not find. It reads the page and its stylesheets before it copies anything: if one of them is refused by the rules in [What blazon fetches](#what-blazon-fetches), answers with an error status or does not answer, nothing is written (a folder that did not exist is not created, and one that did is left as it was), the reason is printed and the exit status is 2. Once the page is read, what is missing or does not load (no brand colors, a logo, an icon or a manifest that cannot be fetched) is printed as a note, and init carries on with the starter's own value.

### The record: extract.json

Next to `blazon.json`, init writes `extract.json`: every value it read, with where it came from, so a reviewer can check each one against the site. Blazon reads nothing from it, and `blazon check` does not see it (the loaders read only `tokens/`, `docs/`, `assets/` and `fonts/`). Like every file init writes, it is new: one that is already there is kept.

- `readFrom`, `readOn`, `offline` and `status` (`needs-review`, always) say what was read and when; `review` is the note the tokens carry.
- `sources` lists the page, each stylesheet read (a URL, or a path relative to the saved folder) and each one that was not read, with the reason.
- `values` has one entry per value read: its `kind` (`color`, `radius`, `font-family`, `font-weight`, `logo`, `icon`, `title`, `description`, `theme-color`), the `value` as written (and `hex` for a color), the `source` file or URL, the `selector` and `property` it came from, and a `count`: how many times the stylesheets read that custom property with `var()`, or how many rules set that family or weight. A font entry says its license is not set.
- `candidates` ranks the colors, the `border-radius` values and the font weights the rules use, most used first, each with its count and its first five uses. They are candidates for a person to look at, not choices: no token is written from a count and no role is chosen by one.

### What a site's CSS cannot tell you

A stylesheet says what a page draws, not what the brand is. Read what init found with that in mind:

- The most frequent color is usually a gray (text, borders) or the link color, not the primary. That is why the primary comes only from a custom property named for it, and the counts stay in `candidates`.
- A role comes from a name the site's authors chose. A site that names nothing `primary` gets no primary: `interactive.primary` keeps the starter's color and the output says so.
- A color converted from `oklch()` or `hsl()` is the nearest sRGB hex, not the value the brand owner chose, and it cannot be compared with `blazon drift`.
- Contrast pairs, usage rules, spacing scales, tone of voice and everything a brand book says in words are not in the CSS.
- A logo SVG and a font belong to the brand owner, and a font's license is not in the CSS. Blazon writes family names only and never downloads a font file; `font.license` is left unset so the license is reviewed by a person (blazon takes your word for `font.license`, [chapter 2](02-tokens.md)). Use the logo and the names only with the brand owner's permission.

### What blazon fetches

`--from` and `blazon drift <url>` read a stranger's address, so every request is held to the same rules, and a request that breaks one is refused with the reason:

- Only `http` and `https`, and no user name or password in the address. Blazon sends no cookies and no credentials, and runs nothing it reads.
- The host name is resolved before blazon connects, and every address it resolves to must be public. Refused: `localhost`, loopback (`127.0.0.0/8`, `::1`), private (`10/8`, `172.16/12`, `192.168/16`), shared (`100.64/10`), link-local (`169.254/16`, which holds the cloud metadata address `169.254.169.254`, and `fe80::/10`), unique-local IPv6 (`fc00::/7`), IPv4-mapped IPv6 (`::ffff:a.b.c.d`), multicast and the reserved ranges. A public name that resolves to a private address is refused, and so is an answer that mixes the two.
- Blazon connects to the address it checked. The name is not resolved a second time for the connection, so a DNS answer that changes in between (DNS rebinding) is never used.
- A redirect is a new request under the same rules, and at most 5 are followed.
- A redirect from `https` to `http` is refused: blazon never downgrades a read to clear text.
- Each response is at most 5 MB and the whole read, redirects included, at most 10 seconds. A page's stylesheets are read four at a time and at most 25 MB in all: past that, the sheets that are left are not read and the output says how many, and what was read is still used.
- An SVG logo with scripts, event handlers or remote references (a `<script>`, a `<foreignObject>`, an `on...` attribute, an `href` that is not `#id`, a `javascript:`, `data:` or remote URL, in `style` and `<style>` too), or one that is not well-formed XML, is never imported: init keeps its placeholder logo, prints the reason on one line and records it as `refused` in `extract.json`.
- A response that ends before its body is complete (the connection drops, or a compressed body is cut short) is an error with that reason, and `blazon drift` exits 2. It is never read as a short page, and never as "no drift".
- The content type must be what was asked for: `text/html` or `application/xhtml+xml` for the page, `text/css` for a stylesheet, JSON for a web app manifest, an image for a logo or icon. Anything else is refused with the type the server sent.

There is no flag or environment variable that turns these rules off. A site on your own network cannot be read with `--from`: save it and use `--from-dir`.

### When the certificate cannot be verified

A server that sends its certificate without the intermediate one fails with `UNABLE_TO_VERIFY_LEAF_SIGNATURE`. A browser fetches the missing certificate by itself; Node does not, and `--use-system-ca` does not add it. Blazon says so in the error. To read the site anyway without weakening the check:

1. Open the site's certificate in a browser and download the intermediate from its "CA Issuers" address.
2. Convert it to PEM if it is not already (`openssl x509 -inform der -in intermediate.cer -out intermediate.pem`).
3. Run again with `NODE_EXTRA_CA_CERTS=intermediate.pem blazon init acme-brand --from https://acme.com`.

Never turn certificate checking off (`NODE_TLS_REJECT_UNAUTHORIZED=0`): blazon would then read whatever answers, and the rules above no longer protect you.

### Starting from a saved copy

`blazon init acme-brand --from-dir acme-site` does the same reading on a copy of the site saved in a folder, and fetches nothing. Save the page with your browser ("Save page as", complete) or any tool that keeps the stylesheets as files next to it. The folder holds `index.html`, or name the page: `--from-dir acme-site/home.html`. Blazon reads the page, each `<link rel="stylesheet">` it names and each `@import` in those stylesheets (up to 20, 5 MB each), by path relative to the file that names it.

Nothing outside the folder is read. A reference that is a URL (`https://...`, `//...`) is not fetched, an absolute path (`/css/site.css`) and one with `..` are refused, and so is a file that is a link leading out of the folder. Each one is printed with its reason, and the rest of the page is read as usual. The logo, the icon and the web app manifest are read from the folder the same way. A logo file is named after the folder (`assets/logos/acme-site.svg`), and the notes say "Read from acme-site/index.html (a saved copy) on <date>".

`--from-dir` can be combined with `--name`, `--description`, `--color`, `--font` and `--logo` as `--from` can. `--from` and `--from-dir` together exit 2, and so does a folder or page that is not there, before anything is copied.

## The guided start

Run `blazon init` in a terminal with no options and it copies the starter, then walks you through four short steps. Each question has a line under it saying why it is asked, and Enter accepts the default:

1. **Brand.** The brand name becomes the config `title` as you typed it, with no "Brand Book" added. Enter keeps the name taken from the folder. Then a one-line description, which becomes the config `description`; Enter skips it and leaves the plain line `init` wrote. The pages are not touched: they are blazon's until you write yours. Then choose where the rest comes from: type it here, or read it from your website.
2. **Colors.** The primary color, as hex. It prints a swatch and its contrast on white and on near-black, and says which ink the labels on it will be: graphite, bone where graphite is under 4.5:1 and bone is not, white or near-black where neither does and one of them reaches it, or a note, without stopping you, that none reaches AA. The color is written to `color.signal.primary` (the starter's `color.signal.orange`, renamed, with every alias following), which `interactive.primary` uses. A color you typed is not marked `needs-review`. The starter's `color.signal.hazard` was not chosen to go with your primary, so blazon marks it `needs-review` until you set your own or delete it. The rest of the palette (bone, concrete, graphite, steel) is blazon's neutral set and is left as it is. Changing one of those base colors by hand moves every theme that aliases it, such as `tokens/theme/dark.json`, so run `blazon check` afterwards: a contrast pair can fail in a theme file you did not edit.
3. **Type.** A Google Fonts family name. It sets `font.family.display` and `font.family.body` and says whether the family is on blazon's short built-in list: if it is, its stylesheet is added to `fonts` in `blazon.json`; if not, only the name is written and you add the stylesheet yourself.
4. **Logo.** The path to an SVG or PNG. It checks that the file exists and is an image blazon can show, says its size and whether an SVG draws in `currentColor`, then copies it to `assets/logos/`, deletes blazon's `blazon-graphite` and `blazon-bone` files and sets the config `logo`. The sidecar it writes for your logo holds a stand-in clear space (0.3 of an SVG's height, 16px for a raster) and no minimum size, and init's output says so: blazon's numbers belong to blazon's mark.

Every color, font and logo question can be skipped with Enter. A value that is not valid is refused with a one-line message and asked again.

If you choose your website, leave the address empty to go back to typing the values by hand, which also works at the "Try a different address?" step after a site could not be read. Otherwise blazon shows a spinner while it reads the page, then **shows what it found before it writes anything**: the site's name and description, the fonts, where the logo would come from, every brand color as a swatch with its variable name in a list where you can untick any, and what it could not find. Nothing is written until you confirm. This is the same reading as [`--from`](#starting-from-a-live-site), so all of it is marked `needs-review`. If the site cannot be reached, blazon says so, offers another address or the manual questions, and the starter stays as copied.

At the end a box lists what was written, a second box gives three next steps, and "Start the dev server now?" (default no) runs `blazon dev` in the folder when you say yes. Press Ctrl-C at any question to stop: the starter stays as copied and the exit status is 130.

Each question has a flag, so a script can give the same answers: `--name <text>`, `--description <text>` (one sentence, 240 characters at most), `--color <hex>`, `--font <family>`, `--logo <file>`, `--logo-lockup <name>` (with `--logo`: the lockup the logo is, `horizontal`, `stacked`, `mark` or `wordmark`, written into its sidecar; `blazon.favicons` needs `mark` for a file that is only the symbol), `--minimal` (the smallest brand, see [A minimal brand](#a-minimal-brand)) and `--dev`. `--from <url>` writes everything the site shows, as accepting every box in the review would. `--from-dir <folder>` does the same from a [saved copy](#starting-from-a-saved-copy). `--name` may be combined with `--from` or `--from-dir`, and then wins over the site's title. An invalid value exits 2 before anything is copied. A file that already existed is kept, as everywhere in `blazon init`.

`blazon init` never asks when `--yes` or `--no-input` is given (the same thing), when any of `--from`, `--from-dir`, `--name`, `--description`, `--color`, `--font` or `--logo` is given, or when stdin or stdout is not a terminal. CI and scripts therefore never wait for input, and `blazon init --yes` runs the whole flow with every default. Colors in the guided output are turned off by `NO_COLOR`, `TERM=dumb` and a non-terminal; swatches then print as `[#2563eb]`, with the same facts.

## The loop

1. Run `blazon dev` and keep it open. Edits to tokens, the resolver and the files it names, pages, assets and `blazon.json` reload the browser.
2. Run `blazon check` to see what breaks the brand's own rules.
3. Run `blazon build` to write the site and the code outputs.

## Commands

| Command | Does |
|---|---|
| `blazon init [dir]` | Copy the starter template into `dir`, and in a terminal ask for a name, colors, font and logo, see [The guided start](#the-guided-start). `--name`, `--description`, `--color`, `--font` and `--logo` answer without asking (`--logo-lockup` names what the logo is), `--minimal` copies only the smallest brand (see [A minimal brand](#a-minimal-brand)), `--dev` starts the dev server, `--yes` or `--no-input` accept every default. `--from <url>` fills it from a live site, see [Starting from a live site](#starting-from-a-live-site), and `--from-dir <folder>` from a saved copy, see [Starting from a saved copy](#starting-from-a-saved-copy). Exits 2 when a value is not valid, the address is not `http` or `https`, the site cannot be read, or `--from` and `--from-dir` are both given; 130 when the questions are cut short |
| `blazon dev [dir]` | Start the dev server with live reload. It runs `check` plugins but not `build` plugins, so the files they write (favicons, the press kit, motion) and their pages in the book appear only after `blazon build`, see [Plugins in blazon dev](12-plugins.md#plugins-in-blazon-dev). It says each error in the terminal as it appears, with the file and line and what to do, and says when they are fixed. `-p, --port <port>` sets the port (default: `port` in `blazon.json`, else 3000); `--strict-port` exits 2 when that port is in use instead of taking the next free one; `--host` listens on every network interface and `--host <address>` on one address (default: this machine only, so nobody else on the network can read the brand's files or the folder paths `/__blazon/mcp-config` returns). `--mcp` also starts the brand's MCP server over HTTP for the same folder, on this machine only and with no token, and prints `MCP: http://127.0.0.1:<port>/mcp` after the dev server's own address; `--mcp-port <port>` fixes its port (default: a free one) and needs `--mcp`. It needs the built server file `mcp/dist/index.js` (an install has it; a source checkout needs `npm run build:mcp`), exits 2 without it, and ends the MCP server when the dev server ends; see [Blazon for agents](20-blazon-for-agents.md#while-you-edit-the-brand). It answers only requests whose `Host` is this machine, an IP address or the `--host` address, so a web page cannot reach it by rebinding a name, and it sends no CORS header, so a page on another origin cannot read a response. It answers 404 on Vite's `/__open-in-editor` route, which would make a running editor open a local path for any page that can reach this machine, and reads files over `/@fs/` only from the viewer's own folder, never from the brand or from a folder above blazon. It has no endpoint that writes |
| `blazon check [dir]` | Print the findings. Exits 1 on errors, and then ends with the next step for each kind of error. `--strict` also exits 1 on warnings. `--json` prints them as JSON, see [For scripts and agents](03-checks.md#for-scripts-and-agents); `--severity <level>` cuts that list. `--no-plugins` runs no plugin, and `--plugin <program>` runs one the lock does not pin, once ([chapter 12](12-plugins.md)) |
| `blazon tokens [dir]` | Check, then write `dist/tokens/`, then run the `build` plugins with no site: those that work from the brand alone write into `dist/tokens/<name>/`, and those that need the built site say so and write nothing. `--no-plugins` runs no plugin, so no browser is needed. `--plugin <program>`, `--json` and `--severity <level>` work as for `blazon check` |
| `blazon build [dir]` | Check, then write the tokens and the site. The site goes to `dist/site/`; `-o, --outDir <dir>` changes that, as a path from the folder you run blazon in (not from the book). `--no-plugins`, `--plugin <program>`, `--json` and `--severity <level>` work as for `blazon check` |
| `blazon drift <url-or-css-file>` | Compare tokens with the live site's CSS, see [Drift](03-checks.md#drift-from-the-live-site). `--json` prints JSON, `--tokens <dir>` reads the tokens from another folder. Exits 1 on drift, 2 on an error |
| `blazon approvals [dir]` | List the tokens and assets marked `review.status: ok` with the fingerprint of their value, to record in `review.value`, see [Noticing a changed value](02-tokens.md#noticing-a-changed-value). Prints only; exits 0 |
| `blazon get <path> [dir]` | Read one token: value, type, its CSS variable in `theme.css`, its rules and its file, see [Reading the brand from the command line](08-using-the-outputs.md#reading-the-brand-from-the-command-line). `--theme <name>` reads the value in that resolver theme, and `--context <modifier>=<name>` in a context of any modifier. `--json` prints JSON. Prints only; exits 2 when there is no such token or theme, or the path is a group (use `blazon list`) |
| `blazon list [group] [dir]` | List the tokens: path, type, value, and the token each aliases; with a group path, only that group. `--type <type>` keeps one `$type`, `--tier <tier>` one tier, `--theme <name>` lists the values of that resolver theme, and `--context <modifier>=<name>` those of a context of any modifier. `--json` prints JSON. Prints only; exits 2 when there is no such group, type, tier or theme |
| `blazon rules [path] [dir]` | Read the `usage`, `pairs` and `logo` rules of a token or a group, or of the whole brand without a path. `--json` prints JSON. Prints only; exits 2 when there is no such path |
| `blazon can <fg> <bg> [dir]` | Ask whether the token `fg` may be text on the token `bg`, by the brand's `usage` and `pairs` rules. `--role ui` judges a focus ring, border or icon stroke by the 3:1 rule. `--theme <name>` judges the pair in that context of the resolver's `theme` modifier, such as `dark`; an unknown theme lists the valid ones. `--context <modifier>=<name>` judges it in a context of any modifier, such as `surface=landing`; repeat it, one per modifier, for a declared combination. `--pair fg:bg`, repeated, judges several pairs at once; `--no-verbose` leaves out the checks of an allowed answer. `--json` prints JSON and carries the theme. Exits 0 allowed (every pair), 1 denied, 2 an unknown token or a wrong form |
| `blazon fonts [dir]` | Read the stylesheets and font files the brand loads and the families its tokens name. `--json` prints JSON; `--css` prints the `@font-face` rules for the font files, and `--base <url-prefix>` sets where their `src` points. Prints only; exits 0 |
| `blazon brand [dir]` | Print the brand as `brand.json` holds it, compiled now and written nowhere. `--key <path>` prints one part, such as `theme.roles`. Always JSON; exits 2 for a key the document does not have |
| `blazon logo [dir]` | Read the configured logo variants and the rules of each logo's sidecar. `--json` prints JSON. Prints only; exits 0 |
| `blazon contrast <fg> <bg> [dir]` | Measure the contrast of the token `fg` on the token `bg`, as a measurement and not a verdict (exit 0; 2 when it cannot be measured). `--with <token>` and `--with-alpha <0-1>` blend a tint over the background first, `--alpha <0-1>` measures the foreground at an opacity, `--theme <name>` and `--context <modifier>=<name>` measure in a context, `--json` prints JSON. See [chapter 8](08-using-the-outputs.md#reading-the-brand-from-the-command-line) |
| `blazon outputs [dir]` | List the files the last `blazon tokens` or `blazon build` wrote and whether each is `fresh` or `stale`. `--file <path>` prints one of them, `--json` prints JSON. Writes nothing; see [chapter 8](08-using-the-outputs.md#reading-the-brand-from-the-command-line) |
| `blazon explain [code]` | Say what a finding code means, its severity, the fix and where to read more; with no code, list every code. `--json` prints JSON. Exits 2 for an unknown code. See [chapter 3](03-checks.md) |
| `blazon plugin check <program>` | Check that a program follows the plugin protocol; `plugin manifest <program>` prints the manifest it answers with, which lists the `env` variables its entry must approve; `plugin pin <path>` prints the digest that pins it and `plugin profile` prints the profile blazon enforces. See [chapter 12](12-plugins.md) and [chapter 13](13-writing-a-plugin.md) |
| `blazon mcp --print-config` | Print the config that registers `blazon-mcp` (the server that ships in this package) in a client (`--client claude-code`, `claude-desktop`, `cursor` or `vscode`; `--brand <dir>`; `--name <name>`, by default the brand's title as a slug, such as `acme-brand`; `--url <https-url>` instead prints the HTTP entry for a server that runs elsewhere). `--json` prints JSON. Writes no file; exits 0, or 2 for an unknown client, or 1 when an install has lost its server file. See [chapter 20](20-blazon-for-agents.md) |
| `blazon mcp --check` | Test that `blazon-mcp` is ready: its server file is in the package, it can find blazon, answering a real MCP handshake on the brand (`--brand <dir>`, default the current folder), and registered in a client (`--client`). It runs no plugin, but what the brand says reaches your agent as tool results, so use a brand you trust. `--json` prints JSON. Writes no file; exits 0 when the server is ready, 1 when not, 2 for a wrong use. See [chapter 20](20-blazon-for-agents.md#check-that-it-works) |
| `blazon pin [dir]` | Write `blazon.lock`, naming the commit of the blazon that runs it, so `check`, `tokens` and `build` refuse any other blazon, see [Pin the blazon you build with](15-maintaining-a-brand-book.md#pin-the-blazon-you-build-with). Exits 1 when this blazon has uncommitted changes or cannot say its commit |
| `blazon doctor [dir]` | Check that this machine and folder are fit to run blazon, one line per check: `ok`, `warn` or `fail`, and a fix under each that is not `ok`. It checks the Node version against blazon's `engines`, that a brand folder is found (a tokens folder, and a `blazon.json` that loads), that the folder blazon is installed in is one the plugin host accepts (not writable by group or others, the rule in [chapter 12](12-plugins.md); the folder you run from is not checked), that Google Chrome is there when a configured plugin draws in one, that Godot (the pinned release) is there when `blazon.motion-3d` is configured, that ffmpeg runs and has libx264 and libvpx-vp9 when a motion plugin is configured, and that `blazon.lock`, when there is one, names the blazon that runs. The folder is the last argument, as for `build` and `check`; with none it is the folder you run from. It runs no plugin and writes no file. `--json` prints `{ command, passed, checks: [{ id, status, message, fix }] }`. Exits 0 when nothing fails, 1 when a check fails. See [Troubleshooting](10-troubleshooting.md#blazon-doctor) |
| `blazon preview [dir]` | Serve the built site. `-p, --port <port>` sets the port (default: `port` in `blazon.json`, else 3000); `--strict-port` exits 2 when it is in use; `--host [address]` as for `blazon dev`. Serves only files inside the built site: a link in it that leaves the folder answers 403. Answers 404 on `/__open-in-editor`. Exits 2 and says to run `blazon build` when there is no built site |

`dir` is the project folder and defaults to the current folder. For `list`, `rules`, `get` and `can`, a lone word is read as the group or path, so the folder goes last or is given with `--cwd`.

**`--cwd <dir>`** works with every command and sets the folder blazon works from, the same as running blazon from that folder. Blazon moves into it once, before the command starts, so a command's default folder, `-o` and every path in what blazon prints are as if you had run it there. A folder argument is relative to `--cwd`: `blazon --cwd ./brands check acme` checks `./brands/acme`. A `--cwd` that is not a folder exits 2 with the usual "no folder" error and nothing runs. It can come before or after the command: `blazon --cwd ./acme check` and `blazon check --cwd ./acme` are the same. `blazon tokens` and `blazon build` run the check first and stop if it finds errors.

**`--allow-dir <folder>`** works with every command and approves a folder outside the project for an asset category's `dir` (a shared folder in a monorepo): `blazon dev --allow-dir ../shared`. Repeat it for more folders. `BLAZON_ALLOW_DIRS` does the same from the environment, folders separated as a `PATH` is. A relative folder is relative to the folder you start blazon in, before `--cwd` moves it. Without one, a `dir` that leaves the project is the `config-path-outside` error and is not read. Only you can approve a folder: `blazon.json` has no key for it. See [An extra folder](06-assets-and-icons.md#an-extra-folder).

**Exit status.** 0: the command did what it was asked. 1: the check found errors (or warnings, with `--strict`), `blazon can` denied the combination, or the command failed. 2: the command was used wrongly: an unknown command or option, a token path that is not in the brand (`get`, `rules`, `can`), a `can --theme` the resolver does not have (blazon says which one it thinks you meant), a port that is not a whole number from 1 to 65535, a busy port with `--strict-port`, an option given an empty value (`--name ""`, nearly always an unset variable in a script), a `preview` with nothing built, or a folder with no brand book in it (no folder, or no tokens folder). These do nothing; `blazon init --from` also writes nothing when the page or one of its stylesheets cannot be read. The reason is one line on standard error. A failure shows no stack trace unless you add `--debug`.

## What gets written

| Where | What |
|---|---|
| `dist/tokens/theme.css` | One CSS custom property per token |
| `dist/tokens/typography.css` | One class per text style, such as `.type-h1` |
| `dist/tokens/blazon.tailwind/tailwind.css` | Written by the `blazon.tailwind` plugin, which a new project lists: a Tailwind v4 `@theme` block for the colors, font families, font sizes, font weights, radii, spacing, shadows and easings. Only written when a token maps to one of these |
| `dist/tokens/blazon.tailwind/tailwind-reset.css` | Written by `blazon.tailwind`: a `@theme` block that removes Tailwind's defaults in the namespaces the brand fills. Import it before `tailwind.css`, see [chapter 8](08-using-the-outputs.md#closing-tailwinds-defaults). Only written when there is a namespace to reset |
| `dist/tokens/blazon.shadcn/shadcn.css` | Written by the `blazon.shadcn` plugin, which a new project lists: the shadcn/ui variables as CSS, see [chapter 19](19-building-a-website.md#using-shadcnui) |
| `dist/tokens/blazon.shadcn/shadcn.json` | Written by `blazon.shadcn`: the token and the value each shadcn/ui variable takes |
| `dist/tokens/tokens.ts` | A typed module with `getToken()` and `getVar()` |
| `dist/tokens/tokens.json` | The tokens as DTCG, aliases resolved, `dev.blazon` kept |
| `dist/tokens/tokens.<modifier>.<context>.json` | The same, for one context. Only written when the project has a [resolver document](04-contexts.md), which declares values that change by locale or theme |
| `dist/site/` | The static brand book. It runs from any folder, including a subpath of a web host |
| `dist/site/brand.json` | The whole brand in one file, for tools in any language: [chapter 11](11-brand-json.md) |

[Chapter 8](08-using-the-outputs.md) shows how to use them.
