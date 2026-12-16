# The brand MCP server for a deployment: blazon-mcp over HTTP, in a container.
#
# Build from the folder that holds this file and a `brand/` folder (your tokens, guidelines and assets):
#   docker build --build-arg BLAZON_PACKAGE=@iksnerd/blazon@<version> -t acme-brand-mcp .
# Run it with the token from your platform's secret store, never from a build argument or an ENV line:
#   docker run -e MCP_SERVER_TOKEN -p 8081:8081 acme-brand-mcp --allowed-host brand.acme.example
#
# The arguments after the image name replace CMD, so name every host clients use to reach the server with --allowed-host.
FROM node:24-slim

# Pin the version. It should be the one that built the static site, so the two agree on the brand.
ARG BLAZON_PACKAGE=@iksnerd/blazon
# The bind mount lets a build install a tarball from the build context (BLAZON_PACKAGE=/ctx/blazon.tgz) without keeping it in a layer.
RUN --mount=type=bind,source=.,target=/ctx npm install --global --omit=dev --no-audit --no-fund "${BLAZON_PACKAGE}" \
 && npm cache clean --force

COPY --chown=node:node brand/ /srv/brand/

USER node
WORKDIR /srv/brand
EXPOSE 8081
HEALTHCHECK --interval=30s --timeout=3s CMD node -e "fetch('http://127.0.0.1:8081/healthz',{headers:{host:'localhost'}}).then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"

ENTRYPOINT ["blazon-mcp", "--brand", "/srv/brand", "--http", "--host", "0.0.0.0", "--port", "8081"]
CMD ["--allowed-host", "localhost"]
