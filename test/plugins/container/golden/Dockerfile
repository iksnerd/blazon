# Written by blazon.container. Build it from this folder: docker build -t acme-brand .
# Caddy 2 on Alpine, by its major tag: README.txt says how to pin a digest instead.
FROM caddy:2-alpine
LABEL org.opencontainers.image.title="Acme" \
      org.opencontainers.image.description="The Acme brand book, served by Caddy"
# The official image runs as root. Caddy writes to XDG_DATA_HOME and XDG_CONFIG_HOME (/data and /config here) even with HTTPS off, so
# the user it runs as owns them.
RUN addgroup -S -g 10001 blazon \
 && adduser -S -D -H -u 10001 -G blazon -s /sbin/nologin blazon \
 && chown -R 10001:10001 /data /config
COPY Caddyfile /etc/caddy/Caddyfile
COPY site/ /srv/
USER 10001:10001
# The port when PORT is not set; a platform that sets PORT gets the server on it (Caddyfile)
EXPOSE 8080
