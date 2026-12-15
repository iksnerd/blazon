# blazon.motion-3d

Turn a brand’s logo into a short animated reveal during `blazon build`. The plugin renders one shot per build with the selected theme’s logo and colors. It has two kinds of look. The flat presets (`eclipse`, `studio`, `minimal`) add perspective, simulated depth and moving light to a picture of the logo. The 3D looks (`prism`, `monolith`, `genesis` and the ten finishes) extrude the SVG into a solid and light it on the stage of the [Cinematic Studio](https://github.com/iksnerd/blazon/blob/main/scripts/cinematic/README.md).

Choose **MP4** for a finished video with a solid background or **WebM** for a transparent overlay. By default, you get both. A flat preset's WebM has an alpha channel. A 3D look has a lit backdrop, so its WebM is opaque and is not an overlay unless you set `transparent` to `true`.

## Install and first run

Install blazon in the project, not globally: `npm install --save-dev @iksnerd/blazon`. Run it as `npx blazon <command>`. Without a local install, `npx blazon` fetches an unrelated package of that name.

1. Add the plugin to `plugins` in `blazon.json`, with the variables it may read in `env`.
2. Run `npx blazon doctor`. It reports whether Chrome, Godot (the release this plugin is written for) and ffmpeg are found, with a fix line for each one that is missing. A missing Chrome or ffmpeg fails the check (exit 1); a missing Godot is a warning, because the build still passes and writes no 3D clip.
3. Run `npx blazon build`. The files are written to `<tokensOutDir>/blazon.motion-3d/` (`dist/tokens/blazon.motion-3d/` by default), and the build prints a line naming them.

## Before you start

- Use a logged-in macOS desktop with Metal, Godot 4.7.2, Google Chrome and FFmpeg. The plugin needs a logged-in desktop with Metal. A locked screen, a session with no logged-in desktop and an SSH session have not been tested.
- Choose artwork with a transparent background. The plugin gives depth to the opaque silhouette. A solid image background produces a raised rectangle.
- For a 3D look, use an SVG logo made of filled shapes with opaque hex colors. Convert text to outlines. A raster logo, or an SVG the Studio cannot extrude, gets the finding `logo-unsupported` with the reason.
- Configure a logo for your chosen [brand theme](../../docs/manual/07-theme-and-config.md#logo-and-fonts). The default theme is dark.

The plugin ships with Blazon. Install the external programs separately. If automatic discovery fails, set `BLAZON_GODOT`, `BLAZON_CHROME` and `BLAZON_FFMPEG` to the absolute paths of the executables. Run `blazon doctor` first: with this plugin in `plugins` it reports whether Godot, Chrome and ffmpeg are found, and whether Godot is the release the plugin is written for.

**Godot 4.7.2.** The plugin is written for this release. Homebrew's cask is a newer one, so download the macOS zip of 4.7.2 from the [godot-builds releases](https://github.com/godotengine/godot-builds/releases) and check it against the `SHA512-SUMS.txt` published beside it (`shasum -a 512 <zip>`, then compare). The default path is `/Applications/Godot.app/Contents/MacOS/Godot`. An app anywhere else, such as `~/Applications/Godot.app`, needs `BLAZON_GODOT` set to its absolute executable path, and the name must be in the `env` of the plugin's entry.

## Render your first clip

Add this entry to the `plugins` array in your brand’s `blazon.json`. Keep any existing plugins. The `env` list lets the plugin read the named variables from your environment.

```json
{
  "plugins": [
    {
      "name": "blazon.motion-3d",
      "env": ["BLAZON_CHROME", "BLAZON_FFMPEG", "BLAZON_GODOT", "HOME", "TMPDIR"],
      "options": {
        "preset": "studio",
        "width": 1280,
        "height": 720,
        "duration": 4,
        "fps": 30,
        "formats": ["mp4", "webm"]
      }
    }
  ]
}
```

From the parent directory of a brand named `my-brand`, run the build.

```sh
npx blazon build my-brand
```

Look in `<tokensOutDir>/blazon.motion-3d/` for `studio.mp4` and `studio.webm`. The preset determines the filename. The Godot window may appear briefly before it minimizes.

## Choose a look

Each preset supplies defaults. An explicit option overrides the preset, including a value of zero.

| Preset | Starting angle | Depth | Glow | Orbit | Sparks | Reflection | Sweep |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `eclipse` (default) | 54° | 0.085 | 0.95 | 1 | 0.64 | 0 | 1 |
| `studio` | −32° | 0.055 | 0.45 | 0 | 0 | 0.42 | 0.8 |
| `minimal` | 0° | 0 | 0 | 0 | 0 | 0 | 0.25 |

These three presets draw a flat picture of the logo. The others build a solid from the SVG.

| 3D preset | What you get |
| --- | --- |
| `prism` | An extrusion with an iridescent sheen |
| `monolith` | A thick block that rises through mist |
| `genesis` | 50,000 particles that gather into the logo |

A `finish` changes the material and the light of a 3D look. Use it with a 3D preset, or alone for a plain turntable. The file is named after the preset, or after the finish when no preset is set.

| `finish` | Material | Lighting it sets |
| --- | --- | --- |
| `brand` | The colors of the SVG | `classic` |
| `chrome` | Mirror metal | `softbox` |
| `brushed` | Brushed metal | `split` |
| `gold` | Liquid gold | `halo` |
| `glass` | Glass | `halo` |
| `neon` | Neon | `split` |
| `porcelain` | Warm glazed ceramic | `softbox` |
| `obsidian` | Dark polished stone | `split` |
| `pearl` | Iridescent nacre | `halo` |
| `titanium` | Fine brushed metal | `softbox` |

```json
{
  "preset": "monolith",
  "finish": "gold",
  "lighting": "halo",
  "resolution": "720p"
}
```

`lighting`, `polish` and `intensity` override what the finish sets. The brand’s accent and background colors apply to every look, and `accent` and `background` override them. The logo is lit, so its colour on screen depends on the material. Only `finish: "brand"` used without a 3D preset keeps the colours of the SVG. `chrome`, `brushed`, `gold`, `glass`, `neon`, `porcelain`, `obsidian`, `pearl` and `titanium` ignore the SVG's fill. `prism` sets an iridescent film that tints the logo even beside `finish: "brand"`, so a white logo can end up pale lilac or grey-teal. Set `keepLogoColor: true` to take that film off, with `finish: "brand"` or no finish. Check a clip before you ship it when the logo's colour is part of the brand.

## Use a look you tuned in the Studio

The Studio is not part of the npm package. It is `scripts/cinematic/` in the [blazon repository](https://github.com/iksnerd/blazon), at the tag of the blazon you run (`blazon --version`). Clone that tag, run `npm ci` there (the Studio needs the dev dependency `three`), and start it with Godot installed as above:

```sh
node scripts/cinematic/render.mjs <logo.svg> <output-folder> [preset.json] --edit
```

The [Studio README](https://github.com/iksnerd/blazon/blob/main/scripts/cinematic/README.md) has the options. It shows every 3D look and finish in a window with sliders. Its **Save settings** button writes a `settings.json`. Give the plugin the absolute path of that file, or paste its content as an object.

```json
{
  "settings": "/srv/acme/brand/looks/settings.json",
  "resolution": "1080p"
}
```

The plugin runs the Studio’s own stage with these settings, so the frames match a Studio render at the same size and frame rate. The file holds the whole look: `preset`, `finish`, `lighting`, `polish` and `intensity` cannot be set beside it. The plugin draws at 30 fps and takes the resolution from the file unless `resolution`, `width` or `height` is set. A color in the file is used. A color the file does not name comes from the brand. The video is named `shot`. The file is read at each build, and `blazon dev` does not watch it.

For a two-second, 60 fps overlay, replace the example’s `options` object with the following.

```json
{
  "preset": "minimal",
  "duration": 2,
  "fps": 60,
  "formats": ["webm"],
  "accent": "#44CFFF",
  "sweep": 0.7
}
```

## Options and limits

| Option | Accepted values |
| --- | --- |
| `theme` | `dark` (default) or `light` |
| `formats` | An array containing `mp4`, `webm` or both |
| `preset` | `eclipse` (default), `studio`, `minimal`, `prism`, `monolith` or `genesis` |
| `finish` | `brand`, `chrome`, `brushed`, `gold`, `glass`, `neon`, `porcelain`, `obsidian`, `pearl` or `titanium`. 3D looks only |
| `lighting` | `classic`, `softbox`, `split` or `halo`. 3D looks only |
| `polish`, `intensity` | 0 to 1 and 0 to 2. 3D looks only |
| `keepLogoColor` | 3D looks only. `true` keeps the colors of the SVG by taking the iridescent film off `prism`. Refused beside a finish other than `brand`, which set their own colour. Only `prism` has a film, so it changes nothing on `monolith` or `genesis`, which accept it. Default `false` |
| `quality` | 3D looks only. Use `draft` for 2× MSAA, `studio` (default) for 4× MSAA and filtered highlights, or `ultra` to also render at twice the width and height internally. Ultra takes longer and uses more GPU memory. Output dimensions stay the same. A saved Studio shot supplies the quality unless you override it here. |
| `transparent` | `true` draws a 3D look on nothing: no backdrop, mist or floor, and the WebM has an alpha channel. Needs a 3D look and `webm` in `formats`. The MP4, if asked for, is drawn on the background color. Default `false`. 3D looks only |
| `settings` | The absolute path of a Studio `settings.json` of at most 1 MB, or its content as an object |
| `resolution` | `720p` (1280 × 720) or `1080p` (1920 × 1080). An explicit `width` or `height` wins. A 3D look is 720p when no size is set |
| `width`, `height` | Even integers from 64 to 3840. A flat preset defaults to 1920 × 1080 and a 3D look to 1280 × 720. The product must be at most 2,073,600 pixels. |
| `duration`, `fps` | 1–30 seconds and 2–60 whole frames per second. Default 4 seconds at 30 fps. A 3D look is always 4 seconds at 30 fps. |
| `scale` (flat presets) | 0.1–0.8, default 0.55. The logo fits a box of this fraction of the frame width and 0.72 times this fraction of the frame height. |
| `accent`, `background` | Optional `#RRGGBB` colors. For a flat preset only MP4 uses the background. For a 3D look it is the color of the stage backdrop. |
| `angle`, `depth` (flat presets) | Starting yaw from −65° to 65°. Depth from 0 to 0.12 of the shorter frame dimension. |
| `glow`, `orbit`, `sparks`, `reflection`, `sweep` (flat presets) | Independent strengths from 0 to 1. Set an effect to 0 to turn it off. |

**A flat preset accepts 2–150 frames** after rounding duration × fps. Four seconds at 60 fps requires 240 frames. A 3D look is always 120 frames (4 seconds at 30 fps). An option of the flat presets set beside a 3D look is refused, and so is a `finish` beside a flat preset. `resolution` set to `4k` is refused with the reason: the plugin allows up to 2,073,600 pixels per output frame. For 4K, 60 fps 3D looks, sound or interactive editing, use the separate [Cinematic Studio](https://github.com/iksnerd/blazon/blob/main/scripts/cinematic/README.md) in the repository.

## Troubleshooting

| Symptom or finding | What to check |
| --- | --- |
| `option-invalid` | The message names the option and the accepted values. Check the pixel and frame budgets. Put options directly under `options`. The plugin accepts one render and rejects a `videos` array. A `settings` file that is missing, is not JSON or holds a value the Studio refuses is reported here with the file and the reason. |
| `logo-unsupported` | A 3D look needs an SVG logo the Studio can extrude. The message says what to change, for example to expand text or strokes into filled paths. |
| `missing-logo`, `missing-token` or `logo-contrast` | Check the logo and color roles for the selected theme, then check contrast against the intended background. A 3D look with a finish other than `brand` does not report `logo-contrast`, because it ignores the SVG's fill. |
| `godot-missing` (a warning) or `ffmpeg-missing` | Run `blazon doctor`, then check the executable paths and the plugin’s approved environment variables. Point Godot at the executable inside the app bundle. Without Godot the plugin writes no clip and the rest of the build is unaffected; `blazon.motion` needs no Godot. |
| `render-timeout` | Godot exceeded five minutes. Lower the resolution or choose a lighter quality setting. For flat presets you can also lower the duration or frame rate. Blazon reports `plugin-failed` if the entire bundled plugin takes over six minutes. |
| `render-failed` | Check Chrome, the source artwork and the Metal desktop session. The message holds what Godot or FFmpeg reported. When Godot wrote the same picture for every frame, the plugin reports it here and writes no video: run the build again. |

Chrome rasterizes the logo offline. Godot receives a PNG and shot parameters in a temporary project and runs outside Chrome’s network policy. For a 3D look Chrome only parses the SVG, the plugin builds the mesh, and Godot receives a GLB with the Studio’s stage scripts. FFmpeg encodes the resulting frames. The plugin pin covers the bundled plugin code. External executables are installed independently.

**What is and is not repeatable.** The flat presets have no random seed, and the particles of `genesis` come from a fixed seed. Sparks and light come from the frame position, so the same options and artwork ask Godot for the same frames: a fixed frame count at a fixed frame rate, drawn on a transparent background and saved as a PNG sequence that FFmpeg encodes. Byte-identical files are not promised. GPU and driver differences can change pixels. Whether two runs on one machine decode to identical frames is not tested.

## Development (a blazon source checkout only)

This section is for people changing blazon. An installed package has no `src/` or `scripts/` folder, so none of it applies there.


Edit the plugin source (`src/shipped/motion-3d/` in the [blazon repository](https://github.com/iksnerd/blazon)) and run `npm run build:plugins` from the repository root to regenerate the bundle and its lock entry. Run `npm run test:files -- test/plugins/shipped/motion-3d.test.ts test/plugins/shipped/motion-3d-looks.test.ts` to check preset defaults, the 3D looks and option validation. The 3D looks bundle the Studio’s stage from `scripts/cinematic/`, so a change there changes this plugin.

See the [shipped plugins manual](../../docs/manual/14-shipped-plugins.md#blazonmotion-3d) for project configuration.
