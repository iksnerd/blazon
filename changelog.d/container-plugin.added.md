A new shipped plugin, `blazon.container`, turns the built brand book into a
folder that `docker build` makes an image from: a `Dockerfile` on the official
Caddy image that runs as a non-root user, a `Caddyfile`, a copy of the site and
a `README.txt` with the commands. The image serves the book on port 8080, or on
`$PORT` when the platform sets one. It needs Node only and never runs Docker.
List it after any plugin that writes into the site, such as `blazon.favicons`.
