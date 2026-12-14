# blazon.tailwind

The plugin blazon ships to write a brand's tokens as a Tailwind v4 theme. It fills the `build` role and needs only Node: no browser. It reads `brand.json` through the plugin protocol and nothing else, and it reads no site, so `blazon tokens` runs it as well as `blazon build`. Blazon's core knows no CSS framework by name.

## Install and first run

Install blazon in the project, not globally: `npm install --save-dev @iksnerd/blazon`. Run it as `npx blazon <command>`. Without a local install, `npx blazon` fetches an unrelated package of that name.

1. Add the plugin to `plugins` in `blazon.json`.
2. Run `npx blazon doctor`. It has no check for this plugin, because the plugin needs only Node.
3. Run `npx blazon build`. The files are written to `<tokensOutDir>/blazon.tailwind/` (`dist/tokens/blazon.tailwind/` by default), and the build prints a line naming them.

```json
{ "plugins": [ { "name": "blazon.tailwind" } ] }
```

## What it writes

To `<tokensOutDir>/blazon.tailwind/` (`dist/tokens/blazon.tailwind/`):

| File | Holds |
|---|---|
| `tailwind.css` | An `@theme` block with a variable for each token that fills a Tailwind namespace: colors, font families, font sizes, font weights, radii, spacing, shadows, easings and the default transition duration |
| `tailwind-reset.css` | An `@theme` block that sets `initial` on each namespace the brand fills, so only the brand's values remain |

A brand with no token in any namespace gets neither file. The plugin takes no option.

## Findings

| Code | Severity | When |
|---|---|---|
| `blazon.tailwind/variable-duplicate` | error | Two tokens with different values write one Tailwind variable (`color.brand` and `colors.brand` are both `--color-brand`); `tailwind.css` keeps the first |
| `blazon.tailwind/option-invalid` | error | The entry gives an option, or `options` is not an object |

## Development (a blazon source checkout only)

This section is for people changing blazon. An installed package has no `src/` folder, so none of it applies there.

The source is `src/shipped/tailwind/`, and `npm run build:plugins` bundles it, with the blazon code it uses, into `bin/blazon-blazon.tailwind.🔌`, the one file that holds the plugin's code and that `plugins/shipped.lock` pins. It loads nothing from `node_modules`. The manual's plugins chapter says what to put in the config, and chapter 8 how to use the files.
