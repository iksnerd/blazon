# blazon.motion

The plugin blazon ships to render brand motion video from a brand's tokens and logo: five templates (a logo glint, a logo sting, a title card, a lower third and a social video for feeds) as MP4 and as WebM with an alpha channel. It fills the `build` role and needs Node, a Chrome (`BLAZON_CHROME`, or the Google Chrome installed on the computer) and ffmpeg (`BLAZON_FFMPEG`, or `ffmpeg` on `PATH`; blazon never downloads one). Its options, the findings it returns and an example are in the [shipped plugins chapter of the manual](../../docs/manual/14-shipped-plugins.md#blazonmotion), which the npm package includes. Run `blazon doctor` to check that Chrome and ffmpeg (with libx264 and libvpx-vp9) are found.

## Install and first run

Install blazon in the project, not globally: `npm install --save-dev @iksnerd/blazon`. Run it as `npx blazon <command>`. Without a local install, `npx blazon` fetches an unrelated package of that name.

1. Add the plugin to `plugins` in `blazon.json`, with the variables it may read in `env`.
2. Run `npx blazon doctor`. It reports whether Chrome and ffmpeg (with libx264 and libvpx-vp9) are found, with a fix line for each one that is missing. A missing Chrome or ffmpeg fails the check (exit 1).
3. Run `npx blazon build`. The files are written to `<tokensOutDir>/blazon.motion/` (`dist/tokens/blazon.motion/` by default), and the build prints a line naming them.

## Options

Without options the plugin draws one `logo-sting`. A `videos` list draws several; each entry names a `template` and may set the keys below. A value that is out of range, or a key that does not exist, is an error, and then nothing is drawn.

| Template | Length | Text |
|---|---|---|
| `logo-sting` | 3.5 s | none |
| `logo-glint` | 4 s | none |
| `title-card` | 4 s | `title`, `subtitle` |
| `lower-third` | 5 s, WebM only by default | `title` (name), `subtitle` (role) |
| `social-video` | 6 s, 1080 by 1080, MP4 only by default | `title`, `subtitle` |

| Entry key | Says |
|---|---|
| `template` | One of the five above. Required |
| `name` | The file name without its extension. Default: the template's name, so two entries of one template need names |
| `title`, `subtitle` | The text of a template that has text. Default: the brand's title and description |
| `theme` | `dark` (default) or `light` |
| `width`, `height`, `fps`, `duration` | Size in px (even, 64 to 3840), frames per second (1 to 60) and seconds (1 to 30) |
| `formats` | A list of `mp4` and `webm` |

The same keys, except `template`, `name`, `title` and `subtitle`, can sit directly under `options` to apply to every entry. The finding codes and every default are in the [manual](../../docs/manual/14-shipped-plugins.md#blazonmotion).

## Development (a blazon source checkout only)

This section is for people changing blazon. An installed package has no `src/` folder, so none of it applies there.

The source is `src/shipped/motion/`, and `npm run build` (`npm run build:plugins`) bundles it, with the blazon code it uses, into `bin/blazon-blazon.motion.🔌`, the one file that holds the plugin's code and that `plugins/shipped.lock` pins. The program loads `playwright-core` from `node_modules` when it runs; that is outside the pin.
