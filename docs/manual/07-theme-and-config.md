# Theme and configuration

← [Manual index](index.md)

`blazon.json` is optional only in name: every key but `logo` has a default below, and a brand with no `logo` fails `blazon check` with `logo-missing`, so a brand needs at least `{ "logo": "./assets/logo.svg" }`.

```json
{
  "title": "Acme Brand Book",
  "theme": { "accent": "brand.primary", "text": "text.primary", "fontDisplay": "font.family.sans" },
  "logo": { "onLight": "./assets/logos/logo-black.svg", "onDark": "./assets/logos/logo-white.svg" },
  "fonts": [ "https://fonts.googleapis.com/css2?family=Inter:wght@400;600&display=swap" ]
}
```

`blazon.json` is the only config file, and it is plain JSON: data that blazon reads and never runs, with no comments and no trailing commas. A person can read it and a tool can write it. Older blazons read the config as code from `blazon.config.ts`, `blazon.config.js`, `blazon.config.mjs`, `brandbook.config.ts` or `brandbook.config.js`. None of those is read any more: a folder that holds one stops every command with an error that names the file and says to move its values into `blazon.json` and delete it. If `blazon.json` does not parse, the command stops with `Could not load blazon.json: ...` and exits with status 1; blazon does not carry on with defaults (see [When the config is wrong](#when-the-config-is-wrong)).

## Every option

| Key | Default | Does |
|---|---|---|
| `title` | The `package.json` name with its first letter capitalized, then ` Brand Book` (a package named `@iksnerd/blazon` is ignored), else `Blazon Brand Book` | The brand book's title: the heading, and the built page's `<title>` and Open Graph title |
| `description` | `Design tokens and brand guidelines` | A tagline |
| `tokensDir` | `./tokens` | Where the token files are. It must be inside the project folder, as `docsDir`, `assetsDir`, `resolver`, `outDir`, `tokensOutDir` and the `logo` files must: a path or a link that leaves it is the [`config-path-outside`](03-checks.md) error, and nothing is read from it or written to it. `blazon build -o` is the one way to put the site elsewhere. A category's `dir` may name a shared folder only when the person running blazon approves it with `--allow-dir <folder>` or `BLAZON_ALLOW_DIRS`: the config cannot approve a folder, see [An extra folder](06-assets-and-icons.md#an-extra-folder) |
| `docsDir` | `./docs` | Where the pages are |
| `assetsDir` | `./assets` | Where the assets are |
| `outDir` | `./dist/site` | Where `blazon build` writes the site. A folder that is or holds the project, the tokens, the docs or the assets, such as `.` or `docs`, is refused, because blazon empties it first, and so is one inside them, which the next build would read as part of the brand ([`output-dirs-overlap`](03-checks.md)). `blazon build -o` wins over it. It may hold `tokensOutDir`: the site is emptied first, then the tokens are written |
| `tokensOutDir` | `./dist/tokens` | Where the code outputs go. It may sit inside `outDir`, but not be it or hold it, and not sit inside `tokensDir`, `docsDir` or `assetsDir` ([`output-dirs-overlap`](03-checks.md)) |
| `cssPrefix` | `--` | The start of every CSS variable name |
| `cssSelector` | `:root` | The selector the default context's variables sit under |
| `port` | `3000` | The dev server port. `blazon dev -p` wins over it. The config check accepts 0 to 65535; the `-p` flag takes 1 to 65535 |
| `logo` | required | The logo: one path, or `{ onLight, onDark }`. SVG or raster, relative to the project. A brand without one fails `blazon check` with `logo-missing` |
| `theme` | inferred, see below | Theme role to token path |
| `iconSets` | none | Icon packages to preview: [chapter 6](06-assets-and-icons.md#icon-sets) |
| `sections` | all sections | The [sections](05-pages.md#sections) this brand expects a page for, standard or your own: `"sections": ["logo", "color", "voice"]`. `blazon check` notes each one no page holds. Leave a section out when the brand has none, such as `motion` |
| `plugins` | none | The plugins that may run, by name: `[{ "name": "acme.house-style", "options": { "headingFont": "Inter" } }]`. The config holds no path and no command; a plugin is found by its name or [pinned](12-plugins.md) in `blazon.plugins.lock`. `options` is passed to the plugin in every request. `env` is the list of environment variables the plugin may be given, besides `PATH`: it gets one only when its manifest lists the name and this list approves it, and a listed, set, unapproved name stops the plugin with a message that names the variable and `plugins[n].env`. An entry that is a bare string (`"plugins": ["blazon.favicons"]`) is refused; the message gives the shape, lists the plugins blazon ships and offers the near one |
| `customSections` | none | Sections of your own: `[{ "id": "voice", "title": "Voice and tone" }]`. [Adding your own names](#adding-your-own-names) |
| `site` | none | The address of the served web book and its preview picture: `{ "url": "https://brand.acme.example", "image": "logos/share.png" }`. [Link previews](#link-previews-and-the-canonical-address) |
| `siteLinks` | none | Up to five links in the top bar of the web brand book: `[{ "label": "Downloads", "href": "/downloads/" }]`. [Links in the top bar](#links-in-the-top-bar) |
| `vocabulary` | none | Logo lockups and usage roles of your own: `{ "lockups": ["monogram"], "usageRoles": ["chart"] }`. [Adding your own names](#adding-your-own-names) |
| `assets` | none | Settings for asset categories: a label, order, description, an extra folder and rules for each. [Chapter 6](06-assets-and-icons.md#asset-categories) |
| `fonts` | none | What the brand book loads: stylesheet URLs, such as Google Fonts, and font files of the project, `{ "family": "Mulish", "file": "fonts/Mulish.woff2" }` |
| `resolver` | `blazon.resolver.json` when present | The [resolver document](04-contexts.md) |
| `combinations` | none | Lists of resolver modifier names, such as `[["theme", "product"]]`: one extra CSS block for each choice of their non-default contexts, selected by all their attributes ([Combinations](04-contexts.md#combinations)) |
| `contextSelectors` | `:lang({context})` for `locale`, `[data-<modifier>="{context}"]` otherwise | The CSS selector per modifier |
| `mcp` | none | What `blazon build` writes for the brand's MCP server: `{ "bundleDir": "dist/mcp-bundle", "url": "https://brand.acme.example/mcp" }`, both fields optional. `bundleDir` is a folder of the project that receives a copy of the sources the server reads and `blazon-mcp-bundle.json`; it holds private source files, so it is refused when it is, holds or sits inside an input folder or the site folder (`outDir`), because a static host would serve it ([`output-dirs-overlap`](03-checks.md)). `url` is the public address of the server, an https URL ending in `/mcp` (http for localhost); the build writes it to `api/mcp.json` in the site. With neither field a build writes neither. [Chapter 20](20-blazon-for-agents.md#in-one-image-next-to-the-static-site) |
| `emailSignature` | none | What the [`blazon:email-signature`](05-pages.md#directives) form puts in every signature: `{ logoUrl, logoSize: { width, height }, logoAlt, domains?, lines? }`. `logoUrl` is an absolute https URL of a PNG, GIF or JPG, because Gmail and Outlook show no SVG and no embedded image, and because a mail app draws the logo when the email is opened, from an address: a file on your computer does not exist for the reader, so the logo has to be hosted where anyone can fetch it (the book's own `logo` is only what the form's preview shows, so it looks right before that); give a file twice `logoSize` for sharp screens. `domains` limits the addresses the form accepts. `lines` are fixed text under the contact details, such as a company line and a legal notice. Mail apps keep only hex or `rgb()` colors, so the theme's `text` and `muted` should be one of those |

## Theme roles

The brand book looks like the brand it documents. Each theme role takes its value from one of your tokens.

| Role | Is | Token type |
|---|---|---|
| `background` | Page and card background | color |
| `canvas` | A subtler surface, such as the page behind cards | color |
| `text` | Body text | color |
| `muted` | Secondary text | color |
| `border` | Lines and outlines | color |
| `accent` | The brand color, for links and the accent cover | color |
| `accentText` | Text on the accent | color |
| `inverse` | The dark surface, for the inverse cover and dark mode | color |
| `inverseText` | Text on the inverse surface | color |
| `fontDisplay` | The typeface of titles | fontFamily |
| `fontBody` | The typeface of body text | fontFamily |
| `fontMono` | The monospace typeface of code, labels and values in the book and its print version | fontFamily |
| `radius` | The corner radius of the viewer's own cards, inputs and menus | dimension |
| `buttonRadius` | The corner radius of the viewer's buttons and of the tabs of its "On this page" bar. Without it the buttons take `radius` and the tabs stay at 2px | dimension |
| `accentGradient` | A gradient that fills the viewer's accent buttons and the active tab in place of the flat `accent`, with `accentText` on it | gradient |
| `displayWeight` | The font weight of the viewer's page titles and section headings (600 without it) | fontWeight |
| `bodyWeight` | The font weight of the viewer's body text (the normal weight without it) | fontWeight |
| `displayTracking` | The letter spacing of the viewer's large page titles, which have no letter spacing (`0`) without it; a brand can set its own | dimension |
| `labelTracking` | The letter spacing of the viewer's small uppercase labels: the sidebar group names and "Brand book", the breadcrumb section, the page kicker, "On this page" and the table headers of the docs (`0` without it) | dimension |
| `captionSize` | The font size of the viewer's captions and notes (`0.8125rem`, 13px, without it) | dimension |
| `sectionGap` | The vertical padding above and below each section of a page on screen (`2rem` without it) | dimension |
| `motionDuration` | How long the viewer's own transitions take, such as a hover or a color change (150ms without it) | duration |
| `motionEasing` | The curve of those transitions (`cubic-bezier(0.4, 0, 0.2, 1)` without it) | cubicBezier |

A square brand with pill buttons sets `buttonRadius` and leaves `radius` alone, so cards, inputs and menus keep their corner. `radius.pill` is not read for it, because brands also use that name for badges and chips. `accentGradient` runs in the direction its token says (180 degrees, to the bottom, unless the token sets `angle`). The flat `accent` stays under it, so a button without the gradient is drawn as before.

`blazon check` does not compare `accentText` with the gradient's stops, and it does not pair `accentText` with `accent` either. Check the weakest stop yourself: give each stop a color token and run `blazon contrast <accentText token> <stop token>` for every stop; the lowest ratio decides. `blazon contrast` does not measure a gradient token itself.

`displayWeight` and `displayTracking` apply to the titles of the screen book. The print book's cover and chapter titles keep their own weight and have no letter spacing, and its body text takes `bodyWeight`.

`labelTracking`, `captionSize` and `sectionGap` apply to the screen book only. The print book keeps its own label spacing, caption size and section spacing, so its pages do not move.

`motionDuration` and `motionEasing` set the transitions that take Tailwind's default timing: the hover, focus and color changes of buttons, tabs and menus. A transition that names its own duration, such as a dialog opening or a drawer sliding, keeps it. The brand's duration does not alter reduced motion: the book pauses its motion demo, popups fade in place and other transitions finish at once.

A role that points at a token that does not exist is an error (`theme-unresolved`). A role you leave out takes blazon's neutral default: white, black and grey with an indigo-blue accent.

The brand book has a light and a dark mode, switched at the right of the top bar. A reader who has not chosen yet gets the mode their operating system asks for (`prefers-color-scheme`); the choice, once made, is remembered in the browser and wins. Dark mode uses your `inverse` as the background and `inverseText` as the text.

When the resolver has a modifier named `theme` with a `light` and a `dark` context ([chapter 4](04-contexts.md)), the same switch picks that context, so the brand's own dark tokens show whenever the book is dark, and the modifier gets no select of its own. The roles are then already the dark values, so dark mode is painted from `background` and `text` as that context sets them, and not from `inverse`: a dark context that changes the `inverse` token cannot turn the page light.

### When there is no `theme`

With no `theme` entry at all, or an empty one (`{}`), blazon takes each role from the first token with a conventional name and the right type. `blazon check` prints a note saying which (`theme-inferred`), or that nothing matched and the book uses neutral colors (`theme-missing`). Any `theme` entry turns inference off, for every role.

So a token such as `font.tracking.label`, `font.size.caption` or `space.section` in the table below changes nothing while the `theme` block lists any other role. Name the role yourself, for example `"labelTracking": "font.tracking.label"`.

| Role | Looks for, in order |
|---|---|
| `background` | `surface.background`, `surface.base`, `surface.default` |
| `canvas` | `surface.subtle`, `surface.canvas`, `surface.muted` |
| `text` | `text.primary`, `text.default`, `text.base` |
| `muted` | `text.muted`, `text.secondary`, `text.subtle` |
| `border` | `border.default`, `border.base`, `border.subtle` |
| `accent` | `interactive.primary`, `brand.primary`, `color.primary`, `color.accent` |
| `accentText` | `text.inverse`, `text.onAccent`, `text.onPrimary` |
| `inverse` | `surface.inverse`, `color.inverse` |
| `inverseText` | `text.inverse`, `text.onInverse` |
| `fontDisplay` | `font.family.display`, `font.family.heading`, `font.family.sans` |
| `fontBody` | `font.family.body`, `font.family.sans`, `font.family.base` |
| `fontMono` | `font.family.mono`, `font.family.monospace`, `font.family.code` |
| `radius` | `radius.default`, `radius.base`, `radius.md` |
| `buttonRadius` | `radius.button` |
| `accentGradient` | `gradient.cta`, `gradient.button`, `gradient.accent` |
| `displayWeight` | `font.weight.display`, `font.weight.heading` |
| `bodyWeight` | `font.weight.body`, `font.weight.text` |
| `displayTracking` | `font.tracking.display`, `font.tracking.heading`, `letterSpacing.display` |
| `labelTracking` | `font.tracking.label`, `letterSpacing.label` |
| `captionSize` | `font.size.caption`, `fontSize.caption` |
| `sectionGap` | `space.section`, `spacing.section` |
| `motionDuration` | `motion.duration.move`, `motion.duration.base` |
| `motionEasing` | `motion.easing.standard` |

Set `theme` yourself when your names differ, or when you want to choose, for example, which neutral is the page background.

## Logo and fonts

`logo` is one file, or a file per background: `onLight` for light backgrounds and `onDark` for dark ones. The brand book picks the variant by whether the background is dark. It judges that from your theme: text paired with the background that is light means a dark background, and so does a background that white reads well on. This applies to the accent and inverse covers and to the page in dark mode. The logo in the top bar and on a canvas cover follows the `background` role as the chosen contexts resolve it: it picks `onDark` when that background is dark by the rule above (`blazon check` holds the logo to the same choice in every context), so a context of another modifier that darkens a light theme's background gets the dark-background logo.

**With only `onLight`, a dark background shows no logo.** Give `onDark` too when the brand has a dark or colored cover or a dark mode.

`fonts` lists what the brand book loads, in two forms that mix in one list:

```json
{
  "fonts": [
    "https://fonts.googleapis.com/css2?family=Inter:wght@400;600&display=swap",
    { "family": "Mulish", "file": "fonts/Mulish.woff2", "weight": "200 1000" }
  ]
}
```

A string is a stylesheet URL, such as the Google Fonts link for the families your tokens name. The brand book loads it for every visitor, from the URL you give; the built page links it in its HTML (with a preconnect for a Google Fonts address), so the first paint already has the font and a visitor with scripts off gets it too. An object is a font file in the project (`.woff2`, `.woff`, `.ttf` or `.otf`, with a path from the project root, and the file must be inside the project folder, links included): blazon reads it and embeds it as an `@font-face` of that `family`, with the `weight` (a number from 1 to 1000, `normal`, `bold`, or a range such as `'200 1000'` for a variable font) and `style` you give, so the book, its print version and `blazon build` need no stylesheet made by hand and no server for the file. The font is part of the book's page, so list only files whose license lets you publish them. A file that is missing, or is not one of those formats, is a `font-file-invalid` error. A font blazon does not embed, and a stylesheet at a URL of your own, are what you host and list as a URL. A site that serves the file itself gets its `@font-face` from `blazon fonts --css` ([chapter 8](08-using-the-outputs.md), [chapter 19](19-building-a-website.md#fonts)) instead of writing it.

A tool that needs a file `fonts` does not list, such as a TTF for `next/og` (Satori) when the book embeds the woff2, can keep that file in the brand's `fonts/` folder. Blazon ignores a file there that no entry names: it is not embedded, not checked, not printed by `blazon fonts` and not copied by a build. Its license is yours to check, as it is for a listed file.

Loading is checked. When `fonts` lists anything and a token names a family first that no entry loads, `blazon check` warns `font-family-missing`: the book falls back to the next font of the stack, and so does a PDF made from it. List the font, or set `webFont` on the token if it cannot be loaded. The check knows the families of a font file and of a Google Fonts URL, not of a stylesheet at another URL, and stays quiet while one is listed.

Where a typeface comes from and under what license is not in `fonts`, which says what to load, but on the typeface token, as `font`: `"$extensions": { "dev.blazon": { "font": { "source": "Kinto Type Foundry", "license": "OFL-1.1", "licenseUrl": "https://openfontlicense.org/" } } }` (see [Extensions](02-tokens.md)). A license file in the same folder as a listed font file is read for you: the first of `OFL.txt`, `LICENSE`, `LICENCE` or `COPYING` (any case, `.txt` or `.md` allowed, and a `LICENCE` name may go on, as in `LICENCE-Plex.md`), in that folder only and never in a parent. Its text goes into `brand.json` as `theme.fontLicenses`, which is how a plugin that is never given the project folder, such as `blazon.press-kit`, can print it. The file must be inside the project, at most 64 KiB and UTF-8 text; otherwise `blazon check` warns `font-license-invalid` and the file is not read. A `license` on the token still wins. Listing a font file in `fonts` is also what lets `blazon.press-kit` set its PDF in that font, and the file then goes into the PDF as the page's font. It is your statement that the license allows embedding: blazon does not read `license` to decide, so list only files you may embed.

One license file is read for each font folder: the first by the name order above, and a second file in the same folder is ignored, with a `font-license-duplicate` warning that names the folder and the files and says which one is used. Every family whose font file sits in that folder is given that one file. When two families have different licenses, give each its own subfolder with its own license file (`fonts/acme-sans/OFL.txt`, `fonts/acme-serif/LICENSE`): one license file per family folder is what clears the warning. The starter keeps one family, IBM Plex Mono, flat in `fonts/` with its `OFL.txt`, which is the case this fits.

## Adding your own names

Three lists of names are checked, so a misspelling is an error and not a silent miss: the sections a page may hold, the logo lockups a sidecar may state, and the usage roles a token may allow or deny. Each has a standard list that is always valid, and you add your own next to it. These are plain lists in `blazon.json`.

```json
{
  "customSections": [ { "id": "voice", "title": "Voice and tone" } ],
  "vocabulary": { "lockups": [ "monogram" ], "usageRoles": [ "chart" ] }
}
```

| You add | Where it is then valid |
|---|---|
| a section, `{ id, title }` | `section: voice` in a page's front matter, and in the `sections` list |
| a lockup | `"lockup": "monogram"` in a logo's [sidecar](06-assets-and-icons.md#sidecars). `blazon:logo-lockups` shows a group for it |
| a usage role | `role` and `usage.allow` / `usage.deny` in a token's [`dev.blazon` extension](02-tokens.md#the-devblazon-extension) |

A name is lowercase letters, digits and hyphens, and starts with a letter. A name may not repeat a standard one or another you added: that is a `config-invalid` error on the name, and the name is left out while the rest are kept. You can add names but not remove standard ones. A brand with no motion section narrows what `blazon check` expects with `sections` instead.

The logo corners, the pattern kinds, the theme roles and the token tiers stay fixed, because blazon draws or reads each one. `brand.json` lists your additions under `vocabulary` and `sections`, so a tool that reads it learns your custom section titles without blazon ([chapter 11](11-brand-json.md)).

## Link previews and the canonical address

A link pasted into chat or email shows a preview card only when the page's head carries an absolute address and a picture. `site` sets both:

```json
{
  "site": { "url": "https://brand.acme.example", "image": "logos/share.png" }
}
```

- `url` is an https origin with no path. The web book then writes `link rel="canonical"`, `og:url` and `twitter:card` into its head.
- `image` is an image in `assetsDir`, as the book serves it (`logos/share.png` is `/brand-assets/logos/share.png`). With it the head also carries `og:image` and `twitter:image`, and the card is the large one.
- A book with no `site.url` gets none of these tags, because a scraper cannot use a relative address. `image` without `url` is `config-invalid`, and so is an `image` that is not an image of `assetsDir`.
- The print book, the deck and `brand.json` leave `site` out.

## Links in the top bar

`siteLinks` adds links to the top bar of the web brand book, for a page that lives outside the book: a downloads page, the company site. They are button-sized links at the start of the top bar's right side, before search, from 1280 px wide up when there are three links or fewer; [`viewer.linkStyle`](#how-the-web-book-behaves) can make them plain text. Hovering or focusing one shows where it goes. Below that width the bar has no room for them beside the breadcrumb, the search box and the context tabs, so they are listed at the foot of the sidebar: in the sheet that the sidebar toggle opens, or in the sidebar beside the page.

```json
{
  "siteLinks": [
    { "label": "Downloads", "href": "/downloads/", "icon": "download" },
    { "label": "Acme", "href": "https://acme.example" }
  ]
}
```

- `label` is text of 1 to 24 characters. It is one plain string: it is not translated per locale.
- `href` is an absolute `https://` URL, or a path from the site root that starts with exactly one `/`. A link that is an `https` URL opens in a new tab and shows a small arrow; a path opens in the same tab. `http:`, `javascript:`, `data:`, `mailto:`, `//host` and a relative path such as `docs/x` are refused.
- `icon` is optional: one of `download`, `book`, `code`, `mail` or `help`, drawn before the label (and in the sidebar's list of the links). Any other name is refused.
- A link has no other key. At most five links, and an `href` may appear once.
- A bad entry is `config-invalid` on `siteLinks[n]`, and is left out while the valid ones stay, as with `customSections`.
- Blazon does not check that a path is a page it builds: the key is for pages that something else writes after the build. A path is from the site root, so a book served under a subpath, such as `/brand/`, must write the full path (`/brand/downloads/`).
- The links appear in the web brand book only. The print book, the deck and `brand.json` do not carry them.

## When the config is wrong

Blazon checks `blazon.json` before it uses it. Every command stops, and exits with status 1, when the config has:

- **A key blazon does not know.** The message names the key blazon is closest to: `asset: unknown key "asset"; known: title, description, ... (did you mean "assets"?)`.
- **A value of the wrong type.** For example `"port": "3000"` (it must be a number from 0 to 65535), or a `logo` with no `onLight`.
- **A file that is not JSON.** A syntax error, a comment, a trailing comma, or a value that is not an object: `Could not load blazon.json: ...`.
- **An old config file.** `blazon.config.ts`, `.js` or `.mjs`, or `brandbook.config.ts` or `.js`, is `config-invalid` on that file, even beside a `blazon.json`: `blazon.config.ts is not read any more: blazon reads plain JSON from blazon.json. Move its values into blazon.json and delete blazon.config.ts`.

The message lists every mistake at once. Blazon does not carry on with defaults: a brand book built that way would have the wrong title and no theme or logo and look fine. While `blazon dev` runs, a config that is wrong half-way through an edit is reported in the terminal and the last good config stays in use.

## How the web book behaves

`viewer` is an object of eight small options for the web brand book. Every one is optional, and the default is how the book behaved before the option existed, so a brand that does not set `viewer` sees no change. None of them reaches the print book, which never moves and always lists every token.

```json
{
  "viewer": {
    "sidebar": "rail",
    "tokensPageSize": 50,
    "searchNavigate": "live",
    "colorDots": false,
    "motion": "gentle",
    "breadcrumb": false,
    "linkStyle": "text",
    "searchPlaceholder": "Search the brand",
    "technicalMarks": true,
    "overview": true,
    "hiddenPickers": []
  }
}
```

| Key | Values | Default | What it does |
|---|---|---|---|
| `sidebar` | `"open"`, `"rail"`, `false` | `"open"` | Where a first visit starts. `"open"` is the full sidebar from 1024 px wide up. `"rail"` starts as the narrow rail of icons, one per group. The reader's own choice, saved in the browser, wins over both from then on. `false` pins the sidebar open on a wide screen: the toggle in the top bar, the rail's edge and Ctrl or Cmd with B do nothing there. Below 1024 px it is still a drawer, with its button, so a phone can open it |
| `tokensPageSize` | a whole number, 0 or more | `25` | Rows to a page in the All tokens table and in the token results of a search. `0` shows every row with no pager |
| `searchNavigate` | `"enter"`, `"live"` | `"enter"` | With `"enter"`, the search box offers suggestions as you type and the results page opens on Enter or on the "See all results" item. With `"live"`, the results page also follows the text as it is typed |
| `colorDots` | `true`, `false` | `true` | The small dot in a color token's own color beside its path in prose, code spans and table cells. `false` leaves the dot out and keeps the link and its tooltip |
| `motion` | `"full"`, `"gentle"`, `"off"` | `"full"` | `"full"` is every animation. `"gentle"` is what a reader's operating-system setting "reduce motion" gives today: fades only, with no movement. `"off"` has no entrance, page change, sidebar glide, light and dark reveal or swatch hover animation, and no fade either. A reader who has asked their system for reduced motion still gets the reduced version under `"full"` |
| `breadcrumb` | `true`, `false` | `true` | The section and page name after the logo in the top bar, from 768 px wide up. `false` leaves it out and the bar keeps the search box and the controls at the right |
| `linkStyle` | `"button"`, `"text"` | `"button"` | How a [`siteLinks`](#links-in-the-top-bar) entry looks in the top bar. `"button"` is an outlined, button-sized control, with the link's icon when it has one. `"text"` is the plain ghost link, without a border |
| `searchPlaceholder` | text of 1 to 40 characters | `"Search tokens and pages"` | The words in the search box while it is empty |
| `technicalMarks` | `true`, `false` | `false` | The drafting-table details of the starter's look: ruler ticks along the foot of a page's opener, `03 / 07` counters, numbers on sections and sidebar groups, and uppercase monospace labels. Screen only. `blazon init` sets it in the starter; delete it for a plain book |
| `overview` | `true`, `false` | `true` | Whether the book opens on [the overview](#the-overview). `false` removes it, and the book opens on its first page. Screen only |
| `hiddenPickers` | list of resolver modifier names | `[]` | Modifiers the book draws no picker for, in the top bar or in the menu on a phone. The reader always sees their [default context](04-contexts.md); the contexts are still compiled, checked and written to the CSS. A page or asset scoped to another context of a hidden modifier cannot be reached in the web book. A name the resolver does not have is `config-invalid` |

### The overview

The book opens on `#overview`, one screen that shows the brand at a glance: the logo on a brand surface, the name and description, the colors sized by `proportion` (or by the theme's roles when none is stated), the typefaces, icons, voice, motion and the files to download. Each tile opens its page. A tile is left out when the brand has nothing to put in it, so a brand with only colors has a short sheet and no placeholders. The logo is never set on a surface `logo.deny` forbids. It follows the context you choose, and it enters once on the brand's `motionEasing`, not at all under reduced motion or `"motion": "off"`.

The page holding the `logo` section, and the logos asset page, open with a large view of the logo: choose a surface, show the clear space the sidecar states, copy the SVG or download the file. Surfaces the logo is forbidden on or would not be seen on are not offered.

- There is no `"closed"` value for `sidebar`: the sidebar is open or the icon rail, never hidden, so `"rail"` is how a brand starts it closed.
- A wrong value is `config-invalid` on `viewer.<key>`, is left out, and the option keeps its default. The message lists the values that are known. An unknown key inside `viewer` is also `config-invalid`, and lists the nine that exist.
- `blazon dev` applies a change to `viewer` when the file is saved. A reader's saved sidebar choice stays in their browser; to see a new `sidebar` start for yourself, clear the `blazon:sidebar-open` item for the site.
