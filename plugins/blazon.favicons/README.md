# blazon.favicons

The plugin blazon ships to draw a brand's favicon and app-icon set from its symbol, with three views of the set for the brand book, and to judge the symbol as an icon. It fills the `check` and `build` roles. Drawing needs Node and a Chrome (`BLAZON_CHROME`, or the Google Chrome installed on the computer); the check needs neither.

List it before `blazon.print-book`, so the printed book has a Favicons chapter.

## Install and first run

Install blazon in the project, not globally: `npm install --save-dev @iksnerd/blazon`. Run it as `npx blazon <command>`. Without a local install, `npx blazon` fetches an unrelated package of that name.

1. Add the plugin to `plugins` in `blazon.json` (the snippet below). The brand needs a symbol: the one SVG asset whose sidecar says `"lockup": "mark"`, or the asset the `symbol` option names.
2. Run `npx blazon doctor`. It reports whether Chrome is found, with a fix line if it is not. Doctor asks for Chrome whenever this plugin is listed, although only the build draws.
3. Run `npx blazon build`. The files are written to `<tokensOutDir>/blazon.favicons/` (`dist/tokens/blazon.favicons/` by default), and the build prints a line naming them. `npx blazon check` runs the symbol checks without a browser.

```json
{
  "plugins": [ { "name": "blazon.favicons", "env": ["BLAZON_CHROME", "HOME", "TMPDIR"] } ]
}
```

The manifest lists `BLAZON_CHROME`, `HOME` and `TMPDIR`, so the entry in `blazon.json` approves them in its `env`: `["BLAZON_CHROME", "HOME", "TMPDIR"]`.

## Variables

| Variable | Says | Secret |
|---|---|---|
| `BLAZON_CHROME` | The path to a Chrome or Chromium program. Without it the plugin uses the Google Chrome installed on the computer. It never downloads a browser | no |
| `HOME`, `TMPDIR` | Listed in the manifest, for the browser the plugin starts | no |

## What it writes

To `<tokensOutDir>/blazon.favicons/`:

| File | Is |
|---|---|
| `favicon.svg`, `favicon.ico`, `favicon-16.png`, `favicon-32.png` | The symbol as a favicon, transparent |
| `apple-touch-icon.png`, `icon-192.png`, `icon-512.png` | The app icon: the ground with the symbol on it |
| `app-icon-1024.png` | The master, 1024 x 1024, with no alpha channel |
| `head.html`, `site.webmanifest` | Tags to paste into `<head>`, and the web manifest |
| `android-adaptive-foreground.png`, `android-adaptive-background.png` | The Android adaptive layers, 432 x 432 |
| `favicon-tabs.png`, `app-icon-masks.png`, `app-icon-sizes.png` | Three views for the brand book and deck |
| `favicons.json` | What a Favicons page shows, in one file |

It also copies `favicons.json` and the three views into `favicons/` in the site folder (`dist/site/favicons/`), which gives the web book its Favicons page. This is the one place a plugin writes outside its own folder.

## Options

| Option | Default | Does |
|---|---|---|
| `symbol` | the one `mark` SVG | The asset id of the symbol |
| `ground` | the theme's `accent` | The app icon's ground: a color token or a CSS color, solid |
| `ink` | `#FFFFFF` | The symbol's color in the app icons |
| `favicon` | `ground` | The symbol's color in the favicon |
| `share` | `{ app: 0.52, favicon: 0.88 }` | How much of the height the symbol fills |
| `tabs` | `{ light: '#FFFFFF', dark: '#202124' }` | The tab colors the favicon is judged on |
| `themeColor` | `ground` | The `theme-color` of the head snippet |
| `name` | the brand's title | The name in `site.webmanifest` |
| `base` | `/` | The path the files are served under in the snippet and the manifest |
| `supplied` | none | An asset category that holds the project's own files, copied in place of drawn ones |

## What it checks

The plugin warns and never fails the check or the build on its own, apart from `blazon.favicons/option-invalid` for a wrong option. It warns when the symbol is drawn under its sidecar `minSize` in a 16 px favicon (`min-size`), when contrast is under 3:1 (`contrast`), and, from the build only, when the symbol reaches outside a maskable or Android adaptive safe zone (`maskable-safe-zone`, `adaptive-safe-zone`) or is not drawn (`symbol-not-drawn`). The full table of findings, the symbol rules and supplied files are in the [manual](../../docs/manual/14-shipped-plugins.md#blazonfavicons).

## Development (a blazon source checkout only)

This section is for people changing blazon. An installed package has no `src/` folder, so none of it applies there.

The source is `src/shipped/favicons/`, and `npm run build:plugins` bundles it, with the blazon code it uses, into `bin/blazon-blazon.favicons.🔌`, the one file that holds the plugin's code and that `plugins/shipped.lock` pins. The program loads `playwright-core` from `node_modules` when it runs; that is outside the pin.
