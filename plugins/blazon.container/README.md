# blazon.container

The plugin blazon ships to turn the built brand book into a folder that is a complete container build context: a `Dockerfile`, a `Caddyfile`, a copy of the site and a `README.txt`. `docker build` makes an image from the folder, and the image serves the book with the Caddy web server as a non-root user, on port 8080 or on `$PORT` when the platform sets it. It fills the `build` role and needs only Node: it never runs Docker and makes no network call. It copies the built site, so `blazon build` runs it and `blazon tokens` skips it with an info finding.

The source is `src/shipped/container/`, and `npm run build` (`npm run build:plugins`) bundles it, with the blazon code it uses, into `bin/blazon-blazon.container.🔌`, the one file that holds the plugin's code and that `plugins/shipped.lock` pins. The manual's plugins chapter says what each file holds and what each finding means, and its chapter on maintaining a brand book says how to deploy the book.

## Use

```json
{
  "plugins": [
    { "name": "blazon.favicons", "env": ["BLAZON_CHROME", "HOME", "TMPDIR"] },
    { "name": "blazon.container" }
  ]
}
```

```sh
blazon build
docker build -t acme-brand dist/tokens/blazon.container
docker run -p 8080:8080 acme-brand
```

List it last. Blazon runs plugins in list order, and this plugin copies the site when its turn comes, so a plugin that writes into the site after it (`blazon.favicons` writes `favicons/`) is missing from the image.

## What goes where

Everything is written into `<tokensOutDir>/blazon.container/`, which is `dist/tokens/blazon.container/` by default.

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
