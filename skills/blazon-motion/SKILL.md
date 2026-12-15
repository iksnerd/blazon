---
name: blazon-motion
description: Produces brand motion from a blazon brand book with the shipped blazon.motion plugin (logo glint, logo sting, title card, lower third, social video) and the blazon.motion-3d plugin (3D logo clips), and tunes a 3D look by eye in the Cinematic Studio. Use when someone asks for a logo animation, an intro, a lower third, a social video or a 3D logo reveal from their brand. Not for the brand book itself (the blazon skill).
---

# Brand motion with blazon

Motion is built from the brand's tokens and logo, never from values typed into the plugin: the surface, accent and text colors, the fonts, the logo and the brand's own `duration` and `cubicBezier` tokens set how it looks and moves. Fix the brand first (the `blazon` skill and `docs/manual/index.md`), then render. The full option tables are in `docs/manual/14-shipped-plugins.md`; read the plugin's section there before writing options.

## 1. Check the machine

Both plugins need Node, Google Chrome and ffmpeg with libx264 and libvpx-vp9. blazon downloads none of them. `blazon.motion-3d` also needs Godot 4.7.2 on a logged-in Mac with Metal (a locked screen, no desktop session and SSH are untested).

| Program | Env name | Without it |
|---|---|---|
| Chrome | `BLAZON_CHROME` | The installed Google Chrome is used |
| ffmpeg | `BLAZON_FFMPEG` | `ffmpeg` on `PATH` is used; `ffmpeg-missing` otherwise |
| Godot | `BLAZON_GODOT` | `/Applications/Godot.app/Contents/MacOS/Godot`; `godot-missing` otherwise |

A plugin starts with an empty environment, so list each name the entry needs under `env`, with `HOME` and `TMPDIR`. Run one Godot at a time: blazon does not enforce it, but a second window shares the GPU and the 60 second limit below. Do not start a render, the Studio or a build while another one runs.

## 2. Pick the plugin

- `blazon.motion` draws HTML in Chrome and encodes with ffmpeg. Five templates: `logo-glint`, `logo-sting`, `title-card`, `lower-third`, `social-video`. Any logo works.
- `blazon.motion-3d` makes one clip per build. The flat presets `eclipse`, `studio` and `minimal` shade the logo picture and accept any logo. The 3D looks `prism`, `monolith`, `genesis` and the finishes extrude an SVG of filled shapes and light it on the Studio's stage.

## 3. blazon.motion

Add an entry to `plugins` in `blazon.json`:

```json
{
  "name": "blazon.motion",
  "env": ["BLAZON_CHROME", "BLAZON_FFMPEG", "HOME", "TMPDIR"],
  "options": {
    "theme": "dark",
    "videos": [
      { "template": "logo-sting" },
      { "template": "title-card", "name": "intro", "title": "Acme Brand Book", "subtitle": "One signal, every surface" },
      { "template": "social-video", "name": "story", "title": "One signal, every surface", "height": 1920 }
    ]
  }
}
```

- Shared by all videos, and overridable in each entry: `theme` (`dark` default, `light`), `width` and `height` (even whole px, 64 to 3840; 1920 by 1080, and 1080 by 1080 for a social video), `fps` (1 to 60, default 30), `duration` (1 to 30 s; 3.5 sting, 4 glint and title card, 5 lower third, 6 social video), `formats` (`mp4`, `webm`; both by default, `webm` only for a lower third, `mp4` only for a social video).
- Per entry only: `template` (required), `name` (letters, digits, `-`, `_`, at most 64; default the template's name; two videos may not share one), `title` (at most 100 characters), `subtitle` (at most 160). Text is not for a glint or sting; without it the brand's title and description are used. There is no `aspect`: a social video is square, vertical (1080 by 1920) or landscape (1920 by 1080) by its size.
- An unknown key or a value out of range is `option-invalid` and nothing is drawn. Text that does not fit at the smallest size is `text-too-long`, never clipped.
- Output: `<tokensOutDir>/blazon.motion/<name>.mp4` and `<name>.webm`. The WebM keeps its alpha channel, so a lower third can be laid over footage. A dark video uses `logo.onDark` and the `inverse` surface, a light one `logo.onLight` and `background`.
- Findings to act on: `missing-logo` (add the logo the theme needs), `missing-token` (a theme role is absent), `text-contrast` and `logo-contrast` (fix the brand's colors, not the plugin), `font-fallback` (a font did not load).

## 4. blazon.motion-3d

```json
{
  "name": "blazon.motion-3d",
  "env": ["BLAZON_CHROME", "BLAZON_FFMPEG", "BLAZON_GODOT", "HOME", "TMPDIR"],
  "options": { "preset": "monolith", "finish": "gold", "lighting": "halo", "resolution": "720p" }
}
```

- `preset`: `eclipse` (default), `studio`, `minimal` (flat), or `prism`, `monolith`, `genesis` (3D). `finish`: `brand`, `chrome`, `brushed`, `gold`, `glass`, `neon`. `lighting`: `classic`, `softbox`, `split`, `halo`. `polish` 0 to 1, `intensity` 0 to 2. A finish, lighting, polish or intensity makes the clip 3D, and a flat preset refuses them. A flat preset's own knobs (`scale`, `angle`, `depth`, `glow`, `orbit`, `sparks`, `reflection`, `sweep`) are refused on a 3D look.
- `theme`, `formats`, `accent`, `background` (`#RRGGBB`; the MP4 background of a flat preset, the stage backdrop of a 3D look), `resolution` (`720p`, `1080p`), `width`, `height`, `fps`, `duration` as in the manual. A 3D look is always 4 s at 30 fps and 720p unless a size is named; its backdrop is lit, so its WebM is opaque unless `transparent: true` (3D looks only, needs `webm` in `formats`; the MP4 stays on the background color).
- Output: `<tokensOutDir>/blazon.motion-3d/<name>.mp4` and `.webm`, named by the preset, the finish, `shot` for a settings file, or `turntable`. One clip per build: `videos` is refused.
- The plugin has six minutes in all and gives Godot five of them. A frame has at most 1920 by 1080 pixels. A `genesis` look at 1080p took 49 to 63 seconds, which is why a 3D look defaults to 720p; ask for 1080p only after a 720p build finished well inside the limit. When Godot does not finish, the finding is `render-timeout`: lower `duration`, `fps`, `width` or `height`.
- `4k`, `uhd` and `2160p` are refused by name because 3840 by 2160 is over the pixel budget. Render 4K in the Studio.
- Findings: `logo-unsupported` means the logo is not an SVG the Studio can extrude (flat presets draw any logo; or fix the artwork: filled shapes, text outlined, no gradients or masks). `render-failed` carries Godot's message, and also appears when every frame is the same picture, so check the display is awake and the Mac unlocked. `godot-missing` is a warning (no 3D clip, the rest of the build runs) and `ffmpeg-missing` an error; each names the program to install or set.

## 5. Tune a look in the Cinematic Studio

The Studio is for looks the options cannot express and for 4K. It lives in `scripts/cinematic/README.md`, runs on the repository's Node dependencies and is not part of the shipped plugins. From the repository root, with a fresh output folder:

```sh
node scripts/cinematic/render.mjs path/to/logo.svg /tmp/acme-edit scripts/cinematic/genesis.json --edit
```

Drop a trusted SVG or a built `brand.json` on the window, or press Import. The inspector has **Look** (Turntable, Genesis, Prism, Monolith), **Finish and light** (finish, lighting rig, Polish, Intensity, Key and Rim light), **Camera**, **Effects**, **Colours** and **Output** (60 or 30 fps, 720p, 1080p or 4K). **Save settings** writes `logo.svg`, `settings.json` and `resolved.json` into the session folder; wait for Saved. **Export** renders the current settings at the chosen size and ends with the file name; Cancel stops it. Exports are silent.

Feed the saved file to the plugin and leave `preset`, `finish`, `lighting`, `polish` and `intensity` out, since the file holds the whole look:

```json
{ "settings": "/absolute/path/to/settings.json" }
```

`settings` is an absolute path to a `.json` file of at most 1 MB, or the same content as an object. The plugin takes `theme` and `resolution` from it when the options do not set them, and always renders at 30 fps.

## 6. Check it

1. `blazon check --json --severity warning` on the brand, then `blazon build`: the plugins run in the build, and their findings are named `blazon.motion/<code>` and `blazon.motion-3d/<code>`. Fix the brand for token and logo findings, and the options for the rest. `blazon can <fg> <bg>` judges a text and surface pair before a `text-contrast` finding does, and `blazon fonts` lists the fonts the video will load.
2. Open the files under `<tokensOutDir>` and look at a frame at the start, the hold and the end. Report each finding code you met and what you changed. Byte-identical files across machines are not promised for the 3D plugin.
