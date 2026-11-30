A folder that docker build turns into an image serving the Acme brand book. blazon.container wrote it from the built site.

  Dockerfile   the image: Caddy 2 on Alpine, run as user 10001, not root
  Caddyfile    the web server's settings
  site/        a copy of the built site

Build the site in the project folder, then build the image in this folder and run it:

  blazon build
  docker build -t acme-brand .
  docker run -p 8080:8080 acme-brand

Then open http://localhost:8080/.

The port. The server listens on PORT when it is set, and on 8080 when it is not. A platform that sets PORT for the container gets the
server on that port with no change. To try it here:

  docker run -e PORT=9000 -p 9000:9000 acme-brand

The server speaks plain HTTP. TLS is for the proxy or platform in front of it. The site works from any path, so a proxy can serve it
under a prefix such as /brand/ if it removes the prefix before it passes the request on.

Health check. The image has no HEALTHCHECK: GET / answering 200 is the check.

The base image. FROM caddy:2-alpine follows the newest Caddy 2, so two builds a month apart can differ. For an image that builds the
same each time, pin the digest you tested:

  docker pull caddy:2-alpine
  docker image inspect --format '{{index .RepoDigests 0}}' caddy:2-alpine

and write the result in the FROM line, as FROM caddy:2-alpine@sha256:... . blazon build writes this folder again each time, so make
that change in your own copy of the Dockerfile.

Order of the plugins. blazon runs plugins in the order blazon.json lists them, and this copy is made when blazon.container runs. A
plugin that writes into the site (blazon.favicons writes favicons/) must run before it, so list blazon.container last.
