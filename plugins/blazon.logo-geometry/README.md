# blazon.logo-geometry

Measures a brand's logos and draws the construction figure that brand guidelines show. For each logo it scores how closely the logo matches itself mirrored left to right (`mirror-x`), top to bottom (`mirror-y`) and turned 180° (`rot180`) and 90° (`rot90`), finds where its weight sits, and for an SVG reports the grid its points lie on. It can require the axes a brand promises, so a logo that loses one fails the build. It fills the `build` role.

It needs Node for an SVG. A PNG or WebP also needs Chrome (`BLAZON_CHROME` names one, else the Google Chrome installed on the computer). With no Chrome the SVGs are still measured, and each raster gets a `raster-skipped` warning.

## Install and first run

Install blazon in the project, not globally: `npm install --save-dev @iksnerd/blazon`. Run it as `npx blazon <command>`. Without a local install, `npx blazon` fetches an unrelated package of that name.

1. Add the plugin to `plugins` in `blazon.json` (the snippet below).
2. Run `npx blazon doctor`. It reports whether Chrome (only needed for PNG and WebP logos) is found, with a fix line for each thing that is missing.
3. Run `npx blazon build`. The files are written to `<tokensOutDir>/blazon.logo-geometry/` (`dist/tokens/blazon.logo-geometry/` by default), and the build prints a line naming them.

```json
{
  "plugins": [
    { "name": "blazon.logo-geometry", "env": ["BLAZON_CHROME", "HOME", "TMPDIR"], "options": { "require": ["mirror-x"], "grid": 4 } }
  ]
}
```

With no options it measures every SVG, PNG and WebP asset in `logos/` and requires nothing. The manifest lists `BLAZON_CHROME`, `HOME` and `TMPDIR`, so the entry in `blazon.json` approves them in its `env`: `["BLAZON_CHROME", "HOME", "TMPDIR"]`.

## What it writes

To `<tokensOutDir>/blazon.logo-geometry/`:

| File | Holds |
|---|---|
| `geometry.json` | The measurements of every logo that could be measured, by asset id, with its keys in sorted order so the same brand writes the same bytes |
| `<name>-construction.svg` | For each SVG logo: the logo with its box, its axes, its grid and the numbers drawn over it. The filled dot is the measured centre of mass, and its distance from the ring at the centre of the box is the `balance` |

## Options

| Option | Default | Does |
|---|---|---|
| `logos` | every SVG, PNG and WebP asset in `logos/` | The logos to measure, as asset ids, or `{ id, crop?, grid?, require?, tolerance? }` to set one apart |
| `require` | none | Axes every logo must hold. A logo that lacks one is an `axis-not-held` error and fails the build |
| `tolerance` | `0.97` | The silhouette score, above 0 and at most 1, that counts as holding an axis |
| `grid` | none | The grid the logos are drawn on. The points off it are listed |
| `crop` | the whole file | `[x, y, width, height]` to cut a mark out of a lockup. Per logo only |
| `accent` | the theme's accent | The colour of the figure's lines |
| `figures`, `report` | `true` | `false` writes no figure, or no `geometry.json` |

A wrong option is a finding, not a crash. The other findings (`file-missing`, `not-measured`, `off-grid`, `reading-limited`), what the plugin cannot read (live text, `<use>`, `<image>`, stroke-only logos) and every field of `geometry.json` are in the [manual](../../docs/manual/14-shipped-plugins.md#blazonlogo-geometry).

## Development (a blazon source checkout only)

This section is for people changing blazon. An installed package has no `src/` folder, so none of it applies there.

The source is `src/shipped/logo-geometry/`, and `npm run build:plugins` bundles it, with the blazon code it uses, into `bin/blazon-blazon.logo-geometry.🔌`, the one file that holds the plugin's code and that `plugins/shipped.lock` pins. The program loads `playwright-core` from `node_modules` when it runs; that is outside the pin.
