# blazon.devtools

The plugin blazon ships to write the files a developer tool's brand needs, from the brand's tokens and logo: terminal color themes for Ghostty, iTerm2, Windows Terminal and VS Code, a color palette for a command-line program as JSON, TypeScript and Go, a README banner for light and dark mode, and README badges. It fills the `build` role and needs only Node: no browser and no network. It reads the logo files of the built site for the banner, so `blazon build` runs it and `blazon tokens` skips it with an info finding.

## Install and first run

Install blazon in the project, not globally: `npm install --save-dev @iksnerd/blazon`. Run it as `npx blazon <command>`. Without a local install, `npx blazon` fetches an unrelated package of that name.

1. Add the plugin to `plugins` in `blazon.json` (the snippet under Options). The terminal themes and the palette need `ansi`, the banner needs `banner` and the badges need `badges`; a group with no option is skipped with an info finding.
2. Run `npx blazon doctor`. This plugin needs no Chrome and no tool outside Node, so doctor has nothing to check for it beyond what it checks for every plugin: your Node version, `blazon.json`, the folder blazon is installed in and `blazon.lock`.
3. Run `npx blazon build`. The files are written to `<tokensOutDir>/blazon.devtools/` (`dist/tokens/blazon.devtools/` by default). `npx blazon tokens` makes no site, so it skips this plugin with an info finding.

The manifest lists no environment variable, so the entry needs no `env`.

## What it writes

Everything goes into `<tokensOutDir>/blazon.devtools/`.

| File | Holds |
|---|---|
| `terminal/ghostty/<name>-light`, `<name>-dark` | Ghostty themes |
| `terminal/iterm2/<name>-light.itermcolors`, `<name>-dark.itermcolors` | iTerm2 color presets |
| `terminal/windows-terminal.json` | A light and a dark scheme for Windows Terminal |
| `terminal/vscode-light.json`, `terminal/vscode-dark.json` | `workbench.colorCustomizations` for the VS Code terminal |
| `cli/palette.json`, `cli/palette.ts`, `cli/palette.go` | The same slots and colors, light and dark, for a program to import |
| `banner/banner-light.svg`, `banner/banner-dark.svg` | The logo and a tagline, one for each color scheme |
| `banner/README-snippet.md` | A `<picture>` that picks the banner by the reader's color scheme |
| `badges/<id>.svg` | One badge for each entry of `badges`, in the flat look of shields.io |
| `README.txt` | What each folder holds and where it goes |

A brand with no dark context gets the light variant only.

## Options

| Option | Default | Does |
|---|---|---|
| `outputs` | `["terminal", "cli", "banner", "badges"]` | Which groups of files to write |
| `name` | the brand's title as a file name | The name of the terminal theme files |
| `dark` | the context named `dark` | The context that is the dark appearance |
| `ansi` | none | The color token for each terminal slot. Needed by `terminal` and `cli` |
| `minContrast` | `4.5` | The least contrast, from 1 to 21, the text slots must have on `background` |
| `banner` | none | `{ "tagline", "width", "height" }`; 1280 x 320 by default |
| `badges` | none | 1 to 20 badges, each `{ "id", "label", "message", "color" }` |

```json
{
  "plugins": [
    {
      "name": "blazon.devtools",
      "options": {
        "outputs": ["terminal", "badges"],
        "ansi": {
          "background": "surface.background", "foreground": "text.primary",
          "black": "color.neutral.950", "red": "status.destructive", "green": "status.success", "yellow": "status.warning",
          "blue": "interactive.primary", "magenta": "syntax.function", "cyan": "status.info", "white": "color.neutral.100"
        },
        "badges": [{ "id": "license", "label": "license", "message": "MIT" }]
      }
    }
  ]
}
```

## What it does not do

It does not choose a brand's terminal colors. Without `ansi` the terminal themes and the palette are not written, and an info finding says so. It checks the contrast of the slots and of the badges and warns, but changes no color. It loads no font: a badge's width comes from a fixed table of character widths, so the same brand gives the same bytes on every computer.

The slots, the contrast rules, how to use each file and the findings are in the [manual](../../docs/manual/14-shipped-plugins.md#blazondevtools).

## Development (a blazon source checkout only)

This section is for people changing blazon. An installed package has no `src/` folder, so none of it applies there.

The source is `src/shipped/devtools/`, and `npm run build:plugins` (which `npm run build` runs) bundles it, with the blazon code it uses, into `bin/blazon-blazon.devtools.🔌`, the one file that holds the plugin's code and that `plugins/shipped.lock` pins.
