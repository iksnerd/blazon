# Blazon cinematic renderer

These offline development tools convert a local SVG into a centered GLB and render a four-second, 60 fps shot with Godot. They run independently of the shipped motion plugins. Use the repository's Node dependencies, Godot 4.7.2 on a logged-in Mac with Metal, and FFmpeg with libx264. Set `BLAZON_GODOT` and `BLAZON_FFMPEG` for custom executable paths. Rendering minimizes the window, which can flash at startup.

## Preview and edit

From the repository root, pick a fresh output directory for each run. Try the three included presets `genesis.json`, `prism.json` and `monolith.json`. Omitting the preset gives a plain turntable shot.

```sh
node scripts/cinematic/render.mjs examples/blazon/assets/logos/blazon-bone.svg /tmp/blazon-edit scripts/cinematic/genesis.json --edit
```

**Render quality** changes the preview and the exported movie together. Choose **Draft** for quicker editing, **Studio** (default) for smoother edges and filtered highlights, or **Ultra** to render at twice each dimension internally. Ultra uses more GPU memory, especially for 4K. The settings file stores `quality` as `draft`, `studio` or `ultra`. The motion-3d plugin reads that choice unless its own options override it.

Press and hold **Hold SVG** to compare the finish with the SVG colors under the same lighting. Release it to restore the finish. Click **2×** to inspect the centre of the frame or double-click a detail in the preview. Drag to pan, then click **Fit** or double-click again. Zooming leaves the saved camera and export unchanged.

Scrub the timeline to pause. Space toggles playback on the timeline and activates a focused button. Focus the timeline and use the arrow keys to step a frame, Shift plus an arrow for ten frames, or Home and End to jump. Reset restores the starting controls. Command-S saves. The inspector groups controls under **Look**, **Finish**, **Lighting**, **Environment**, **Camera**, **Shape**, **Effects**, **Colours** and **Output**. **Look** switches between Turntable, Genesis, Prism and Monolith without a restart: the Studio prepares the same artwork again and keeps your colors, frame rate, resolution, quality and Studio light switch, and the look's own values replace the shot controls. Each short list is a row of buttons with the chosen one filled. Tab to a row, move with the arrow keys and press Space to choose. Adjust **Turn**, **Dolly**, **Key light**, **Rim light**, **Polish**, **Intensity**, **Iridescence** and **Mist**, and pick the **Accent** and **Background** colors. Type a precise value in the number field next to each slider. Adjust depth, bevel and particle count under **Shape**. The particle control appears on particle shots. **Reset** and **Save settings** stay at the bottom of the inspector. Click **Save settings** and wait for **Saved**. The session folder already contains a complete snapshot at that point, even if Studio closes unexpectedly. The GLB contains the logo geometry and material. The camera, particles and effects belong to the Godot scene.

```sh
node scripts/cinematic/render.mjs examples/blazon/assets/logos/blazon-bone.svg /tmp/blazon-shot /tmp/blazon-edit/settings.json --uhd
```

The standalone command uses Godot Mobile on Metal by default. Pass `--renderer forward_plus` to compare Forward+ with the same settings. In edit mode this choice also applies to exports from that window. The build plugin uses Mobile.

By default the renderer writes a 1280 × 720 `preview.mp4` beside `logo.glb`. Use `--hd` for 1920 × 1080 or `--uhd` for 3840 × 2160. A settings file with a `resolution` of `1080p` or `uhd` renders at that size without a flag. Allow space for 240 temporary PNGs at 60 fps or 120 at 30 fps. Godot has eight minutes for UHD, five for 1080p and three for 720p. Encoding has a separate three-minute limit. A render that passes a limit stops with an error. Use `--audio impact.wav --delay 2433` for an AAC track delayed by 2,433 milliseconds, near the Genesis reveal. The encoder pads or trims audio to four seconds. The 16:9 preview fits the window. The inspector sits beside the preview or under it in two or three columns, whichever gives the larger preview, and always under it below 1,040 points wide. On a high-density display the window opens at 1280 × 720 points and the editor draws at the display's scale.

The ten cards below the timeline render your logo at 3.2 seconds. Click a card to pause there and apply its camera, lighting and finish. The seed in the opening settings determines the variations. Your artwork, palette, geometry and reveal stay intact. Reset restores the opening settings. Save settings to keep that recipe.

## Import and export in Studio

Drop one trusted SVG or built brand.json onto the window, or click **Import**. The editor keeps the shot controls and uses the new brand’s colors when importing a brand. An import error leaves the current artwork on screen. Hover over the status text for the full message.

Under **Output**, choose **60 fps** (default) or **30 fps**, then **720p**, **1080p** or **4K**. The **Export** button names the choice. Click it. A bar under the top row and the button show the progress, and the status text ends with the file name and its folder. Each export captures the current settings and logo. Edits during rendering apply to the next export. **Cancel** stops an active render. Keep Studio open until the success message appears. **Open folder** opens the session directory. Exports are silent, with a unique filename for each movie. Preview playback depends on GPU speed. The offline render evaluates each frame independently.

Use **Save settings** to keep an editable shot. Each save publishes the artwork to `logo.svg`, its settings to `settings.json`, and the resolved palette and settings to `resolved.json`. The session folder’s relative links point to the latest complete snapshot in `Saved`. Copy the whole session folder, including hidden files, to move it. Each save retains a hidden snapshot. The selected resolution carries over on import and on a look switch, and is included in the saved recipe. A color you changed in the editor is saved too. An untouched color is left out, so a brand keeps supplying it. The `blazon.motion-3d` plugin reads this `settings.json` through its `settings` option and runs the same stage. To reproduce an imported shot, pass `logo.svg` and `resolved.json` together. The original CLI also accepts `--fps 30` or `--fps 60`, overriding the preset’s numeric `fps` field. Batch jobs can set the same field.

## Render from a built brand

Pass the site's version 2 `brand.json` in place of an SVG in the editor, batch or export command. Keep the site assets beside the export.

```sh
node scripts/cinematic/render.mjs dist/site/brand.json /tmp/brand-shot scripts/cinematic/brand-genesis.json
```

The default dark theme uses `logo.onDark`, `theme.roles.inverse` and `theme.roles.accent`. Add `"theme": "light"` to the settings file to use `logo.onLight` and `theme.roles.background`. The logo must be a local SVG within the site. Colors must be six-digit hex. Explicit settings take priority. Use `brand-genesis.json` for inherited colors since the original Genesis preset sets both colors explicitly. Editor saves retain inherited colors as references by leaving those fields unset.

## Surface and lighting

Shift-drag the preview to aim the key light. Click **Lights** to jump to the direction sliders and adjust the width of the reflected strips. These adjustments follow the animated light through the shot. Turn on **Studio light** to expose **Environment** controls for the floor, reflections and lens blur. If you loaded a panorama, you can rotate it and adjust its exposure and drift without reloading it.

Use **Finish** and **Lighting** in the editor. Pause and scrub to compare moving reflections at the same camera angle. **Polish** changes the spread of reflected light on the nine non-brand finishes. **Intensity** scales the rig, backdrop and reflection panels. Key and rim controls adjust the two directional lights separately. Reset restores the choices you opened. Save settings to use them on the next render.

For a standalone material study, run this from the repository root with a fresh destination.

```sh
node scripts/cinematic/render.mjs examples/blazon/assets/logos/blazon-bone.svg /tmp/blazon-chrome scripts/cinematic/looks/chrome.json
```

| JSON field | Options |
| --- | --- |
| material | `brand` (original SVG pigment), `chrome`, `brushed`, `gold`, `glass`, `neon`, `porcelain`, `obsidian`, `pearl`, `titanium` |
| lighting | `classic` (original lighting), `softbox` (broad neutral light), `split` (cool key and accent rim), `halo` (accent backlight) |
| lightYaw, lightPitch | Horizontal offset −90° to 90° and vertical offset −60° to 60°. Both default to 0 |
| softboxWidth | Reflected strip width multiplier from 0.25 to 4, default 1 |
| polish | 0–1, default 0.72 |
| intensity | 0–2, default 1 |

Every finish works with every rig. The nine examples in `looks/` pair each finish with a camera move. Copy the material and lighting fields into a particle or mist preset to combine effects. The new finishes replace the SVG pigment and Prism’s iridescent shading. Use `brand` to retain those. Neon takes its color from `accent`. Glass simulates transmission and dispersion with an opaque shader. Liquid gold moves the reflected highlights over a solid mesh. The GLB retains the underlying PBR material. Godot applies these effects during playback and rendering.

### Studio environment

Toggle **Studio light** to add a floor with a soft contact shadow and a mirrored logo. For more control, include a `studio` object in the settings file.

```json
{
  "studio": {
    "enabled": true, "floor": true, "floorY": -1.95,
    "shadow": 0.6, "reflection": 0.18, "focus": 0.5,
    "hdr": "", "exposure": 1, "yaw": 0, "drift": 12
  }
}
```

Set `hdr` to a trusted local HDR or EXR panorama up to 64 MB. Paths starting with `./` resolve relative to the settings file. Studio copies the panorama into each saved shot so you can reopen it after the original moves. An empty path keeps the procedural sky. Exposure (0–4), yaw (−180 to 180 degrees) and drift (−90 to 90 degrees over the shot) affect the panorama. Focus (0–1) softens the distant backdrop. Floor height ranges from −4 to −0.5. Shadow (0–1) controls the simulated contact shadow and reflection (0–0.6) controls the mirror strength.

## Artwork and settings

Use trusted SVG artwork with opaque hex colors. Paths, polygons, circles, ellipses, rectangles and transformed groups are supported. Convert text to outlines. Separate fill and stroke into different elements. Use plain strokes without dashes and avoid nonuniform stroke transforms. Flatten masks, clipping and gradients before import. Curves are sampled more finely where they bend. If an inset reverses an edge, Studio reduces the bevel on that component. This check cannot catch every self-intersection. Keep the bevel smaller than half the narrowest detail. Opaque paths follow SVG paint order. The importer subtracts covered areas from earlier paths before extrusion to keep the visible faces from competing for depth.

| Setting | Range or default |
| --- | --- |
| depth, bevel | SVG units, defaults 5 and 0.18. Depth must exceed twice the bevel |
| metalness, roughness | 0–1, defaults 0.72 and 0.25 |
| angle, dolly | −80 to 80 degrees, 0–2 scene units |
| keyEnergy, rimEnergy | 0–8 |
| background, accent | #RRGGBB |
| particles, seed | 0–100000 particles, integer seed from 0 to 2147483647 |
| iridescence, mist | 0–1. Prism adds a pearl finish over the original pigment. Monolith uses a procedural fog overlay |

The particle seed fixes triangle sampling, and in the editor the same seed gives the same ten gallery shots. Everything else in the scene comes from the settings and the frame number, so the same settings and logo ask Godot for the same frames. Byte-identical movies are not promised: GPU shading may vary across machines, and identical frames on one machine are not tested. The clip uses an animated logo transform and a moving camera. Audio timing uses a fixed offset.

## Batch and checks

Run `node scripts/cinematic/batch.mjs jobs.json /tmp/blazon-batch`. Paths inside the manifest resolve relative to the manifest. Jobs run sequentially and stop on error. Earlier results stay in their own directories.

```json
[
  { "name": "intro", "input": "logo.svg", "settings": "genesis.json", "uhd": true, "audio": "impact.wav", "delay": 2433 },
  { "name": "outro", "input": "logo.svg", "settings": "prism.json" }
]
```

Run `node --test scripts/cinematic/*.test.mjs` for geometry, material and particle checks. Substitute `--smoke` for `--edit` in the preview command to exercise the editor while minimized.

A batch job takes `"hd": true` for 1080p in place of `"uhd": true`.

Set `BLAZON_NARROW=1` for the narrow smoke check, or `BLAZON_SMOKE_WINDOW` to a window size in points with an optional display scale, such as `1440x900` or `868x1389@2`. The smoke run saves the editor as `editor.png` in the output folder. With `BLAZON_SMOKE_IMPORT` it also switches to the Genesis look, changes a color and selects 1080p. For a full import, cancellation and re-export check, set `BLAZON_SMOKE_IMPORT` to an absolute SVG or brand.json path with `--smoke`. Add `BLAZON_SMOKE_UHD=1` for the UHD version.
