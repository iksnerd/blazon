# blazon.social-cards

Draws marketing images (PNG) from a brand's tokens, logo and a background picture, and checks the text and the logo on each: the headline must fit the safe area and reach 4.5:1 contrast, and the logo must reach 3:1. One card is drawn for each entry you list. It fills the `build` role.

It needs Node and Chrome (`BLAZON_CHROME` names one, else the Google Chrome installed on the computer). It never downloads a browser.

## Install and first run

Install blazon in the project, not globally: `npm install --save-dev @iksnerd/blazon`. Run it as `npx blazon <command>`. Without a local install, `npx blazon` fetches an unrelated package of that name.

1. Add the plugin to `plugins` in `blazon.json` (the snippet below). The `format` of a card names a group under `social.format` in your tokens, and its `background` an image asset or a colour token, so both must exist first.
2. Run `npx blazon doctor`. It reports whether Chrome is found, with a fix line for each thing that is missing.
3. Run `npx blazon build`. The files are written to `<tokensOutDir>/blazon.social-cards/` (`dist/tokens/blazon.social-cards/` by default), and the build prints a line naming them.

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
          }
        ]
      }
    }
  ]
}
```

This writes `launch.png` to `<tokensOutDir>/blazon.social-cards/`. `examples/blazon` in a blazon checkout builds two cards this way. The manifest lists `BLAZON_CHROME`, `HOME` and `TMPDIR`, so the entry in `blazon.json` approves them in its `env`: `["BLAZON_CHROME", "HOME", "TMPDIR"]`.

## Options

| Option | Says |
|---|---|
| `cards` | The list of cards. Required, and not empty |
| `scale` | `1` (default) or `2`. With `2` each card is also written at twice the size, as `<id>@2x.png` |

| Card key | Says |
|---|---|
| `id` | The file's name: letters, digits, `-` and `_`, at most 64, unique. Required |
| `format` | A group under `social.format` in your tokens; its `width` and `height` are the card's size. Required |
| `background` | An image asset id, or the path of a colour or gradient token. Required |
| `headline` | The text, in the display font. Required |
| `subline` | One or two lines under it, in the body font |
| `logo` | `auto` (default), `light` or `dark` |
| `align`, `anchor` | `left` or `center`, and the edge (`top` or `bottom`) the text hangs from |
| `logoWidth`, `logoCorner` | The logo's width (px or a percentage) and corner |
| `keepClear` | Rectangles, or the zone `"avatar"`, that the text and logo must stay out of |
| `textColor` | A colour token path |

Any other key is an error. A card with an error is still drawn, so you can see it, and its finding names it. The headline steps down in size until it fits, a scrim is laid behind text that is under 4.5:1, and the logo is never recoloured. Every card rule, all the findings and the logo-on-the-text's-edge recipe are in the [manual](../../docs/manual/14-shipped-plugins.md#blazonsocial-cards).

## Development (a blazon source checkout only)

This section is for people changing blazon. An installed package has no `src/` folder, so none of it applies there.

The source is `src/shipped/social-cards/`, and `npm run build:plugins` bundles it, with the blazon code it uses, into `bin/blazon-blazon.social-cards.🔌`, the one file that holds the plugin's code and that `plugins/shipped.lock` pins. The program loads `playwright-core` from `node_modules` when it runs; that is outside the pin.
