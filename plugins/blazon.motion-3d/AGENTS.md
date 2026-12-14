# Working on blazon.motion-3d

**Installed from npm? Stop here: nothing in this file applies to you.** It is for changing blazon itself in a source checkout, where `src/` and `scripts/` exist. The npm package has neither. To use the plugin, read [README.md](README.md).

This directory contains the shipped plugin package. Read [README.md](README.md) for user-facing examples. Run commands from the repository root.

## Where to make changes

- Edit `src/shipped/motion-3d/main.ts` for the manifest, environment, rendering process and output files.
- Edit `src/shipped/motion-3d/options.ts` for preset defaults and validation, and `scene.ts` for Godot scene and shader code.
- Shared video options, brand selection and encoding live in `src/shipped/motion/`. Check both plugins when changing those helpers.
- The standalone SVG editor and offline 4K renderer live in `scripts/cinematic/` and have their own settings and tests.

## Behavior to preserve

- The build role accepts one render per configuration. Validate inputs before launching programs. Preserve explicit zero values when merging preset defaults.
- Keep the 2–150 frame budget and 2,073,600 pixel limit in sync with validation and docs. A 60 fps example must fit within 150 frames.
- Chrome rasterizes the theme logo offline. Pass a PNG and validated settings into the temporary Godot project. Keep the environment allowlist narrow and clean up temporary files after success, timeout and failure.
- Preserve WebM transparency and MP4 background compositing. Report failures through the existing plugin findings.

## Build and verify

1. Run `npm run build:plugins` after changing source or package contents, including this file. The lock digest covers the plugin directory. Leave generated executables and lock entries to the build scripts.
2. Run `npm run test:files -- test/plugins/shipped/motion-3d.test.ts test/docs/plugin-codes.test.ts` for options and documentation coverage. Add a regression test when changing behavior.
3. For visual changes, build a small example on a logged-in Mac with Metal, Godot, Chrome and FFmpeg. Inspect both formats, including WebM over a contrasting background. Report which checks ran.
4. Keep the plugin README, the [plugin index](../../docs/manual/12-plugins.md) and the [settings reference](../../docs/manual/14-shipped-plugins.md#blazonmotion-3d) consistent with shipped behavior.
