# Changelog

All notable changes are listed here. Blazon follows [semantic versioning](https://semver.org/); while it is 0.x, a minor version may break.

## Unreleased

<!-- Do not write here. A change adds a file under changelog.d/; see changelog.d/README.md. -->

## 0.26.0 (2026-12-28)

### Added

- `blazon check` notes a raster image over 2400px on its longest side or over 1 MiB
  (`asset-oversized`). It is a note, so no check fails because of it.
- `blazon add <images...> <category>` copies images into an asset category,
  shrinks a large raster image with the Chrome on this computer, and writes a
  sidecar marked needs-review. It never overwrites a file.
- A click on the image of a `blazon:assets` or `blazon:section` figure opens it
  large, with Previous and Next through the images of the same directive.
- `blazon:assets` and `blazon:section` take `ratio=W:H`, which frames every figure
  of the directive at one shape without cropping or stretching the image.

### Changed

- The "Full size" link under an image in the brand book opens it in a new tab.

## 0.25.1 (2026-12-23)

### Changed

- A color card on a guideline page shows its value under its name, and two roles with the same name on one grid name their group (`Text / Inverse`, `Surface / Inverse`).

### Fixed

- `blazon.favicons` lists the SVG assets or color tokens it knows when an option names one the brand does not have, and the manual's example config now works on a new `blazon init` project.

## 0.25.0 (2026-12-23)

### Added

- `viewer.hiddenPickers` in `blazon.json` leaves a context's picker out of the web brand
  book, for a modifier that changes tokens a reader has no reason to switch. The contexts
  are still compiled and checked.

## 0.24.1 (2026-12-22)

### Fixed

- The packed-package smoke test compares the `init --minimal` files in any order. The v0.24.0 tag's CI
    failed on it, so v0.24.0 has no release; use v0.24.1.

## 0.24.0 (2026-12-22)

### Breaking

- `blazon check` now runs its rules in every combination declared in
  `combinations`, not only in each context alone, and tags what it finds with the
  combination (`theme=dark,product=mobile`). A brand that declares one may get new
  errors, which also stop `blazon build` and `blazon tokens`.
- `blazon init` writes a neutral placeholder brand instead of a copy of blazon's own
  brand book: placeholder pages and logo, system fonts, no logo or usage rules,
  and the signal color token is `color.signal.primary`. Its config lists
  `blazon.tailwind` and `blazon.shadcn`.
- Ruler ticks, `03 / 07` counters, section numbers and uppercase monospace labels
  are off by default in the web brand book. Set `viewer.technicalMarks` to `true`
  in `blazon.json` to keep them; the starter does.

### Added

- A page (front matter) and an asset (sidecar) can say which contexts they belong to, with
  `context: surface=mobile` or a list. The brand book's context picker hides what belongs
  elsewhere and prefers a logo scoped to the chosen context, `brand.json` carries `context`,
  and an unknown modifier or context is `context-scope-invalid`.
- `blazon explain <plugin>/<code>` prints what a plugin's finding code means and how
  to fix it, for the shipped plugins and for a plugin your config lists that names
  its codes in the new, optional `finding_codes` manifest field.
- A built brand book has its own tab icon (the logo mark, or a letter tile in the
  accent), a `theme-color` for light and dark, and the brand's colors and light or
  dark mode from the first paint, before the viewer's script runs.
- `blazon init --surfaces web,mobile`, also asked in the guided start, adds a
  `surface` modifier with a mobile override file.
- The logo page and the logos asset page open with a large view of the logo: a choice of brand surfaces, the clear
  space, Copy SVG and Download. Surfaces that `logo.deny` forbids are not offered.
- The web brand book opens on an overview: one screen with the logo on a brand surface, the name, the colors by
  their stated proportions, the typefaces, icons, voice, motion and downloads, each tile linking to its page. A tile
  with nothing to show is left out. `viewer.overview: false` opens the book on its first page, as before.

### Changed

- The web brand book's Colors page shows large flush color fields, sized by the
  brand's `proportion` (or by theme role), with each name and value printed on the
  color. The Typography page sets a very large specimen for each typeface and the
  type scale at true size. Headings follow one modular scale and sections have more
  room. The print book is unchanged.
- The README opens with the "brand as code" description, says once that `npx blazon`
  needs the install, splits the quick start into short steps, marks the example
  check error as an example, and no longer says the website is the live brand book.

### Fixed

- The brand book stays readable for any brand. Text on the accent falls back to
  black or white when the brand's own does not reach 4.5:1, marks in the accent
  color reach 3:1 on the page, a partial theme no longer puts black text on a dark
  page, a brand's dark theme keeps its canvas, muted text and border, a brand
  whose page is dark is not turned light by dark mode, a single-variant logo stays
  visible in the other mode, and a very large radius no longer rounds cards into
  pills.
- The brand deck keeps its findings within the 64 KB a build call may print: with
  more than that, it says how many are left out instead of failing the call.
- A page cover no longer drops or hides the logo of a brand with one logo file: it is set on a plate.
- `blazon drift` reads a `:root` or `html` rule that follows a statement such as
  `@import` as a root rule, so a later `.dark` value no longer wins and reports
  false drift.
- The captions and labels of the starter's construction figure and build flow
  diagram, and of the lantern-notes construction figure, are set in the brand's
  own font, carried inside each SVG. The print book no longer embeds Helvetica
  or Courier for them.
- A built brand book's first paint wears the same corrected colors the viewer
  sets, in light and dark, and a brand whose page is dark is dark from the first
  paint.
- `blazon init --font` links the Google Fonts stylesheet for any family you name,
  not only the ones on its built-in list.
- The sidebar shows its bar beside the active page again.
- The sidebar shows one group for a title: a page group named `Assets` (or
  `Tokens`, `Quality`) holds the built-in links too, instead of appearing twice.
- Social cards read color tokens written as `#rgba` or as `rgb()` with percent
  channels, which they passed over before. The alpha is still ignored. A decimal
  `rgb()` channel is now rounded to a whole number, and text after the closing
  bracket makes the color unreadable.
- The starter's "Built to spec" page says blazon ships sixteen plugins, as it does, not fourteen.
- Choosing two contexts in the brand book shows the values a declared combination gives them, as `theme.css` does,
  and the findings of that combination.

## 0.23.0 (2026-12-19)

### Added

- `blazon init --logo-lockup <name>` writes the logo sidecar's lockup (horizontal, stacked, mark or wordmark). Without it, the next steps name the sidecar file to edit, so `blazon.favicons` has a symbol to draw.

### Changed

- `blazon check`, `tokens` and `build` print a failed resolver or token source
  first and fold the errors that only say a token is missing into one count line,
  so a deleted token file no longer buries its own error among dozens. `--json`
  still lists every finding.
- `blazon.favicons` names the token behind a ground color it cannot read, when the
  ground comes from the theme accent: `ground is "notacolor" (the theme accent,
  from the token interactive.primary)`.
- `blazon init --color` with a mid-tone no label ink reaches AA on now names the true best ink and the nearest passing color, and the guided start offers it. The color you give is kept.
- The next steps of `blazon init` count the sample pages and files that were written, and say that `blazon.copy` checks against blazon's word rules until its options are set.

### Fixed

- `blazon explain blazon.favicons/contrast` names the plugin chapter of the manual by a full path inside the installed package, and no longer says the code is missing from the catalogue.
- The built brand book links its font stylesheets in the HTML, with a preconnect for Google Fonts, instead of adding them with a script after load. The first paint now uses the brand's font, and a visitor with scripts off or a slow script still gets it.
- `blazon init --logo-lockup` without `--logo` exits 2 instead of being ignored. The Google Fonts link for Lato asks only for the weights it has (400 and 700), as a request for 500 or 600 made Google refuse the stylesheet. `logo-variant-missing` names where to set the variant.
- `blazon init --font` drops the starter's description, source and license metadata from the display and body font tokens it replaces, which named Big Shoulders and IBM Plex Sans.
- `blazon init --font` asks Google Fonts for every weight the typography tokens use, so 800 headings are no longer drawn at 700, and keeps to the weights a static family offers.
- The manual, the plugin READMEs and the `plugin-failed` fix now show the `env` list that a plugin entry needs for a plugin whose manifest lists HOME, TMPDIR or `BLAZON_CHROME`, so a first `blazon.favicons` or `blazon.print-book` entry copied from the docs runs.

## 0.22.0 (2026-12-18)

### Added

- The web book's top bar names what each control does. The resolver's context
  switcher is one framed group with the modifier's name as its label (a Section
  switcher reads "Section | Light | Navy"), and the modifier's description opens
  as a tooltip on hover or focus and is its accessible description. A rule
  separates it from the viewer's own light and dark button, which is now named
  "Viewer theme: dark mode".
- A `siteLinks` entry takes an optional `icon` (`download`, `book`, `code`, `mail`
  or `help`), and the link is drawn as a button-sized control with a tooltip that
  says where it goes. `viewer.linkStyle` set to `"text"` keeps the plain ghost
  link. Three new `viewer` options: `breadcrumb` (hide the section and page name),
  `linkStyle` (`"button"` or `"text"`) and `searchPlaceholder` (the search box's
  empty text).

### Changed

- The sidebar shows inactive pages, counts and group labels in the muted color, so the current page stands out.

### Fixed

- Asset pages lay every card of a group out by one rule: ordinary cards fill the grid first, wide ones take a full row after them, and a lone ordinary card fills the row instead of sitting at half width. Download is in the footer of every card, rule chips wrap inside the card instead of being clipped, a file's size and dimensions no longer break across lines, and the size and ratio labels of the social formats are 12 px.
- The Colors page no longer shows a blank page with React error 185 when a brand has
  short palettes between its ramps under one group. The ramps of a group are now one
  section, so the sections of the page have unique ids and the "On this page" tabs
  settle.
- A doc page with a `canvas` cover shows a tint of the brand's accent in the viewer's dark mode, as the accent and inverse covers keep their brand colour, instead of a flat grey.
- Draw the rules between sections, above the footer and around the page links as hairlines instead of 2 px black lines.
- A page that fails to draw no longer blanks the whole viewer. The page area says "This page failed to draw. Choose another page, or reload.", offers a Try again button, and the sidebar and top bar keep working; the next page you open draws normally.
- Tables in a doc page keep a readable column width on a phone and scroll sideways instead of breaking each cell to one word per line, and the edge that has more behind it is shaded more clearly. The printed book is unchanged.
- The "On this page" index no longer loops when a page draws two sections with the same id: each id is listed once, and the index re-renders only when its sections change.
- On a phone the sidebar's links, group labels, "Collapse all" and the Section tabs are at least 40 px tall, as are the site links at its foot. The desktop sidebar keeps its sizes.

## 0.21.0 (2026-12-17)

### Added

- The viewer has three new theme roles: `labelTracking` for the letter spacing of its small uppercase labels, `captionSize` for the size of its captions and notes, and `sectionGap` for the vertical space around the sections of a page. Each is optional and applies to the screen book only. Without them the labels have no letter spacing, captions are 0.8125rem and sections keep 2rem of padding.
- The blazon.json `viewer` block sets how the web brand book starts and behaves: whether the sidebar opens as the full sidebar, as the icon rail, or is fixed open, how many token rows a page holds (0 for all), whether the search results follow typing or wait for Enter, whether color tokens show their dot, and how much the page moves (full, gentle or off). Every default is the old behavior, and the print book ignores all of it.

### Changed

- The asset pages show each file in a card with its facts as badges, the long rules behind a Rules panel, and one row of actions: Download and a menu of copies. A single wide sheet or diagram fills the row with a dialog to enlarge it, and a set of icons is a grid of square tiles that state what they share once. The Favicons page draws each view in a card that scrolls the picture sideways at a readable size, lists the files in a table or, on a phone, as a list, and shows the colors as list items.
- Page titles and section headings in the viewer and the print book have a letter spacing of 0 by default, not a negative one. A brand can still set `displayTracking` for the screen book.
- On a phone, the brand book's wide tables keep their first column in view and show a shadow where more lies to the right, and chips stay on one line. Below the xl width, "On this page" is one row that names the section being read and opens a menu of all sections, in place of a scrolling strip of tabs. Guideline pages draw one rule per section and drop the section number while the heading sits above its text. The 404 page says it once and links to the first page. The Review page lists findings as rows with a severity badge, shows counts beside its headings, folds a long Approved list, and has an empty state.
- The sidebar of the web brand book can be closed. A toggle at the left of the top bar closes and opens it on a wide screen and opens the drawer on a narrow one, as in shadcn's sidebar blocks, and the choice is remembered in the browser. Closed, it is a narrow rail with one icon per group, a tooltip for each, and a click opens the sidebar at that group. Before, it was pinned open from 1024 px wide.
- The new card, item and table text in the viewer uses the stock component type sizes and weights, with no size, weight, tracking or leading overrides.
- A color or gradient token path now gets its colored dot when it sits inside a longer code span, such as a command that names two tokens, and when it is all that a table cell holds. Before, only a code span that was exactly one path did.
- The token pages of the web brand book are less crowded. Colors are cards with the print specs in a hover card, and semantic roles are a table. Typefaces are cards with their source and license behind a disclosure, and the font scale and weights are tables. Dimensions show the social formats in one table with a thumbnail of each frame, a space scale as bars in proportion to the largest value, and radii drawn magnified so a hairline differs from none. Strokes and effects merge the column counts of the formats into one table and draw shadows on a muted tile. A motion transition lists its duration, easing and delay as badges.
- A token on the token pages is now a row built on shadcn's Item, with a copy button at its right that is reachable by keyboard and shows a check after a copy. Clicking the row still copies the CSS variable.
- All tokens in the web brand book now has a filter field, Type and Group menus, a count, a merged Token column with a copy button on each row, and 25 rows to a page. Under 640 px wide each token is one line. Search no longer opens the results page while you type: Enter, or the new last suggestion, does. Suggestions show a swatch or a page icon and the token type, and the results page has Pages and Tokens tabs.

## 0.20.0 (2026-12-16)

### Changed

- The viewer's popups and transitions now share one set of easing and duration tokens, and reduced motion softens movement instead of switching all of it off.
- The brand book answers a click to copy with a ring and a check on the token, lifts color tiles on a spring with a sheen that follows the pointer, and opens sidebar groups and icon categories with a short height and fade. The arrival flash and the section index bar move on gentler curves, and a reader who asked for less motion gets fades only.
- Pages in the brand book now open with a staged cover, section headings that reveal as they scroll in, cards that rise in turn and lift under the pointer, and an animated empty and 404 page. A reader who asks for less motion gets a plain fade, and the print book never moves.
- The brand book fades between pages, glides the sidebar's active bar, reveals the other mode as a circle growing from the switch, and crossfades a change of locale, all as view transitions. A key press and the print book get no transition, and a reader who asks for less motion gets a plain crossfade.

## 0.19.0 (2026-12-16)

### Added

- The `mcp` key in `blazon.json`. `mcp.bundleDir` makes `blazon build` write a folder of the brand sources the MCP server reads, with `blazon-mcp-bundle.json` recording the blazon version and a digest, so a container can run `blazon-mcp` on exactly what built the book. `mcp.url` makes it write `api/mcp.json` into the site, where an agent finds the server. `blazon mcp --print-config --url <https-url>` prints the HTTP client entry. A build with neither key is unchanged.
- The MCP bundle folder (`mcp.bundleDir`) is now a Docker build context. The brand sources move into `brand/` inside it, and `blazon build` also writes a `Dockerfile` that pins the blazon version that built the book, a `.dockerignore`, Caddy and nginx snippets for a `/mcp` route, a Kubernetes pod example that takes the token from a Secret, and a `README.txt`. `docker build` on the folder gives a server on exactly those sources. The image was built and run in Docker once, from a tarball of the checkout: the token, host and rotation checks and three tools passed.

### Changed

- A color written in text, such as a hex code in a caption or a table, is now a small color square in the brand book, with its value in a tooltip on hover and keyboard focus; the printed book keeps the pill with the value inside.
- A token name written in text, such as `color.primary`, is now plain code behind a round dot in its color, with its value in a tooltip; the printed book keeps the pill.
- The asset pages draw each file on the light or dark surface its sidecar's `background` names, so a dark wordmark is no longer set on a dark tile. On a phone, the Copy and Download buttons and the token filters are 44 px tall, the narrow share label of a proportion bar is no longer cut off, and a token path in a table keeps its name on one line.

## 0.18.0 (2026-12-16)

### Added

- The brand MCP server can run as a route of a Next.js brand book in one Docker image, with no second process. The manual's chapter "Blazon for agents" now shows the route, what the image needs (the brand sources, the dependency closure of blazon, a run-time token and host names, a proxy that passes `Host`), and a team `.mcp.json`. It was tried in a Docker image of a Next.js standalone server, not on a serverless platform.
- `blazon-mcp --http` accepts a second token, `MCP_SERVER_TOKEN_PREVIOUS`, so a
  deployment can rotate its token without downtime, and `--legacy reject`, which
  answers a client from before MCP revision 2026-07-28 with the unsupported-version
  error instead of serving it. `createBrandMcp` takes the same two as `previousToken`
  and `legacy`.

### Fixed

- `blazon dev --mcp` no longer leaves the MCP server running when the dev command is killed with SIGKILL or its terminal crashes. The server now ends when its parent process is gone.
- `blazon-mcp --help` prints the usage. The start-up errors of `--http` name the
  flags (`--allowed-host`, `--no-auth`) as well as the API options. The manual
  holds the container Dockerfile, says how a hand-built `Request` needs a `Host`
  header, and no longer says the manual is missing from the installed package.
- The manual now shows a working curl call to `blazon-mcp --http`, with the headers and `_meta` keys the 2026-07-28 revision needs.

## 0.17.0 (2026-12-16)

### Added

- `blazon dev --mcp` also serves the brand over MCP (HTTP, this machine only, no token)
  while you edit it, and prints its address; `--mcp-port <port>` fixes the port. The MCP
  server ends with the dev server. Nothing starts without the flag.
- `@iksnerd/blazon/mcp` exports `createBrandMcp`, the guarded handler of
  `blazon-mcp --http` as a web-standard `fetch`, for a framework route that
  serves the brand MCP in its own process. It needs a token and a list of host
  names.
- `blazon-mcp --http` serves the same tools over Streamable HTTP, on loopback by
  default, with a token from `MCP_SERVER_TOKEN`, `Host` and `Origin` checks, a
  request size limit and a bound on open requests.

### Changed

- The MCP server now runs on the official SDK v2 and the 2026-07-28 revision of
  the protocol. A client from 2025 is still served. The tool list no longer
  carries the removed `execution` field.

## 0.16.10 (2026-12-16)

### Fixed

- The printed book has its page references again ("see Color, p. 118" and the links in the PDF): 0.16.9 gave the print step a web route where it needs the page's file name.

## 0.16.9 (2026-12-15)

### Added

- `combinations` in `blazon.json` compiles contexts of several resolver modifiers together: one extra `theme.css` block for each choice of
  non-default contexts, selected by all their attributes (`[data-theme="dark"][data-product="mobile"]`). `blazon can`, `get`, `list` and
  `contrast` take `--context` once per modifier to read a declared combination.
- `site` in `blazon.json` (`url`, `image`) writes the canonical link, `og:url`, `og:image`, `twitter:image` and `twitter:card` into the web book's head, so a pasted link shows a preview card. A book with no `site.url` gets none of them.
- The web book has a "Skip to content" link as its first keyboard stop, and a token link in a table cell or on its own line is at least 24px tall.

### Changed

- The `blazon dev` entry in the getting-started command table says that the server runs `check` plugins and not `build` plugins, so favicons, the press kit and motion files appear only after `blazon build`. The guided start notes that changing a base color moves every theme that aliases it, and to run `blazon check`.
- The web book is quieter: color cards in docs are a square and a name, with the path and value in a tooltip; asset cards draw small icons larger and use quiet buttons for Copy and Download.

### Fixed

- A link in a page to another page's file (a relative `.md` link) opens that page in the web book instead of a 404, and a link to a heading on the same page (`#the-logo-on-the-web`) scrolls to it instead of leaving the page.

## 0.16.8 (2026-12-15)

### Added

- `blazon init --logo` ends its next steps with a line that points to the manual chapter on the `blazon.favicons` symbol.

### Changed

- `contrast-insufficient` on a pair whose colors are aliases now says which file each color is written in and which base color it aliases, so a pair in a theme file that was never edited shows why it changed.
- `blazon init` next steps now say that the pages in `docs/` are sample text to replace or delete, and that the built site is opened with `blazon preview`, not by opening `index.html` as a file.
- The `blazon plugin` usage line says where the shipped plugins are listed.
- The section tabs under the page title fade out at the right edge while more tabs lie beyond it, so a cut-off strip reads as scrollable.
- The web book moves less and answers a press better: the menu sheet enters on a drawer curve, a color swatch no longer lifts on hover and shrinks a little when pressed, the site links in the top bar are ghost buttons like the others, and a reader who asked for reduced motion no longer gets the popups, the sheet, the accordion or the token flash animated.

### Fixed

- `blazon explain <code>` names the RFC folder on GitHub, because the npm package does not include the RFCs.
- The error for a sidecar `minSize` or `maxSize` that is not a width or height object now shows the expected shape.
- A brand with `siteLinks` no longer gets a top bar where the links overlap the breadcrumb, the search box and the context tabs between 768 px and about 1000 px wide (0.16.6 and 0.16.7). The links now show in the top bar from 1280 px wide and, below that, at the foot of the sidebar.
- The web book no longer scrolls sideways at narrow widths with long values: long token names, descriptions, font names and URLs wrap, the logo and the top bar's breadcrumb shrink instead of pushing the buttons off the screen, and more than three `siteLinks` stay in the sidebar instead of crowding the top bar.

## 0.16.7 (2026-12-15)

### Fixed

- The test for the Go reference plugin `acme.go-notes` now skips, and says why, on a machine that cannot download the grovyx SDK module, whose repository is private for now. Before, it failed the whole suite there.

## 0.16.6 (2026-12-15)

### Added

- The reference plugins gain `acme.go-notes`, a Go program built on the grovyx plugin SDK. It was written for another host's protocol and runs in blazon unchanged, and a test builds it and runs it through `blazon plugin check` and `blazon check`.
- `siteLinks` in `blazon.json` adds up to five links to the top bar of the web
  brand book, for pages that live outside it, such as a downloads page. A link is
  a label and an `https://` URL or a path from the site root; below 768 px wide
  they are listed at the foot of the menu sheet. The print book, the deck and
  `brand.json` do not carry them.

### Changed

- The web brand book reads better: body text runs about 70 characters to a line instead of 90 to 99 (the print book keeps its measure), a color written in small text is no longer under 12 px, a long token path wraps instead of pushing a phone's page sideways, and the Copy, Download and Full size links are at least 24 px tall.

## 0.16.5 (2026-12-15)

### Added

- `blazon doctor` takes the brand folder as an optional last argument (`blazon doctor my-brand`), like `build` and `check`. `--cwd` still works.
- `blazon explain blazon.<plugin>/<code>` for a shipped plugin prints a pointer to that plugin's manual section instead of "unknown code". An unknown code still exits 2.

### Changed

- The README links that point outside the installed package are now absolute GitHub addresses, the `skills/` folder is in the package, and the README opens with the first-run commands: install, `npx blazon init <folder>`, then the folder on every later command.

## 0.16.4 (2026-12-15)

### Added

- `blazon.motion-3d` takes `keepLogoColor: true`, which takes the iridescent film off `prism` so the logo keeps the colors of its SVG.

### Changed

- `blazon.motion-3d` gives clearer refusals: a misspelt `preset` beside a
  `finish` now reports the preset, `quality` on a flat preset says how to get a 3D
  look, and a bad `quality` in a settings file is prefixed with `settings: `. A 3D
  look with a finish other than `brand` no longer reports `logo-contrast`, because
  it ignores the SVG's fill. The README, manual and skill now give the 3D defaults
  (1280 x 720, 120 frames, `background` as the stage backdrop), the time limits,
  and say that `keepLogoColor` only changes `prism`.
- A plugin that ships with blazon may now declare a `timeout_ms` of up to 600
  seconds, and the call lasts what its manifest declares. The host no longer
  knows any plugin by name. `blazon.motion-3d` keeps its 360 seconds, now for the
  check role too. Every other plugin, and a project pin that shadows a shipped
  name, stays capped at 60 seconds.

### Fixed

- `blazon doctor` no longer asks for Chrome when `blazon.press-kit` is configured with `pdf: false`, because only its PDF needs a browser.

## 0.16.3 (2026-12-14)

### Added

- `blazon.motion-3d` and Cinematic Studio smooth curved logos and offer Draft, Studio and Ultra quality with four new finishes.
  Studio adds interactive lighting, preview zoom and SVG color comparison. The bundled plugin now allows five minutes for rendering and six minutes overall.

### Fixed

- `blazon.motion` keeps translucent logo artwork translucent through the logo glint's sweep, with no dark fringe at the edges, and the logo sting stays centred as it grows and through its hold.

## 0.16.2 (2026-12-14)

### Added

- `blazon build` prints a line for each plugin that wrote files, with their names, so a build that makes a video says so.
- `blazon doctor` checks Godot and ffmpeg when `blazon.motion-3d` or `blazon.motion` is configured: the program is found, Godot is the pinned release, and ffmpeg has libx264 and libvpx-vp9. `blazon plugin manifest <program>` prints a plugin's manifest, including the `env` variables its entry must approve.

### Fixed

- The motion plugins say "no ffmpeg at <program>" or "there is no such file" for a missing encoder or settings file, and a failed 3D render shows its message without an `Error:` prefix, instead of Node internals.

## 0.16.1 (2026-12-14)

### Fixed

- The release workflow no longer needs ffmpeg: the motion plugins' video tests skip on a runner without it, and BLAZON_REQUIRE_CHROME fails only a missing Chrome.

## 0.16.0 (2026-12-14)

### Added

- Add a `logo-glint` template to `blazon.motion` with an accent edge and a moving highlight.
- `blazon.motion-3d` has 3D looks beside its three flat presets. `preset` takes
  `prism`, `monolith` and `genesis`, `finish` takes `brand`, `chrome`, `brushed`,
  `gold`, `glass` and `neon`, and `lighting`, `polish` and `intensity` adjust
  them. `settings` takes a `settings.json` saved by the Cinematic Studio, as an
  absolute path or an object, and renders the same stage. `resolution` takes
  `720p` or `1080p`. A logo a 3D look cannot extrude gets the new finding
  `logo-unsupported`. The Studio gains a Look selector, 1080p export (`--hd` on
  the command line), color, mist and iridescence controls, and a grouped
  inspector that follows the window size and the display scale.
- `blazon.motion-3d` takes `transparent: true` for a 3D look (`prism`, `monolith`,
  `genesis`, a finish or a Studio settings file). The stage draws no backdrop,
  mist or floor, and the WebM has an alpha channel. It needs `webm` in `formats`;
  the MP4 stays opaque on the background color.
- Add the opt-in `blazon.motion-3d` build plugin for customizable logo animations on macOS with Godot and Metal.
- New shipped plugin `blazon.motion`: renders brand motion video from the
  brand's tokens, logo and fonts as MP4 and as WebM with an alpha channel. It has
  five templates, a logo sting, a title card, a lower third, a logo glint and a
  social video, chosen with `videos`. Every template reveals in a staggered sequence, drifts slowly while
  it holds, and leaves in the reverse order. It needs Chrome and ffmpeg (`BLAZON_FFMPEG`, else `ffmpeg` on `PATH`).
- An Agent Skill, `skills/blazon-motion/SKILL.md`, teaches an agent to produce brand motion:
  the options and findings of `blazon.motion` and `blazon.motion-3d`, the 60 second plugin
  limit, the Cinematic Studio and its saved `settings.json`, and the programs the plugins need.
- `blazon.motion` has a fourth template, `social-video`, for feeds: a kinetic
  headline whose words rise one after another through masks, an accent rule, a
  subtitle, and the logo as a closing lockup. It is 1080 by 1080 and 6 s by
  default; `width` and `height` make it vertical (1080 by 1920) or landscape
  (1920 by 1080), and the text keeps out of the areas the apps of the feeds cover.
- The Cinematic Studio inspector has Depth, Bevel and Particles sliders in a new Shape group. A change rebuilds the mesh about 0.4 s after the last move and swaps it into the preview without a restart; Particles shows only in looks that have them, and Save writes the values to `settings.json`.

### Changed

- The generated brand book is more polished and carries more of the brand: a larger header lockup with an accent rule, a sidebar head with indexed group labels and a search button on small screens, display-font section headings with part indexes, one page-opener system with a rule, ruler ticks and a page number, a shorter cover on phones, styled code, tables and links with a solid focus ring, and a footer with the logo.
- The starter brand book shows specimens on its type, form and motion, icons, diagrams, social and applications pages: the type scale at actual size, shadow and key states, an icon grid, a build-flow diagram, social card previews and application mockups.
- - Document the `blazon.motion-3d` repeatability limits, the logged-in desktop requirement and Godot's license text, and report a Godot timeout as the `render-timeout` finding.
- Without Godot, the blazon.motion-3d plugin now answers with a `godot-missing` warning that names the fix and writes no clip, so the rest of the build still succeeds. It was an error that failed the build.

### Fixed

- `blazon.motion-3d` no longer writes a blank video in about one build of three:
  the Godot script minimised a window that was already minimised, which could
  stop drawing. A clip whose frames are all the same picture is now refused with
  `render-failed`. The reflection of the `studio` preset and the extruded sides
  at steep angles are smooth, and the glow of a transparent WebM fades before
  the left and right frame edges.
- The flat `eclipse`, `studio` and `minimal` clips of `blazon.motion-3d` no
  longer keep an accent rim on thin wordmarks once the pose settles, start on a
  visible logo instead of a fully transparent first frame, and dither the glow so
  the 8-bit WebM alpha shows no contour bands.
- The Studio keeps a large preview in a narrow window. Below 900 points wide the
  inspector sits behind an Inspector button, and a short window with the
  inspector closed also hides the gallery, so the preview takes the width.

## 0.15.2 (2026-12-11)

### Changed

- The README and the npm description now call blazon brand as code, and `brand-as-code` is a package keyword.

### Fixed

- `blazon check --json` (and `build --json`, `tokens --json`) no longer prints `Check failed.` on standard error when the check does not pass, so `2>&1` output still parses as one JSON document, as the manual says.
- Four sentences in the starter's principles, logo, voice and web pages named things blazon does not do as written; they now match the code, so a new brand book starts without those wrong claims.

## 0.15.1 (2026-12-09)

### Fixed

- The `blazon.platform-tokens` test that type-checks the Swift file for macOS 10.15 is skipped on a machine whose `swiftc` cannot build for that target, as the iOS 13 one is without a simulator SDK. The v0.15.0 tag's CI failed on it, so v0.15.0 has no release; use v0.15.1.

## 0.15.0 (2026-12-09)

### Added

- `blazon.platform-tokens` takes a `context` option, `modifier=name` as `blazon get --context` does
  (for example `surface=app`), and writes that context's values as the Android, iOS and Compose
  files, so an app gets its own `layout.nav` and not the default's. The dark context still overlays
  colors. An unknown context stops the build with the pairs the brand has, and writes nothing. With
  no option the files are unchanged.
- `blazon.platform-tokens` writes gradient, duration and cubicBezier tokens. A gradient
  is an Android drawable, a Compose `Brush` and a SwiftUI `LinearGradient`, left to right,
  because a DTCG gradient has stops and no angle. A duration is `<integer>` milliseconds,
  `Int` milliseconds and a `TimeInterval`. An easing curve is a `pathInterpolator`, a
  `CubicBezierEasing` and a SwiftUI `timingCurve`. A value that cannot be read is a
  `gradient-unreadable` or `motion-unreadable` warning. A brand with none of these tokens
  gets the same files as before.
- `blazon.platform-tokens` writes typography. A `typography`, `fontFamily` or `fontWeight` token
  becomes an Android `<style>` in `typography.xml` (sizes and line heights in `sp`), a Compose
  `BlazonTypography` of `TextStyle`s, and a SwiftUI `BlazonTypography` of text styles in the Swift file.
  A font is written as a name for the app to bind to the files it bundles. A weight is rounded to the
  nearest of 100 to 900, a line height multiplier is turned into a size, and a style that cannot be
  converted is a `typography-unreadable` warning. A brand with no typography token gets the same files
  as before.
- A new skill, `skills/blazon-from-url/SKILL.md`, teaches an agent to start a brand book from a live website: run `blazon init --from`, fill the gaps from the rendered page in a browser, replace the starter identity, and write pages that name the evidence for each value.
- Two optional theme roles let the brand book draw its buttons the way the brand does: `buttonRadius` sets the corner of the viewer's buttons and of the tabs of its "On this page" bar, without rounding cards, inputs and menus (`radius` still does that), and `accentGradient` fills the accent buttons and the active tab with a gradient token in place of the flat accent. With no `theme` block they are read from `radius.button` and from `gradient.cta`, `gradient.button` or `gradient.accent`. A brand that sets neither is drawn as before. `blazon check` does not compare `accentText` with the gradient's stops; the manual says how to measure them with `blazon contrast`.
- Two optional theme roles set the timing of the brand book's own transitions: `motionDuration` (150ms before) and `motionEasing` (`cubic-bezier(0.4, 0, 0.2, 1)` before). With no `theme` block they are read from `motion.duration.move` or `motion.duration.base`, and from `motion.easing.standard`. They apply to the hover, focus and color changes that take the default timing; a transition that sets its own duration keeps it, and reduced motion works as before. A brand that sets neither is drawn as before.
- Three optional theme roles let the brand book use the brand's own type settings: `displayWeight` is the weight of its page titles and section headings (600 before), `bodyWeight` is the weight of its body text, and `displayTracking` is the letter spacing of its large page titles (tracked in by 3% of their size before; `0` for normal spacing). With no `theme` block they are read from `font.weight.display` or `font.weight.heading`, from `font.weight.body` or `font.weight.text`, and from `font.tracking.display`, `font.tracking.heading` or `letterSpacing.display`; other weight names such as `font.weight.regular` are not guessed. A brand that sets none is drawn as before. The print book's cover and chapter titles keep their own weight and tracking.

### Changed

- The README and the getting-started chapter now tell a first-time user what `blazon init` asks, that
  `blazon` is shorthand for `npx blazon`, and what to run after `init` (`check`, `build`). The commands
  table lists `contrast`, `outputs`, `explain` and `plugin`, the README lists `outputs`, points to the
  `blazon-from-url` skill, and says how to use the tokens in a native app, with the `context` option of
  `blazon.platform-tokens`. Chapter 8 has a "Native apps" section.
- `blazon init --from` and `--from-dir` now end with a summary: one line for each thing taken from the site and where it was read (the name, the colors with their custom properties, the fonts, the logo with the `<header>` or `<nav>` it came from), then one line for each thing that still holds blazon's value with the file to edit, and a next step that points at the `blazon-from-url` skill. `--json` carries the same two lists as `fromSite`. Colors, fonts and the logo are chosen as before.
- The manual now says that `logo-contrast-insufficient` also reports a color the
  logo paints on top of its own shape, such as a white glyph on a gradient disc.
- The getting-started page explains what to do when `--from` fails with an
  incomplete certificate chain: fetch the intermediate and point
  `NODE_EXTRA_CA_CERTS` at it.
- The blazon-from-url skill now reads backgrounds, corner radii and spacing from
  every page the nav links to, not the home page alone. A home-page read missed a
  dark footer and every radius above 4px.

### Fixed

- `blazon doctor` no longer fails the `plugin-host` check because the folder you run from, or one above it such as `/tmp`, can be written by group or others. The plugin host never checks that folder: it checks the folder blazon is installed in, and `blazon build` runs plugins from a project there. Doctor now checks the same folder as the host, and its fix names the right one.
- `blazon init --from` finds the logo of a page that has no `<header>`: it reads the first `<nav>` the same way, so a Bootstrap site whose logo is an SVG image in `nav.navbar` no longer ends with "no logo". The built-in Google Fonts list also gains Noto Sans and Noto Serif, so their stylesheet is added to `fonts` instead of left for you to write.
- The exit status section of `blazon --help` said `blazon init --from` copies the starter before it exits 2 when the site cannot be read. It writes nothing then, as the manual says.
- `blazon init --from-dir` and `--from` write the site's body and heading `font-weight` as `font.weight.text` and `font.weight.heading`, not `body` and `display`. The old names collided with `font.family.body` and `.display` in the Tailwind plugin (`blazon.tailwind/variable-duplicate`, both make `font-body`), so a first `blazon build` of an initialised brand exited 1.
- `blazon init --from` and `blazon drift` say what to do when a server leaves out its intermediate certificate: point `NODE_EXTRA_CA_CERTS` at the intermediate. Node's own hint, `--use-system-ca`, does not add one.

## 0.14.0 (2026-12-07)

### Added

- `blazon.press-kit` writes `press-kit.json`, a manifest of every file in the kit
  (kind, role, type, size, SHA-256, image size and alt), in the kit and the zip,
  with a JSON Schema and a `<name>.manifest.json` beside the zip that adds the
  zip's own hash. The new `include` option bundles the brand book PDF
  (`blazon.print-book`) and the social cards (`blazon.social-cards`) into
  `books/` and `social/`, and the `press` asset category is copied to `press/`.
- An asset sidecar can state `alt`, one plain line of up to 200 characters that
  says what the image shows. Any category may have it.

## 0.13.1 (2026-12-05)

### Fixed

- The "On this page" row of section links is a proper tab list: arrow keys move
  between the sections, the current one is announced as selected, and each link
  is 44px tall on a narrow screen.
- The viewer's dark-mode button reports its state with `aria-pressed`, the viewer follows the system's dark preference on a first visit, and the menu, search and dark-mode controls are 44px touch targets on small screens.
- The viewer's top-bar search is a combobox: it announces itself and its open state to assistive technology and suggests matching pages and tokens as you type. Choosing one opens it; Enter still opens the full results.
- A table in a doc page scrolls inside its own box on a phone instead of
  widening the page, long inline code and links wrap, and the sidebar rail and
  buttons animate only the properties that change.
- The viewer's shadcn components name the properties they animate instead of `transition-all`, and the favicons file table scrolls inside its own box on a narrow screen instead of widening the page.

## 0.13.0 (2026-12-03)

### Added

- `blazon can`, `get`, `list` and `contrast`, and the MCP tools `can_use`, `get_token`, `list_tokens` and `measure_contrast`, take `--context <modifier>=<name>` (`context`), so an answer can be for a context of any resolver modifier, such as `surface=landing`, and not only of `theme`. One context per call; `--theme dark` is `--context theme=dark`. Answers carry `context`, and `list` names every context as `contexts`.
- `blazon check` warns with `logo-variant-missing` when the background of the default theme or of a context is dark (or light) and the brand has not configured the
  logo variant the book draws on it, naming the variant the book falls back to. `logo: { deny }` on the background token silences it.
- An Agent Skill, `skills/blazon-moodboard/SKILL.md`, starts a brand book from inspiration
  images: the agent reads color, type character, scale, density, shape and tone from them,
  writes them as tokens and pages marked for review, and gives each surface whose images
  differ (a landing page, an app or dashboard) its own context.

### Changed

- The brand book's top bar and drawer show the contexts of a resolver modifier with 2 to 4 contexts as tabs, with the default marked "(default)", and the modifier's resolver `description` as the tooltip. A modifier with more contexts keeps its select. `tokens.modifiers` in the brand data carries the `description`.

### Fixed

- The plugins that draw with Chrome (brand-deck, favicons, logo-geometry, logo-kit, press-kit, print-book and social-cards) no longer
  wait for Chrome's own shutdown, which can take 30 s on a loaded computer and eat the host's 60 s limit for a call. They wait 8 s, then
  end Chrome's process group, and they do so when the plugin fails too.
- A built brand book no longer requests `__blazon/mcp-config`, which only `blazon dev` answers, so a deployed site logs no 404 in the browser console.
- The brand book's top bar logo, and the logo on a canvas cover, follow the background the reader sees: when a chosen context of a modifier other than `theme`
  darkens the background, the `onDark` logo is drawn instead of the dark-ink one that all but disappeared.

## 0.12.0 (2026-12-03)

### Breaking

- A plugin whose config entry grants it a `BLAZON_SECRET_` variable in `env`
  is refused unless its manifest lists that variable in `secret_env`, even
  when the manifest does not list it in `env` at all. Before, such a grant was
  ignored and the plugin started (RFC 0002 section 3.5).

### Changed

- `blazon` starts faster: `dev`, `build` and `preview` load the dev server, the site builder and Vite only when one of them runs, so `--version`, `check`, `get` and the other commands no longer pay for them (about 0.14 s less on `--version` from the built CLI).

### Fixed

- blazon's own install moves cross-spawn from 7.0.6 to 7.1.2 (GHSA-ghv9-86vm-4v8m, an
  injected command on Windows when it starts a batch file). The published package never
  carried cross-spawn: the MCP server is bundled without it, so no user had to upgrade.

## 0.11.0 (2026-11-30)

### Added

- A new shipped plugin, `blazon.container`, turns the built brand book into a
  folder that `docker build` makes an image from: a `Dockerfile` on the official
  Caddy image that runs as a non-root user, a `Caddyfile`, a copy of the site and
  a `README.txt` with the commands. The image serves the book on port 8080, or on
  `$PORT` when the platform sets one. It needs Node only and never runs Docker.
  List it after any plugin that writes into the site, such as `blazon.favicons`.
- A new shipped plugin, `blazon.devtools`, writes the files a developer tool's
  brand needs from its tokens and logo: terminal themes for Ghostty, iTerm2,
  Windows Terminal and VS Code, a color palette as JSON, TypeScript and Go, a
  README banner for light and dark mode, and README badges. The terminal colors
  are the tokens the brand names in `ansi`; blazon does not guess them, and
  warns when a slot or a badge is under its contrast bar. It needs Node only.

## 0.10.2 (2026-11-28)

### Added

- blazon.shadcn takes `destructive-foreground` in `variables` and, with `themeInline` on and `destructive` supplied but no foreground, reports the info finding `blazon.shadcn/destructive-foreground-missing`. Adding the variable silences it. The default output is unchanged.

### Changed

- A page read by `blazon init --from` or `blazon drift` reads its stylesheets four at a time and at most 25 MB in all, so a site with many large stylesheets no longer holds up to 100 MB at once. Sheets past the limit are named in the notes (`notRead` in the `drift` JSON) and the colors of the sheets already read are still used.
- The shadcn docs now say that Tailwind v4 needs `themeInline`: without `shadcn-theme.css`, `bg-primary` and the other color utilities generate no CSS and `rounded-md` keeps Tailwind's 6px. They give the two-file import, checked with a real Tailwind 4 compile. The default output is unchanged.
- The `shadcn-theme.css` that `themeInline` writes now defines `--radius-2xl`, `--radius-3xl` and `--radius-4xl` as well, with the multiples shadcn v4 uses, so `rounded-2xl` and larger follow the brand radius. `shadcn.css` is unchanged.

### Fixed

- `blazon init --minimal --font <family>` no longer leaves `font.family.mono` naming blazon's mono family, which a minimal book has no file for and which `blazon check` reported as `font-family-missing`. The mono stack is the system's and the token is flagged for review.
- The Office template picks the logo for a surface the brand forbids a logo on in the same order as `blazon logo --on`: a logo that declares an `ink` first, then the dark-surface file wherever white reaches the bar, else the light-surface file. It used the highest ratio.
- The starter brand forbids its logo on Signal Orange on the color itself (`color.signal.orange`), not only on `interactive.primary`, so `blazon logo --on color.signal.orange` and the logo-on tile now refuse it as they do for the action color.
- The logo-on figure in the brand book states a surface as dark by the same bar `blazon logo --on` uses for the plain dark-surface logo: 3:1, or the level of a colorway that names the color for the `onDark` asset. It was always 3:1.

## 0.10.1 (2026-11-27)

### Fixed

- `blazon init --from <url>` reads the page and its stylesheets before it copies
  anything. A page the fetch rules refuse (a private address, a scheme, a redirect,
  a content type, the size or time limit, a body that ends early), or one that
  answers with an error or not at all, now leaves nothing behind and exits 2 with
  the reason, as `--from-dir` does. Before, the starter was already copied.
- The shipped plugins that draw in a browser no longer let Chrome connect to a remote host. A brand's CSS, font or SVG that named a remote
  address, a private one such as 169.254.169.254 included, made blazon.brand-deck and blazon.print-book request it from your machine. Now the
  page loads only what the plugin serves, plus, for blazon.print-book and blazon.social-cards, a stylesheet, font or image that blazon fetches
  under the same address policy as `init --from`, so a brand's Google Fonts keep working. Every refused or failed origin is a `network-blocked`
  warning.

## 0.10.0 (2026-11-27)

### Added

- `blazon init --from` and `--from-dir` write `extract.json` beside
  `blazon.json`: every value read with its source, selector, property and count,
  and under `candidates` the colors, radii and weights the rules use most, which
  are evidence and never a token or a role. The review note on each value says a
  person confirms it with the brand owner and records `by` and `at`.
- `blazon init --from-dir <folder>` reads a saved copy of a site offline, the
  same way `--from` reads a live one: the page (`index.html` or the one named),
  its stylesheets and their `@import`s, by relative path. Nothing outside the
  folder is read: a URL, an absolute path, `..` and a link that leads out are
  skipped, each with its reason in the output.
- `blazon init --from` and `--from-dir` read colors in any CSS form (`oklch()`,
  `hsl()`, `lab()`, named and the rest, through the core color parser), so a
  Tailwind v4 site gives its colors; they also read radius custom properties into
  `tokens/form.json` and the body and heading font weights into
  `tokens/typography.json`, all marked needs-review. A color's role still comes
  only from its custom property's name.
- New flag `blazon init --minimal` copies only the smallest brand: four token files, the logo with its sidecars, the config and a `.gitignore`, 12 files with no pages, fonts, dark theme, resolver or agent guide. It passes `blazon check` and `blazon build`, and keeps the Tailwind and shadcn/ui plugins. `blazon check` also stops naming a docs folder in its next steps when the project has none.
- `blazon.shadcn` fills the `check` role and warns with `blazon.shadcn/destructive-duplicate` when `destructive` is the same color as `primary`, `accent` or `ring` in any context. The option `allowSame` (`{ "destructive": "ring" }`) silences exactly that pair. The starter's config lists the `ring` pair, as its brand has no red.
- `blazon.shadcn` writes shadcn v4 output on request: `format` (`oklch` or `hex`) for the colors in `shadcn.css`, `themeInline` for a third file `shadcn-theme.css` with the `@theme inline` block and the `--radius-*` steps, and `chart` to fill `chart-1` to `chart-5` from a token group. Without them the files are unchanged. A color it cannot convert, or a chart group with fewer than five colors, is a warning.

### Changed

- `blazon contrast` prints the ratio, the level and the two tokens on its first line (`16.59:1  AAA  color.base.carbon on color.base.bone`), and no longer repeats the level as a row below. `--json` is unchanged.
- `blazon check --dir brand` (also `--project` and `--path`) now says to give the folder as the last argument, `blazon check <dir>`, or to use `--cwd <dir>`, instead of only "unknown option".
- `directive-unknown` now says which directive was probably meant: `<!-- blazon:logo -->` gets `did you mean blazon:logo-usage, blazon:logo-on or blazon:logo-contrast (7 more start with logo)?`.
- `blazon init --from` and `blazon drift <url>` fetch only public addresses. The
  host is resolved first and a loopback, private, link-local (including the cloud
  metadata address), unique-local or IPv4-mapped IPv6 address is refused, on
  every redirect too (at most 5); the connection goes to the address that was
  checked, so DNS rebinding cannot move it; and a page must be `text/html` and a
  stylesheet `text/css`. No cookies or credentials are sent.
- Init ends its next steps with a line that says the project is the folder that holds `blazon.json`. The manual says the same on its first page and has a short "Former names" section: the old name was folio, and its directives and `dev.folio` keys are ignored.
- `token-value-invalid` on a typography `lineHeight` written as `38px`, `150%`, `normal` or `{"value":38,"unit":"px"}` now says what to write: a number, a multiple of `fontSize` (`38px` at `16px` is `2.375`). Those values are still refused, as DTCG defines `lineHeight` as a number.
- `blazon check` prints all `review-pending` warnings as one line (`WARN review-pending (11): a, b, c, d, e and 6 more`) whatever their notes say, after the other warnings, so a real warning no longer sits among them. `--json` keeps every finding and note, and `counts` gains `byCode`, the number of findings for each code.

### Fixed

- `blazon drift <url>` and `blazon init --from` fail with a named reason when a
  compressed response (gzip, deflate or br) stops before its end or runs past the
  time limit. Before, the read never finished and `blazon drift` exited 0 with no
  output, which a CI gate took for "no drift". A refused response or a redirect
  now closes its connection at once instead of downloading until the time limit.
- The fetch behind `init --from` and `drift <url>` refuses a redirect from https
  to http, with the reason, instead of following it in clear text.
- The fetch behind `init --from` and `drift <url>` also refuses the IPv4-translated
  form `::ffff:0:a.b.c.d`, local-use NAT64 (`64:ff9b:1::/48`), Teredo
  (`2001::/32`), the documentation ranges `2001:db8::/32`, `3fff::/20`,
  `192.0.2.0/24`, `198.51.100.0/24` and `203.0.113.0/24`, SRv6 segment
  identifiers (`5f00::/16`) and the 6to4 relay range `192.88.99.0/24`.
- `init --from-dir` refuses a page (`index.html`, or the page named) that is a
  link leading out of the folder, with the reason it gives such a stylesheet,
  before it copies anything. Before, the page was read wherever the link led.
- Init gives the text on a brand color white or near-black when neither graphite nor bone reaches AA on it and one of them does. It writes a `color.base.white` or `color.base.black` token for it, and the contrast pair names the brand color. The warning stays only when none of the four reaches AA.
- Init no longer copies the clear space and minimum size of blazon's own mark into the sidecar of a logo that replaces it (`--logo`, the guided start and `--from`). The sidecar gets a stand-in clear space measured on the new artwork and no minimum size, and init says so.
- `init --from` and `--from-dir` no longer import a site's SVG logo that holds a
  script, a `foreignObject`, an iframe, embed or object, an event handler
  attribute (quoted or not), an animation of `href`, an `href` or `src` that is
  not `#id`, or a `javascript:`, `data:` or remote URL (entity-encoded, or in
  `style`, a `<style>` sheet or an `@import`), or that is not well-formed XML.
  Before, a pattern edit let such content through. Init keeps its placeholder
  logo, says why on one line and records the reason as `refused` in
  `extract.json`.
- `logo-contrast-insufficient` no longer counts colors in parts of a logo that are never painted: a white shape inside a `clipPath`, a `mask`, a `pattern`, a `filter`, a `marker`, `defs` or a `symbol` no `<use>` draws, a `title`, or an element that is hidden (`display:none`, `visibility:hidden`, zero opacity).

## 0.9.0 (2026-11-26)

### Changed

- `blazon logo --on` and `get_logo` now use a logo whose sidecar states an `ink` in place of a plain configured `onLight` or `onDark` file wherever that ink reaches the bar, the highest ratio winning, as the manual says. Where no inked logo reaches the bar, they pick the dark-surface variant wherever white reaches 3:1 (and its `logo.deny` and colorway allow it), else the light one, where 0.8.0 picked the higher ratio of the two. The viewer measures a gradient or a color with core's contrast function, and its copy is gone: a translucent color token now has no measured ratio for the plain variants (the old copy ignored alpha), and oklch and hsl tokens are measured instead of falling to the light variant.

## 0.8.0 (2026-11-25)

### Added

- `blazon check` warns `font-license-duplicate` when a font folder holds more than
  one license file. Only the first is read, as before; the warning names the
  folder and the files and says which one is used.

### Changed

- The `plugin-failed` fix for a refused plugin interpreter now fits the reason: a
  bad `#!` line, an interpreter that env cannot find, a folder or file others can
  write (with its path, mode and `chmod`), another owner, a missing or
  non-executable file, or a loop of links. The checks themselves are unchanged.

### Fixed

- `get_outputs` over MCP keeps the text of a file near the size limit. The text
  is cut to what leaves the whole answer under the limit, and the answer says
  which file was cut and why, where it used to lose the text and fail validation.
- The brand book and the print book set code in the brand's monospace font. A new
  `fontMono` theme role (found as `font.family.mono` when `theme` is not set) feeds
  the viewer's code styling, which used the browser's Menlo before.
- The Office template honours `logo.deny`: a logo the brand forbids on the background or inverse color is left off that surface, or swapped for an allowed logo that reads, and the plugin reports `logo-denied`.
- `blazon outputs` and `get_outputs` call the generated files stale when only
  `blazon.json` changed, and the dev server and the output folder checks treat it
  as an input like any other.

## 0.7.1 (2026-11-24)

### Changed

- `blazon check` reports an alias that names no token once, as `alias-unresolved`. The `token-value-invalid`, `token-type-missing` and `contrast-unknown` findings that only followed from it, on the token, on a pair or logo colorway that names it and on a token that aliases it, are no longer listed.
- `blazon init` now writes a `.gitignore` with `dist/` (the default output folders), or adds that line once to the one already there, and never rewrites the rest. The list it prints, and `--json` (`created`, plus a new `updated`), now name every top-level folder and file it wrote, including `fonts/`, `AGENTS.md` and `CLAUDE.md`.
- The `plugin-failed` fix for a plugin folder that group or others can write now
  names the folder, its mode (for example 775) and the exact `chmod g-w` or
  `chmod go-w` that fixes it. The advice to install under your home folder stays
  for shared folders such as `/tmp`.
- The starter `AGENTS.md` gives the order for replacing the starter: the colors go in one step (`colors.json`, the `theme` roles in `blazon.json`, `dark.json` and the `border` and `shadow` tokens of `form.json`), with the findings to expect in between. The theme-and-config chapter says that one font license file is read for each font folder, so two families under different licenses need a subfolder each.

### Fixed

- `blazon check --json`, `build --json` and `tokens --json` no longer print the
  banner and the findings list to standard error. Standard output is the one JSON
  document and standard error is empty on a normal run, so `2>&1` parses.
- `blazon.tailwind` reports a `fontFamily` and a `fontWeight` token of one name as `variable-duplicate`: both generate the Tailwind utility `font-<name>`.

## 0.7.0 (2026-11-24)

### Breaking

- `blazon.press-kit` and `blazon.brand-deck` name their files after the brand, as
  `blazon.office-template` does. The press kit's folder, zip and PDF were
  `press-kit`, `press-kit.zip` and `press-kit.pdf`, and are now `<brand>-press-kit`
  and so on (`acme-press-kit.zip` for a brand titled `Acme`). The deck's file was
  `brand-deck.pdf` and is now `<brand>-brand-deck.pdf`. A title ending in `Brand
  Book` loses those words, and a brand with no title, or the title blazon gives a
  new book, keeps the old names. The press kit's `name` option still sets the whole
  name; the deck has no option for it, and its command line keeps `-o`.

### Added

- `blazon contrast <fg> <bg>` and the `measure_contrast` tool measure the contrast of a color token on a background token, optionally with one translucent token blended over the background (`--with`, `--with-alpha`). It is a measurement with no verdict: `can_use` stays the only answer to whether the brand allows a pair.
- `blazon logo --on <token>` (and `get_logo` with `on`) picks the logo for a background token: the configured file or logo asset that reads best there, never one a `logo.deny` rule forbids, or a refusal that says whether the brand's rule, too little contrast or an unmeasurable background left none. `--lockup` limits it to one lockup.
- `blazon outputs [dir]` and the `get_outputs` tool list the files the last `blazon tokens` or `blazon build` wrote, say whether each is fresh or stale and which configured plugins have no output folder, and return one file's text with `--file`. They only read: no plugin starts and nothing is written.

### Changed

- A `logo.deny` rule is now honoured wherever a logo is chosen for a background: `blazon:logo-on` and the page covers no longer show a logo the rule forbids, and `logo-contrast-insufficient` is no longer raised for a configured file whose asset id the rule denies.

### Fixed

- The social-cards plugin no longer puts the logo in a corner the logo's `placement` does not list. When no listed corner fits the text edge it keeps the first listed corner, and a `logoCorner` outside `placement` is kept; both now report `card-logo-corner-unlisted`.
- The brand viewer measures contrast as `blazon check` does: a translucent foreground is blended over its background, and a translucent background has no ratio.

## 0.6.0 (2026-11-24)

### Breaking

- `blazon can` and the `can_use` tool now measure contrast with the same function as `blazon check`. A translucent foreground is blended over the background, so `#3885FF80` on white is 1.82:1, not 3.52:1: a pair that passed only because its color was read as opaque now fails. A translucent background is refused (exit 2, a tool error) where it used to be answered as if opaque. An answer that usage denied for colors that cannot be measured has no `contrast` field.

### Added

- `blazon can --alpha <0-1>` and the `alpha` property of `can_use` measure the foreground at that opacity, on top of its own alpha.
- The `get_fonts` tool takes `css` and `base` and returns `fontFace`, the `@font-face` rules for the brand's font files, as `blazon fonts --css` prints them. A URL prefix is now percent-encoded for quotes, parentheses and `;` too.
- `blazon logo --json` and the `get_logo` tool give each logo variant an absolute `path` and a `sha256`, and each logo asset a `details` list with the `file`, absolute `path`, `sha256`, `bytes` and `format` of every file, in the order of `files`. A caller outside the brand folder can now find the file and check its bytes. The paths are meaningful only on the machine blazon runs on.

### Changed

- The MCP tool `check_brand` now answers with `byRule`, the findings grouped by rule code with a count and one example each, so a brand with many warnings is readable without the full list. When `blazon.json` lists plugins, `rulesNotRun` names each one's code pattern (`name/*`), so a zero count for those rules is not read as a clean brand. No field was removed or renamed.
- The MCP tools no longer show example token paths that a brand may not have, and
  `list_tokens`, `get_token` and `can_use` now answer an unknown path or group with
  "did you mean" and the nearest real paths, the way `get_rules` already did. The
  same applies to `blazon list`, `blazon get` and `blazon can`.
- The MCP server instructions say that a token the brand does not define is a question for the user, never a value to invent.
- `blazon mcp --print-config` and the brand book's "Connect your agent" panel register the MCP server under the brand's own name: its title as a slug with `-brand`, such as `acme-brand`, instead of `blazon` for every brand. Two brands can then sit in one client's config, and an agent sees whose tools it calls. `--name` chooses another name. A brand with no title of its own gets `blazon` as before. `blazon mcp --check` finds the entry under the brand name and under the old name `blazon`. The server still reports itself as `blazon` in the MCP handshake.

### Fixed

- The built brand book, and the dev server's page, name themselves in their HTML: the brand's `title` is the page `<title>` and the Open Graph title, and its `description` is the description and Open Graph description tags. Before, the HTML said "Brand Book" for every brand until the script ran, so a link preview, a search result and the tab while loading showed the generic name.
- `blazon can` and the `can_use` tool read a pair's `usage` rules before its colors, so a gradient that usage forbids is a denial with its reason instead of an error. A gradient that usage allows still cannot be measured, and stays an error.

## 0.5.2 (2026-11-23)

### Fixed

- The `get_logo` output description now says each logo asset has `files` (a list), not `file`, so an agent reading the tool list is not told the old shape. `variants` still carry one `file` each.
- A logo that `logo` in blazon.json names by file is now that file in `blazon.press-kit`, even when its asset has other files. With `logos/mark.svg` and `logos/mark.png`, `"logo": "./assets/logos/mark.png"` shipped the SVG, filed under `background-not-stated`; the kit now ships the PNG under `on-light-backgrounds`. A logo that names an id still takes the default order.

## 0.5.1 (2026-11-21)

### Fixed

- The dev server waits for a folder that a config reload starts to watch before it sends the page its update. Before, an edit made right after a `tokensDir` (or other folder) change could be missed on a busy machine, and the page kept the old value until the next save.

## 0.5.0 (2026-11-21)

Tagged, not released and not published to npm: its CI run failed on Linux (a hook lock test and a dev server test). Everything in it is part of 0.5.1.

### Breaking

- `blazon logo` and the MCP `get_logo` list each logo id once, with `files` (a list, in the default order: SVG, then PNG, WebP, JPEG, GIF, then other formats) in place of `file`. A reader that took `file` from a logo entry must take the first of `files`, or choose by format.

### Added

- `CHANGELOG.md` ships in the npm package, so an agent or a user can read what changed between versions in `node_modules/@iksnerd/blazon/CHANGELOG.md`. `npm run check-pack` requires it.
- A check now notes, once per resolver context, that the context leaves out tokens the default has while `theme.css` and the other CSS keep the default value for them (`context-css-unchanged`, info). It names the context, how many tokens it removes and the first five paths, and it never fails a check. Give the token a value in the context file, or do not use its variable in that context.
- A font token can state its `role` (`primary`, `secondary`, `display`,
  `monospace` or `fallback`), a one-line `reason`, and for a fallback what it
  `fallbackFor`. `blazon fonts`, the Typography page, the press kit's
  `fonts.txt` and its `index.html` show them. The new finding
  `font-role-invalid` (a warning) covers a bad `reason` or `fallbackFor`.
- A logo sidecar can list named `colorways`: each is a logo variant on a color token, with the contrast it must reach (`AA-large`, 3:1, by default, as for a logo). A new `blazon:logo-colorways` directive draws each one as a labelled figure with its measured ratio and a pass or fail in words and a mark. `blazon check` reports a colorway below its level as `contrast-insufficient`, and one it cannot measure as `contrast-unknown`. It draws in the brand book and in the print book.
- A new `blazon:logo-misuse` directive draws the logo misused in named ways, one captioned figure for each (stretch, rotate, outline, recolor, shadow, low contrast, and squash, crop and busy background on request), each marked as not allowed without relying on color. A sidecar can list its kinds in `misuse`, and an unknown kind is an `asset-misuse-unknown` error. It draws in the brand book and in the print book.
- `blazon.press-kit` takes a `company.contact` (name, role, email, phone, url) and a `terms` option (the brand's own text and an address), prints them in `about.txt`, the PDF and the new `index.html`, and writes `index.html` at the root of the kit folder and zip: the kit as one static page, with no script and no remote files, for a person who opens it in a browser.

### Changed

- `blazon list`, `get`, `rules` and `can` now explain a brand folder typed first. When one fails because the current folder has no brand, or a token is not found, and a leading argument is a brand folder, a line says it was read as the group, path, fg or bg, and shows the corrected command, such as `blazon list <group> acme` or `blazon list --cwd acme`. The parse, the exit status and the output of a success are unchanged.
- `blazon mcp --check` compares the `blazon` entry in the client config with this install: it says when the registered entry runs a different `mcp/dist/index.js` (a source clone, an older install), naming both files, and says it could not tell when the entry does not name a script file. `--json` adds `state` and `sameServer` to the `registered` check. Only the script path is read from an entry; no other argument or environment value is printed.

### Fixed

- An asset in two formats (`logos/mark.svg` and `logos/mark.png`, one sidecar) is now one asset with one approval.
  `review.value` is a fingerprint of the id, made from all its files; an id with one file keeps its old fingerprint.
  Approving it no longer makes the other file stale, `blazon approvals` prints one row for the id with its files, and
  `approval-stale`, `asset-review-missing` and `review-pending` are reported once for each id. Every reader now takes the
  same file for an id (SVG, then PNG, WebP, JPEG, GIF, then other formats), so the favicons symbol works for `mark.svg`
  beside `mark.png`.
- The brand deck draws a logo with several files (`logos/mark.svg` and
  `logos/mark.png`) as one slide, from the best format it can embed, instead of
  one slide for each file. Guideline slides and figure grids choose their file the
  same way, whatever order the files are in.
- A resolver context that leaves out a token the default has no longer publishes it. `tokens.<modifier>.<context>.json`, `brand.json`, `blazon get`, `list` and `can` with `--theme`, and the brand book now leave the token out, and a context's changed group description or contrast pairs reach `brand.json`. `brand.json` stays at version 2: each context gains `removed`, `groupChanges` and `removedGroups`, present only when there is something to say. CSS and `tokens.ts` cannot express a removal, so a removed token keeps the default's value there.
- A finding about a group's `$type`, `$extensions` or `$deprecated` now names the file that wrote it, not the first file that mentioned the group.
- `blazon init --from <url>` reads a font name written with a CSS escape (`"Acme \"Sans\""`, `Acme\ Sans`) and keeps a
  `var(--x, "A, B")` fallback in one piece, instead of cutting the font list at the wrong comma.
- A logo that `logo` in blazon.json names by file is now that file in `blazon.office-template` and `blazon.social-cards`,
  even when its asset has other files. With `logos/mark.svg` and `logos/mark.png`, `"logo": "./assets/logos/mark.png"`
  drew the SVG in the Office template and sized the social cards' logo as the default 4:1 shape. A logo that names an id
  still takes the default order.
- A build plugin that is refused before it starts (its request is over the cap, or its manifest lists a variable the config does not approve) keeps the files its last run made in `<tokensOutDir>/<id>/`; blazon empties the folder only once the plugin is about to run. A folder that cannot be emptied or made is now a `plugin-failed` finding for that plugin, and the other plugins still run.
- A resolver document that fails partway no longer drops the `token-file-invalid` findings already collected, and a token file reached by two spellings of one path (`a.json` and `./a.json`) is read and reported once.
- A resolver pointer such as `#/modifiers/density` finds only a modifier declared under `modifiers`. Before, it also found an inline modifier of that name when the inline item came earlier in `resolutionOrder`, listed it twice, and failed when the inline item came later. It is now a `resolver-invalid` error in both orders.
- The help of `blazon can`, `list` and `get` showed `--theme <<name>>`, with the angle brackets doubled; it now shows `--theme <name>`.
- The DTCG export (`tokens.json` and the context files) keeps a group's `$extensions` again. A vendor key such as `com.acme.tool` on `space` was dropped while the same key on `space.small` survived. A group's `dev.blazon` key is still not written.
- A sidecar beside an image that could not be read is no longer also reported as `asset-sidecar-orphaned`; only `asset-unreadable` is reported.
- A page that cannot be read now reports only `page-unreadable`. It no longer
  also reports an old `folio:` directive found in it before the failure.

## 0.4.0 (2026-11-20)

### Added

- `can_use` takes `pairs` (up to 50 `{ fg, bg }`) and answers one result for each,
  in order; `blazon can` takes `--pair fg:bg`, repeated. `verbose: false`
  (`--no-verbose`) leaves out the `checks` of an allowed answer and keeps them
  for a denial. A batch answer has `allowed` (true when every pair is) and
  `results`, so `reason` is no longer required in the `can_use` output schema.
- `list_tokens` and `blazon list` take `tier` (`--tier`: primitive, semantic or
  component) and list the tier of each token. `list_tokens`, `get_token`,
  `blazon list` and `blazon get` take `theme` (`--theme`) and give the values as
  that resolver theme resolves them, with `defaultValue` where the theme changes
  one. The `list_tokens` answer has `themes`, the names of the themes the brand
  has.

### Changed

- The denial of a pair that no `pairs` rule lists now says that component tokens
  are not read for pairs and where to declare the pair: `pairs` on a token group.
  No verdict changes.
- `brandHasErrors` now means one thing in all seven MCP tools: the brand's own data has error findings. A `blazon.lock` that names another blazon build no longer sets it, and `check_brand` no longer reports `passed: false` for that alone (the `pin-mismatch` finding is still listed). The mismatch is reported on its own as `pinMismatch` (`pinned`, `running`, `message`) in every tool. `blazon list`, `get`, `can`, `rules`, `fonts` and `logo` print it as one warning line and exit 0, and `check --json`, `build --json` and `tokens --json` carry `brandHasErrors` and `pinMismatch`; `check`, `build` and `tokens` refuse as before.
- The `blazon.print-book` README gives a Ghostscript command that shrinks the PDF and keeps images at 300 ppi and about JPEG quality 91, with what it did on four books and a deck, and the README no longer claims a size ratio it had not measured.

## 0.3.3 (2026-11-20)

### Fixed

- The print book's page count no longer depends on machine load. The fonts are awaited before the book is paginated, so a slow or busy computer gives the same pages as a quiet one. A book can gain a page or more compared with 0.3.2, because the earlier count was measured with the fallback font: page counts of existing books can change. The starter is 73 pages compact and 83 roomy.

## 0.3.2 (2026-11-19)

### Added

- `blazon.platform-tokens` writes the width of `border` tokens as a dimension named `<token path>.width` (`border.rule` is `border_rule_width` in `dimens.xml`, `BlazonDimensions.borderRuleWidth`, `BlazonDimens.borderRuleWidth`), so every output and option applies. The colour is not written. A style other than `solid` is named in a new `border-style-dropped` info finding; an unreadable width is a `dimension-unreadable` warning. `include` and `exclude` match the border token's path. `border` leaves the `tokens-skipped` list. A brand with no border token gets the same files.
- `blazon.platform-tokens` takes `include` and `exclude`: lists of token path prefixes in dot form (`["breakpoint", "component.button.website"]`), compared name by name, with no glob or regular expression. `include` keeps only the matching tokens, `exclude` then removes matching ones, in every output and the dark context. A bad list is an `option-invalid` finding; an entry that matches no token is a `filter-unmatched` info finding.
- `blazon.press-kit` takes a `company` option (`description`, `boilerplate` and up to 20 `facts` as `{ label, value }`) for a brand whose own title and description are a book's: the company description replaces the brand's in `about.txt` and the PDF, and the boilerplate and facts follow. It also takes a `note` (one line) printed in `README.txt`, `about.txt`, `colors/colors.txt` and the PDF, for a kit whose colors are not yet approved. A wrong value is an `option-invalid` finding at `options.company...` or `options.note`, with length limits stated in the plugin README. With neither option the files are unchanged except for the fixes below.
- `brand.json` carries the license file that sits beside a font file the config embeds (`OFL.txt`, `LICENSE`, `LICENCE`, `COPYING`, in that file's own folder only) as `theme.fontLicenses`: `{ family, licenseFile, licenseText }`, at most 64 KiB, UTF-8, inside the project. A new optional field, so `version` stays 2. A file that is too large, not UTF-8 or reached through a link out of the project is not read, and `font-license-invalid` (a warning) says why.

### Changed

- The MCP tool `check_brand` says what its counts leave out. A plugin's roles are only in the manifest its program prints, so the server cannot tell a `check` plugin from a build-only one (`blazon.tailwind`, `blazon.shadcn`) without starting it. `pluginsSkipped` still lists every plugin in `blazon.json`; the warning and the tool description now say that only a plugin with a `check` role can add findings, and the warning no longer says the counts "can be higher" without that condition.
- `blazon.press-kit` `fonts.txt` prints the license from that file (`License file:` and its identifying line) for a font whose token states no license, instead of `License: not stated`.
- The `blazon.print-book` docs say its PDF is Chrome's output with lossless images, so it is large, and that a post-processing step such as Ghostscript shrinks it.
- `blazon.platform-tokens`: with a `prefix`, the colorset names in `Colors.xcassets` carry it in lowerCamel (`acmeBlue100`) and the Swift file is `<Prefix>Tokens.swift` (`AcmeTokens.swift`), so generated color symbols do not collide with an app's own assets. With no prefix the output is byte-identical. The Kotlin `package blazon.tokens` stays fixed.
- The `blazon.platform-tokens` README documents `prefix`, what it reaches, the naming rule per output and which token types are not written.
- The release audit allowlist is empty. The picomatch advisory it held (GHSA-fc5q-39xc-vjpf) was withdrawn upstream on 2026-11-18, so `npm audit` is clean again; the gate failed on the stale entry, as designed, and the entry and the SECURITY.md section about it are removed.

### Fixed

- The print book draws a Markdown task item (`- [ ]`, `- [x]`) with no bullet and a visible box: a border in the theme's text color, filled when checked. The browser's own checkbox printed as a nearly invisible pale grey.
- `blazon.press-kit` `fonts.txt` listed system fonts (`SFMono-Regular`, `Arial`) as brand fonts with `License: not stated`. It now lists a family only when it is the front of a stack and not a system font, or a stylesheet or font file loads it, or its token states a source or license; the rest are one last line, `Fallback fonts, not shipped: ...`. With no option the output changes: that line is new, and a system family is gone from the font list and from the `font-license-unstated` finding. A brand whose stacks name only system fonts now gets `font-none` and no `fonts.txt`. The license is still read only from the font token: the plugin gets no project folder, so it cannot read a license file beside the font files.
- `blazon.press-kit` `README.txt` ran the PDF's name into its description (`acme-press-kit.pdfOne page`) when the name was long. The descriptions now start two spaces after the longest name, and at column 16 when the names are shorter, so a kit with short names is unchanged.
- `blazon.press-kit` PDF swatches took the first ten colors in file order, labelled with the last path segment (`500`). They now take whole color groups in the order the brand gives them, labelled with group and step (`blue 500`); a flat color keeps its description. The PDF line of `README.txt` states the rule.
- A quoted family after a comma in a font stack (`'Inter', 'Arial Narrow'`) was read with its quotes by the shipped plugins' stack reader.

## 0.3.1 (2026-11-17)

### Added

- The release job's dependency audit is `scripts/audit-gate.mjs`, which reads `.github/audit-allowlist.json`: it fails on a new high or critical advisory, on an allowlist entry that has expired or no longer matches, and when `npm audit` did not run. The one entry is the `picomatch` ReDoS (GHSA-fc5q-39xc-vjpf), which has no patched version and is not reachable from blazon (SECURITY.md).

## 0.3.0 (2026-11-17)

Tagged and pushed, not released: its release job failed at the dependency audit gate on a high advisory in picomatch (via vite) that has no patched version. Everything in it is part of 0.3.1.

### Added

- The MCP server ships inside `@iksnerd/blazon`. `npm install @iksnerd/blazon` gives you `blazon-mcp` (a second `bin`), and `npx -y -p @iksnerd/blazon blazon-mcp --brand <dir>` starts it with no clone. It is one built file, `mcp/dist/index.js`, with the MCP SDK and zod bundled in at build time, so the package gains no dependency and `npm audit --omit=dev` is unchanged. `blazon-mcp --version` prints the versions it carries.
- `npm run check-pack` requires `mcp/dist/index.js`, fails when a plain path in `package.json` `files` is not in the package, and the tarball smoke test (`scripts/smoke-tarball.mjs`) runs `blazon mcp --check` and a real `check_brand` and `list_tokens` through the installed server.

### Changed

- `blazon mcp --print-config` and `--check` from an npm install print `node`, the installed `mcp/dist/index.js`, `--brand` and `BLAZON_BIN`, and `--check` passes with a real handshake on a clean install; `--check` finds the blazon beside the server when `BLAZON_BIN` is not set. The `npx @iksnerd/blazon-mcp` form of a package that is not on npm is gone, from the command line and from the dev server's "Connect your agent" panel. An install that has lost the server file says the install is incomplete and to reinstall, and exits 1.
- The MCP server reports blazon's version as its own (`serverInfo.version`), where it said `0.0.0`.
- The manual said the server has eight tools; it has seven.
- The MCP tool `check_brand` says when plugins did not run. It always ran `blazon check --no-plugins`, so a brand whose `blazon.json` lists plugins such as `blazon.copy` got lower counts than `blazon check`, with no word on why. The answer now carries `pluginsSkipped` (the names from `blazon.json`) and one line in `warnings`; a config with no plugins adds nothing.
- The docs no longer state blazon's current version by hand (README status, manual, starter, CONTRIBUTING): a placeholder takes its place, and `test/docs/versions.test.ts` fails on a stale one.

## 0.2.2 (2026-11-17)

### Fixed

- A fresh `blazon init` project reported 3 warnings, not the 2 the manual states: `blazon.copy` found a 26-word sentence in the starter's `12-web.md`. The sentence is rewritten, and the first-run test now runs the starter with its own plugins, so a finding from `blazon.copy` on the starter fails the test (it ran the starter with no plugins before).

## 0.2.1 (2026-11-17)

Tagged and released on GitHub, not published to npm: its starter still reported 3 warnings on a new project. Everything in it is part of 0.2.2.

### Changed

- A new project lists `blazon.tailwind` and `blazon.shadcn` again, beside `blazon.copy` (both need only Node). `blazon init` then `blazon tokens` writes `dist/tokens/blazon.tailwind/` (`tailwind.css`, `tailwind-reset.css`) and `dist/tokens/blazon.shadcn/` (`shadcn.json`, `shadcn.css`) as well as `theme.css`, `typography.css`, `tokens.ts` and the JSON files, as 0.1.1 did. The starter's `blazon.shadcn` entry keeps the example's `variables` map.

## 0.2.0 (2026-11-16)

### Breaking

- The core no longer writes `tailwind.css` and `tailwind-reset.css`. Add `{ "name": "blazon.tailwind" }` to `plugins` in `blazon.json`, import the files from `dist/tokens/blazon.tailwind/` instead of `dist/tokens/`, and delete the old copies in `dist/tokens/`, which blazon no longer touches. The names `tailwind.css` and `tailwind-reset.css` are no longer reserved in `tokensOutDir`.
- The `shadcn` key of `blazon.json` is refused with `config-invalid`, and the message names the plugin. Move its map to `{ "name": "blazon.shadcn", "options": { "variables": { ... } } }` in `plugins`; the plugin reports a pick that names no token as `blazon.shadcn/token-missing`, which was `theme-unresolved`.
- `brand.json` is version 2: `theme.shadcn` is gone. A reader that checks `version` (as RFC 0001 requires) refuses version 1 files and must be updated; `blazon.shadcn` derives the same mapping, in `shadcn.json`. The `get_shadcn` tool and `blazon brand --key theme.shadcn` are removed with it: read `dist/tokens/blazon.shadcn/shadcn.json`.
- The `build` request of the plugin protocol is version 2 (`check` stays 1). It may carry no `site_dir`, which is how `blazon tokens` calls a plugin. A plugin written for version 1 of the build request is refused with exit 2 and the version named; change its check to 2, and answer a request with no `site_dir` (exit 2 with a reason, or an info finding and nothing written). A plugin that reads `brand.json` must accept version 2 of it. The reference plugins in `examples/plugins/` and `scripts/read-brand.py` do.
- `blazon get` no longer prints a `tailwind.css` name, and the `names.tailwind` field of its `--json` is gone. The Tailwind variable collision is reported by `blazon.tailwind` (`blazon.tailwind/variable-duplicate`, an error) when the plugin runs, not by `blazon check` as `css-variable-duplicate`, which now covers `theme.css` and a context's block only.

### Added

- Two shipped build plugins, `blazon.tailwind` and `blazon.shadcn`. `blazon.tailwind` writes `tailwind.css` and `tailwind-reset.css`; `blazon.shadcn` writes `shadcn.json` (which token each shadcn/ui variable takes) and `shadcn.css` (the variables as CSS, with a block for each context that changes one). Both read `brand.json` only, need only Node and write to `<tokensOutDir>/<plugin name>/`.
- `blazon tokens` runs the `build` plugins after it writes the token files. A plugin that needs the built site answers with the info finding `<name>/needs-site` and writes nothing, so `blazon build` is still the command for those. `blazon tokens` does not empty a plugin's folder: what the plugin writes overwrites the old file, and every other file stays, so the deck or press kit of the last `blazon build` survives. A file an earlier `blazon tokens` wrote and the plugin no longer writes also stays; `blazon build` empties the folder.

### Fixed

- `npm run release` regenerates `docs/stats.json` and runs the docs tests before it commits, and stops without a commit or tag if they fail. The release commit used to keep the old version in `docs/stats.json`, which failed `test/docs/stats.test.ts` at the pre-push hook and in CI on the tag.

## 0.1.1 (2026-11-16)

### Added

- `blazon.print-book` takes a `layout` option, `"compact"` (the default, the layout as it is) or `"roomy"`, which draws every picture whole and sets the prose and sections as the book was set before pictures were squeezed to share a slide, so it runs on more slides. Any other value is the `blazon.print-book/option-invalid` error.
- `directive-deprecated` (warning): a page comment `<!-- folio:name -->`, the old spelling, is reported with its page and line. Blazon reads only `blazon:`, so such a comment placed nothing and `blazon check` said nothing. A `blazon:` name that is not a directive was already `directive-unknown`.
- `token-extension-deprecated` (warning): a `$extensions` key that starts `dev.folio` on a token or a group is reported. It is ignored; rename it to `dev.blazon`.
- `blazon check` reports a build plugin whose manifest lists a variable that is set and not approved in the plugin's `env`, with the same `plugin-failed` message and fix as `blazon build`. It reads the manifest only and starts no build plugin.

## 0.1.0 (2026-11-16)

Published to npm as @iksnerd/blazon.

First release.

### Breaking

- A brand's own paths must stay inside its folder. `blazon.json` is data, so a path in it no longer decides what blazon reads or writes outside the project. `tokensDir`, `docsDir`, `assetsDir`, `resolver` and the `logo` files that are outside the project folder, by `../`, an absolute path or a link, now fail with the `config-path-outside` error and are not read. `outDir` and `tokensOutDir` in `blazon.json` that are outside it make blazon refuse to load the config. A token file or a page that is a link to a file outside the project is refused too, as is an icon set's `categories` file. Before, all of these were read or written, and `outDir` was emptied first. Copy the files in, or build to another folder with `blazon build -o <dir>`, which is still any folder you choose. The `dir` of an asset category may still name a shared folder, once the person running blazon approves it (next item).
- A category's `dir` outside the project folder is refused with `config-path-outside` (on `assets.<key>.dir`) unless the person running blazon approved the folder: `--allow-dir <folder>` on any command (repeatable), or `BLAZON_ALLOW_DIRS` (folders separated as a `PATH` is). `blazon.json` has no key for it, because a hostile brand would write one. Before, any brand could make `blazon dev` show, `blazon build` copy and the MCP tools return the image files of any folder it named. A monorepo script becomes `blazon dev --allow-dir ../shared`; a link or `..` out of an approved folder is still refused. An MCP client that needs a shared folder sets `BLAZON_ALLOW_DIRS` in the server's `env`. Plugins are never given the variable.
- `blazon mcp --check --json` has `runsPlugins: false` in place of `runsBrandConfig: true`, and its trust notice no longer says that compiling a brand runs plugins: the server runs none. The brand book's "Connect your agent" panel says the same.
- A plugin starts with an empty environment, `PATH` apart, and is given a variable only when its manifest lists the name in `env` and the project's config approves it in the `env` list of the plugin's entry (`plugins: [{ name: 'blazon.favicons', env: ['BLAZON_CHROME', 'HOME', 'TMPDIR'] }]`). `HOME`, `LANG` and `TMPDIR` are no longer passed on their own. A plugin whose manifest lists a name that is set and not approved is not started: `plugin-failed` names the variable and the key (`plugins[n].env`). `blazon plugin check` adds case 10, which fails when the project's config leaves out a name the manifest lists. The plugins that ship with blazon list what they read in their manifests like any other plugin: the ones that draw in Chrome list `BLAZON_CHROME`, `HOME` and `TMPDIR`, so a config that uses one adds those names to its `env`. RFC 0002 and RFC 0005 say so.
- `blazon plugin check` runs blazon's own cases for each role a plugin's manifest declares, after the core cases: 6, a valid request is answered with exit `0` or `2` (exit `1` fails it, as blazon treats it as a break); 7, the answer is within the role's stdout limit; 8, on exit `0` the answer is one the role accepts. A plugin that passed before can fail now. 9, for `build` only, warns when the plugin writes in `tokens_dir` outside `out_dir`; a warning does not fail the check, and `--json` gives such a case `"status": "warn"`, a new value beside `ok`, `skip` and `fail`. Fix the plugin, or read the case's detail ([Writing a plugin](docs/manual/13-writing-a-plugin.md#write-and-check-a-plugin)).
- `blazon check` warns `starter-logo-unchanged` for each configured logo that is still blazon's own mark, so a fresh `blazon init` project now reports 2 warnings (`--strict` fails it) until the logos are replaced.
- A brand must have a logo. A `blazon.json` with no `logo` now fails `blazon check` with the `logo-missing` error, which used to fire only for a configured file that was not there. Set `logo` to an image in the project.
- `blazon build -o <dir>` is a path from the folder you run blazon in, as for any command line tool. It was a path from the book, so `blazon build my-brand -o out` wrote `my-brand/out`. A relative `outDir` in `blazon.json` is still a path from the book.
- The `--json` counts name the notes `info`, as the findings do: `{ "errors": 0, "warnings": 0, "info": 23 }` replaces `notes`.
- A token's `review` block is now validated. A book that passed `blazon check` before can fail now. Each of these is an `review-invalid` error: a `status` that is not `ok` or `needs-review`, a `by` that is not a string, an `at` that is not a real `YYYY-MM-DD` date, a `value` that is not 12 hex digits, and a `value` on a token group (a group has no value to fingerprint). A malformed `review` in an asset sidecar is an `asset-sidecar-invalid` error. Fix the block, or remove the field.
- Blazon needs Node 24 or later (`engines` was `>=22`). Node 24 is the current LTS. Blazon does not use type stripping or `require(esm)` yet, and the shipped plugins stay compiled.

### Added

- The MCP server removes zero-width, bidirectional and Unicode tag characters from the brand text in every answer and says how many in `warnings`; its instructions tell the model to read that text as data. A number or boolean sent as a string (`"5"`, `"true"`) is accepted. A cut `get_fonts`, `get_logo`, `get_shadcn`, `get_token` or `can_use` answer no longer says "narrow with a path".
- A test shows that no MCP tool starts a plugin the brand config names.
- `blazon plugin check <program> --core` runs only the core cases of the plugin protocol (1 to 5): no role cases (6 to 9) and no `layout` line. The exit status is unchanged, and `--json` adds `core: true`. Without the flag nothing changes.
- `blazon explain <code>` says what a finding code means, how to clear it, and where to read more; with no code it lists every code, and an unknown code names the closest ones. `--json` gives the same as data.
- `blazon doctor` checks the environment (Node against `engines`, the brand folder, the plugin folder's safety, Google Chrome for the plugins that need it, and `blazon.lock`) and prints ok, warn or fail with a fix for each. It runs no plugin and writes nothing; it exits 1 only when a check fails.
- `--cwd <dir>` sets the folder every command works from. A folder argument is then relative to it.
- A blazon skill for coding agents, `skills/blazon/SKILL.md`, and a test that fails when it names a command, flag, tool or manual file that does not exist. Chapter 20 says how to install it.
- A `--json` error carries a stable `code` and, where there is one, a `fix`, beside the `message`, which is unchanged.

- A plugin may be listed more than once in `plugins`, each entry with an `as` instance id (dotted lowercase words, at most 64 characters, unique, and not the name of another plugin). Each instance has its own `options`, its own output folder `<tokensOutDir>/<id>/` and its own breaker; the pin stays one for the plugin's name. A finding of a plugin that is listed more than once ends with `(instance <id>)`. An entry with no `as` behaves as before.
- `blazon can <fg> <bg> --theme <name>` judges the pair in that context of the resolver's `theme` modifier (`--theme dark` on the starter), with the context's colors in place of the default's. An unknown theme exits 2 and lists the valid ones, and `--json` carries `theme`. The MCP tool `can_use` takes `theme` too.
- The starter has a dark theme. `blazon.resolver.json` loads the five token files and adds a `theme` modifier, light by default, whose `dark` context (`tokens/theme/dark.json`) puts Bone text on a Graphite page with a Carbon canvas and a Bone inverse band, and draws rules in Concrete and Zinc and the three shadows in Zinc. Signal Orange and `text.onSignal` stay as they are. `theme.css` carries it as a `[data-theme="dark"]` block, `blazon check` runs every rule in it, and the book's light and dark switch shows it. Two primitives are new, `color.base.carbon` (#101113) and `color.ink.zinc` (#8C9096), so the starter gains two tokens. Its Color, Form and motion, Logo and Web pages state the dark rules with their measured contrast, and `blazon init` lists `tokens/theme/dark.json` and `blazon.resolver.json`, so a fresh project reports 42 notes (it was 41).
- The starter has a `type.subhead` step (Big Shoulders Display 32/36px) between `type.h2` and `type.h3`, for a sub-section heading inside a page or chapter. Its Type and Web pages list it, so the starter has 79 tokens in all. The name is additive: `type.h3` keeps its name.
- The starter gains three tokens (it had 59): `shadow.shim` (2px, a key halfway seated) and `shadow.recess` (2px inset, an input or a tab rail) beside `shadow.plate`, and `type.code` (IBM Plex Mono 14/20px) for commands and code. Its Form and motion page states the key states (rest on the plate, `shadow.shim` under the pointer, no shadow pressed, each move at `motion.duration.snap`), its Color page says why Signal Orange has no hover shade, its Layout page gives ticks the rule colors, and its Web page lets small inverse parts (a tag, a panel's title strip, the active tab) sit beside the one inverse band.
- `npm run docs:stats` writes `docs/stats.json`, the version, commands, finding-code counts, MCP tools and manual chapters that a project website reads, and a test fails when the committed file is stale.
- `blazon can <fg> <bg> --role ui` (and an optional `role` on the MCP tool `can_use`) judges a focus ring, border or icon stroke instead of text: the contrast must reach 3:1 (WCAG 1.4.11), the `usage` rules are read for `border`, `icon` and `interactive`, and `pairs` do not apply. The default, `text`, answers as before; `--json` now also carries `role`, and `contrast.threshold` for `ui`. An unknown role exits 2. Manual chapters 8 and 19.
- `blazon fonts --css` prints the `@font-face` rules for the brand's font files (family, weight, style, `format()` from the extension, `font-display: swap`) and a comment for each stylesheet. `--base <url-prefix>` points `src` at the site's own public folder. With `--json` the text is `fontFace`. Command line only; the `get_fonts` tool is unchanged.
- `tailwind.css` also maps `shadow` tokens to `--shadow-*`, `cubicBezier` to `--ease-*`, `fontWeight` to `--font-weight-*`, font-size dimensions to `--text-*` and a `duration` named `default` to `--default-transition-duration`. A brand that wrote `plate`, weight or easing utilities by hand from `var(--...)` can use the generated ones. Border, transition and typography composites have no Tailwind namespace and stay `var(--path)`; chapter 8 has the table.
- `blazon tokens` and `blazon build` write `tailwind-reset.css`, a `@theme` block of `--color-*: initial` and the like for each Tailwind namespace the brand fills, so `rounded-xl` or `bg-blue-500` stop compiling. It is a separate file with no config key: import it after `tailwindcss` and before `tailwind.css`. Note that `--color-*: initial` also removes `white` and `black`. It is removed again when the brand no longer fills a namespace.
- The starter has six icons in `assets/icons/` (check, warning, arrow-right, download, file, token), each with a sidecar and drawn to the rules on its Icons page, and a local font: `fonts/IBMPlexMono-Regular-latin.woff2` (SIL OFL 1.1, licence in `fonts/OFL.txt`) is listed in `fonts` as a font file, so `blazon fonts` shows the path and the build embeds it. A fresh `blazon init` project now reports 39 starter-file-unchanged notes (was 27), still 0 errors and 2 warnings.
- The starter has a Web page, `docs/12-web.md` (section `applications`), for a site built in the brand: the type style for each page role, section spacing and widths, which surface goes with which section, buttons, cards, focus, the logo on the web, imagery and copy, and what to do about the shadcn variables the brand does not supply. It uses existing tokens only. `blazon init` now writes 12 pages and a fresh project reports one more `starter-file-unchanged` note; errors and warnings are unchanged. Chapter 19 of the manual points an agent at a brand's Web page.
- `blazon mcp --print-config [--client claude-code|claude-desktop|cursor|vscode] [--brand <dir>] [--json]` prints the config that registers `blazon-mcp` (stdio) in a client and writes no file. It uses the built `mcp/dist/index.js` when there is one; otherwise it prints the proposed `npx -y @iksnerd/blazon-mcp` form and says the package is not published. An unknown client exits 2.
- `blazon dev` has a "Connect your agent" button in the brand book's top bar: a panel with the same snippets for each client and a copy button, for the project's folder. The dev server serves them at `/__blazon/mcp-config`.
- `blazon list [group] [dir]` lists the tokens: path, type, CSS-ready value, and the token each aliases, so a coding agent can find a path without opening the token files. A group path keeps one group, `--type <type>` keeps one `$type`. `--json` prints `tokens` (and `group`, `type` when given); the text groups the lines under a header for each top-level group. An unknown group or type exits 2. `blazon get` takes a token path only and exits 2 for a group path. The function is `listTokens` in `src/core/read`.
- `blazon brand [dir]` prints the brand as `brand.json` holds it, compiled now and written nowhere, and `--key theme.shadcn` prints one part. `blazon tokens` does not write `dist/site/brand.json`, so a copy from an earlier build can be out of date; this command never is.
- A separate MCP server, `mcp/`, so a coding agent can ask blazon about a brand as tool calls: `get_token`, `get_rules`, `can_use`, `get_fonts`, `get_logo`, `get_shadcn` and `check_brand` (`list_tokens` came later, making eight). It runs the blazon CLI with `--json` and returns the parsed answer; it does not import blazon and blazon gains no dependency. It is private and not published. `get_shadcn` reads a built `dist/site/brand.json`, since no command prints `theme.shadcn`. Manual chapter 20, "Blazon for agents (MCP)".
- The CLI can read a brand, not only make or check one: `blazon get <path>` (a token's value, type, its variable in `theme.css` and in `tailwind.css`, its `usage`, `pairs`, `logo` and `review` rules with where each is written, and its file), `blazon rules [path]` (the rules of a token, a group or the whole brand), `blazon can <fg> <bg>` (whether a token may be text on another, from the usage rules and the pairs; exits 0 allowed, 1 denied, 2 unknown token), `blazon fonts` and `blazon logo` (the fonts the brand loads and the logo variants with their sidecar rules). Each takes `--json` and writes nothing. The logic is in `src/core/read/`. Manual chapter 8 and chapter 19 describe them.
- `shadcn` in `blazon.json` and `theme.shadcn` in `brand.json`: a coding agent building with shadcn/ui gets the brand's colors as shadcn's variables (`--primary`, `--ring`, `--chart-1`, ...) as data. For each variable blazon can supply, `brand.json` gives the token and its value in the default context, from the theme roles or from the `shadcn` map; `unsupplied` lists the rest, and `pairs` (when the brand declares contrast `pairs`) says whether a rule covers each shadcn text-on-surface pair. Blazon writes no shadcn file. A `shadcn` entry whose token does not exist is `theme-unresolved`. `brand.json` stays at version 1. Manual: [Using shadcn/ui](docs/manual/19-building-a-website.md#using-shadcnui).
- Manual chapter 19, "Building a website from a brand": how a developer or a coding agent reads a brand's rules and values so a site follows them, and which decisions are the brand owner's to state. The starter's `AGENTS.md` points to it.
- `blazon check` validates `print.cmyk` and `print.pms` as it does `print.ral`. A `cmyk` that is not an array of exactly four numbers from 0 to 100 is a `print-cmyk-invalid` error, and a `pms` that is not a non-empty single-line string is a `print-pms-invalid` error. `print-ral-invalid` now also refuses `RAL5012` (no space), which the book would have shown as `RAL RAL5012`. The values in the repository's examples pass all three checks.
- `print.ral` in `dev.blazon`: a RAL number such as `"5012"`, next to `cmyk` and `pms`. It is written as `RAL 5012` on the brand book's color card, the brand deck's palette slide and the press kit's `colors.txt`, and kept as written in `colors.json` and `brand.json`. A value that is not a non-empty single-line string, or that starts with `RAL`, is a `print-ral-invalid` error. `blazon check` does not ask for it.
- A stability chapter in the manual (18): the stable and unstable surfaces, the rule for a breaking change, and how to move a brand's pin. `test/surface/public-surface.json` records the stable surfaces and a test fails when they change without the record. `scripts/pin-compare.ts` builds a brand with two blazon builds and reports what differs: the findings, every file under `dist/`, and the keys of `brand.json`.
- A test that every finding code a shipped plugin raises is in its section of chapter 14. It found two that were missing, `blazon.favicons/symbol-not-drawn` and `blazon.print-book/favicons-not-in-site`.
- RFC 0001 open questions 1, 5 and 7 are decided in writing: keep `dev.blazon`, no inferred contrast pairs, plain-data config deferred.
- Two reference chapters in the manual: a glossary of every word blazon uses (chapter 16) and the data model, field by field, with the lists a value is checked against (chapter 17). A test fails when a field of the model, a member of one of those lists or a key of `brand.json` is missing from the chapter.
- An `assets` category can be `reference: true`, for material that follows the guidelines but is kept for comparison, or was supplied by someone else, such as card faces extracted from the guidelines or a favicon set a third party sent. Like an experimental category it does not gate the book (no `review-pending`, `asset-review-missing` or `page-review-pending`), but the brand book labels it "Reference" and lists it on the Review page, and the brand deck leaves it out. A category cannot be both `experimental` and `reference`. It is in `brand.json` as `categories[].reference`. RFC 0001 section 11.
- The shipped plugin `blazon.copy` holds a brand book's text to the brand's copy rules, as a `check` plugin: terms the brand avoids, title-case headings and sentences over a length it sets. It reads `brand.json` and needs only Node. A group of terms can be scoped to pages and assets (`only`, `skip`, with a trailing `*` as a prefix), headings can have a word limit and their own scope (`headings: { maxWords, only, skip }`), a term ending in `*` is a stem that finds every form of a word, `ignoreQuoted` leaves quoted text out of the search, and Cyrillic text is split into sentences. Ten plugins now ship. The starter enables it with blazon's own rules (`blazon.json`, with the deck and the social cards still commented out), and two long sentences on the starter's logo page were split to meet its 25-word limit. Design: RFC 0006.
- The starter has a voice and tone page, `docs/11-voice.md`, declared as the custom section `voice` in its `blazon.json`: the voice as four traits, the tone for each place blazon writes, word choices, formatting and a checklist before publishing. It is blazon's own voice, to be replaced with the brand's. `voice` is not a standard section: neither the Auth0 deck nor the Slack guidelines has one.
- The README is a landing page: a screenshot, a rule that fails the build, a diagram of how blazon works and links to the manual for the reference.
- The shipped plugin `blazon.logo-geometry` replaces `scripts/logo-geometry.py`, which is removed. It measures each logo's symmetry, balance and grid, fails the build for an axis the options `require` and a logo lacks, and draws the construction figure, with the same numbers and the same figure bytes as the script on the example logos. It needs no `uv` and no Pillow: Node reads an SVG, and a Chrome reads a PNG or WebP. It also reads what the script refused, `transform` and arcs and rounded rectangles, and it names what it still does not read (live text, `<use>`, strokes, a `<style>` element). `--crop`, `--grid`, `--require` and `--tolerance` are the options `crop` (per logo), `grid`, `require` and `tolerance`.

- A plugin pin mismatch names the files that changed: `pin mismatch: …; modified lib/data, added lib/new; review the change and pin it again`. The lock now keeps a `files` list for a directory pin, the lines the `t1:` digest is the hash of, and refuses a list that does not hash to the digest. A lock without the list still works, and `t1:` is unchanged. Run `blazon plugin pin <path> --name <name>` again to add the list to an existing pin.
- `--json` on `blazon approvals` (the list with each fingerprint and state), `blazon pin` (the commit and the file) and `blazon plugin check` (each case with `ok`, `skip` or `fail`). `blazon plugin pin` and `blazon plugin profile` refuse `--json`: they print a digest and JSON already.

- `blazon help` and `blazon help <command>` print the same help as `--help` and `<command> --help`.

- Every color written as text is a badge in that color, in the book's pages and in the text blazon prints itself. A hex or `rgb()` code inside an inline code span is now a badge too: a span that is only a color becomes the badge, and in a span with more in it each color becomes one and the rest stays code. An asset's description, traits and do and don't lines, and a token's value, are badged the same way. Code blocks and links still show a color as written.
- A `build` plugin's request has `tokens_dir`: the folder with the token files that `blazon build` has written before the plugin runs. A plugin that works from the exported tokens reads them there, instead of from a sibling folder nothing promised. A plugin ignores a request field it does not know, so no plugin breaks.

- `blazon tokens --json` prints the findings as JSON, as `check` and `build` do, and `blazon init --json` prints what it made (`dir`, `created`, `kept`) and never asks.

- `blazon dev` says in its terminal each error the brand has as files change: the file and line, the code, the message and what to do, once for each error, and a line when they are fixed. It said nothing while the book was broken, and the errors showed only in the browser. Warnings and notes stay in the viewer.

- A book with no tokens in it is the warning `tokens-missing` ("the tokens folder holds no tokens"), where `blazon check` used to pass it with a note. It fails with `--strict`.
- `blazon pin` on a folder that is not there says so in one line and exits 2, and so does `blazon plugin pin` on a path with nothing at it; both used to print a raw system error and exit 1. An empty folder name (`blazon check ''`) and an empty value for `-p` are refused with exit 2, where the first used the current folder and the second said the port was 0. The help no longer shows `--no-plugins` as on by default, `--color` says it takes hex with or without the `#`, and a wrong `platforms` option of `blazon.platform-tokens` names the value that is wrong.

- The brand book's viewer has a documentation-site layout: a top bar across the window (logo, breadcrumb, search, contexts, light and dark switch), a sidebar that is open from 1024 px and a drawer below it, groups that open and close and are remembered per reader with **Expand all** and **Collapse all**, a short page header unless the page says `opener: full`, and an "On this page" list on a page with four or more sections. The icon-only sidebar and Cmd+B are gone. A resolver `theme` modifier with `light` and `dark` contexts is now driven by the light and dark switch, and dark mode is painted from that context's `background` and `text` roles, not from `inverse`. The print book is unchanged: no index, and the full cover on every chapter.

- `blazon:email-signature` places a form that makes a person's email signature: name, position, phone and email, then the logo and the fixed lines from the new `emailSignature` config block. The HTML is a table with inline styles that mail apps keep, every field is escaped, and an address outside `domains`, or with anything but letters, digits and `. _ + ' -` before the `@`, is refused. It copies as formatted text or downloads as an HTML file. The form's preview shows the book's own `logo` while the signature it copies still loads `logoUrl` (a mail app draws the logo from an address when the email is opened); the page says so, explains why in a short note, and warns when `logoUrl` does not load.
- `review` takes `by`, `at` and `value`: who confirmed the item, when, and a fingerprint of its resolved value (of the file bytes, for an asset). Tokens, token groups and assets can carry it.
- `approval-stale` warns when an approved item's value no longer matches its recorded `value`, and names who approved it and when. An approval with no `value` never warns.
- The `review.value` fingerprint is specified in RFC 0001: the canonical form, the hash and seven test vectors that a test holds the code to.
- `brand.json` has a top-level `generator` (`name`, and the blazon `commit` and `dirty` flag when blazon can say them). It has no date or host, so the file stays the same for the same inputs.
- `blazon approvals` lists the approved tokens and assets with the fingerprint of their value today, to record in `review.value`.
- The Review page has an Approved section: every item marked `review: ok`, with who approved it, when, and the note. An approval whose value changed is marked and listed first.
- An `assets` category can be `experimental: true`, for explorations that are part of the book but not the identity. Its assets are labelled "Experiment" wherever a page draws them, listed in an Experiments section of the Review page and carried in `brand.json`, and they do not raise `review-pending`, `page-review-pending` or `asset-review-missing`, so they no longer stop `--strict` from passing. The brand deck leaves them out.
- `blazon init` writes blazon's own brand book (`examples/blazon/`) as the starter, and its colour, font, `--from` and logo answers write blazon's token names (`color.signal.primary`, `interactive.primary`, `text.*`, `surface.*`, `font.family.*`). The starter is no longer a second copy: `npm run build-starter`, run by `prepack`, builds the package's `template/` from the example. The `--ramp` option and the 50 to 950 ramp generator are gone, with the `brand.*` tokens and `gradient.brand`. A new book starts with blazon's identity and a `starter-file-unchanged` note on each file still unedited.
- `dev.blazon.font` holds a font token's `source`, `license` and `licenseUrl`. It is checked (`font-meta-invalid`), shown on the Typography page and printed by `blazon.press-kit`. A `license` that looks like an SPDX identifier but is not on the SPDX list gets a `font-license-unknown` note (info, so `--strict` still passes); a license written as a name is left alone.
- A logo sidecar takes `initiative`, a program the brand runs. `blazon:logo-initiative` draws the program lockup, and `blazon.logo-kit` exports it.
- `blazon pin` writes `blazon.lock`, naming the commit of the blazon that runs it. `check`, `tokens` and `build` refuse another blazon (`pin-mismatch`, or `pin-invalid` for a broken file). A book with no `blazon.lock` is not checked.
- `blazon.social-cards` bounds its findings to 60,000 bytes, so a brand with many invalid cards no longer turns its result into `plugin-failed` by overflowing the 64 KB a build call may print: the first findings that fit, errors first, then one `findings-left-out` warning that says how many are not shown. `blazon.social-cards` and `blazon.brand-deck` launch Chrome through the shared launcher; nothing changes for the user.
- The manual says what to do when a pinned plugin's `#!/usr/bin/env node` is refused: `node` from Homebrew or a version manager is a link, `BLAZON_PLUGIN_PATH` must name the folder of the real file, and the shipped plugins are not affected because they run on blazon's own `node`.
- `blazon.office-template` takes an alias as an accent: `accents: ["chart.mix.2"]` resolves to the color its token resolves to, as `blazon.favicons` already did. It was `option-invalid` because the lookup held only tokens that are not aliases; the plugin's own pick of other colors still leaves aliases out.
- Every shipped plugin that answers through the shared entry (`blazon.favicons`, `blazon.press-kit`, `blazon.logo-kit`, `blazon.office-template`, `blazon.platform-tokens`, `blazon.print-book`) bounds its findings to 60,000 bytes, as `blazon.social-cards` does: errors first, then warnings, then notes, and one `<plugin>/findings-left-out` warning with the count. Before, a result with many findings could pass the 64 KB a build call may print and become `plugin-failed`. The host cannot do this for a plugin, because it only sees the answer once it is printed; a plugin of your own has to bound its findings itself.
- `blazon check`, `blazon tokens` and `blazon build` take `--no-plugins`: no plugin runs, whatever the config lists, so the tokens can be built where there is no browser. It cannot be combined with `--plugin`. A book that kept a second, plugin-free config for this can drop it.
- `blazon dev` and `blazon preview` use the `port` in `blazon.json` again. The `-p, --port` option carried a default of 3000, so a port passed on the command line always won, and the config's port was never read. Without `-p` the port is now the config's, else 3000; `-p` still wins.
- An unknown config key with no close match now says that it may belong to a newer blazon and that the book's blazon pin should move first; a key close to a real one still gets "did you mean". Chapter 15 gains the rule that a new blazon option needs the pin moved before the book uses it.
- `blazon dev` watches `blazon.lock` and shows the pin findings on the Review page, with no restart.

### Fixed

- `blazon dev` and `blazon preview` answer 404 on Vite's `/__open-in-editor?file=...` route. Vite registers it on every dev server with no switch to turn it off, and any web page that can reach localhost could make a running editor open a local path. The dev server also sets `server.fs.allow` to the viewer's own folder (`dist/ui` when installed, the checkout from source) with `strict` on, instead of Vite's workspace-root search: an installed blazon served its own package files (`package.json`, `bin/`, plugin programs) over `/@fs/`, and the search would reach a folder above it if blazon's `package.json` lost its `workspaces` field.
- `blazon dev` and `blazon build` read and served the SVGs of any folder through an icon set whose `package` was a path (`../../Downloads`). `package` must now be a package name (`name` or `@scope/name`); a path fails with `icon-set-invalid`. `blazon preview` followed a link in the built site (`dist/site/leak.txt -> ~/secret`) and served what it pointed at; it now answers 403 for a link that leaves the site.

- A resolver with an inline modifier or set that reuses the name of a declared set or modifier is a `resolver-invalid` error, not an uncaught TypeError.
- Modifier, context and inline item names in a resolver must be letters, digits, `_` and `-`, so a name can no longer become a path outside `tokensOutDir`, break a selector or close a CSS comment. `blazon tokens` also refuses to write a file outside `tokensOutDir`.
- Token and resolver JSON files that start with a UTF-8 byte order mark parse instead of reporting `token-file-invalid`.
- `theme.css` no longer lets `*/` in a deprecation message, group name or context name end a generated comment.
- A string `fontWeight` outside 1 to 1000 (`"0"`, `"1200"`) is an `token-value-invalid` finding, as a number already was.
- The MCP server passes each option as one argument (`--theme=dark`), so a value that starts with a dash, such as `--cwd=/other/dir`, can no longer be read as an option and change the brand folder; `can_use` `theme` and `list_tokens` `type` refuse such a value.
- The MCP server no longer passes `NODE_*` environment variables (such as `NODE_AUTH_TOKEN`) to blazon.
- The MCP server keeps at most 64 cached answers.
- `blazon plugin check` and `blazon plugin pin` with no program or path exit 2 with a `missing-argument` error, as JSON under `--json`; `blazon init --json` errors carry a `code`, and a site that cannot be read is `site-unreadable`.
- `blazon plugin` refuses `--name`, `--digest` and `--entry` unless the action is `pin`, and a target for `profile`, instead of ignoring them.
- `blazon build --out-dir 2024` (the kebab spelling) takes the number as a folder name instead of failing with a TypeError.
- `blazon dev` and `blazon preview` listen on this machine only; `--host [address]` opens them to the network. They listened on every interface before.
- The exit status help no longer says every exit 2 did nothing: `blazon init --from` copies the starter first.
- Two pages with one slug (`01-colors.md` and `colors.md`) are a `page-slug-duplicate` error naming both files; the book opened only the first, silently.
- A page or an asset that cannot be read is a `page-unreadable` or `asset-unreadable` error; it used to be written to the console, dropped, and `blazon check` passed (and `--json` output was polluted).
- A page's title is no longer taken from a `# comment` inside a code fence, and a bare `#` no longer reaches across a line break to the next line.
- `approval-stale` no longer fires for a token whose alias does not resolve or loops, and so no longer tells you to record the fingerprint of the broken `{...}` text; one unreadable token file used to bring one for every approved alias into it.
- `token-value-duplicate` compares tokens that sit at the root of a file as siblings; it cut the last letter off their names, so `ab` and `ac` were compared and `ab` and `cd` were not.
- `page-tokens-unplaced` no longer notes a page that places tokens with `cards`, `strokes`, `spots`, `logo-on`, `formats` or `patterns`; the exempt directives now come from the directive table.
- With a token file unreadable, the findings that a directive names a missing color, border, format or pattern are left out as well, not only "no token at".
- `blazon explain` lists what `contrast-pair-invalid`, `token-type-unknown`, `section-missing` and `token-file-invalid` point at as the code does: a group, a token or group, the project.
- A contrast pair measures a translucent foreground blended over its background, as WCAG does; `transparent` or `rgba(0,0,0,.05)` on white used to pass AAA. A translucent background gives `contrast-unknown`, as what is behind it is not known. A failing ratio is floored to two decimals, so 4.496 no longer prints as "4.50:1; AA needs 4.5:1".
- A plugin whose manifest call exits 1 or 2, or prints a manifest blazon cannot load, now counts toward the breaker (three in a row stop it for the run) and, for exit 1 and a bad manifest, starts the dev server's cooldown; before, it was reported every time and never stopped.
- `--plugin ./bin/blazon-acme.x.🔌` is accepted: the plugin's name is what lies between `blazon-` and the final `.🔌`.
- A plugin instance id that is a file blazon writes in `tokensOutDir` (`tokens.json`, `theme.css`, `tokens.<modifier>.<context>.json` and the rest) is refused as `config-invalid`; it would have replaced the file with a folder.
- A plugin's standard error is kept from its end (the last 8 KB), not its start, so the "last lines of standard error" a failed plugin shows are the last lines it wrote, and a secret that crossed byte 8192 is no longer cut before it is scrubbed.
- Scrubbing also removes a secret in lowercase percent-encoding, inside the base64 of a longer string (such as Basic auth, at any of the three alignments) and as a JSON string escape (`\uXXXX`, `\"`, Go's `<`).
- A plugin that runs out of time, or prints too much, is sent SIGTERM and killed 2 seconds later instead of at once, so one that started Chrome can close it.
- The manual no longer says `blazon plugin check --core` checks a plugin written for another host: the manifest is still read against blazon's roles, so a plugin that declares neither `check` nor `build` fails case 1.
- Plugin output is scrubbed of secrets after its control and format characters are removed, not before, so a secret split by a zero-width character or an escape byte no longer reaches a finding, an exit 2 message or the stderr tail; a finding whose code the scrubber would change is refused as a malformed answer.
- MCP truncation keeps the most findings that fit, not a power-of-two fraction of them (120 that fit used to come back as 62), counts the `warnings` it adds in that fit, and keeps `counts` and `passed` when it falls back to cutting the text. The fallback cuts on code points, not inside a surrogate pair.
- A plugin's finding message stays within 1000 characters with its ` (instance X)` suffix counted.
- Every error and warning finding code, and every note but `asset-local-missing`, has a fix line, and a test fails when an error or warning code has none.
- A plugin call that exits 2 counts as a break for the run breaker, as RFC 0002 section 7 now says, so a plugin that always exits 2 is stopped after three calls. The dev server's cooldown still takes exit 2 as a change to wait for, not a break.

- A `plugin-failed` finding gave one fix for every cause, "pin the plugin", which was wrong for a plugin that crashed or for blazon installed under a shared folder such as `/tmp`, where the manual said to run `chmod go-w` on the folder. Each cause now carries its own fix, in `--json`, `brand.json` (a new optional `fix` on a finding) and the "Next" list; for a shared folder it is to install blazon under your own home folder. A plugin that breaks now shows the last lines of its standard error in the message (`exited with 3; stderr: boom: cannot find thing`), at most 5 lines and 500 characters, with secrets taken out; a plugin that answered shows none.
- A program named with `--plugin` could take the id of an instance's `as`, and the two shared an output folder and a breaker, so one emptied the other's files. Ids are now checked across the config and `--plugin` together: the later one is refused with `plugin-failed`, which names both. An id taken from a plugin's name, with no `as`, is now held to the 64 characters an `as` is, and two different `--plugin` programs for one plugin are refused.
- The starter's key shadows read as a glow in the dark theme. `shadow.plate` and `shadow.shim` are now Carbon in `tokens/theme/dark.json` (they were Zinc), the one ink darker than the Graphite page, so a key stands on a shadow and not on a second edge. `shadow.recess` stays Zinc. Its Form and motion and Web pages say so.
- The starter's rules were near-white lines on the dark page. In `tokens/theme/dark.json` `rule.default` is now Zinc (it was Concrete): 5.14:1 on the Graphite page and 5.89:1 on the Carbon canvas, above the 3:1 a part's edge needs. `rule.quiet` is now Steel (it was Zinc), 2.30:1, for hairlines that carry no meaning alone. The focus outline no longer follows the rule: the starter's `shadcn.ring` is `text.primary`, 14.48:1 in dark and Graphite in light as before. Its Color, Layout and Web pages say so.
- The starter's primary key has an edge that shows on its fill in both themes. Its edge was `border.rule`, which the dark theme makes Concrete: 2.15:1 on Signal Orange, below the 3:1 a part's edge needs. Two tokens are new, `rule.onSignal` (Graphite in both themes) and `border.onSignal` (a 2px rule in it), so the starter gains two tokens. `blazon can rule.onSignal interactive.primary --role ui` reports 5.29:1, and the value is the same in dark. The key keeps the Zinc shadow of dark. Its Color, Form and motion and Web pages say so.
- A token file named in a resolver document that is not valid JSON is an `token-file-invalid` finding with its line, as without a resolver, and the other files still load. It was one `resolver-invalid` error that left the brand with no tokens, followed by an error for every directive and theme role. While a token file cannot be read, a page directive's `no token at` and a `token-type-missing` are left out with the other findings that only say a token is missing.
- `logo-contrast-insufficient` runs in every context and judges each surface by the text color the theme pairs with it, so a dark theme's dark page is checked with the dark-surface logo and its light inverse with the light-surface one, and a finding only that context has is tagged with it. The `blazon:logo-usage` figure follows the same rule: with the book's dark mode on a theme whose inverse is light, the light-surface logo stands on the inverse and the dark-surface logo on the page. Both used to put the light-surface logo on the background whatever its color, so a dark theme hid the logo.
- The brand book in the dark mode of a brand's own dark theme: the clear-space and minimum-size figures draw each logo on the surface of its darkness (the light inverse for a logo made for light backgrounds), and links are judged against the page the theme paints, not the inverse. The Graphite logo vanished on the Graphite page, and links were Graphite on Graphite.
- The starter maps the shadcn variables it left out: `destructive` is `text.primary` (the brand has no red) and `chart-1` to `chart-5` are `text.primary`, `text.muted`, `surface.canvas`, `rule.default` and `rule.quiet`, so `theme.shadcn.unsupplied` is empty for it. Its Web page and chapter 19 say so.
- Docs: chapter 19 covers widths written once, hex values outside CSS and the text styles for measure and labels, the checks sample counts match a real starter, and the manual lists the links that leave it.
- `starter-file-unchanged` also covers `fonts/`: a project that keeps the starter's IBM Plex Mono file and its `OFL.txt` gets a note for each, so a fresh `blazon init` project reports 41 notes (it was 39). A project with no `fonts/` folder gets none.
- The starter's wordmark logos (`blazon-graphite`, `blazon-bone`) state their minimum size in the sidecar (`minSize`, height 32px), where the Web page said it was not there. `minSize` was already a sidecar field; `blazon logo` and `brand.json` carry it. The mark alone has none in its sidecar, because the favicon check would warn on a 16px tab icon.
- The `blazon.logo-geometry` construction figure marks the box center with a hollow ring and the center of mass with the filled dot, and its caption names both (`center of mass (dot) -1.1% x, +1.1% y from the box center (ring)`), so a dot that sits off the crossing of the axes no longer reads as a misplaced mark.
- `theme.shadcn.pairs[].declared` and `blazon can` now agree: a pair written on a token that a shadcn token aliases counts for both (the starter's `primary` on `primary-foreground` said `declared: false` while `blazon can` allowed it).
- `blazon init` with `--from` or `--logo` also removes blazon's own mark (`assets/logos/blazon-mark`) when it replaces the starter's logo; it used to stay behind under the brand's name.
- `blazon init --from` no longer claims the colors, fonts and logo were read from the site when some were not: the intro page names what was read and what is still blazon's own starter, and the next steps say to add a logo when none was found. After a site that could not be read it prints no next steps, and says to start again in a new folder, since a folder that already has the starter is kept as it is.
- `blazon build` no longer deletes the brand's own files. An `outDir` that is or holds `tokensDir`, `docsDir`, `assetsDir`, a category's own folder, the resolver, a logo or a font file used to pass `blazon check` and then be emptied by the build. It is now an `output-dirs-overlap` error, and `buildSite` and `emitTokenOutputs` refuse it too, so calling them from code is as safe as the command. The token files a resolver names count as inputs wherever they are, and a path is compared by where it really is, so a symbolic link to an input, or a folder reached through one, is caught. An `outDir` or `tokensOutDir` inside an input folder is refused as well, because the next build would read the output as tokens, pages or assets.
- `blazon tokens` and `blazon build` no longer delete or overwrite a file the brand reads. A token file a resolver names that sat in `tokensOutDir` under a name like `tokens.mode.dark.json` was removed as a stale output of blazon's own; it is now left alone, and a source that has the name of a real output is an error before anything is written. An icon set's `categories` file and a build plugin's folder under `tokensOutDir` count as inputs for the `outDir` check too. What the dev server watches, what the output check protects and what the writers refuse to touch are now one list, `projectInputs` in `src/core/inputs.ts`.
- An icon set's package in `node_modules` is an input for the `outDir` check, and a build whose icon package is gone by the time its icons are copied stops with an error naming the set, where it used to report success and leave the icons out. A resolver source that is a symbolic link is held by the link as well as by its target, so an `outDir` that holds only the link is refused.
- A build plugin named only with `--plugin` can no longer have a file the brand reads deleted with its output folder. The plugin writer checks the folder before it empties it, as the output check does for the plugins in the config, and stops the plugin with a `plugin-failed` finding.
- A resolver context that points a token at another token holding the same value keeps the change: the context's `metadataChanges` carries it with the new `aliasOf`, and the brand book shows it. It was dropped because the CSS value did not change.
- In `blazon dev`, the result of a check that was running when a change replaced it can no longer arrive after the new page data and put the old findings and tokens back. This happened when the change switched the plugins off.
- A finding about a token from a resolver source named a file that does not exist (`tokens/tokens/base.json`) and gave no line. It now names the file as the project has it, with the line, or the resolver document for a source written inside it.
- Every token says which file it is in the same way, from the project root, whichever loader read it. A project with no resolver gave `colors.json` as a token's `sourceFile` in `brand.json` (the docs said `tokens/colors.json`), and a tokens folder that was not directly in the project, such as `brand/tokens`, showed `tokens/` in the path of an `token-file-invalid` finding. A source written inside a resolver document in a subfolder named only the document's file name.
- A context is put back together from the default and its changes in one place, `contextItems` in `src/core/tokens/contexts.ts`, which the token export and the brand book both use. Contexts are combined field by field, so choosing two modifiers that change one token in different ways (a value and a description) shows both, and the theme follows the tokens as shown. The brand book with a context chosen now shows that context's descriptions and deprecations too, and `brand.json` carries them as `metadataChanges` on the context (absent when there are none).
- A resolver context that changes only a token's description, deprecation, type or extension, and not its value, is kept in that context's `tokens.<modifier>.<context>.json`. It used to be dropped, so the file kept the default's text.

### Changed

- The config is plain JSON in `blazon.json`, and nothing else. It was code (`blazon.config.ts`, `.js`, `.mjs`, `brandbook.config.ts`, `brandbook.config.js`), run through Vite; it is now data a person can read and a tool can write, with no comments and no code. A folder that still has one of the old files stops with a `config-invalid` error that names the file and says to move its values into `blazon.json`. `defineConfig` and the `@iksnerd/blazon/config` entry are gone, the starter's config no longer holds commented-out plugins (`blazon init` leaves them out, and the manual says how to add one), and the `blazon.cue-rules` plugin takes its rules text in `options.rules`. RFC 0001 open question 7 is decided.
- Every finding code follows one rule, `<area>-<problem>` in kebab-case with the problem word from a fixed list, and 42 codes are renamed, such as `unresolved-alias` to `alias-unresolved` and `needs-review` to `review-pending`. Codes freeze at 1.0, and there is no alias: a script, approval or filter that names an old code now gets the unknown-code error. The old-to-new table is in the manual's [Checks](docs/manual/03-checks.md#how-codes-are-named) chapter.
- Releases are one command, `npm run release -- <version>`, and CI on the tag builds the package fresh, installs the tarball and runs blazon from it, then attaches it with `SHA256SUMS` and a build provenance attestation; a `publish` job is in `ci.yml` but stays off until `NPM_PUBLISH` is set. `npm pack` now builds first, the package no longer carries a `prepare` script (npm 12 warned every installer about it; contributors run `npm run hooks`), and `scripts/check-pack.mjs` fails a tarball that lacks `dist/`, the starter, a plugin program or the lock.
- The starter's `AGENTS.md`, its web page and `blazon init` no longer link a manual on a website, which does not exist yet. `AGENTS.md` names the `docs/manual/` folder of the blazon source repository and each chapter by title, and `init` no longer prints a `The manual:` line.
- The viewer build writes Geist's OFL license as `assets/geist-OFL.txt` beside the font files, so it is in `dist/ui` and in every built site. `THIRD-PARTY-NOTICES.md` names both starter IBM Plex Mono files, `jszip`, `lightningcss` and `pako`.
- A plugin that exits `2` ("cannot answer") three times in a row in one run is now stopped for the rest of that run, as a break is. In `blazon dev` exit `2` does not start the 30-second cooldown, since its message asks for a change the next save may make.
- The text output names places you can open and commands you can run from where you are. A finding with a file starts with `file:line` (`acme/tokens/colors.json:17  color.base.bone: ...`), as compilers print it, in `check`, `tokens` and `build`. `blazon init acme` and `blazon check acme` give their next steps as `blazon dev acme` and `acme/tokens/colors.json`, and `init --color` says the primary is set instead of asking for it. Every error is `blazon <command>: <what happened>` with the fix on its own line, replacing `[blazon <command> error]`, and `blazon drift` names a CSS file that is not there instead of printing `ENOENT`. `--json` is unchanged, except that `error.message` follows the new wording.
- `blazon dev` treats a burst of file events as one change: it waits 75 ms after the last event, then compiles once and sends one update. A `git checkout` of 24 files sent 24 updates, each from its own compile. A single save is sent 75 ms later than before.
- `blazon check` and `blazon tokens` on a folder that is not there say so without first printing their "Checking…" or "Compiling…" banner.
- An `token-file-invalid` finding has `file`, as the other findings with a position do, and a token file whose top level is not an object is reported under `tokens/<file>`, not the bare file name.
- `blazon drift` and `blazon init --from` say why a fetch failed (the refused connection, the name that does not resolve) after `fetch failed`.
- `--severity` without `--json` is refused (exit 2) instead of ignored: it cuts the list that `--json` prints.
- `blazon init --color <hex>` no longer makes every command print color codes into a pipe. The color library read any `--color` argument as a request for color; blazon now decides from the terminal, `NO_COLOR`, `TERM=dumb`, `--no-color` and `FORCE_COLOR`.
- `blazon check` refuses a dimension or duration that is not one (`"abc"`, `"12"`, `"4pixels"`; a bare `0`, a function such as `calc()` or `var()`, and a keyword such as `auto` still pass), and an `oklch()` or `oklab()` whose lightness is outside 0 to 1 or 0% to 100% (`oklch(60 0.2 250)` is white in CSS; 60% was meant). They passed without a word, so a brand with a wrong value reported as sound.
- A token file that does not parse no longer brings a screenful of errors with it. While any token file is unreadable, the findings that only say a token is missing (`alias-unresolved`, `theme-unresolved`, and the `token-value-invalid` for an alias that could not be followed) are left out; fixing the file brings back whichever are real.
