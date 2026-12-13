# blazon.motion-3d

Turn a brand’s logo into a short animated reveal during `blazon build`. The plugin renders one shot per build. It uses the selected theme’s logo and colors, then adds perspective, simulated depth and moving light.

Choose **MP4** for a finished video with a solid background or **WebM** for a transparent overlay. By default, you get both.

## Before you start

- Use a logged-in macOS desktop with Metal, Godot 4.7.2, Google Chrome and FFmpeg. The plugin needs a logged-in desktop with Metal. A locked screen, a session with no logged-in desktop and an SSH session have not been tested.
- Choose artwork with a transparent background. The plugin gives depth to the opaque silhouette. A solid image background produces a raised rectangle.
- Configure a logo for your chosen [brand theme](../../docs/manual/07-theme-and-config.md#logo-and-fonts). The default theme is dark.

The plugin ships with Blazon. Install the external programs separately. If automatic discovery fails, set `BLAZON_GODOT`, `BLAZON_CHROME` and `BLAZON_FFMPEG` to the absolute paths of the executables. The default Godot path is `/Applications/Godot.app/Contents/MacOS/Godot`.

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
| `width`, `height` | Even integers from 64 to 3840. Default 1920 × 1080. The product must be at most 2,073,600 pixels. |
| `duration`, `fps` | 1–30 seconds and 2–60 whole frames per second. Default 4 seconds at 30 fps. |
| `scale` | 0.1–0.8, default 0.55. The logo fits a box of this fraction of the frame width and 0.72 times this fraction of the frame height. |
| `accent`, `background` | Optional `#RRGGBB` colors. Only MP4 uses the background. |
| `angle`, `depth` | Starting yaw from −65° to 65°. Depth from 0 to 0.12 of the shorter frame dimension. |
| `glow`, `orbit`, `sparks`, `reflection`, `sweep` | Independent strengths from 0 to 1. Set an effect to 0 to turn it off. |

**The plugin accepts 2–150 frames** after rounding duration × fps. Four seconds at 60 fps requires 240 frames. For longer 60 fps reveals, 4K rendering, extruded SVG geometry or interactive editing, use the separate [Cinematic Studio](../../scripts/cinematic/README.md) in this repository.

## Troubleshooting

| Symptom or finding | What to check |
| --- | --- |
| `option-invalid` | Check the pixel and frame budgets. Put options directly under `options`. The plugin accepts one render and rejects a `videos` array. |
| `missing-logo`, `missing-token` or `logo-contrast` | Check the logo and color roles for the selected theme, then check contrast against the intended background. |
| `godot-missing` or `ffmpeg-missing` | Check the executable paths and the plugin’s approved environment variables. Point Godot at the executable inside the app bundle. |
| `render-timeout` | Godot did not finish within its 40 seconds, inside the plugin’s 60-second budget. Lower `duration` or `fps` to reduce the frame count, or lower `width` and `height`. The plugin does not estimate render time beforehand. |
| `render-failed` | Check Chrome, the source artwork and the Metal desktop session. The message holds what Godot or FFmpeg reported. |

Chrome rasterizes the logo offline. Godot receives a PNG and shot parameters in a temporary project and runs outside Chrome’s network policy. FFmpeg encodes the resulting frames. The plugin pin covers the bundled plugin code. External executables are installed independently.

**What is and is not repeatable.** The plugin has no random seed. Sparks and light come from the frame position, so the same options and artwork ask Godot for the same frames: a fixed frame count at a fixed frame rate, drawn on a transparent background and saved as a PNG sequence that FFmpeg encodes. Byte-identical files are not promised. GPU and driver differences can change pixels. Whether two runs on one machine decode to identical frames is not tested.

## Development

Edit [the plugin source](../../src/shipped/motion-3d/) and run `npm run build:plugins` from the repository root to regenerate the bundle and its lock entry. Run `npm run test:files -- test/plugins/shipped/motion-3d.test.ts` to check preset defaults and option validation.

See the [shipped plugins manual](../../docs/manual/14-shipped-plugins.md#blazonmotion-3d) for project configuration.
