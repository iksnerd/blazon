# blazon.logo-kit

Draws the files a brand's logo rules describe: a lockup of the logo beside each partner's, a lockup for each initiative, and a sheet that shows the logo's clear space. The rules come from the `partnership`, `initiative` and `clearSpace` entries in the logo sidecars, so a logo with none of them gets nothing drawn. It fills the `build` role.

It needs Node for SVG and Chrome for PNG (`BLAZON_CHROME` names one, else the Google Chrome installed on the computer). With `formats: ["svg"]` no browser is needed.

## Install and first run

Install blazon in the project, not globally: `npm install --save-dev @iksnerd/blazon`. Run it as `npx blazon <command>`. Without a local install, `npx blazon` fetches an unrelated package of that name.

1. Add the plugin to `plugins` in `blazon.json` (the snippet below). Put the rules in the logo sidecars first: the plugin draws only what they state.
2. Run `npx blazon doctor`. It reports whether Chrome (only needed for PNG) is found, with a fix line for each thing that is missing.
3. Run `npx blazon build`. The files are written to `<tokensOutDir>/blazon.logo-kit/` (`dist/tokens/blazon.logo-kit/` by default), and the build prints a line naming them.

```json
{
  "plugins": [ { "name": "blazon.logo-kit", "env": ["BLAZON_CHROME", "HOME", "TMPDIR"] } ]
}
```

The manifest lists `BLAZON_CHROME`, `HOME` and `TMPDIR`, so the entry in `blazon.json` approves them in its `env`: `["BLAZON_CHROME", "HOME", "TMPDIR"]`.

## What it writes

To `<tokensOutDir>/blazon.logo-kit/`, each as an SVG and a PNG:

| File | For |
|---|---|
| `partnership-<logo>--<partner>` | Each logo that states a `partnership`, beside each partner: the logo, a divider and the partner on one baseline. There is no background, so it goes on any surface |
| `initiative-<logo>--<mark>` | Each logo that states an `initiative`: the logo and the program's mark, beside it or under it as the rule says |
| `clear-space-<logo>` | Each logo that states a `clearSpace`: the logo inside a hatched, dashed band the width of its clear space |

The names are the asset ids with anything but letters, digits, dots, hyphens and underscores turned into hyphens. Each SVG stands alone, with its logos embedded. The layout is the one the brand book's own figures draw.

## Options

| Option | Default | Does |
|---|---|---|
| `logos` | every asset in `logos/` | The logos to draw, as asset ids |
| `partners` | every asset in `partners/` | The partners to draw beside them, as asset ids |
| `formats` | `["svg", "png"]` | `svg`, `png` or both |
| `scale` | `1` | `2` also writes `<name>@2x.png` |

A PNG is never drawn wider or taller than 4096 px. If nothing states a rule you get a `nothing-to-draw` warning, which is the usual first-run surprise: add a `partnership`, `initiative` or `clearSpace` to a logo's sidecar (see the [assets chapter](../../docs/manual/06-assets-and-icons.md#sidecars)). The findings and the limits are in the [manual](../../docs/manual/14-shipped-plugins.md#blazonlogo-kit).

## Development (a blazon source checkout only)

This section is for people changing blazon. An installed package has no `src/` folder, so none of it applies there.

The source is `src/shipped/logo-kit/`, and `npm run build:plugins` bundles it, with the blazon code it uses, into `bin/blazon-blazon.logo-kit.🔌`, the one file that holds the plugin's code and that `plugins/shipped.lock` pins. The program loads `playwright-core` from `node_modules` when it runs; that is outside the pin. The layout of a lockup is `src/core/logo/lockup.ts`, the one the brand book uses.
