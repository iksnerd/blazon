# blazon.print-book

The plugin blazon ships to print a brand book: a PDF of 16:9 slides (1280 by 720 px) and a PowerPoint file of the same slides, from the site `blazon build` writes. It fills the `build` role. It is TypeScript on blazon's own npm dependencies (`playwright-core`, `pptxgenjs`, `pdf-lib`), so it needs Node and a Chrome, and nothing else.

## Install and first run

Install blazon in the project, not globally: `npm install --save-dev @iksnerd/blazon`. Run it as `npx blazon <command>`. Without a local install, `npx blazon` fetches an unrelated package of that name.

1. Add the plugin to `plugins` in `blazon.json`. Put `blazon.favicons` before it if the brand has a Favicons chapter.
2. Run `npx blazon doctor`. It reports whether a Chrome is found, with a fix line if not. A missing Chrome fails the check (exit 1).
3. Run `npx blazon build`. The files are written to `<tokensOutDir>/blazon.print-book/` (`dist/tokens/blazon.print-book/` by default), and the build prints a line naming them.

```json
{ "plugins": [ { "name": "blazon.print-book", "env": ["BLAZON_CHROME", "HOME", "TMPDIR"] } ] }
```

The manifest lists `BLAZON_CHROME`, `HOME` and `TMPDIR`, so the entry in `blazon.json` approves them in its `env`: `["BLAZON_CHROME", "HOME", "TMPDIR"]`.

## What it does

Blazon hands the plugin `site_dir` and `out_dir`. The plugin serves `site_dir` on `127.0.0.1`, on a free port, for the length of the call. It opens `index.html#print` with print media on, and waits for the viewer to set `window.__blazonPrint = { ready: true, pages: N }`. Then it prints with the page's own `@page` size, takes a picture of each slide, and writes both files into `out_dir`. Each PowerPoint slide is one picture, 1920 px across, so it looks exactly like the PDF in PowerPoint, Keynote and Google Slides, and its text is not editable.

When the site holds the copy of `blazon.favicons` (`favicons/favicons.json`), the book has a Favicons chapter, so list `blazon.favicons` before this plugin. If a `blazon.favicons` folder with a `favicons.json` sits beside this plugin's `out_dir` and the site has no copy, the warning `blazon.print-book/favicons-not-in-site` says so.

A slide whose content is taller than a slide even drawn at half size is cut off at the foot, and the `warning` finding `blazon.print-book/slide-clipped` names its pages. A PDF with other than `N` pages is a `warning` finding, `blazon.print-book/page-count`, and both files are still written.

| `options` | Page it prints | Files in `out_dir` |
|---|---|---|
| none, or `{ "preset": "full" }` | `index.html#print` | `brand-book.pdf`, `brand-book.pptx` |
| `{ "preset": "essentials" }` | `index.html#print/essentials` | `brand-book-essentials.pdf`, `.pptx` |
| `{ "preset": "reference" }` | `index.html#print/reference` | `brand-book-reference.pdf`, `.pptx` |
| `{ "pages": ["doc/logo", "tokens/colors"] }` | `index.html#print/pages=doc/logo,tokens/colors` | `brand-book-pages.pdf`, `.pptx` |

Two optional strings go with any of these: `title` (at most 120 characters) replaces the brand title in the cover heading and in the footers, and `subtitle` (at most 200) replaces the line under the cover heading. They reach the page as `?title=...&subtitle=...` after the hash, percent-encoded. 

One more option, `layout`, is `"compact"` (the default) or `"roomy"`. `compact` lets a figure share a slide by drawing its pictures down to 60% of their height, and sets the prose and sections tighter, so the book runs on fewer slides. `roomy` draws every picture whole and sets the text looser. Only `roomy` is put in the hash, as `layout=roomy`, and the page says which layout it used in `window.__blazonPrint.layout`. Any other value, and any other option, is refused.

## Output size

The PDF is Chrome's own output, with lossless images, so it is large. The plugin has no option to compress it and does not call another program. To shrink it, run Ghostscript on the file. Ghostscript's `-dJPEGQ` is ignored by its `pdfwrite` device: image quality changes only through `setdistillerparams` (a `QFactor` in the color image dictionary), and the `/ebook` preset resamples every image to 150 ppi at about JPEG quality 35.

A recipe that keeps images sharp, run with Ghostscript 10.08.0 on four books and a deck of 111 to 198 pages:

```sh
gs -q -dNOPAUSE -dBATCH -dSAFER -sDEVICE=pdfwrite -dPDFSETTINGS=/ebook \
  -dColorImageResolution=300 -dColorImageDownsampleThreshold=1.0 \
  -dAutoFilterColorImages=false -dColorImageFilter=/DCTEncode \
  -sOutputFile=out.pdf \
  -c "<< /ColorImageDict << /QFactor 0.15 /Blend 1 /HSamples [1 1 1 1] /VSamples [1 1 1 1] >> >> setdistillerparams" \
  -f in.pdf
```

What it did on those files: about JPEG quality 91, and no image resampled below 300 ppi. Page counts did not change, and the exported text equaled the printed text in all five. File size grew compared with the `/ebook` default (one deck went from 2.3 to 16.1 MB). Most of that growth comes from the resolution cap; a `QFactor` of 0.3 saves about a quarter. On one test page the raw Chrome PDF was 2.97 MB and 1.28 MB with this recipe. It was checked by eye on one chart page, not on every page.

Chrome writes `fi` and `fl` ligature markers that Ghostscript can move out of the text object, so a reader may extract "ve surfaces" for "five surfaces". Add `-dPreserveMarkedContent=false` to stop that; the files above were made with it.

A Markdown task list (`- [ ]`, `- [x]`) prints without a bullet, as a box with a border in the text color; a checked box is filled.

It exits `2` with the reason and writes nothing when the request is wrong, when `site_dir` has no `index.html`, when it finds no browser, and when the page does not say it is ready in time. A wrong option is the error finding `blazon.print-book/option-invalid`, and nothing is printed.

## Use it

```json
{
  "plugins": [
    { "name": "blazon.print-book", "env": ["BLAZON_CHROME", "HOME", "TMPDIR"], "options": { "preset": "essentials" } }
  ]
}
```

## Variables

| Variable | Says | Secret |
|---|---|---|
| `BLAZON_CHROME` | The path to a Chrome or Chromium program. Without it the plugin uses the Google Chrome installed on the computer. It never downloads a browser | no |
| `HOME`, `TMPDIR` | Listed in the manifest, for the browser the plugin starts | no |

`BLAZON_PRINT_SECONDS` (how long to wait for the page to lay itself out: 30 by default, and at most 30) is read too, but blazon does not pass it. It is for running the plugin by hand and for its tests.

## Development (a blazon source checkout only)

This section is for people changing blazon. An installed package has no `src/` folder, so none of it applies there.

The source is `src/shipped/print-book/`, and `npm run build` (`npm run build:plugins`) bundles it, with the blazon code it uses, into `bin/blazon-blazon.print-book.🔌`, the one file that holds the plugin's code and that `plugins/shipped.lock` pins. The program loads `playwright-core` and `pdf-lib` from `node_modules` when it runs; that is outside the pin. Blazon finds the plugins it ships by itself, as the plugins chapter of the manual says, so there is nothing to install or pin. The entry must approve the three variables the manifest lists (`env` above), or a set `HOME` stops the plugin with a message that says what to add.
