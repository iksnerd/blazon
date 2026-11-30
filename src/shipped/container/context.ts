import { brandedName } from '../shared/slug.js';

// The three text files of the build context. They depend on the brand's title and nothing else (no date, no path, no version of the
// computer), so the same brand gives the same bytes. Every line of the Dockerfile and the Caddyfile was checked in a real build and run
// (test/plugins/container/docker.test.ts does it again wherever Docker runs).

/** The user and group the server runs as: fixed, not root, and above the IDs a system or a host user usually has */
export const UID = 10001;

/** The image's name in the commands README.txt gives: `<brand>-brand` (`acme-brand`), or `brand` when the brand has no title of its own. A Docker name allows one `.`, `_` or `-` between letters and digits, so a run of them is one `-`. */
export const imageName = (title: string | undefined): string => brandedName(title, 'brand').replace(/[._-]+/g, '-');

/** The title as a Dockerfile label value in double quotes: a quote, a backslash and a `$` (which Docker expands) escaped, control characters made spaces */
const label = (text: string): string =>
  `"${text
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/[\\"$]/g, (c) => `\\${c}`)}"`;

/** What the book is called in a sentence: `the Acme brand book`, and `the Acme Brand Book` for a title that already says so */
const bookOf = (title: string | undefined): string =>
  title === undefined ? 'the brand book' : /brand book$/i.test(title.trim()) ? `the ${title.trim()}` : `the ${title.trim()} brand book`;

export function dockerfile(title: string | undefined): string {
  const name = title ?? 'Brand book';
  return `# Written by blazon.container. Build it from this folder: docker build -t ${imageName(title)} .
# Caddy 2 on Alpine, by its major tag: README.txt says how to pin a digest instead.
FROM caddy:2-alpine
LABEL org.opencontainers.image.title=${label(name)} \\
      org.opencontainers.image.description=${label(`${bookOf(title).replace(/^the/, 'The')}, served by Caddy`)}
# The official image runs as root. Caddy writes to XDG_DATA_HOME and XDG_CONFIG_HOME (/data and /config here) even with HTTPS off, so
# the user it runs as owns them.
RUN addgroup -S -g ${UID} blazon \\
 && adduser -S -D -H -u ${UID} -G blazon -s /sbin/nologin blazon \\
 && chown -R ${UID}:${UID} /data /config
COPY Caddyfile /etc/caddy/Caddyfile
COPY site/ /srv/
USER ${UID}:${UID}
# The port when PORT is not set; a platform that sets PORT gets the server on it (Caddyfile)
EXPOSE 8080
`;
}

/** Vite names the viewer's script, stylesheet and fonts in assets/ by their content (index-CgiCORuA.js); nothing else in the site is named so */
const HASHED = String.raw`^/assets/[^/]+-[A-Za-z0-9_-]{8}\.(css|js|woff2)$`;
/** The pictures and fonts of the site: brand-assets/ and favicons/ hold the brand's, under names that stay the same from one build to the next */
const MEDIA = '*.avif *.gif *.ico *.jpeg *.jpg *.otf *.png *.svg *.ttf *.webp *.woff *.woff2';

export function caddyfile(): string {
  return `# Written by blazon.container. Serves the brand book in /srv over HTTP on PORT, or 8080 when PORT is not set. TLS is for the proxy
# or platform in front of it.
{
	admin off
	auto_https off
	persist_config off
}

:{$PORT:8080} {
	root * /srv
	encode zstd gzip
	file_server

	header {
		X-Content-Type-Options nosniff
		Referrer-Policy strict-origin-when-cross-origin
	}

	# Caching. The viewer's script, stylesheet and fonts in assets/ are named by their content, so a new build gives new names and a
	# browser may keep them for a year.
	@hashed path_regexp ${HASHED}
	header @hashed Cache-Control "public, max-age=31536000, immutable"

	# The brand's pictures and fonts keep their names when they change, so a browser keeps them for a day.
	@media {
		path ${MEDIA}
		not path_regexp ${HASHED}
	}
	header @media Cache-Control "public, max-age=86400"

	# The page, brand.json and the rest change with every build under the same name: a browser asks again each time, and gets
	# 304 Not Modified when nothing changed.
	@other {
		not path ${MEDIA}
		not path_regexp ${HASHED}
	}
	header @other Cache-Control no-cache
}
`;
}

export function readme(title: string | undefined): string {
  const image = imageName(title);
  const book = bookOf(title);
  return `A folder that docker build turns into an image serving ${book}. blazon.container wrote it from the built site.

  Dockerfile   the image: Caddy 2 on Alpine, run as user ${UID}, not root
  Caddyfile    the web server's settings
  site/        a copy of the built site

Build the site in the project folder, then build the image in this folder and run it:

  blazon build
  docker build -t ${image} .
  docker run -p 8080:8080 ${image}

Then open http://localhost:8080/.

The port. The server listens on PORT when it is set, and on 8080 when it is not. A platform that sets PORT for the container gets the
server on that port with no change. To try it here:

  docker run -e PORT=9000 -p 9000:9000 ${image}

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
`;
}
