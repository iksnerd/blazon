# blazon.container

The plugin blazon ships to turn the built brand book into a folder that is a complete container build context: a `Dockerfile`, a `Caddyfile`, a copy of the site and a `README.txt`. `docker build` makes an image from the folder, and the image serves the book with the Caddy web server as a non-root user, on port 8080 or on `$PORT` when the platform sets it. It fills the `build` role and needs only Node: it never runs Docker and makes no network call. It copies the built site, so `blazon build` runs it and `blazon tokens` skips it with an info finding.

## Install and first run

Install blazon in the project, not globally: `npm install --save-dev @iksnerd/blazon`. Run it as `npx blazon <command>`. Without a local install, `npx blazon` fetches an unrelated package of that name.

1. Add the plugin to `plugins` in `blazon.json` (the snippet below), and list it last: blazon runs plugins in list order, and this one copies the site when its turn comes, so a plugin listed after it that writes into the site (`blazon.favicons` writes `favicons/`) is missing from the image.
2. Run `npx blazon doctor`. This plugin needs no Chrome and no tool outside Node, so doctor has nothing to check for it beyond what it checks for every plugin: your Node version, `blazon.json`, the folder blazon is installed in and `blazon.lock`.
3. Run `npx blazon build`. The folder is written to `<tokensOutDir>/blazon.container/` (`dist/tokens/blazon.container/` by default). `npx blazon tokens` makes no site, so it skips this plugin with an info finding.

```json
{
  "plugins": [
    { "name": "blazon.favicons", "env": ["BLAZON_CHROME", "HOME", "TMPDIR"] },
    { "name": "blazon.container" }
  ]
}
```

The manifest lists no environment variable, so the entry needs no `env`. Then build and run the image (Docker is yours to run; the plugin never runs it):

```sh
npx blazon build
docker build -t acme-brand dist/tokens/blazon.container
docker run -p 8080:8080 acme-brand
```

## What it writes

Everything goes into `<tokensOutDir>/blazon.container/`.

| File | Holds |
|---|---|
| `Dockerfile` | The image: `caddy:2-alpine`, a non-root user, the site in `/srv`, port 8080 |
| `Caddyfile` | Serve the site with compression and cache and security headers, on `$PORT` or 8080, with HTTPS and the admin API off |
| `site/` | A byte-for-byte copy of the built site |
| `README.txt` | The commands to build and run the image, and how to pin the base image by digest |

The same brand gives the same bytes: no file holds a date.

## Options

None. A key in `options`, or `options` that is not an object, is an `option-invalid` error, and the files are still written.

## What it does not do

It does not run Docker, push an image or pick a registry. It has no port option (`$PORT` covers it), no path prefix (the site runs from a subpath already), no compose file and no health check route: a request for `/` is the health check. It does not end HTTPS; the platform or a proxy in front of the image does.

The files, the findings and how to deploy the book are in the [manual](../../docs/manual/14-shipped-plugins.md#blazoncontainer).

## Development (a blazon source checkout only)

This section is for people changing blazon. An installed package has no `src/` folder, so none of it applies there.

The source is `src/shipped/container/`, and `npm run build:plugins` (which `npm run build` runs) bundles it, with the blazon code it uses, into `bin/blazon-blazon.container.🔌`, the one file that holds the plugin's code and that `plugins/shipped.lock` pins.
