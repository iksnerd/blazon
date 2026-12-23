# Plugins that ship with blazon

← [Manual index](index.md)

Blazon's package carries plugins of its own. To use one, allow it by name in `blazon.json`; how blazon finds and trusts a shipped plugin is in [Plugins](12-plugins.md#plugins-that-ship-with-blazon). This chapter says what each one writes and how to configure it.

**Variables.** A shipped plugin starts with an empty environment like any other, and the config approves each variable its manifest lists, in the `env` of its entry ([Writing a plugin](13-writing-a-plugin.md#what-a-plugin-is)). The nine plugins that draw in Chrome (`blazon.brand-deck`, `blazon.favicons`, `blazon.logo-geometry`, `blazon.logo-kit`, `blazon.motion`, `blazon.motion-3d`, `blazon.press-kit`, `blazon.print-book`, `blazon.social-cards`) list `BLAZON_CHROME`, `HOME` and `TMPDIR`, `blazon.brand-deck` also `BLAZON_DECK_FONTS` and both motion plugins also `BLAZON_FFMPEG`. Only `blazon.motion-3d` lists `BLAZON_GODOT`. `blazon.container`, `blazon.copy`, `blazon.devtools`, `blazon.office-template`, `blazon.platform-tokens`, `blazon.shadcn` and `blazon.tailwind` list none. The snippets below leave `env` out to stay short; without it a set `HOME` stops the plugin with a message that says what to add.

**No network for the browser.** A page one of these nine plugins draws can load only what the plugin serves itself and what blazon fetches for it. Chrome opens no connection to a remote host. The browser answers the plugin's own local server, `data:`, `blob:` and `about:blank` and refuses every other request. `blazon.print-book` and `blazon.social-cards` are the exceptions: blazon reads a remote stylesheet, font file or image for them under the address policy of `init --from` (public addresses only, no redirect to http, 5 MB and 10 s each, no cookies), at most 40 requests and 20 MB for a page, and hands the page the bytes. So a brand whose `fonts` lists a Google Fonts stylesheet keeps its fonts in the book and the cards; a stylesheet's own `@import` and font files are read the same way. A private, loopback or link-local address, a script, `fetch` or any other request, a wrong content type, and a host that cannot be reached (offline, say) is refused. Each distinct origin that was refused or failed is a warning, `<plugin>/network-blocked`, that names the origin, the reason and the file the page makes, never a path or query string. Fix it by putting the file in the project: a font is an entry `{ "family": "Acme Sans", "file": "fonts/AcmeSans.woff2" }` in `fonts` of `blazon.json`, which blazon embeds ([Theme and config](07-theme-and-config.md#logo-and-fonts)), and an image goes in the brand's assets. The other six plugins that draw in Chrome need nothing remote and read none.

## The plugins

### blazon.brand-deck

`blazon.brand-deck` draws the brand as a PDF deck of 16:9 slides, `<brand>-brand-deck.pdf` in its `out_dir`, named after the brand's title (`acme-brand-deck.pdf` for `Acme`; `brand-deck.pdf` when the brand has no title of its own, or has the title blazon gives a new book). A title ending in `Brand Book` loses those words (`Acme Brand Book` gives `acme-brand-deck.pdf`). The deck takes no option for the name; run as a command line, it writes to the `-o` file, and without `-o` it uses the same name in the current folder. The pages are the cover and contents, each logo with its clear space and rules, the palette with its print values, the gradients, the typefaces and type scale, the brand book's pages with the asset slides and figure grids their directives list, and the Favicons part. It has the `build` role. Drawing needs Google Chrome on the computer (or `BLAZON_CHROME`), as `blazon.print-book` does. It is TypeScript on blazon's own npm dependencies, so it needs no Python, no uv and no network, and it runs offline on a page made in memory. A logo with several files is one slide, drawn from the best format the deck can embed (SVG, then PNG, WebP, JPEG, GIF and AVIF). Chapter 11 says what each slide shows and how the deck fits an asset's text to its slide ([Drawing a deck](11-brand-json.md#drawing-a-deck)).

```json
{
  "plugins": [
    { "name": "blazon.favicons", "env": ["BLAZON_CHROME", "HOME", "TMPDIR"] },
    { "name": "blazon.brand-deck", "env": ["BLAZON_CHROME", "BLAZON_DECK_FONTS", "HOME", "TMPDIR"], "options": { "skip": [ "favicons-supplied" ] } }
  ]
}
```

| Option | Value |
|---|---|
| `skip` | A list of asset categories to leave out of the deck, such as `["favicons-supplied"]`. `"logos"` leaves out the logo slides. An [experimental category](06-assets-and-icons.md#experimental-categories) or a [reference category](06-assets-and-icons.md#reference-categories) is always left out, with no option |

It reads the favicon set where `blazon.favicons` leaves it, beside its own folder in `tokensOutDir`, so list `blazon.favicons` first. `BLAZON_DECK_FONTS` names folders of the brand's own `.ttf` and `.otf` fonts, which the deck sets its text in with the fonts the project's `fonts` config embeds; blazon gives the plugin that variable when it is set.

It answers with these findings, all warnings, and still draws the deck:

| Code | Means |
|---|---|
| `blazon.brand-deck/option-unknown` | The options hold a key other than `skip`. `path` is `options.<key>` |
| `blazon.brand-deck/option-invalid` | The options are not an object, or `skip` is not a list of text |
| `blazon.brand-deck/skip-unknown` | A name in `skip` is no asset category of the brand, so nothing is left out for it |
| `blazon.brand-deck/font-not-used` | A font file in a `BLAZON_DECK_FONTS` folder, or a font of the config, cannot be used (variable, italic, a collection, a license that forbids embedding, not a font). `path` is the file |
| `blazon.brand-deck/favicons-not-drawn` | The `favicons.json` beside the plugin is for a symbol the brand does not have, so the deck has no Favicons part |
| `blazon.brand-deck/page-count` | The PDF has other than the planned number of pages |

It exits `2` with the reason, and writes nothing, when the request is wrong, when an image or a font folder cannot be read, when `favicons.json` is damaged (the reason names the file), and when it finds no browser.

### blazon.container

`blazon.container` turns the built brand book into a folder that is a complete container build context: `docker build` makes an image from it, and the image serves the book. It fills the `build` role and needs only Node. It never runs Docker and makes no network call. It copies the built site, so `blazon build` runs it and `blazon tokens`, which makes no site, skips it with the info finding `blazon.container/needs-site`. How to put the book online with it, or without it, is in [Deploy the brand book](15-maintaining-a-brand-book.md#deploy-the-brand-book).

```json
{
  "plugins": [
    { "name": "blazon.favicons", "env": ["BLAZON_CHROME", "HOME", "TMPDIR"] },
    { "name": "blazon.container" }
  ]
}
```

It takes no options. **List it last.** Blazon runs plugins in the order of the list, one at a time, and `blazon.container` copies the site as it is when its turn comes. `blazon.favicons` writes a `favicons/` folder into the site, so a `blazon.container` listed before it makes an image without the favicons. Blazon does not tell the plugin which plugins come after it, so the plugin cannot warn about this.

`blazon build` writes into `dist/tokens/blazon.container/`:

| File | Is |
|---|---|
| `Dockerfile` | An image on the official Caddy web server image (`caddy:2-alpine`) that runs as a non-root user, holds the site in `/srv` and listens on port 8080 |
| `Caddyfile` | Caddy's config: serve the site, compress text with zstd or gzip, send cache headers (a year for the viewer's files, whose names change with their content, a day for pictures and fonts, and a check on every visit for the pages and `brand.json`) and two security headers, and listen on `$PORT` when the platform sets it, else 8080. HTTPS and Caddy's admin API are off; the platform or a proxy in front of the image handles HTTPS |
| `site/` | A byte-for-byte copy of the built site, every file. A symbolic link inside the site is copied as the file or folder it points to. When `tokensOutDir` is inside the site, the plugin's own folder is not copied into itself |
| `README.txt` | What the folder is, the commands to build and run the image, and how to run it on a platform that sets `PORT` |

The files hold no date, so the same brand gives the same bytes. The `Dockerfile` names the image by its major version, `caddy:2-alpine`, so a new build picks up Caddy's fixes; `README.txt` says how to pin a digest when you need the same image every time. The image has no `HEALTHCHECK`: a request for `/` that answers 200 is the health check. A missing file is Caddy's own 404.

Static site generators document how to deploy and leave the Dockerfile to you. Blazon writes it because the people who build a brand book are brand teams, and a ready folder removes the step they most often get wrong.

| Finding | Severity | Means |
|---|---|---|
| `blazon.container/option-invalid` | error | `options` is not an object, or holds a key. The plugin takes none; the message names the key. The files are still written |
| `blazon.container/needs-site` | info | From `blazon tokens`, which makes no site: nothing was written, and `blazon build` runs the plugin |

It exits `2` with the reason, and writes nothing, when the request is wrong and when the site holds a symbolic link that leads out of the site, leads to nothing or leads back into a folder it is in, or an entry that is not a file, a folder or a link.

### blazon.copy

Holds the brand book's text to the brand's copy rules: the terms it avoids, the case of its headings and the length of its sentences. It is a `check` plugin. It reads `brand.json` (the pages' Markdown and the assets' sidecar text), writes nothing and needs only Node.

```json
{
  "plugins": [
    {
      "name": "blazon.copy",
      "options": {
        "avoid": [
          {
            "terms": [ "powerful", "seamless", "robust", "effortless" ],
            "say": "a number, or nothing"
          }
        ],
        "headings": "sentence",
        "sentences": { "maxWords": 25 },
        "skip": [ "11-voice.md" ]
      }
    }
  ]
}
```

With no options it checks nothing. Blazon's own `examples/blazon/blazon.json` names it with blazon's rules, as a model to edit. It reads a page's title and description and its Markdown outside code spans, code fences, HTML comments (the directives) and link targets, and an asset's `title`, `description`, `traits`, `do` and `dont`. A term inside code is not flagged, so a counter-example written as code is safe. A page that quotes counter-examples as plain text, such as a voice page with a "Not" column, goes in `skip`.

| Option | Default | Does |
|---|---|---|
| `avoid` | none | A list of groups. `terms` is a list of strings, matched case-insensitively as text and never as a pattern, as whole words when a term starts and ends with a letter or a digit. A single trailing `*` makes a term a stem that matches every word beginning with it (`решени*` finds решение, решения and решенията), and no other character is special. `say` is the advice a finding quotes. `only` and `skip` are lists of page paths, or asset ids for a sidecar, that scope the group: it applies to every page and asset, or to those in `only`, less those in `skip`. A path ending in `*` is a prefix, so `social/*` is a category of assets. Use them for a word with two senses, such as "free" in a layout note and in a claim |
| `headings` | `any` | `sentence` or `any`, or an object `{ case, maxWords, only, skip }`. `sentence` flags a heading of three or more words in which every word after the first, apart from those in `names`, starts with a capital letter. `any` checks nothing. `maxWords`, a positive integer, is the most words a heading may have. `only` and `skip` limit both heading checks to some pages, as for an `avoid` group, because a limit on a headline is not a limit on every heading of a guideline page |
| `ignoreQuoted` | `false` | `true` leaves text inside quotation marks (straight, curly, low-high and guillemets) out of the search for avoided terms, so a page can quote what it forbids and still be read. It does not hide a long sentence or a heading |
| `names` | none | Words the brand writes in capitals, which the heading check leaves out |
| `sentences` | none | `{ maxWords }`, a positive integer: the longest sentence the brand allows. Neither of the two reference decks gives a number for "short", so the plugin sets none |
| `skip` | none | Pages, by their path from the docs folder (`11-voice.md`), and assets, by id, that are not read, such as a page that quotes counter-examples as plain text. A path ending in `*` is a prefix |

The checks are heuristics, and every finding but a wrong option is a warning. A sentence ends at a full stop, a question mark or an exclamation mark followed by a capital letter of any script (Cyrillic included) or a digit, and not at `e.g.`, `i.e.`, `etc.`, `vs.`, `cf.`, `fig.`, `mr.`, `mrs.` or `dr.`. A table row and a heading are not measured as sentences. The plugin does not judge tone, spelling or meaning, and it does not rewrite a page. The design is [RFC 0006](https://github.com/iksnerd/blazon/blob/main/docs/rfc/0006-copy-rules.md).

| Finding | Severity | Means |
|---|---|---|
| `blazon.copy/option-invalid` | error | An unknown option, an `avoid` that is not a list of groups with a non-empty list of non-empty terms, an unknown key in a group, a `say` that is not text, an `only` or `skip` that is not a list of page paths, an `ignoreQuoted` that is not `true` or `false`, a term that is empty or only `*`, a `headings` that is not `sentence`, `any` or an object of `case` and `maxWords`, a `names` or `skip` that is not a list of strings, or a `sentences.maxWords` that is not a positive integer. The option is left out and the others stay |
| `blazon.copy/avoided-term` | warning | A term from `avoid` appears in a page or a sidecar. One finding for each term and each source, with how often it appears, where, and the group's `say` |
| `blazon.copy/heading-case` | warning | A heading is in title case and `headings` is `sentence` |
| `blazon.copy/heading-length` | warning | A heading has more words than `headings.maxWords`. The message gives the count |
| `blazon.copy/sentence-length` | warning | A sentence has more words than `sentences.maxWords`. The message gives the count |

### blazon.devtools

`blazon.devtools` writes the files a developer tool's brand needs, from the brand's tokens and logo: terminal color themes, a color palette for a command-line program, a README banner and README badges. It fills the `build` role and needs only Node: no browser and no network. It reads the logo files of the built site for the banner, so `blazon build` runs it and `blazon tokens`, which makes no site, skips it with the info finding `blazon.devtools/needs-site`.

```json
{
  "plugins": [
    {
      "name": "blazon.devtools",
      "options": {
        "ansi": {
          "background": "surface.background", "foreground": "text.primary", "cursor": "interactive.primary",
          "black": "color.neutral.950", "red": "status.destructive", "green": "status.success", "yellow": "status.warning",
          "blue": "interactive.primary", "magenta": "syntax.function", "cyan": "status.info", "white": "color.neutral.100",
          "brightBlack": "text.muted"
        },
        "banner": { "tagline": "Search your code. Follow the graph." },
        "badges": [
          { "id": "license", "label": "license", "message": "MIT" },
          { "id": "mcp", "label": "MCP", "message": "server", "color": "interactive.primary" }
        ]
      }
    }
  ]
}
```

Blazon does not guess a brand's terminal colors. The terminal themes and the palette are written only when `ansi` names a color token for each slot, the banner only when there is a `banner`, and the badges only when there is a `badges` list. A group left out for that reason is an `info` finding, not an error.

| Option | Default | Does |
|---|---|---|
| `outputs` | `["terminal", "cli", "banner", "badges"]` | Which groups of files to write: a non-empty list of those four |
| `name` | the brand's title as a file name (`acme` for `Acme`) | The name of the terminal theme files, such as `acme-dark`: 1 to 64 of `a-z`, `0-9`, `.`, `_` and `-`, starting and ending with a letter or digit |
| `dark` | the context named `dark` | The context that is the dark appearance. A brand with no dark context gets the light variant only |
| `ansi` | none | The color token for each terminal slot, below. Needed by `terminal` and `cli` |
| `minContrast` | `4.5` | The least contrast, from 1 to 21, that the text slots must have on `background` |
| `banner` | none | `{ "tagline": "...", "width": 1280, "height": 320 }`. The tagline is 1 to 120 characters; `width` and `height` are optional, whole pixels from 16 to 4096 |
| `badges` | none | A list of 1 to 20 badges, each `{ "id", "label", "message", "color" }`, below |

**The slots.** `ansi` maps a slot to a color token path. `background`, `foreground` and the eight base slots `black`, `red`, `green`, `yellow`, `blue`, `magenta`, `cyan` and `white` are required. `cursor` and `selection` default to `foreground`. The eight bright slots, `brightBlack` to `brightWhite`, default to their base slot, so `brightRed` is `red` unless you set it. Each path is resolved in the default context for the light variant and in the dark context for the dark one, so a semantic token that the dark context changes gives the dark value. A path that is not a color token is `option-invalid`. A color with alpha is laid over `background` and written without it; a `background` with alpha is laid over white for the light variant and black for the dark one. Every file lists the slots in one order: `black` to `white`, `brightBlack` to `brightWhite`, then `background`, `foreground`, `cursor` and `selection`, and writes colors as uppercase `#RRGGBB`.

**Contrast.** For each variant, `foreground`, `red` to `cyan` and `brightRed` to `brightCyan` must have at least `minContrast` (WCAG 2 contrast ratio) on `background`. `brightBlack` is dim text and must have 3:1. `black`, `white` and `brightWhite` are not checked. A slot under its bar is a warning, `ansi-contrast`, that names the slot, the variant and the ratio; the files are still written.

**The badges.** Each badge is an `id` of 1 to 40 lowercase letters, digits and `-`, unique in the list, which is its file name; a `label` and a `message` of 1 to 40 characters each; and an optional `color`, a color token path. A badge is drawn in the flat look of shields.io, 20 px high: the label on the theme's `inverse` color in `inverseText`, and the message on `color`, or the theme's `accent` without one, in `accentText`. A label or a message under 4.5:1 on its fill is the warning `badge-contrast`. The text width is estimated from a fixed table of character widths, so no font is loaded and the same text gives the same file on every computer.

**The banner.** One SVG for a light README and one for a dark one, `width` by `height` (1280 x 320 by default): the brand's logo at the left, centered in height, and the tagline beside it. The light banner uses the logo for light surfaces and the dark banner the logo for dark surfaces. The text is set in the brand's display font, else its body font, else the system's sans-serif. The logo is copied into the SVG with its `viewBox`, so the banner is one vector file. A logo file that could run code or load another file (a script, an event handler, a `<foreignObject>`, a link that is not to an `#id` in the file) is refused by the rules `blazon init` uses for a logo read from a site: that banner is not drawn, a `logo-missing` warning says why, and the rest is written. A brand with no dark context gets the light banner only, and both sources of the snippet point to it. `README-snippet.md` is a `<picture>` that shows the light or the dark banner by the reader's color scheme, ready to paste into a README.

`blazon build` writes into `dist/tokens/blazon.devtools/`:

| File | Is |
|---|---|
| `terminal/ghostty/<name>-light`, `terminal/ghostty/<name>-dark` | Ghostty themes: `palette = 0=#RRGGBB` to `15`, `background`, `foreground`, `cursor-color`, `selection-background` and `selection-foreground` |
| `terminal/iterm2/<name>-light.itermcolors`, `terminal/iterm2/<name>-dark.itermcolors` | iTerm2 color presets: `Ansi 0 Color` to `Ansi 15 Color`, and the background, foreground, cursor and selection colors, as sRGB |
| `terminal/windows-terminal.json` | `{ "schemes": [...] }` with a light and a dark scheme for Windows Terminal, named after the brand (`Acme Light`, `Acme Dark`) |
| `terminal/vscode-light.json`, `terminal/vscode-dark.json` | `workbench.colorCustomizations` for the VS Code terminal: `terminal.background`, `terminal.foreground`, `terminalCursor.foreground`, `terminal.selectionBackground` and `terminal.ansiBlack` to `terminal.ansiBrightWhite` |
| `cli/palette.json` | `{ "light": { slot: "#RRGGBB" }, "dark": { ... } }` |
| `cli/palette.ts` | `export const light = { ... } as const`, `export const dark`, and `export type Slot` |
| `cli/palette.go` | `package palette` with `var Light` and `var Dark`, each a `map[string]string`, formatted as `gofmt` formats it |
| `banner/banner-light.svg`, `banner/banner-dark.svg` | The README banner for each color scheme |
| `banner/README-snippet.md` | The `<picture>` that picks the banner by color scheme |
| `badges/<id>.svg` | One badge for each entry of `badges` |
| `README.txt` | What each folder holds and where it goes |

A brand with no dark context gets the light variant only. The files are written once, at the end, in path order, with no date, so the same brand gives the same bytes.

**Using the files.** Ghostty: copy the two theme files into `~/.config/ghostty/themes/` and set `theme = light:acme-light,dark:acme-dark`. iTerm2: import the `.itermcolors` file under Settings, Profiles, Colors, Color Presets. Windows Terminal: add the two schemes to `schemes` in its `settings.json` and name one in a profile's `colorScheme`. VS Code: merge the object into your `settings.json`. A command-line program imports `palette.ts` or `palette.go`, or reads `palette.json`, and so prints in the brand's colors.

Wrong options are findings, and the rest is still written. A broken request is exit 2 and nothing is written.

| Finding | Severity | Means |
|---|---|---|
| `blazon.devtools/option-invalid` | error | An unknown option, an `outputs` that is not a non-empty list of `terminal`, `cli`, `banner` and `badges`, a `name` that is not a file name, a `dark` that names no context of the brand, an `ansi` with an unknown slot, without a required slot or with a path that is not a color token, a `minContrast` outside 1 to 21, a `banner` with an unknown key, a tagline that is empty or over 120 characters or a size outside 16 to 4096, or a `badges` list that is too long, repeats an `id`, has an `id`, `label` or `message` of the wrong form, or a `color` that is not a color token |
| `blazon.devtools/ansi-unset` | info | `ansi` is not set, so the terminal themes and the palette are not written |
| `blazon.devtools/ansi-contrast` | warning | A slot has less contrast on `background` than its bar in one variant. The message names the slot, the variant and the ratio |
| `blazon.devtools/banner-unset` | info | `banner` is not set, so no banner is written |
| `blazon.devtools/badges-unset` | info | `badges` is not set or is empty, so no badge is written |
| `blazon.devtools/badge-contrast` | warning | A badge's label or message has less than 4.5:1 on its fill |
| `blazon.devtools/logo-missing` | warning | The banner for a light or a dark surface has no logo to use: the brand names none, the file is not an SVG, or the logo was refused. That banner is not drawn |
| `blazon.devtools/needs-site` | info | From `blazon tokens`, which makes no site: nothing was written, and `blazon build` runs the plugin |

### blazon.favicons

`blazon.favicons` draws a brand's favicon and app-icon set from its symbol, three views of it for the brand book, and the Android adaptive layers, and judges the symbol as an icon. It has both roles, so `blazon check` and `blazon build` run it. Drawing needs Google Chrome on the computer (or `BLAZON_CHROME`, the path of a Chrome or Chromium program), as `blazon.print-book` does. The browser runs offline on a page made in memory: the logo file is never sent anywhere, and the plugin makes no network call.

```json
{
  "plugins": [
    { "name": "blazon.favicons", "env": ["BLAZON_CHROME", "HOME", "TMPDIR"] }
  ]
}
```

With no options it draws from the one SVG asset marked as the symbol, on the theme's accent. That is enough for a new `blazon init` project. To choose them, name your brand's own asset id and color tokens. In a new project they are:

```json
{ "symbol": "logos/placeholder-mark", "ground": "color.signal.primary", "ink": "#FFFFFF" }
```

The symbol is an SVG asset of the brand. It is the one SVG asset whose [sidecar](06-assets-and-icons.md#sidecars) says `"lockup": "mark"`, or the asset `symbol` names. It is drawn in one color: the plugin takes the fills off its shapes, so give it a single-color drawing of paths and shapes. Strokes are not recolored: a shape with a `stroke` keeps that color, so draw the symbol with fills. A file with a script, a style, an embedded image, a link or an event handler is refused, not rendered.

| Option | Default | Does |
|---|---|---|
| `symbol` | the one `mark` SVG | The asset id of the symbol, such as `logos/mark` |
| `ground` | the theme's `accent` | The app icon's ground: a color token (`brand.primary`) or a CSS color. It must be solid |
| `ink` | `#FFFFFF` | The symbol's color in the app icons |
| `favicon` | `ground` | The symbol's color in the favicon, which has no ground |
| `share` | `{ app: 0.52, favicon: 0.88 }` | How much of the height the symbol fills, above 0 and up to 1. A symbol wider than tall is limited by its width |
| `tabs` | `{ light: '#FFFFFF', dark: '#202124' }` | The browser tab colors the favicon is judged and previewed on |
| `themeColor` | `ground` | The `theme-color` of the head snippet |
| `name` | the brand's title | The name in `site.webmanifest` |
| `base` | `/` | The path the files are served under in the snippet and the manifest, such as `/brand/` |
| `supplied` | none | An asset category that holds the project's own files, below |

`blazon build` writes `dist/tokens/blazon.favicons/`:

| File | Is |
|---|---|
| `favicon.svg` | The symbol alone, transparent, in a 32 x 32 viewBox |
| `favicon.ico` | 16, 32 and 48 px, transparent (PNG images in an ICO). Blazon ignores `.ico` as an asset format, so the book does not list it |
| `favicon-16.png`, `favicon-32.png` | The two small sizes as PNG, for the previews |
| `apple-touch-icon.png` | 180 x 180, the ground with the symbol in `ink` |
| `icon-192.png`, `icon-512.png` | The same, for the web manifest, with the symbol well inside the maskable safe zone |
| `app-icon-1024.png` | The master: 1024 x 1024, an RGB image with no alpha channel, square corners |
| `head.html` | Tags to paste into `<head>`: the SVG and ICO icons, the touch icon, the manifest and `theme-color` |
| `site.webmanifest` | The 192 and 512 icons with `"purpose": "any maskable"`, the theme and background colors |
| `android-adaptive-foreground.png` | 432 x 432 (108 dp at 4 px per dp), transparent: the symbol in `ink`, at `share.app`, to sit inside the 66 dp safe circle |
| `android-adaptive-background.png` | 432 x 432, the ground alone |
| `favicon-tabs.png` | A view, 2400 x 680: the favicon in a light and a dark browser tab, with the 16 px icon enlarged 8 times and the 32 px icon 4 times, drawn pixelated |
| `app-icon-masks.png` | A view, 2400 x 600: the master square, under the iOS rounding (22.37%) and an Android circle, squircle and rounded square, and with the two safe-zone circles drawn over it (maskable 80%, Android adaptive 66 dp) |
| `app-icon-sizes.png` | A view, 2400 x 600: the master rounded as iOS rounds it, at 180, 120, 87, 60, 40 and 29 px |
| `favicons.json` | What a Favicons page of the book or deck shows, in one file: the colors, the tab backgrounds, the 16 and 32 px previews and the app-icon tiles, the `views` (file and size), the iOS sizes, the Android layers with the measured `symbolReach`, a `files` table (file, size, use) and the `head` snippet |

The three views are for the brand book and the deck, not for an app. They are drawn in the browser from the files above and a neutral, system-font page: grey placeholder tabs and no imitation of the browser, iOS or Android interface. Their text is set in the computer's own sans-serif, so the same brand gives the same bytes on one computer, and the lettering may differ between computers. The [brand deck](11-brand-json.md#drawing-a-deck) ends with a Favicons part made from `favicons.json`.

#### The Favicons page in the book

The web book is a static page whose data is fixed before any plugin runs, so it cannot read `dist/tokens/blazon.favicons/`. So `blazon.favicons` also copies `favicons.json` and the three views into `favicons/` in the site folder (`dist/site/favicons/`, which blazon had emptied and filled before the plugin ran). This is the one place a plugin writes outside its own `out_dir`. The plugin replaces that folder on each build, and refuses, writing nothing, when the site already has a `favicons/` that is not its own copy (one without a `favicons.json` of this plugin).

The book then asks for `favicons/favicons.json` when it opens. When the file is there, the sidebar lists Favicons under Assets and the page shows what the brand deck shows: one block for each view, the table of files, and the head snippet with the colors the set is drawn in. A brand without the plugin has no entry and no page, and `#favicons` is "Not found" as any unknown page. The only trace is that the browser's network list and console show one request for `favicons/favicons.json` answered 404. The site must be served over http, as the book already must be: it does not work opened as a file. `blazon dev` does not run build plugins, so it has no Favicons page.

The print book (`blazon.print-book`) gets a Favicons chapter the same way: after the guideline pages in the full book, and as `favicons` in `pages`. It is not in `essentials` or `reference`. The chapter is in the printed book only if the copy is in the site when `blazon.print-book` runs, so **list `blazon.favicons` before `blazon.print-book`**: plugins run in the order of the list.

```json
{
  "plugins": [ { "name": "blazon.favicons", "env": ["BLAZON_CHROME", "HOME", "TMPDIR"] }, { "name": "blazon.print-book", "env": ["BLAZON_CHROME", "HOME", "TMPDIR"] } ]
}
```

In the wrong order the book prints without the chapter, and `blazon.print-book` can say so only from the second build on, when the folder of the earlier build is there: the warning `blazon.print-book/favicons-not-in-site`. It also shows when `blazon.favicons` was removed from the list and its folder is left in `dist/tokens`; delete the folder then.

The same brand gives the same bytes. **Supplied files.** When the project already has a file, name the asset category that holds it in `supplied` and give the asset the name of the file without its extension: `favicon.svg`, `apple-touch-icon.png` (180 x 180), `icon-192.png`, `icon-512.png` or `app-icon-1024.png` (1024 x 1024). Each one is copied in place of the file the plugin would draw, and an `info` finding `blazon.favicons/supplied` says so. A supplied file of the wrong format or size stops the build with the reason. An `.ico` cannot be supplied, because blazon does not catalog it: the ICO is always drawn.

**Findings.** What the plugin judges about the symbol is a warning. A wrong option (an unknown key, a color that is not a token or a CSS color, a symbol the brand does not have) is the error `blazon.favicons/option-invalid` with the path `options`: nothing is drawn, the build goes on, and `blazon check` fails. The safe-zone findings are measured from the pixels of the drawn layer, so they come from the build and not from `blazon check`. A supplied icon is not measured: they judge the layer the plugin draws from the symbol.

| Code | Means |
|---|---|
| `blazon.favicons/min-size` | In a 16 px favicon the symbol is drawn smaller than the symbol's own sidecar `minSize` |
| `blazon.favicons/contrast` | The favicon color has under 3:1 contrast on a light or a dark tab, or the symbol has under 3:1 on the app icon's ground |
| `blazon.favicons/maskable-safe-zone` | From the build only, because it reads pixels. The symbol, as drawn in the Android foreground layer, reaches past 40% of the layer's width from its center: more than a maskable icon's safe circle (80% of its width). A launcher mask may cut it |
| `blazon.favicons/adaptive-safe-zone` | From the build only. The symbol reaches past 30.56% of the width from the center, outside the 66 dp safe circle of Android's 108 dp adaptive icon. Lower `share.app`. A square symbol at the default `0.52` has its corners at about 37% and warns here |
| `blazon.favicons/symbol-not-drawn` | From the build only. Nothing of the symbol is drawn in the Android layer: its drawing is empty, or so large or so small that it rounds away. Check the symbol's `viewBox`. The path is `android-adaptive-foreground.png` |
| `blazon.favicons/supplied` | `info`, from the build: a supplied file is used in place of a drawn one |

### blazon.logo-geometry

Measures the logos in the brand and draws the construction figure that brand guidelines show (Auth0's "Logotype construction", Slack's 19×19 octothorpe grid). It reads each logo's file from the built site. It needs Node for SVG, and a Chrome for PNG and WebP (`BLAZON_CHROME`, or the Google Chrome on the computer). With no Chrome the SVGs are still measured and each raster gets a `raster-skipped` warning.

```json
{
  "plugins": [ { "name": "blazon.logo-geometry", "env": ["BLAZON_CHROME", "HOME", "TMPDIR"], "options": { "require": [ "mirror-x" ], "grid": 4 } } ]
}
```

`blazon build` writes into `dist/tokens/blazon.logo-geometry/`:

- `geometry.json`: the measurements of every logo that could be measured, by asset id, with its keys in sorted order so the same brand writes the same bytes.
- `<name>-construction.svg` for each SVG logo: the logo with its box, its axes, its grid and the numbers drawn over it. The two dashed axes cross at the center of the box, marked by a hollow ring; the filled dot is the measured center of mass, so its distance from the ring is the `balance`, and the caption says so. The name is the asset's name (`logos/blazon-graphite` is `blazon-graphite-construction.svg`), or the whole id with hyphens when two logos share a name. Put a figure in an assets folder and show it with [`blazon:assets`](05-pages.md#directives); [examples/blazon](https://github.com/iksnerd/blazon/blob/main/examples/blazon/docs/02-logo.md) does.

For each logo `geometry.json` has:

| Field | Means |
|---|---|
| `symmetry` | How closely the logo matches itself mirrored left to right (`mirror-x`), top to bottom (`mirror-y`), turned 180° (`rot180`) and turned 90° (`rot90`, only for a logo that is nearly square, else `null`). Each has two scores from 0 to 1, the share of the logo's area that lands on the same thing: `silhouette` ignores color, and `color` needs each point to keep its fill, so a pinwheel in four colors turns into itself as a shape but not as a color |
| `axes` | The axes whose `silhouette` is at least `tolerance` |
| `balance` | How far the logo's center of mass is from the center of its box, as a share of its size. Negative `x` is left and negative `y` is up |
| `ink`, `aspect` | The share of the box that is ink, and its width over its height |
| `grid` | An SVG only. `detected` is the coarsest whole-number grid every point sits on, or `null`; `stated` is the grid you gave; `off` lists the points that are off the stated grid |
| `box` | An SVG only. The ink's box, in the SVG's own units |
| `tolerance` | The score that counted as symmetric |

| Option | Default | Does |
|---|---|---|
| `logos` | every SVG, PNG and WebP asset in `logos/` | The logos to measure: asset ids, or `{ id, crop?, grid?, require?, tolerance? }` to set one logo apart. A logo you name that cannot be measured is an error, not a warning |
| `require` | none | Axes (`mirror-x`, `mirror-y`, `rot180`, `rot90`) every logo must hold. A logo that lacks one is an `axis-not-held` error, which fails the build |
| `tolerance` | `0.97` | The `silhouette` score, above 0 and at most 1, that counts as holding an axis |
| `grid` | none | The grid the logos are drawn on. The points off it are listed |
| `crop` | the whole file | `[x, y, width, height]`, in the SVG's units or a raster's pixels, to cut a mark out of a lockup. Per logo only. The grid is read from the points inside it |
| `accent` | the theme's accent, else `#ff5a1f` | The color of the figure's lines: a hex color, a color name, or `rgb()` or `hsl()` |
| `figures` | `true` | `false` writes no figure |
| `report` | `true` | `false` writes no `geometry.json` |

The reading is the same for the same file. An SVG is drawn into a grid of 256 cells on its longer side, measured on the part of the artboard the ink covers, so padding in the file does not change a score. It is read for `rect` (with rounded corners), `polygon`, `polyline`, `circle`, `ellipse` and `path` (`M L H V C S Q T A Z`, absolute or relative, curves and arcs flattened), with `transform`, groups, and a fill from an attribute, a `style` or a group. A hole drawn with `fill-rule="evenodd"` stays a hole. A shape with `fill="none"`, `display="none"`, `visibility="hidden"`, `opacity="0"` or `fill-opacity="0"` is not ink.

What it does not read is named, not guessed. Live `<text>` is refused because it is not outlines yet, `<use>` and `<image>` because they point at something else, and a logo drawn with strokes only because there is no fill to measure. A stroke on a shape that also has a fill, and a `<style>` element that colors shapes by class, are not read and are reported as `reading-limited`. A gradient fill counts as one color. A PNG or WebP is decoded by the browser, scaled to the same grid by averaging, and compared with a one-cell tolerance for its anti-aliased edge; it has no points, so it has no `grid` and no `box`.

| Finding | Severity | Means |
|---|---|---|
| `blazon.logo-geometry/option-invalid` | error | An unknown option, a logo the brand does not have, a wrong `require`, `tolerance`, `grid`, `crop` or `accent` |
| `blazon.logo-geometry/file-missing` | error | A logo's file is not in the built site, or its path leaves it |
| `blazon.logo-geometry/axis-not-held` | error | A logo lacks an axis `require` names, or is not nearly square and cannot be tested for `rot90` |
| `blazon.logo-geometry/not-measured` | warning (error for a logo you named) | The logo could not be read: text, `<use>`, an image, strokes only, nothing to measure, a file that is not a picture. The message says which |
| `blazon.logo-geometry/raster-skipped` | warning | A PNG or WebP was not measured because there is no browser to read it with |
| `blazon.logo-geometry/off-grid` | warning | Points of an SVG sit off the stated `grid`; the first five are named |
| `blazon.logo-geometry/reading-limited` | warning | Something in a measured SVG was not read, so a score may be off |

### blazon.logo-kit

Draws the files a brand's logo rules describe, from the `partnership`, `initiative` and `clearSpace` rules in the logo sidecars ([chapter 6](06-assets-and-icons.md#sidecars)). It needs Node for SVG, and a Chrome for PNG (`BLAZON_CHROME`, or the Google Chrome on the computer).

```json
{
  "plugins": [ { "name": "blazon.logo-kit", "env": ["BLAZON_CHROME", "HOME", "TMPDIR"] } ]
}
```

`blazon build` writes into `dist/tokens/blazon.logo-kit/`:

- `partnership-<logo>--<partner>.svg` and `.png`, for each logo that states a `partnership` and each partner: the logo, a divider and the partner on one baseline, with the gap on each side of the divider and the divider's height from the rule. The layout is the one the book's `blazon:logo-partner` figure draws, from one shared function. There is no background, so the file goes on any surface. The divider is drawn in the sidecar's `ink`, else white for a logo made for a dark surface and black for one made for a light surface.
- `initiative-<logo>--<mark>.svg` and `.png`, for each logo that states an `initiative`: the logo and the program's mark, beside it on one baseline or under it, as the rule says. The layout is the one the book's `blazon:logo-initiative` figure draws. There is no background and no divider.
- `clear-space-<logo>.svg` and `.png`, for each logo that states a `clearSpace`: the logo inside a hatched, dashed band the width of its clear space, on the surface it is made for.

The names are the asset ids with anything but letters, digits, dots, hyphens and underscores turned into hyphens (`logos/logotype-black` is `logos-logotype-black`). Each SVG stands alone, with its logos embedded.

| Option | Default | Does |
|---|---|---|
| `logos` | every asset in `logos/` | The logos to draw, as asset ids |
| `partners` | every asset in `partners/` | The partners to draw beside them, as asset ids |
| `formats` | `['svg', 'png']` | `svg`, `png` or both. With only `svg`, no browser is needed |
| `scale` | `1` | `2` also writes `<name>@2x.png` |

A PNG is never drawn wider or taller than 4096 px, and a larger artwork is drawn smaller. Wrong options are findings and the rest is drawn. A broken request, or no browser when a PNG is asked for, is exit 2 and nothing is written.

| Finding | Severity | Means |
|---|---|---|
| `blazon.logo-kit/option-invalid` | error | An unknown option, an asset the brand does not have, a wrong `formats` or `scale` |
| `blazon.logo-kit/file-missing` | error | An asset's file is not in the built site, or its path leaves it |
| `blazon.logo-kit/no-size` | warning | A file does not give its width and height, so it cannot be laid out |
| `blazon.logo-kit/no-partnership-rule` | warning | A logo you named states no `partnership`, so it gets no lockup |
| `blazon.logo-kit/initiative-mark-missing` | warning | A logo's `initiative.mark` names an asset the brand does not have, so no program lockup is drawn for it |
| `blazon.logo-kit/no-clear-space` | warning | A logo you named states no `clearSpace`, so it gets no sheet |
| `blazon.logo-kit/nothing-to-draw` | warning | No logo states a `partnership`, an `initiative` or a `clearSpace`, or none could be laid out |

It does not draw a stacked lockup of the logo itself or the URL beside the logo: those need rules the sidecars do not state yet.

### Make your first motion clip

1. Add `blazon.motion` to `plugins` in `blazon.json`, with no options:

   ```json
   { "plugins": [{ "name": "blazon.motion", "env": ["BLAZON_CHROME", "BLAZON_FFMPEG", "HOME", "TMPDIR"] }] }
   ```

2. Run `blazon doctor <folder>`. The `chrome` line is `ok` when a Chrome is found; if not, install Google Chrome or set `BLAZON_CHROME`. The `ffmpeg` line is `ok` when ffmpeg starts and has the `libx264` and `libvpx-vp9` encoders; if not, install one that does or set `BLAZON_FFMPEG`. Each line that is not `ok` has a `fix:` line under it ([doctor](10-troubleshooting.md#blazon-doctor)).
3. Run `blazon build`. The plugin draws one `logo-sting`.
4. Open `<tokensOutDir>/blazon.motion/` (`dist/tokens/blazon.motion/` by default). It holds `logo-sting.mp4` and `logo-sting.webm`. The brand needs a `logo.onDark` for the default dark video.
5. For a 3D look, use [`blazon.motion-3d`](#blazonmotion-3d). It also needs Godot 4.7.2.

### blazon.motion

`blazon.motion` renders brand motion video from the brand's tokens, logo and fonts. It has five templates:

- `logo-glint` (default 4 s) draws an accent edge and moves a highlight across the logo. It takes no text.
- `logo-sting` (default 3.5 s): a thin accent line draws on the brand's surface, the logo rises in over it, and the line settles to its full width under the logo. They hold, with the logo growing by 1.5%, and go out in the opposite order.
- `title-card` (4 s): a left-aligned card with an accent rule, the title in the display font, the subtitle in the body font, and the logo in the top left corner. The rule draws, each line slides up through a mask, and the logo comes in. While the card holds, the rule grows by 30%. The parts leave in the opposite order, the logo first and the rule last, as slowly as they came.
- `lower-third` (5 s): an overlay in the lower left, inside the title-safe margins (9% from the left, 12% from the bottom). An accent plate wipes open from its left edge, the name slides up through its mask while the plate is still opening and the role follows it, and it all goes back the way it came, the plate closing last. While it holds, the plate grows by 1.5%. It is a transparent WebM by default, because an MP4 of an overlay is only useful over a background.
- `social-video` (6 s, 1080 by 1080, MP4): a headline for a feed. An accent rule draws, the headline's words rise one after another, each through a mask of its own, and the subtitle follows. Later the headline settles up while the logo comes in beneath it as an end card, in the second half of the video and as late as the exit allows. The parts leave in the opposite order, the logo first, and the last frame is empty. While it holds, the rule grows by 30% and the headline climbs a few pixels. There is no `aspect` option: `width` and `height` set the size, and the layout follows it. Three sizes are made for: square (1:1, the default), vertical (1080 by 1920, 9:16) and landscape (1920 by 1080, 16:9). Text keeps at least 8% clear on every side. A video at least 1.5 times as tall as it is wide is treated as vertical, and keeps 15% clear at the top and 21% at the bottom, where the apps of the feeds cover the video.

It fills the `build` role, so `blazon build` writes the files to `<tokensOutDir>/blazon.motion/`. It needs Node, a Chrome like `blazon.print-book` (`BLAZON_CHROME` names one) and ffmpeg with libx264 and libvpx-vp9 (`BLAZON_FFMPEG` names the program, else `ffmpeg` on `PATH`). It never downloads either. Run `blazon doctor <folder>` first: with this plugin listed it reports whether Chrome is found and whether ffmpeg runs and has both encoders. Its manifest lists `BLAZON_CHROME`, `BLAZON_FFMPEG`, `HOME` and `TMPDIR`, and the entry approves the ones you want it to get; `blazon plugin manifest <program>` prints the manifest if you want to read the list yourself.

```json
{
  "plugins": [
    {
      "name": "blazon.motion",
      "env": ["BLAZON_CHROME", "BLAZON_FFMPEG", "HOME", "TMPDIR"],
      "options": {
        "theme": "dark",
        "videos": [
          { "template": "logo-sting" },
          { "template": "title-card", "name": "intro", "title": "Acme Brand Book", "subtitle": "One signal, every surface" },
          { "template": "lower-third", "name": "ada", "title": "Ada Acme", "subtitle": "Head of Brand" },
          { "template": "social-video", "name": "story", "title": "One signal, every surface", "height": 1920 }
        ]
      }
    }
  ]
}
```

Without `videos` the plugin draws one `logo-sting`. A video is written as `<name>.<format>`, and `name` is the template's name unless the entry gives one, so two entries of one template need names. Two videos with one name are an error.

| Option | Says |
|---|---|
| `videos` | A non-empty list of entries. Default: one `logo-sting` |
| `theme`, `width`, `height`, `fps`, `duration`, `formats` | The value for every entry that does not set its own. An entry's own value wins, then these, then the template's default |

| Entry key | Says |
|---|---|
| `template` | `"logo-sting"`, `"logo-glint"`, `"title-card"`, `"lower-third"` or `"social-video"`. Required |
| `name` | The file's name without its extension: letters, digits, `-` and `_`, at most 64. Default: the template's name |
| `title` | The headline of a title card or social video, the name line of a lower third. Default: the brand's title. At most 100 characters. Not for a logo sting or glint |
| `subtitle` | The line under a headline, the role line of a lower third. Default: the brand's description, cut at a word to 90 characters with an ellipsis. At most 160 characters. Not for a logo sting or glint |
| `theme` | `"dark"` (default) or `"light"`. A dark video sits on the theme's `inverse` color with its `inverseText` and uses `logo.onDark`; a light one sits on `background` with `text` and uses `logo.onLight` |
| `width`, `height` | The size in px, whole and even numbers from 64 to 3840. Default 1920 by 1080, and 1080 by 1080 for a social video |
| `fps` | Frames per second, a whole number from 1 to 60. Default 30 |
| `duration` | Seconds, from 1 to 30. Default 3.5 for a logo sting, 4 for a logo glint or title card, 5 for a lower third and 6 for a social video |
| `formats` | A non-empty list of `"mp4"` and `"webm"`. Default both, `["webm"]` for a lower third and `["mp4"]` for a social video |

Any other key is an error, and so is a value out of range. With any wrong option nothing is drawn.

**What it writes.** For each video, `<name>.mp4` and `<name>.webm` as `formats` says. The MP4 is H.264 (`crf` 18) in yuv420p, drawn on the surface color, with the index at the front of the file so it plays while it loads. The WebM is VP9 in yuva420p: what is not drawn is transparent, so the video can be laid over other footage. Colors are tagged BT.709, as the browser draws sRGB.

**What it reads.** The surface, the accent and the text colors come from the theme's roles as hex or `rgb()` colors, never from a value of its own. The lower third's text is the one of `accentText`, `text`, `inverseText`, `background` and `inverse` that reads best on the accent plate. The logo is the file `logo.onDark` or `logo.onLight` names in the built site, or the image `brand.json` embeds; its ink is the one its sidecar declares, else black on light and white on dark. The text is set in the `fontDisplay` and `fontBody` roles, with the weight of the `type.display` token. The brand's font stylesheets are loaded as `blazon.social-cards` loads them: stylesheets the project embeds are used as they are, and a remote one is read by blazon under the address policy of `init --from`, never by the page. The page waits for the fonts before the first frame. A role whose font could not be had is drawn in the fallback of its stack, and says so.

**How the brand moves.** The longest `duration` token sets how long a reveal takes: four times its length, held between 0.4 s and 1.2 s (a brand whose longest is 200 ms reveals in 0.8 s, which is also the default). The first `cubicBezier` token is the curve of every reveal, and its time reversal is the curve of every exit. Without such tokens the default is 0.8 s on `cubic-bezier(0.25, 0.6, 0.25, 1)`. All five templates share one rhythm: the parts of a video start 18% of a reveal after one another, and the exit is the entry run backwards, as long and with the same steps, ending on the last frame with every part gone. A reveal is shortened for a video too short to hold the whole sequence and its exit, and a line of text is not drawn at all until its mask has opened far enough for it to be seen.

**Text.** The text is set at the largest size that fits, stepping down 2 px at a time, to a smallest size (3% of the height for a lower third's name and 5% for a title card's headline). A title card's headline may take two lines, a lower third's lines take one. A social video's headline wraps at word boundaries, never inside a word, to at most 4 lines at square, 6 at vertical and 3 at landscape, and its subtitle to 2 lines (3 at vertical); its smallest headline is 5% of the shorter side. Text that does not fit even then is `text-too-long`, and nothing is drawn: it is never clipped.

**How it is made.** The page is a function of time: it has no CSS animation, no `requestAnimationFrame` and no clock, and `window.__seek(seconds)` sets every style from a closed-form timeline. The two logo templates render the artwork at twice its display size, then draw it onto the frame at fractional coordinates. The glint uses the strongest opacity along each diagonal of its edge so translucent artwork stays translucent. The text templates move in whole pixels. All templates avoid CSS transforms because Chrome can rasterize a transformed layer differently from run to run. The plugin loads the page once, then for each frame sets the time and takes a PNG, which goes straight to ffmpeg over a pipe. No frame is written to disk.

**Same bytes.** ffmpeg runs single threaded in its bit-exact mode with no metadata. The same brand, options, Chrome and ffmpeg give the same files, byte for byte. A different Chrome or ffmpeg version, or a different font file, can change the bytes without changing the picture.

**Time.** A plugin call has 60 seconds. A video at 1920 by 1080, 30 fps and 4 to 5 s takes about 15 to 22 s on a laptop, so a call with more than two or three of them at that size times out. Lower the size or the frame rate, or split them over several plugin entries.

| Finding code | Severity | When |
|---|---|---|
| `blazon.motion/option-invalid` | error | An option is wrong: an unknown key, a value out of range, a template that is not there, a name used twice |
| `blazon.motion/text-too-long` | error | A title or subtitle is over its limit in characters, or does not fit its box at the smallest size |
| `blazon.motion/missing-token` | error | A role the template needs is absent from the theme, or is not a hex or `rgb()` color |
| `blazon.motion/missing-logo` | error | The brand has no `logo.onDark` (or `logo.onLight` for a light video), or the file is not an image in the built site |
| `blazon.motion/missing-text` | error | A title card, social video or lower third has no title, and the brand has none to use |
| `blazon.motion/text-contrast` | warning, error | A title card's or social video's text is under 4.5:1 on its surface (a warning: the video is drawn). No text color of the theme reaches 4.5:1 on a lower third's accent plate (an error) |
| `blazon.motion/logo-contrast` | warning | The logo's ink is under 3:1 against the surface. The video is still made |
| `blazon.motion/font-fallback` | info | A font role names a family that was not loaded, so the text is set in the fallback of its stack |
| `blazon.motion/ffmpeg-missing` | error | ffmpeg cannot be started. The fix is to install it or set `BLAZON_FFMPEG` |
| `blazon.motion/ffmpeg-failed` | error | ffmpeg started and stopped before it finished; the message holds what it said |
| `blazon.motion/network-blocked` | warning | The page asked for an address on the network that the policy refuses |
| `blazon.motion/findings-left-out` | warning | There were more findings than a plugin's answer may hold (64 KB of standard output) |

Every error leaves `out_dir` empty, for all the videos of the call. The plugin exits `2`, with the reason, only for a broken request or when it finds no browser to draw with.

### blazon.motion-3d

This optional build plugin renders one logo animation per build. It uses the logo and colors for the selected theme and the brand’s motion duration. For the flat presets (`eclipse`, `studio`, `minimal`) Chrome rasterizes the artwork offline, Godot applies perspective and simulates depth by sampling the silhouette, then FFmpeg encodes the frames. A flat image with a solid background will give the whole rectangle depth. Use a logo with transparency. For the 3D looks (`prism`, `monolith`, `genesis`, a `finish`, or a `settings` file) the plugin extrudes the SVG logo into a solid and Godot lights it on the stage of the Cinematic Studio.

Use a logged-in Mac with Metal, Godot 4.7.2, Chrome and FFmpeg. Run `blazon doctor <folder>` to see which of them it finds: it warns when Godot is missing or is not 4.7.2. Homebrew's Godot is a newer release, so take 4.7.2 from the [godot-builds releases](https://github.com/godotengine/godot-builds/releases) and check the zip against the `SHA512-SUMS.txt` beside it. The default path is `/Applications/Godot.app/Contents/MacOS/Godot`; set `BLAZON_GODOT` to an absolute executable path if Godot is anywhere else, such as `~/Applications`, and approve the name in the entry's `env`. Godot runs outside Chrome’s network policy. Its window minimizes and may briefly appear. The plugin needs a logged-in desktop with Metal; a locked screen, a session with no logged-in desktop and an SSH session have not been tested.

**Same frames?** The plugin has no random seed. Sparks and light come from the frame position, so the same options and artwork ask Godot for the same frames: a fixed frame count at a fixed frame rate, on a transparent background, saved as a PNG sequence that ffmpeg encodes in the bit-exact mode of motion above. Byte-identical files are not promised, because GPU and driver differences can change pixels. Two runs on one machine decoding to identical frames is not tested.

**Time.** Godot has five minutes to capture the frames. The bundled plugin declares six minutes overall, including setup and encoding, for the build and the check role alike. A shipped plugin may declare up to ten minutes; a pinned plugin of the same name is limited to 60 seconds. If you see `render-timeout`, lower the resolution or quality. Flat presets can also use a shorter duration or lower frame rate.

```json
{
  "plugins": [{
    "name": "blazon.motion-3d",
    "env": ["BLAZON_CHROME", "BLAZON_FFMPEG", "BLAZON_GODOT", "HOME", "TMPDIR"],
    "options": {
      "preset": "studio", "accent": "#44CFFF", "background": "#061024",
      "width": 1280, "height": 720, "reflection": 0.42, "angle": -32
    }
  }]
}
```

The example writes `studio.mp4` and transparent `studio.webm` under `<tokensOutDir>/blazon.motion-3d/`. Change `preset` to `eclipse` (default) for an orbit of light and sparks, or `minimal` for a clean reveal. Each preset supplies defaults. Individual options override them.

For a 3D look set `preset` to `prism` (iridescent extrusion), `monolith` (a block that rises through mist) or `genesis` (particles that gather into the logo), or set a `finish`. A 3D look is 4 seconds at 30 fps, uses an SVG logo of filled shapes, and has a lit backdrop, so its WebM is opaque. Set `transparent` to `true` to draw the look on nothing instead: the backdrop, the mist of `monolith` and the Studio floor are left out, and the WebM keeps the logo, its glow and its reflections as pixels with alpha. The MP4, if you ask for it too, is drawn on the background color.

```json
{ "preset": "monolith", "finish": "gold", "lighting": "halo", "resolution": "720p" }
```

The logo is lit, so its colour on screen depends on the material. Only `finish: "brand"` used without a 3D preset keeps the colours of the SVG. `chrome`, `brushed`, `gold`, `glass`, `neon`, `porcelain`, `obsidian`, `pearl` and `titanium` ignore the SVG's fill, and `prism` sets an iridescent film that tints the logo even beside `finish: "brand"`, so a white logo can end up pale lilac or grey-teal. Set `keepLogoColor: true` to take that film off, with `finish: "brand"` or no finish. Check a clip before you ship it when the logo's colour is part of the brand.

To tune a look by eye, open the Cinematic Studio, press Save settings, and give the plugin the file: `{ "settings": "/srv/acme/brand/looks/settings.json" }`. The Studio is not in the npm package: it is `scripts/cinematic/` in the [blazon repository](https://github.com/iksnerd/blazon), at the tag of the blazon you run. Clone it, run `npm ci` there, and start it with `node scripts/cinematic/render.mjs <logo.svg> <output-folder> [preset.json] --edit`. Its README has the options. The plugin runs the same stage with the same settings, at 30 fps.

| Option | Value |
|---|---|
| `theme`, `formats` | Same as motion above. Defaults to dark and both formats |
| `preset` | `eclipse` (default), `studio`, `minimal`, `prism`, `monolith` or `genesis` |
| `finish` | `brand`, `chrome`, `brushed`, `gold`, `glass`, `neon`, `porcelain`, `obsidian`, `pearl` or `titanium`. With a 3D preset, or alone for a plain turntable. Refused beside a flat preset |
| `lighting`, `polish`, `intensity` | 3D looks only. `classic`, `softbox`, `split` or `halo`, then 0 to 1 and 0 to 2. They override what the finish sets |
| `keepLogoColor` | 3D looks only. `true` keeps the colors of the SVG by taking the iridescent film off `prism`. Refused beside a finish other than `brand`, which set their own colour. Only `prism` has a film, so it changes nothing on `monolith` or `genesis`, which accept it. Default `false` |
| `quality` | 3D looks only. Use `draft` for 2× MSAA, `studio` (default) for 4× MSAA and filtered highlights, or `ultra` to also render at twice the width and height internally. Ultra takes longer and uses more GPU memory. Output dimensions stay the same. A saved Studio shot supplies the quality unless you override it here. |
| `transparent` | 3D looks only. `true` gives a WebM with an alpha channel. Refused without `webm` in `formats`, and refused beside a flat preset, whose WebM is transparent already. Default `false` |
| `settings` | The absolute path of a `settings.json` the Studio saved (at most 1 MB), or its content as an object. It holds the whole look, so `preset`, `finish`, `lighting`, `polish` and `intensity` are refused beside it |
| `resolution` | `720p` or `1080p`. An explicit `width` or `height` wins. A 3D look is 720p when no size is set. `4k` is refused: render 4K in the Studio |
| `width`, `height`, `duration`, `fps` | A flat preset defaults to 1920 × 1080, 4 seconds at 30 fps, with at most 2,073,600 pixels per frame, at least 2 fps and 2–150 frames. A 3D look defaults to 1280 × 720 and is always 120 frames (4 seconds at 30 fps) |
| `accent`, `background` | Optional #RRGGBB colors. On a flat preset the background applies only to MP4. On a 3D look it is the color of the stage backdrop |
| `scale` | Flat presets only. Logo box width as a fraction of the frame, 0.1–0.8, default 0.55. Height is capped at 0.72 times that fraction of the frame height |
| `angle`, `depth` | Flat presets only. Starting yaw from −65 to 65 degrees and simulated depth from 0 to 0.12 of the shorter frame dimension |
| `orbit`, `glow`, `sparks`, `reflection`, `sweep` | Flat presets only. Each ranges from 0 (off) to 1 (full effect) |

Findings under `blazon.motion-3d/` include `option-invalid`, `missing-logo`, `missing-token`, `logo-contrast`, `logo-unsupported`, `godot-missing`, `ffmpeg-missing`, `render-timeout` and `render-failed`. `godot-missing` is a warning: without Godot the plugin writes no clip and the rest of the build runs, and `blazon.motion` needs no Godot. `logo-unsupported` means a 3D look was asked for a logo that is not an SVG the Studio can extrude. `render-failed` also covers a clip whose frames are all the same picture, which the plugin refuses to encode. Check the reported executable or artwork before retrying.

---

### blazon.office-template

Writes an editable PowerPoint template from the brand: a theme with the brand's colors and fonts, a slide master, and five layouts with real placeholders and the logo placed as its sidecar says. It needs only Node, no browser.

```json
{
  "plugins": [ { "name": "blazon.office-template" } ]
}
```

`blazon build` writes into `dist/tokens/blazon.office-template/`:

- `<name>.potx`, the template: PowerPoint offers it under New, and a deck made from it keeps the theme, the layouts and the logo.
- `<name>.pptx`, the same file with one sample slide for each layout, to see them and to start from.

The layouts are Cover, Section divider and Closing, on the `inverse` surface (the divider with an accent bar); Title and content; and Two columns. Each has a title and body placeholders, and the master carries the logo, so every layout that shows the master has it. The Cover, Section divider and Closing layouts hide the master's shapes and carry a larger logo of their own. Placeholders keep the side margin of `blazon.brand-deck`, 56 of its 960 points (5.8% of the width), so a deck and a template made from one brand have the same margins. A bullet is set in the font of its text (`a:buFontTx`), so it follows the body font.

The theme's twelve colors and two fonts come from the brand's roles:

| Slot | From |
|---|---|
| `dk1`, `lt1` | The `text` and `background` roles, the darker in `dk1` (a dark brand has its background in `dk1`) |
| `dk2`, `lt2` | The `inverse` and `canvas` roles, the darker in `dk2` |
| `accent1` | The `accent` role |
| `accent2` to `accent6` | The `accents` option, then `muted`, `border`, the color tokens that are not aliases in token order, then tints of the accent; a color the theme has is skipped |
| `hlink`, `folHlink` | The accent, and `muted` |
| Heading and body font | The first named family of `fontDisplay` and of `fontBody` |

Titles take their line height and tracking from the brand's typography tokens: a style that is not an alias and is set in the heading font (the first named family of `fontDisplay`): one whose path ends in `.display`, else one ending in `.h1`, else the largest. Among several of the same name the largest is taken, so a large number style does not set the titles. Its `lineHeight` becomes the master's title line spacing, and its `letterSpacing`, when it is in `em`, becomes the character spacing of each title layout, scaled to that layout's size. With no such style, or no `lineHeight` on it, titles are set at 1.1 and with no tracking; a tracking in any other unit is not used. No finding is written for the fallback.

The logo goes where its surface is: the one made for dark surfaces on a dark layout, the one made for light on a light layout. A logo is made for what its sidecar `background` says, else for what `logo.onLight` and `logo.onDark` make it. It is drawn 1.3 inches wide on the master, 2.4 on the Cover and 2 on the Section divider and Closing layouts, held between its `minSize` and `maxSize`, and its `clearSpace` is kept free on every side: no placeholder reaches into it. A logo with no stated clear space keeps a quarter of its height. A plain SVG logo (paths, rectangles, polygons and circles with solid fills) is written as PowerPoint shapes: vector in every program, and editable. Any other SVG is embedded as the SVG, which PowerPoint 2016 and later draws and Keynote does not.

A font file cannot go in a template. A font the brand names that is not one every computer has is named in the theme, and each computer that opens the template needs it installed, or PowerPoint shows another. Keynote opens both files: the layouts become master slides of the same names, with placeholders and the logo, and text in a font the computer lacks is set in Helvetica.

| Option | Default | Does |
|---|---|---|
| `name` | the brand's title, as a file name | The file name, without its extension |
| `logo` | the logo `brand.json` names | The logo to place, as an asset id |
| `formats` | `['potx', 'pptx']` | `potx`, `pptx` or both |
| `accents` | none | Up to five color tokens (by path, such as `color.magenta.500`, an alias too) or colors (hex or `rgb()`), written in order into `accent2` onward, ahead of the colors the plugin picks. Use it to put a chart series in the theme |

The same brand gives the same bytes. Wrong options are findings and the rest is written. A broken request is exit 2 and nothing is written.

| Finding | Severity | Means |
|---|---|---|
| `blazon.office-template/option-invalid` | error | An unknown option, a `name` that is not a file name, a `logo` the brand has no asset for, a wrong `formats`, a wrong `accents` list or an accent that is neither a color token nor a color |
| `blazon.office-template/file-missing` | error | The logo's file is not in the built site, or its path leaves it |
| `blazon.office-template/color-role-missing` | warning | A role the theme needs (`text`, `background`, `inverse`, `canvas`, `accent`) is absent or not a hex or rgb() color; a default is used |
| `blazon.office-template/low-contrast` | warning | The text color has under 4.5:1 contrast on the background |
| `blazon.office-template/font-fallback` | warning | `fontDisplay` or `fontBody` names no font; the theme uses Arial |
| `blazon.office-template/font-not-embedded` | info | The theme names a font that a template cannot carry and that is not one every computer has |
| `blazon.office-template/logo-none` | warning | The brand has no logo asset, so the template carries none |
| `blazon.office-template/logo-no-variant` | warning | No logo is made for the light surfaces, or for the dark ones, so those layouts carry none |
| `blazon.office-template/logo-denied` | warning | A `logo.deny` on the background or inverse token forbids the logo a surface would carry; the surface takes another logo that is allowed and reads, or none |
| `blazon.office-template/logo-no-size` | warning | The logo does not give its width and height, so it cannot be placed |
| `blazon.office-template/logo-no-clear-space` | warning | The logo states no clear space, so a quarter of its height is kept clear |
| `blazon.office-template/logo-not-vector` | warning | An SVG logo is not plain enough to be shapes (a transform, a stroke, a gradient, text) and is embedded as an SVG picture |
| `blazon.office-template/logo-format-unsupported` | warning | The logo's format is not SVG, PNG, JPEG or GIF |

It writes PowerPoint files only, and checks the result in Keynote, not in PowerPoint.

### blazon.platform-tokens

Writes the brand's color, dimension, typography, gradient and motion tokens as native files for apps: Android resources, an iOS Swift file with an asset catalog, and Jetpack Compose Kotlin. It reads `brand.json` and nothing else, and needs only Node, no browser.

```json
{
  "plugins": [ { "name": "blazon.platform-tokens" } ]
}
```

`blazon build` and `blazon tokens` write into `dist/tokens/blazon.platform-tokens/` only the files of the platforms you ask for (all three by default):

- `android/values/colors.xml`: `<color name="color_brand_primary">#FF5A1F</color>`, with `#AARRGGBB` where the color has alpha. `android/values-night/colors.xml` holds the colors the dark context changes (see below). `android/values/dimens.xml`: `<dimen>` in dp. A px token is 1 dp and a rem token is 16 dp to the rem; the file says so in a comment.
- `ios/BlazonTokens.swift` (`ios/<Prefix>Tokens.swift` with a `prefix`, for example `AcmeTokens.swift`): `public enum BlazonColors` with a SwiftUI `Color` for each color, and `public enum BlazonDimensions` with a `CGFloat` for each dimension. A color the dark context changes is a `Color` that follows the system appearance, through a small helper the file defines for iOS 13 and macOS 10.15 and later. `ios/Colors.xcassets`: a colorset for each color, named as in the Swift file (with a `prefix`, the prefix in lowerCamel comes first: `acmeBrandPrimary`), with a dark appearance where the dark context changes it.
- `compose/Colors.kt`: `object BlazonColors { val brandPrimary = Color(0xFFFF5A1F) }`, and, when the dark context changes a color, `object BlazonDarkColors` with every color: the dark value where the dark context sets one and the main value otherwise, so you can swap the whole object. (`values-night` and the colorsets hold only the colors that differ, because night resources and appearances fall back to the main value.) `compose/Dimens.kt`: `object BlazonDimens` with `Dp` values.
- With `typography`, `fontFamily` or `fontWeight` tokens: `android/values/typography.xml` (a `<string>` for each family name, an `<integer>` for each weight and a `<style>` for each text style, with the size and line height in `sp`), `compose/Typography.kt` (`BlazonFontNames`, `BlazonFonts`, `BlazonFontWeights` and `BlazonTypography`, a `TextStyle` for each style) and, in the Swift file, `BlazonFontNames`, `BlazonFontWeights`, `BlazonTextStyle` and `BlazonTypography`. A font is a name: the app bundles the font files and sets `BlazonFonts` (Compose), registers them (iOS) or sets `android:fontFamily` (Android). The plugin's README has the conversions, the weight table and the limits.
- With `gradient`, `duration` or `cubicBezier` tokens: `android/drawable/<name>.xml` (a linear gradient drawable for each gradient), `android/values/motion.xml` (an `<integer>` of milliseconds for each duration), `android/interpolator/<name>.xml` (a `<pathInterpolator>` for each curve), `compose/Gradients.kt` (`BlazonGradients`, a `Brush` for each) and `compose/Motion.kt` (`BlazonMotion`: `Int` milliseconds and `CubicBezierEasing`), and in the Swift file `BlazonGradients` (`LinearGradient`), `BlazonDurations` (`TimeInterval` in seconds), `BlazonEasing` and `BlazonEasings` (`animation(duration:)` makes an `Animation.timingCurve`). A DTCG gradient has stops and no angle, so every gradient runs left to right: the `angle` of the brand book's CSS is not read. The plugin's README has the table and the limits.
- `README.txt`: a line for each platform written, saying where to copy it.

**Using the files.** Android: copy `values/` and `values-night/` into the `res` folder of your Android module, and use `@color/color_brand_primary` and `@dimen/space_4`. iOS: add `BlazonTokens.swift` and `Colors.xcassets` to your target, and use `BlazonColors.brandPrimary` in SwiftUI or `Color("brandPrimary")` for a color in the catalog (UIKit takes `UIColor(named: "brandPrimary")`); with a `prefix` the file and the catalog names carry it (`AcmeTokens.swift`, `"acmeBrandPrimary"`). Compose: copy the two files into your module, change the `package blazon.tokens` line to your own, and use `BlazonColors.brandPrimary`; use `BlazonDarkColors` in place of `BlazonColors` when the theme is dark.

**What is written.** Tokens of type `color`, `dimension`, `typography`, `fontFamily`, `fontWeight`, `gradient`, `duration` and `cubicBezier`. A text size is `sp` on Android and Compose, a `lineHeight` multiplier is turned into a size with the text size, an em of `letterSpacing` stays em on Android and Compose and is points on Swift, and a weight is rounded to the nearest of 100 to 900 (the plugin's README has the table). A `border` token is written as its width only, a dimension named `<token path>.width`: `border.rule` with a width of 2px is `border_rule_width` on Android, `borderRuleWidth` in Swift and Kotlin, 2 dp, and `include` and `exclude` match `border.rule`, not `.width`. Its colour and style are not written; a style other than `solid` is named in a `border-style-dropped` finding. Every other type (shadow, transition, number and the rest) is skipped, and one finding names the types and how many tokens of each. An alias is written with the value it resolves to, under its own name. Any CSS color the brand uses (hex, `rgb()`, `hsl()`, `hwb()`, `lab()`, `oklch()`, `color()`, a name) is converted to sRGB with colorjs.io and keeps its alpha. A color that sRGB cannot show is clamped channel by channel, and a finding says so. A dimension in px or rem is written; one in another unit (`em`, `%`) or a calculation is left out with a finding.

**Names.** From the token's dotted path. Android: lower snake case, the prefix first, so `color.brand.primary` is `color_brand_primary` (and `onSignal` is `on_signal`). Swift and Kotlin: lowerCamel inside the type, with the leading `color` segment of a color left out because the type says it: `brandPrimary`. A name that starts with a digit gets an underscore (`_4xl`) on those two, and `n_` on Android. A name that is a keyword (`class`, `in`, `fun`) gets a suffix, `Token` (`_token` on Android), and a name that two tokens make after conversion (`color.brandPrimary` and `color.brand.primary`) gets a number on the one that comes later in path order (`brandPrimary2`, `color_brand_primary_2`). A finding says each time, so no token is dropped.

**A named context.** With `"context": "surface=app"` the values of that context are written as the main files, put over the default's tokens as `blazon get --context surface=app` reads them; a token the context removes is not written. Without it the files hold the default's values. The default context of a modifier (`surface=web`) gives the same files as no option. The dark context still overlays colors, against the named context's values.

**The dark context.** `brand.json` lists each non-default context with only the tokens it changes. The dark values come from the one context named `dark`, or from the context the `dark` option names. In `values-night` and the colorsets a color is written only when its dark value differs from its main value, since those fall back to the main one; `BlazonDarkColors` in Compose has every color. Dimensions are never dark. A brand with no such context gets the light files and no finding. If two modifiers each have a context of that name, no dark values are written and a finding says so.

| Option | Default | Does |
|---|---|---|
| `platforms` | `['android', 'ios', 'compose']` | Any of those three |
| `context` | none (the default tokens) | A context as `modifier=name`, such as `surface=app`. Its values are the main files, so an app gets its own `layout.nav` and not the web one. The build stops with a reason, writing nothing, when it is not `modifier=name`, names no context of the brand (the reason lists the pairs), or is of the same modifier as the dark context |
| `dark` | the context named `dark` | The name of the context that is the dark appearance |
| `prefix` | none | Letters and digits, starting with a letter. First in each Android name (`acme_color_brand_primary`), the start of the Swift and Kotlin type names in place of `Blazon` (`AcmeColors`, `AcmeDimens`), the Swift file name (`AcmeTokens.swift`) and, in lowerCamel, each colorset name (`acmeBrandPrimary`). Not the Kotlin `package` line, which stays `blazon.tokens` because you set it to your own when you copy the files |
| `include` | none (every token) | A list of token path prefixes in dot form. Only the tokens under one of them are written |
| `exclude` | none | A list of token path prefixes in dot form. The tokens under one of them are not written; applied after `include` |

`include` and `exclude` are plain path prefixes, compared name by name: no glob and no regular expression. `["breakpoint", "component.button.website"]` matches `breakpoint.md` and everything under `component.button.website`, and does not match `breakpoints.x`. Each name is letters, digits, `_` and `-`, and a list holds 1 to 100 entries; an empty list is refused. They apply to every token the plugin writes, the dark context and every output. An entry that matches no token is not an error: an info finding names it, so a typo shows.

The same brand gives the same bytes: files are written in path order from fixed text, with no date. Wrong options are findings and the rest is written. A broken request is exit 2 and nothing is written.

| Finding | Severity | Means |
|---|---|---|
| `blazon.platform-tokens/option-invalid` | error | An unknown option, a `platforms` that is not a non-empty list of `android`, `ios` and `compose`, a `dark` that names no context of the brand, a `prefix` that is not letters and digits, or an `include` or `exclude` that is not a list of 1 to 100 token paths in dot form |
| `blazon.platform-tokens/filter-unmatched` | info | An `include` or `exclude` entry matches no token of the brand, which is usually a typo |
| `blazon.platform-tokens/tokens-skipped` | info | One finding, at `tokens`, for every token that is not a color, dimension, border, typography, fontFamily, fontWeight, gradient, duration or cubicBezier, naming the types and counts |
| `blazon.platform-tokens/typography-unreadable` | warning | A `typography` token has no readable `fontSize` or a part (weight, spacing, line height, family) it cannot read, or a `fontFamily` or `fontWeight` token cannot be read; the token is left out |
| `blazon.platform-tokens/gradient-unreadable` | warning | A `gradient` token has fewer than two stops, or a stop with a color or a position that cannot be read; the token is left out |
| `blazon.platform-tokens/motion-unreadable` | warning | A `duration` token is not in ms or s (or is negative), or a `cubicBezier` token is not four numbers with the first and third within 0 and 1; the token is left out |
| `blazon.platform-tokens/border-style-dropped` | info | A `border` token has a style other than `solid`, which the files cannot carry; its width was still written, as `<path>.width` |
| `blazon.platform-tokens/color-unreadable` | warning | A color token's value is not a color (a `var()`, `currentcolor`, a gradient); the token is left out. For a dark value, the token keeps its main value only |
| `blazon.platform-tokens/color-out-of-gamut` | warning | A color is outside sRGB, so each channel was clamped to its range |
| `blazon.platform-tokens/dimension-unreadable` | warning | A dimension, or the width of a `border` token, is not in px or rem, or is a calculation; the token is left out |
| `blazon.platform-tokens/name-collision` | warning | Two tokens make the same name on a platform; the later one in path order got a number |
| `blazon.platform-tokens/name-reserved` | warning | A token's name is a keyword on a platform, so it got a suffix |
| `blazon.platform-tokens/dark-ambiguous` | warning | Two modifiers each have a context with the dark name, so no dark values were written |
| `blazon.platform-tokens/dark-unmatched` | warning | The dark context sets a color that the main tokens do not have, so it was left out |
| `blazon.platform-tokens/dark-dimensions-ignored` | info | The dark context changes dimension tokens, which are written once, with the main values |
| `blazon.platform-tokens/dark-empty` | info | The dark context changes no color, so no dark values were written |
| `blazon.platform-tokens/no-tokens` | warning | The brand has no color, dimension, typography, gradient or motion token, so nothing was written |

The Swift file type-checks for macOS 10.15 and iOS 13 and the asset catalog compiles with Xcode's `actool`; the Android files are well-formed XML with valid resource names. The Kotlin is not compiled by blazon: it uses the Compose `Color(Long)` and `Dp` API as documented.

### blazon.press-kit

Packs what a person outside the brand (a journalist, a partner, an agency) needs into one folder and one zip. It needs only Node; the one-page PDF needs a Chrome as well (`BLAZON_CHROME`, or the Google Chrome on the computer), and without one the rest is still written.

```json
{
  "plugins": [ { "name": "blazon.press-kit", "env": ["BLAZON_CHROME", "HOME", "TMPDIR"] } ]
}
```

`blazon build` writes into `dist/tokens/blazon.press-kit/`:

- `<brand>-press-kit/`, the folder, and `<brand>-press-kit.zip`, which holds the same files under `<brand>-press-kit/`. `<brand>` is the brand's title as a file name: lowercase letters and digits with hyphens, up to 40 characters, and a trailing `Brand Book` dropped (`Acme` and `Acme Brand Book` both give `acme-press-kit`; `Acme Brand Guidelines` gives `acme-brand-guidelines-press-kit`). A brand with no title, or the title blazon gives a new book, gets `press-kit/` and `press-kit.zip`. The `name` option replaces the whole name, and so does the PDF's.
- `index.html`, at the root of the folder and the zip: the kit as one page for a person who opens it in a browser. It is always written and has no option. It is one static file with its CSS inline, no script, no remote font or image and no request to any server, set in the system font with fixed neutral text colors that pass 4.5:1 contrast; the brand's own colors appear only as swatches, each labelled in black or white, whichever contrasts more. It shows only the sections the kit has data for, in this order: the name and description, About (the boilerplate), Facts, Contact, Logos (grouped by the background they are for, each with its preview, a download link and the rules its sidecar states: lockup, clear space, smallest and largest size, main color, and its `do` and `dont` lists), Colors (name, hex and RGB, and CMYK, Pantone and RAL where a token states them), Fonts (the same facts as `fonts.txt`, with the fallback line; the page is drawn from the data `fonts.txt` is written from, not from its text), Terms of use and Note. The logos are linked by relative paths to the files in `logos/`. Every text that comes from the brand is escaped. It is drawn from the same data as the text files and the PDF.
- `logos/`: the brand's logos, copied as they are and never drawn again, in `on-light-backgrounds/` and `on-dark-backgrounds/` by what each sidecar's `background` says (else by the pair `logo.onLight` and `logo.onDark` name, else in `background-not-stated/`), and `logos.txt`, which gives each file's description, lockup, clear space, smallest and largest size and main color where its sidecar states them.
- `press/`: the files of the brand's `press` asset category (photos, screenshots), copied as they are. A file whose sidecar marks it `needs-review`, or that is generated and has no `review`, is left out like a logo, and a category marked `experimental` or `reference` is never included. Each should state an `alt` in its [sidecar](06-assets-and-icons.md#sidecars); one without still goes in, with a `press-no-alt` finding.
- `books/` and `social/`: the outputs of other plugins, only when the `include` option asks for them (below). `books/` holds the `brand-book*.pdf` that `blazon.print-book` wrote, `social/` the PNG files `blazon.social-cards` wrote.
- `press-kit.json`, at the root of the folder and the zip: the manifest, for a program such as a website's press-kit strip. `{ "schema": 1, "name": "<name>", "files": [...] }` with one record for each other file of the kit, sorted by path: `path`, `kind` (`logo`, `color`, `font`, `doc`, `pdf`, `image`, `social-card`, `brand-book` or `other`), `role` (a short label such as `Logo, for light backgrounds`), `mime`, `bytes`, `sha256`, and `width` and `height` for an SVG or raster file whose size is known, and `alt` where the file's sidecar states one. It holds no date, so a rebuild gives the same bytes. The zip holds the manifest, so it cannot hold the zip's own hash: `<name>.manifest.json`, beside the zip in `dist/tokens/blazon.press-kit/`, is the same manifest with a `zip` record (`file`, `bytes`, `sha256`) added. `name` is the `name` option's value. The JSON Schema is `press-kit.schema.json` in the plugin's folder in blazon's package (`plugins/blazon.press-kit/`).
- `colors/`: `colors.json`, `colors.css` (custom properties) and `colors.txt` (name, hex and RGB), for the brand's own colors; a token that is another name for a color is listed under that color. A CMYK, Pantone or RAL value is written only for a token whose `print` states it. A value that is not a hex or `rgb()` color (an `oklch()`, say) is given as written, with no hex or RGB.
- `fonts.txt`: each brand font, what it is used for and where it comes from: its own Google Fonts address (`https://fonts.googleapis.com/css2?family=Big+Shoulders+Display`, with no weights, which the brand data does not give per family) or a font file the brand embeds, which is not copied into the kit. The source and license are what the font token's `font` extension states (`source`, `license`, `licenseUrl`; see [Extensions](02-tokens.md)): a stated source wins over the one found in a stylesheet, a license address alone is written as `License: see <address>`, a `license` text in any other extension still counts, and when the token states none the license file that sits beside the font file of the config (`OFL.txt` and the like, which blazon reads into `brand.json`; see [Theme and config](07-theme-and-config.md#logo-and-fonts)) gives its path as `License file:` and, as `License:`, an `SPDX-License-Identifier:` line or else its first short line that is not a copyright notice, or `see <path>` when there is none. What is not stated is `not stated`, for a font whose stylesheet is not Google's too, and blazon does not guess it. A font token's `role`, `reason` and `fallbackFor` (see [Extensions](02-tokens.md)) print as a `Role:` line, a `Why:` line and, for a `fallback`, `Stands in for:` (a font token path becomes that token's family), between `Used for` and `Source`; a fallback with no source or license stated prints neither line and is not counted in `font-license-unstated`. A brand font is the family at the front of a stack that is not a system font, or one a stylesheet or font file loads, or one whose token states a source, license or role; a system font such as `SFMono-Regular` or `Arial` and every later family of a stack are fallbacks, printed once on a last line, `Fallback fonts, not shipped: ...`, and never as a font with `License: not stated`. The kit copies no font and the plugin is not given the project folder, so it prints the file's path and one line, not the text. A stack with no brand font writes no `fonts.txt`.
- `about.txt`: the brand's name, then the description to quote: the `company` option's description when it has one, else the brand's. The company's boilerplate, its facts as `Label: value` lines, a `Contact:` block (`Name`, `Role`, `Email`, `Phone` and `Web` lines, those that are set), a `Terms of use:` block (the `terms` text, then `Full terms: <address>`) and the `note` follow. Without any description it says `No description is set in blazon.json.` below the name, and a finding says so. A brand with no name has no file.
- `README.txt`: what is in the kit, in plain words, with no date, `index.html` first, `press-kit.json` last, the `note` under the title when there is one, and the line `Terms of use: see about.txt` when the `terms` option is set. The descriptions start two spaces after the longest file name, or at column 16 when the names are shorter.
- `<brand>-press-kit.pdf` (`<name>.pdf`): one A4 page of the name, the description (the company's when the option gives one), the boilerplate, the facts, the contact, a short block of the terms (the first 300 characters of the text and the address, with a pointer to `about.txt` when it is cut), the note, up to ten colors as swatches and a logo (the one for light backgrounds, else the first). A color is in the group named by the path before its last segment, and a swatch reads `blue 500` (group and step). Groups run in the order their first color appears in the brand, each group's steps together, a group goes in whole, and the walk stops at the first group that does not fit in the places left; the first group alone is cut at ten. A color straight under `color` keeps its short description, else its last segment. The page uses the fonts the brand embeds (a font file listed in `fonts` of `blazon.json`, `{ family: 'Kinto', file: 'fonts/Kinto.woff2' }`; the file is not copied into the kit, and the brand's listing it is the statement that its license allows embedding) and otherwise a font Chrome has, else its sans serif; it does not fetch Google Fonts, and a `pdf-font-fallback` finding names the display and body families it could not set.

A logo is left out, and a finding says which and why, when its sidecar marks it `needs-review`, or when it is generated and has no `review` yet: an unchecked file must not reach an outsider. A color token marked `needs-review` is left out the same way, unless the `unreviewed` option is `true`: the color is then in the kit, labelled `(unreviewed)` in `colors.txt` and with `"review": "needs-review"` in `colors.json`. The same brand gives the same bytes, the PDF included: its dates and producer are fixed.

| Option | Default | Does |
|---|---|---|
| `name` | `<brand>-press-kit`, or `press-kit` when the brand has no title | The folder and zip name, without an extension: letters, digits, dots, hyphens and underscores, no leading dot, up to 64 characters |
| `pdf` | `true` | `false` writes no PDF, and needs no browser |
| `unreviewed` | `false` | `true` includes the colors whose tokens are marked `needs-review`, labelled as unreviewed |
| `logos` | every logo | The logos to include, as asset ids; one that is not ready stays out all the same |
| `include` | none | Outputs of other build plugins to put in the kit, from the closed set `"brand-book"` (the `brand-book*.pdf` of `blazon.print-book`, into `books/`) and `"social-cards"` (the PNG files of `blazon.social-cards`, into `social/`). Blazon runs plugins in the order of `plugins` and each writes to `dist/tokens/<id>/` (the plugin's name, unless the entry has `as`), so list those plugins **before** `blazon.press-kit` and leave `as` off them. A plugin listed after `blazon.press-kit` has not run yet, so its folder may hold the previous build's files, and those are bundled. A file older than this build's token files gives an `include-stale` warning; with no output at all the warning is `include-missing`, which names the plugin, and the rest of the kit is still written |
| `company` | none | An object for a brand whose own title and description are a book's, not the company's. Every key is optional: `description` (up to 1000 characters; replaces the brand's description in `about.txt` and the PDF), `boilerplate` (up to 2000; printed after it) and `facts` (up to 20 `{ "label": "...", "value": "..." }` pairs, a label up to 60 characters and a value up to 300, each on one line, printed in order) and `contact` (see the next row) |
| `company.contact` | none | An object of who a journalist writes to: `name` and `role` (up to 80 characters each), `email` (one `@`, no spaces, up to 120), `phone` (up to 40) and `url` (an `http` or `https` address, up to 300), each on one line. At least one key; no other key. Printed as a `Contact:` block in `about.txt`, and in the PDF and `index.html` |
| `terms` | none | An object with `text` (up to 1000 characters, which may span lines) and `url` (an `http` or `https` address, up to 300); at least one key. blazon writes no wording of its own: the legal terms of a brand are the brand's words. Printed as `Terms of use:` in `about.txt`, as one line in `README.txt`, and in the PDF and `index.html` |
| `note` | none | One line of up to 280 characters, printed as `Note: ...` in `README.txt`, `about.txt`, `colors/colors.txt` and the PDF, such as `The colours are proposed and not yet approved.` |

```json
{
  "plugins": [
    {
      "name": "blazon.press-kit",
      "env": ["BLAZON_CHROME", "HOME", "TMPDIR"],
      "options": {
        "company": {
          "description": "Acme builds payment tools for teams that move money across borders.",
          "boilerplate": "Acme Ltd is a licensed payment institution.",
          "facts": [ { "label": "Legal name", "value": "Acme Ltd" } ],
          "contact": { "name": "Ada Example", "role": "Head of press", "email": "press@acme.example", "url": "https://acme.example/press" }
        },
        "terms": {
          "text": "Use the logos as supplied, on the backgrounds they are made for.\nDo not recolor, stretch or redraw them.",
          "url": "https://acme.example/terms"
        },
        "note": "The colours are proposed and not yet approved."
      }
    }
  ]
}
```

Wrong options are findings and the rest is written. No Chrome, or a PDF that cannot be drawn, is a `pdf-skipped` finding and not a failure, even when `pdf` is `true`. A broken request is exit 2 and nothing is written.

| Finding | Severity | Means |
|---|---|---|
| `blazon.press-kit/option-invalid` | error | An unknown option, a `name` that is not a file name, a `pdf` or `unreviewed` that is not true or false, a `logos` that is not a list of the brand's logo ids, an `include` that is not a non-empty list of `brand-book` and `social-cards`, a `company` (its `contact` included), `terms` or `note` with an unknown key, a wrong type, an empty text, a text or list over its limit; the finding's path is `options.company.facts[1].value`, say, and the option is left unset |
| `blazon.press-kit/file-missing` | error | A logo's file is not in the built site, or its path leaves it; the logo is left out |
| `blazon.press-kit/press-left-out` | warning | A file of the `press` category is marked `needs-review`, or is generated and not reviewed, so it is not in the kit |
| `blazon.press-kit/press-no-alt` | warning | A file of the `press` category states no `alt` in its sidecar; it is in the kit, and its manifest record has no `alt` |
| `blazon.press-kit/include-missing` | warning | An `include` names a plugin that left no file in its folder of `dist/tokens/`: list that plugin before `blazon.press-kit`. Nothing from it is in the kit |
| `blazon.press-kit/include-stale` | warning | An included file is older than the build's `tokens.json`, so it is from an earlier build (its plugin is listed after `blazon.press-kit`, or no longer runs); it is still in the kit |
| `blazon.press-kit/logo-left-out` | warning | A logo is marked `needs-review`, or is generated and not reviewed, so it is not in the kit |
| `blazon.press-kit/logo-none` | warning | No logo is ready to go in the kit |
| `blazon.press-kit/logo-no-variant` | warning | No logo in the kit is made for light backgrounds, or none for dark ones |
| `blazon.press-kit/logo-background-unstated` | info | A logo's sidecar states no background and brand.json does not pair it, so it sits in `background-not-stated/` |
| `blazon.press-kit/color-left-out` | warning | A color token is marked `needs-review`, so it is not in the kit; the message says to set `unreviewed` to include it |
| `blazon.press-kit/color-not-hex` | info | A color is not a hex or `rgb()` value, so the kit gives it as written and states no hex or RGB |
| `blazon.press-kit/color-none` | warning | The brand has no color token, so there is no `colors/` |
| `blazon.press-kit/font-license-unstated` | warning | One finding, at `fonts`, for every font with no license in the brand data (on the token, or in a license file beside its font file), listing the families; `fonts.txt` says `not stated` for each, and blazon does not guess one |
| `blazon.press-kit/font-none` | warning | The brand names no font it ships or loads (system fonts and generic families are fallbacks), so there is no `fonts.txt` |
| `blazon.press-kit/about-no-description` | warning | The brand has no description, so `about.txt` says none is set |
| `blazon.press-kit/pdf-skipped` | warning | The PDF is not in the kit: no Chrome, or the browser could not draw it |
| `blazon.press-kit/pdf-font-fallback` | info | The display or body family the brand names is not embedded as a font file, so the PDF is not set in it |

It states no color's CMYK, Pantone or RAL value that a token does not, no font license that the brand data does not, and no usage rule beyond the sidecars'.

### blazon.print-book

`blazon.print-book` prints the built brand book to a PDF of 16:9 slides (1280 by 720 px) and to a PowerPoint file of the same slides. In the PowerPoint each slide is a picture, so its text is not editable; for an editable file see [blazon.office-template](#blazonoffice-template). It fills the `build` role, so `blazon build` runs it once the site is written. It needs Node and a Chrome (`BLAZON_CHROME`, or the Google Chrome on the computer), and never downloads a browser. The plugin waits up to 30 seconds for the page to say it is ready; `BLAZON_PRINT_SECONDS`, a whole number from 1 to 30, shortens that wait, and any other value is ignored.

```json
{
  "plugins": [ { "name": "blazon.print-book", "env": ["BLAZON_CHROME", "HOME", "TMPDIR"], "options": { "preset": "essentials" } } ]
}
```

| `options` | Prints | Files in `out_dir` |
|---|---|---|
| none, or `{ "preset": "full" }` | The whole book | `brand-book.pdf`, `brand-book.pptx` |
| `{ "preset": "essentials" }` | The essentials | `brand-book-essentials.pdf`, `.pptx` |
| `{ "preset": "reference" }` | The token reference | `brand-book-reference.pdf`, `.pptx` |
| `{ "pages": ["doc/logo", "tokens/colors"] }` | The pages you name | `brand-book-pages.pdf`, `.pptx` |

Three more options, each optional and on top of any row above. `title` and `subtitle` put the book's own words on the cover and in the footer, and `layout` chooses how closely the slides are set:

| Option | Does | Limits |
|---|---|---|
| `title` | Replaces the brand's title in the cover heading and in the footer of every slide that has one (the contents and the content slides) | A non-empty string of at most 120 characters |
| `subtitle` | Replaces the line under the cover heading, which is the brand's description otherwise | A non-empty string of at most 200 characters |
| `layout` | `"compact"` (the default) shares a slide between a figure and the text before it by drawing pictures down to 60% of their height, and sets the prose and sections tighter; `"roomy"` draws every picture whole and sets the text looser, so the book runs on more slides (the starter brand's book is 83 pages roomy and 73 compact) | `"compact"` or `"roomy"` |

Without them the cover and the footers show the brand's title and description, as before. Neither may hold a control character (a tab or a line break, say), and a value outside its limit, a `layout` that is not `compact` or `roomy`, or an option that is not one of `preset`, `pages`, `title`, `subtitle` and `layout`, is the error finding `blazon.print-book/option-invalid` and nothing is printed. The text is shown as it is written: `&`, `<`, quotes and any script are not markup here. The footer stays one line high however long the title is, and the PowerPoint file, made from pictures of the slides, carries the same words.

**Output size.** The PDF is Chrome's own output, with lossless images, so it is large. The plugin has no option to compress it and calls no other program. To shrink it, run Ghostscript on the file: its `-dJPEGQ` is ignored by the `pdfwrite` device, and image quality changes only through `setdistillerparams` (a `QFactor` in the color image dictionary). A command that keeps images at 300 ppi and about JPEG quality 91, with what it did on four books and a deck, is in the plugin's README (`plugins/blazon.print-book/README.md`).

**Task lists.** A Markdown task item (`- [ ]`, `- [x]`) prints without a bullet, as a box with a border in the theme's text color; a checked box is filled, so it differs from an unchecked one.

Every option set writes the same file names, so to print more than one book list the plugin once for each, with an `as` ([Use one plugin more than once](12-plugins.md#use-one-plugin-more-than-once)). Each instance writes into its own folder, `dist/tokens/<as>/`, so the four books below are four `brand-book-pages.pdf` that do not overwrite one another, and you copy each out of its folder:

```json
{
  "plugins": [
    {
      "name": "blazon.print-book",
      "as": "blazon.print-logo",
      "env": ["BLAZON_CHROME", "HOME", "TMPDIR"],
      "options": { "pages": [ "doc/logo" ] }
    },
    {
      "name": "blazon.print-book",
      "as": "blazon.print-colors",
      "env": ["BLAZON_CHROME", "HOME", "TMPDIR"],
      "options": { "pages": [ "tokens/colors" ] }
    },
    {
      "name": "blazon.print-book",
      "as": "blazon.print-both",
      "env": ["BLAZON_CHROME", "HOME", "TMPDIR"],
      "options": { "pages": [ "doc/logo", "tokens/colors" ] }
    },
    { "name": "blazon.print-book", "as": "blazon.print-all", "env": ["BLAZON_CHROME", "HOME", "TMPDIR"] }
  ]
}
```

Each of the four also runs Chrome once, so the build takes as long as four print runs.

Two books of one brand, told apart by `title` and `subtitle`:

```json
{
  "plugins": [
    {
      "name": "blazon.print-book",
      "as": "blazon.print-logo",
      "env": ["BLAZON_CHROME", "HOME", "TMPDIR"],
      "options": {
        "pages": [ "doc/logo" ],
        "title": "Acme Logo Guide",
        "subtitle": "Marks, clear space and minimum sizes"
      }
    },
    {
      "name": "blazon.print-book",
      "as": "blazon.print-colors",
      "env": ["BLAZON_CHROME", "HOME", "TMPDIR"],
      "options": {
        "pages": [ "tokens/colors" ],
        "title": "Acme Colour Guide",
        "subtitle": "The palette and its print values"
      }
    }
  ]
}
```

A heading is never the last thing on a slide, and a paragraph that introduces a figure or a table goes with it. A table, a list or a grid of figures that is taller than a slide is split by its rows over as many slides as it takes, and each slide draws it at its own size. Text is set at slide size: a slide prints at 0.75 pt per px, so body text is 20 px, which is 15 pt, a table 16 px (12 pt), and the small type of captions and labels 12 px or more (9 pt). A slide the packer fills is never drawn at less than 0.9 of its size, so body text stays at 13.5 pt or more and a caption at 8 pt or more on paper. A table narrower than half a slide (two or three short columns, no merged cells, no footer or caption) is set, when it has to be split, in two groups of rows side by side with the header over each, read down the left group and then the right, and its slides are cut in even pieces; a grid of wide marks, which each take a whole row, is laid out in as many columns as fit when it has to be split, so that a slide holds several rows of marks and not two. A grid of tiles that are all the same height (colour swatches, say) is cut with the slack that guards a table's rows given back, and without counting the gap under a slide's last row, so a slide holds every whole row it can: a row that fits is not left for the next slide, at the cost of drawing the slide a few per cent smaller. A table or a grid that is not split is drawn as it was. The heading and the paragraph above a table or a grid stay with its first slide. A later slide of the same table or grid is a continued slide: it starts a slide of its own (a short last piece is not joined to the slide before it), it has no heading of its own but a label at the top, the nearest heading above the block and "(continued)", such as "Rates (continued)", in the book's muted text colour at 14 px on one line (a heading that is too long is cut with an ellipsis, the "(continued)" never), the label's height is taken off the room for rows, the first slide has no label, a table repeats its header row below the label, and a note under the table or grid is on the last one. A note or a small table with no heading of its own, a third of a slide or less, is never left alone on a slide: it joins the slide before it when the two fit (drawn at 0.9 at the smallest), else the slide after it, and a section still starts a slide of its own. One block that has no rows to cut at, such as a single tall figure or a long code block, is drawn smaller to fit, down to 0.5 of its size, so that none of it is lost (a wide picture shrinks with the text: its width is held while the slide is drawn smaller). Only a block that is taller than a slide even at 0.5 is cut off at the foot, and then the warning `blazon.print-book/slide-clipped` names the pages of the PDF that are cut off: shorten the block or split it in the page's Markdown. The cover is page 1 and the contents follow it, three columns of up to 10 lines. An entry is one line, and a title that does not fit a column of about 320 px wraps to a second line (or a third) and is never cut: the entry counts as the lines it takes, with its page number on the first line at the right. A book with more entries than the columns hold, more than 30 one-line chapters or fewer when some titles wrap, has more than one contents slide, each with an even share of the lines, and the first chapter starts after the last of them, so a page number in the contents, and a link to a page, is the page of the PDF. A code block has no Copy button in the book. A logo sample that states a minimum size, such as `Minimum width 150px`, is drawn at that many px of the 1280 px slide even when the slide is drawn smaller to fit; a slide prints at 0.75 pt per px, so the sample measures that many px at 96 dpi only when the PDF is printed at 100%. A PDF with a different number of pages than planned is a warning, `blazon.print-book/page-count`, and both files are still written. When a `blazon.favicons` folder with a `favicons.json` sits beside this plugin's but the site has no `favicons/` copy, the book has no Favicons chapter and the warning is `blazon.print-book/favicons-not-in-site`: list `blazon.favicons` before `blazon.print-book` in `plugins`, or delete the leftover folder. The plugin exits `2` with the reason, and writes nothing, when its options are wrong, when the site has no `index.html`, when it finds no browser, and when the page does not say it is ready in time. When `blazon.favicons` has drawn its set, the book gets a Favicons chapter: see [blazon.favicons](#blazonfavicons) for the order to list them in.

### blazon.shadcn

Writes which token each [shadcn/ui](https://ui.shadcn.com) variable takes, and those variables as CSS. It reads `brand.json` and nothing else, so `blazon tokens` runs it as well as `blazon build`, and it needs only Node, no browser. It fills the `build` role and the `check` role: the check warns when `destructive` is the same color as `primary`, `accent` or `ring`, so the warning shows in `blazon check`, `blazon tokens`, `blazon build` and `blazon dev`.

```json
{
  "plugins": [ { "name": "blazon.shadcn", "options": { "variables": { "destructive": "text.primary", "ring": "text.primary" } } } ]
}
```

It writes into `dist/tokens/blazon.shadcn/`:

- `shadcn.json`: for each variable blazon supplies, `{ "token", "value", "from", "role"? }` (`value` is the default context's; `from` is `theme` or `config`); `unsupplied`, the variables nothing supplies; and, when the brand declares contrast `pairs`, `pairs`, each shadcn text-on-surface pair with `declared`, whether a `pairs` rule covers its two tokens. [Chapter 19](19-building-a-website.md#using-shadcnui) says how to use it.
- `shadcn.css`: a `:root` block with each supplied variable, and, for each other context, a block under that context's selector with the variables whose token it changes. A header names the variables nothing supplies, which keep shadcn's own value. Colors are written as authored unless `format` says otherwise.
- `shadcn-theme.css`, only when `themeInline` is `true` (Tailwind v4 needs it; `shadcn.css` alone is variables only): the `@custom-variant dark` line and an `@theme inline` block with a `--color-<name>: var(--<name>);` line for each color variable `shadcn.css` supplies and the `--radius-sm` to `--radius-4xl` steps (`sm`, `md`, `lg`, `xl`, `2xl`, `3xl`, `4xl`) derived from `--radius`, as shadcn v4's own scaffold writes them.

A variable takes its value from the theme role it reads, or from the token the `variables` option names. `destructive` and `chart-1` to `chart-5` have no role, so only the option fills them.

| Option | Default | Does |
|---|---|---|
| `variables` | none | An object of shadcn variable names (no leading dashes) to token paths. A pick wins over the role. Besides shadcn's variables it takes `destructive-foreground`, which no role fills and `unsupplied` never lists |
| `format` | `"as-authored"` | How `shadcn.css` writes colors: `"as-authored"` (the token's value, unchanged), `"oklch"` (`oklch(0.6 0.2 30)`, which shadcn v4 uses) or `"hex"` (`#rrggbb`, with two more digits for alpha). A color outside sRGB is brought into it for `"hex"`. `shadcn.json` always holds the authored value. A value that is not a color keeps its authored text and is a warning |
| `themeInline` | `false` | `true` also writes `shadcn-theme.css`. `shadcn.css` is the same either way. Required for Tailwind v4: without the theme file `bg-primary`, `text-foreground`, `border-border`, `ring-ring` and `bg-chart-*` generate no CSS and `rounded-md` keeps Tailwind's 6px. [Chapter 19](19-building-a-website.md#shadcn-v4-oklch-dark-theme-inline-charts) has the CSS entry to import both files |
| `chart` | none | A token group path, such as `color.chart`. Its first five color tokens, in source order, fill `chart-1` to `chart-5`, and a `variables` entry for the same name wins. A group with fewer than five is a warning |
| `allowSame` | none | `{ "destructive": "primary" }` names a pair that may be one color, so the clash warning skips it. The partner is `primary`, `accent` or `ring`, or a list of them. Only that pair is skipped |

This is what the `shadcn` key of `blazon.json` did before it became this option; a config that still has the key fails with `config-invalid`, and the message names this plugin.

| Finding | Severity | Means |
|---|---|---|
| `blazon.shadcn/token-missing` | error | A pick in `variables` names a path that is not a token. The variable falls back to its role |
| `blazon.shadcn/option-invalid` | error | An option the plugin does not have, a `format`, `themeInline`, `chart` or `allowSame` of the wrong kind, a `variables` that is not an object, a variable shadcn does not have, or a pick that is not a string |
| `blazon.shadcn/format-unconverted` | warning | `format` is `oklch` or `hex` and a variable's value is not a color (a `var()`, say). The authored value is written |
| `blazon.shadcn/chart-group-short` | warning | The `chart` group has fewer than five color tokens, or none. The chart variables it cannot fill are not supplied by it |
| `blazon.shadcn/destructive-duplicate` | warning | `destructive` is the same color as `primary`, `accent` or `ring` in some context. Colors are compared as colors, so `#E00`, `#ee0000` and the same OKLCH are one. Point `variables.destructive` at another color, or list the pair in `allowSame`. Raised by the check role, so `blazon build` does not say it a second time |
| `blazon.shadcn/destructive-foreground-missing` | info | `themeInline` is on and `destructive` is supplied but `destructive-foreground` is not, so `text-destructive-foreground` takes the inherited text color. Current shadcn v4 uses `text-white`; add `variables: { "destructive-foreground": "<token>" }` if a component of yours uses the class, and the note goes away. Raised by the check role |

### blazon.social-cards

`blazon.social-cards` draws marketing images, one PNG for each card you list, from what the brand already has: its tokens, its logo and a background picture. It fills the `build` role, so `blazon build` writes the files to `<tokensOutDir>/blazon.social-cards/`. It needs Node and a Chrome, like `blazon.print-book` (`BLAZON_CHROME` names one; it never downloads a browser). It composes images you already have. It does not generate pictures.

```json
{
  "plugins": [
    {
      "name": "blazon.social-cards",
      "env": ["BLAZON_CHROME", "HOME", "TMPDIR"],
      "options": {
        "cards": [
          {
            "id": "launch",
            "format": "horizontal",
            "background": "backgrounds/aurora",
            "headline": "Say it in one line.",
            "subline": "A brand book that checks itself."
          },
          {
            "id": "post",
            "format": "square",
            "background": "backgrounds/aurora",
            "headline": "One signal. Every surface.",
            "align": "center",
            "logo": "dark"
          }
        ]
      }
    }
  ]
}
```

`examples/blazon` does exactly this: its two cards are `launch.png` (1200 by 630) and `post.png` (1080 by 1080), drawn on `assets/backgrounds/aurora.svg`, a background made for the example.

| Option | Says |
|---|---|
| `cards` | The list of cards. Required, and not empty |
| `scale` | `1` (default) or `2`. With `2` each card is also written at twice the size, as `<id>@2x.png` beside `<id>.png` |

| Card key | Says |
|---|---|
| `id` | The file's name: letters, digits, `-` and `_`, at most 64. Required, and unique |
| `format` | A group under `social.format` in your tokens. Its `width` and `height` are the card's size in px. Its `margin` is the safe area (5% of the shorter side when it has none), and its `columns` decide how wide the headline may run: with 3 or more, five sixths of the safe width on six columns. Required |
| `background` | Required. An image asset id (any category, such as `backgrounds/aurora`), or the path of a color or gradient token. The picture covers the card |
| `headline` | The text, in the display font. Required |
| `subline` | A line or two under it, in the body font |
| `logo` | `auto` (default), `light` or `dark`. `light` uses the logo made for light surfaces (`logo.onLight`), `dark` the one for dark surfaces (`logo.onDark`). `auto` takes the one that reads better against the picture under it (the higher contrast, measured as described under the card rules) |
| `textColor` | A color token path. Without it the card tries the theme's `inverseText`, then `text`, and keeps the one that needs the weaker scrim |
| `align` | `left` (default) or `center` |
| `anchor` | `top` or `bottom`: the edge the text hangs from. The logo goes in a corner of the other edge, the first one its sidecar's `placement` lists there. If it lists none there, the logo stays in the first corner it lists and the card gets a `card-logo-corner-unlisted` warning; a logo with no `placement` takes its first corner mirrored. Leave it out and the text takes the edge opposite the logo's first corner. Set it when a photo has a person where the text would land. With `logoCorner` on the same edge, see [a logo on the text's edge](#a-logo-on-the-texts-edge) |
| `logoWidth` | The logo's width: a number of px, or a percentage of the card's shorter side such as `"22%"`. Leave it out and the logo is 14% of the card's width, as before. It is never narrower than the logo sidecar's `minSize`: a width in px under it is drawn at the minimum and reported as `card-logo-width-clamped` (a warning, because the card is still good and the brand's minimum wins). A percentage that lands under the minimum is drawn at the minimum without a finding, because "22%, and at least 120px" is how such a rule reads |
| `logoCorner` | `top-left`, `top-right`, `bottom-left` or `bottom-right`: the corner the logo sits in, inside the margin. Leave it out and the logo takes the first corner its sidecar lists, as before. A corner the sidecar's `placement` does not list is kept and reported as `card-logo-corner-unlisted` |
| `keepClear` | A list of parts of the card the headline, the subline and the logo must stay out of. Each is `{ x, y, width, height }` in percent of the card (0 to 100), measured from the top left, and must lie inside the card, or the name of a zone. The one zone is `"avatar"`, `{ x: 0, y: 50, width: 25, height: 50 }`: the bottom left quarter of the width by half of the height, where the profile photo of a LinkedIn or X cover sits. Those numbers are a convention of those platforms, not a rule of blazon's, and a platform can change them: write the rectangle yourself when yours differs. A list may mix both. The plugin only reports: it does not move or reflow the text (see the rules below). Leave it out and nothing is checked, and the card is drawn as before |

Any other key, on the options or on a card, is an error.

**What the card does.**

- The headline starts at the brand's largest display type (`type.display`) and steps down by about 8% until it fits the safe area, never below the smallest type token in the display font (`type.h2`, 40px in the example). If it does not fit there, it is a `card-text-overflow` error.
- The plugin takes the picture's real pixels under the text and measures the contrast of the text color against them, at the worst few pixels, not the average. Under 4.5:1 it lays a scrim of the theme's `inverse` color behind the text, in steps of 0.05 and no stronger than 0.75, the weakest that reaches 4.5:1. A picture that already reads gets none.
- The text hangs from the edge opposite the logo's corner. The logo goes in the first corner its sidecar's `placement` lists (top left without one), inside the margin, at least as wide as `minSize` and 14% of the card. Its `clearSpace` is measured in the logo's own pixels (or its `unit`), so it grows with the logo. `logoWidth` and `logoCorner` replace the 14% and the sidecar's corner for one card; the minimum size and the clear space still hold. Mind that 14% is of the card's width: on a wide, short banner it makes a logo whose clear space may not fit the margin, and `logoWidth: "22%"` (of the shorter side) is the way to size it.
- A brand with no logo draws its cards with none: `logo`, `logoWidth` and `logoCorner` have nothing to act on, and are ignored without a finding.
- A `logoWidth` is never more than the card's width. A logo that wide does not fit the safe area, and the card reports `card-logo-clear-space`; the other cards are still drawn.
- The logo is measured the same way: its solid pixels against the picture under its box (with the scrim on), at the worst few. `logo: auto` measures both files and takes the higher; one file alone, or one you asked for, is measured too. Under 3:1, the WCAG minimum for graphical objects, it is a `card-logo-contrast` error. The plugin never recolors the logo or puts a plate behind it: give the brand a logo for that surface, move it with `anchor` or `logoCorner`, or change the background.
- `keepClear` is checked on the card as drawn: the boxes of each rendered line of the headline (and the accent rule above it) and of the subline, and the logo's own box, not its clear space. A headline that wraps to a second line is measured at that line, so a short headline can pass where a longer one enters the area. A box that goes more than 2 px into a rectangle is reported; one that only touches its edge, or goes in by up to 2 px (the box of a line is a little taller than its glyphs), is not.

A card with an error is still drawn, so you can see it, and its finding names it.

| Finding code | Severity | When |
|---|---|---|
| `blazon.social-cards/card-text-contrast` | error | Even with the strongest scrim the headline is under 4.5:1 |
| `blazon.social-cards/card-text-overflow` | error | The headline does not fit the safe area at the smallest type step |
| `blazon.social-cards/card-logo-clear-space` | error | The logo leaves the safe area, its clear space reaches past the edge of the card, or the text is inside that space |
| `blazon.social-cards/card-text-logo-overlap` | error | The text hangs from the same edge as the logo (`anchor` and `logoCorner` on one edge) and is inside the logo's clear space |
| `blazon.social-cards/card-text-keep-clear` | error | The headline or the subline has a line more than 2 px inside a `keepClear` rectangle. The message names which, how far in, and the rectangle |
| `blazon.social-cards/card-logo-keep-clear` | error | The logo's box is more than 2 px inside a `keepClear` rectangle |
| `blazon.social-cards/card-logo-contrast` | error | The logo that is drawn (the better of the two under `auto`) is under 3:1 against the picture under it |
| `blazon.social-cards/card-logo-width-clamped` | warning | `logoWidth` is a width in px under the logo sidecar's `minSize`, so the logo is drawn at the minimum |
| `blazon.social-cards/card-logo-corner-unlisted` | warning | The logo is in a corner its sidecar's `placement` does not list: either the card's `logoCorner` is not listed, or `anchor` asks for the other edge and `placement` lists no corner there. The corner is kept; the brand's rule and the card disagree. A logo with no `placement` is never reported |
| `blazon.social-cards/card-background-generated-unreviewed` | error | The background asset's sidecar says it was generated (`generated`), and its `review.status` is not `ok`. An asset with no `generated` field counts as not generated |
| `blazon.social-cards/card-background-small` | warning | The image has fewer pixels than the card at 1:1, so it is enlarged. Vector images (SVG) are never small |
| `blazon.social-cards/card-option-invalid` | error | An option is wrong: an unknown key, a missing `id` or `format`, a repeated `id`, a format or background that does not exist, a `logoWidth` that is not a positive number or a percentage up to 100%, a `logoCorner` that is not one of the four corners, a `keepClear` that is not a list of rectangles inside the card and named zones, and so on. The card is not drawn; the others are |
| `blazon.social-cards/findings-left-out` | warning | There were more findings than a plugin's answer may hold (64 KB of standard output). The answer keeps the first ones that fit, errors before warnings, and this one says how many it left out. Fix the ones shown and run again; the ones left out come back if they are still there |

The `path` of each card finding is `<id>.png`, and its message starts with `card "<id>"`. Findings about the options as a whole have the path `options`. The plugin exits `2`, with the reason, only for a broken request or when it finds no browser to draw with. The fonts are the brand's `fonts` stylesheets, loaded as the viewer loads them: a computer that cannot reach them draws the card in the fallback faces named in the font token.

#### A logo on the text's edge

Some surfaces cover one corner (a profile photo sits over the bottom left of a LinkedIn or X cover), so the brand needs the logo at the top right and the headline at the top left. Set `"anchor": "top"` and `"logoCorner": "top-right"`. The text then hangs from the same edge as the logo, which only happens when the card sets `anchor` itself and a `logoCorner` on that edge. Then:

- The text block stops short of the logo by the logo's clear space: left-aligned text is cut off at the logo, centered text gives up that room on both sides to stay centered. Text that fits already is not narrowed.
- The logo no longer takes room from the text's height, since it sits beside the text and not under it.
- The scrim hangs from the same edge and runs across the whole card, so it covers the text and the logo's surface alike; both are measured with it on.
- If the text and the logo's clear space still overlap (a logo in the corner the text starts from, a headline that cannot be narrower, a very wide logo), the card is reported as `card-text-logo-overlap`.

```json
{ "id": "cover", "format": "linkedinCover", "background": "plates/glow", "headline": "Brand work that keeps up.", "anchor": "top", "logoCorner": "top-right", "logoWidth": "22%" }
```

Add `"keepClear": ["avatar"]` to the same card and the plugin tells you when the headline has wrapped into the bottom left quarter, which a short headline avoids and a longer one does not:

```json
{ "id": "cover", "format": "linkedinCover", "background": "plates/glow", "headline": "Brand work that keeps up.", "anchor": "top", "logoCorner": "top-right", "logoWidth": "22%", "keepClear": ["avatar"] }
```

With `logoCorner` and no `anchor`, the text takes the edge opposite the logo's corner, as it always did. With `anchor` and no `logoCorner`, the logo moves to the opposite edge, as it always did.

### blazon.tailwind

Writes the brand's tokens as a Tailwind v4 theme. It reads `brand.json` and nothing else, so `blazon tokens` runs it as well as `blazon build`, and it needs only Node, no browser.

```json
{
  "plugins": [ { "name": "blazon.tailwind" } ]
}
```

It writes into `dist/tokens/blazon.tailwind/`:

- `tailwind.css`: an `@theme` block with a variable for each token that fills a Tailwind theme namespace. [Chapter 8](08-using-the-outputs.md#tailwind) has the table of what maps and how the names are made.
- `tailwind-reset.css`: an `@theme` block that sets `initial` on each namespace the brand fills, so only the brand's values remain ([Closing Tailwind's defaults](08-using-the-outputs.md#closing-tailwinds-defaults)).

A brand with no token in any namespace gets neither file. The plugin has no option. The same brand gives the same bytes.

| Finding | Severity | Means |
|---|---|---|
| `blazon.tailwind/variable-duplicate` | error | Two tokens with different values write one Tailwind variable (`color.brand` and `colors.brand` are both `--color-brand`); `tailwind.css` keeps the first. Rename one of them. Two tokens with one value, such as a semantic alias and its primitive, are not reported. A `fontFamily` and a `fontWeight` of one name (`font.display`, `weight.display`) are reported too: both generate the utility `font-display` |
| `blazon.tailwind/option-invalid` | error | The entry gives an option, which this plugin does not take, or `options` is not an object |
