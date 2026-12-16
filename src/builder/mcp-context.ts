import fs from 'node:fs';
import path from 'node:path';
import { BLAZON_VERSION } from '../core/version.js';

// The files `blazon build` writes next to the brand copy in the MCP bundle so that the folder is a Docker build context (RFC 0009 section 8):
// a Dockerfile that installs the blazon that built the book, the files Docker leaves out, two reverse-proxy snippets, a pod example and a README.
// Nothing here holds a date, an absolute path or a token, so the same blazon gives the same bytes.

/** The folder of the bundle that holds the brand sources, and that the Dockerfile copies to /srv/brand. */
export const MCP_BUNDLE_BRAND_DIR = 'brand';

/**
 * Equal to examples/mcp-container/Dockerfile except for the pinned `ARG BLAZON_PACKAGE` line; test/docs/mcp-container-documented.test.ts holds the
 * two together with the copy in the manual.
 */
export function mcpDockerfile(version: string): string {
  return `# The brand MCP server for a deployment: blazon-mcp over HTTP, in a container.
#
# Build from the folder that holds this file and a \`brand/\` folder (your tokens, guidelines and assets):
#   docker build --build-arg BLAZON_PACKAGE=@iksnerd/blazon@<version> -t acme-brand-mcp .
# Run it with the token from your platform's secret store, never from a build argument or an ENV line:
#   docker run -e MCP_SERVER_TOKEN -p 8081:8081 acme-brand-mcp --allowed-host brand.acme.example
#
# The arguments after the image name replace CMD, so name every host clients use to reach the server with --allowed-host.
FROM node:24-slim

# Pin the version. It should be the one that built the static site, so the two agree on the brand.
ARG BLAZON_PACKAGE=@iksnerd/blazon@${version}
# The bind mount lets a build install a tarball from the build context (BLAZON_PACKAGE=/ctx/blazon.tgz) without keeping it in a layer.
RUN --mount=type=bind,source=.,target=/ctx npm install --global --omit=dev --no-audit --no-fund "\${BLAZON_PACKAGE}" \\
 && npm cache clean --force

COPY --chown=node:node brand/ /srv/brand/

USER node
WORKDIR /srv/brand
EXPOSE 8081
HEALTHCHECK --interval=30s --timeout=3s CMD node -e "fetch('http://127.0.0.1:8081/healthz',{headers:{host:'localhost'}}).then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"

ENTRYPOINT ["blazon-mcp", "--brand", "/srv/brand", "--http", "--host", "0.0.0.0", "--port", "8081"]
CMD ["--allowed-host", "localhost"]
`;
}

const DOCKERIGNORE = `# Not part of the image: the notes and the examples next to the Dockerfile. The manifest stays; it records the blazon version and the digest.
README.txt
proxy/
pod.example.yaml
`;

const CADDY_SNIPPET = `# Put this inside the site block of your Caddyfile, next to the file_server or reverse_proxy that serves the static book.
# Caddy passes the client's Host header to the upstream unchanged; header_up says so on purpose, because the server answers 403 to a Host
# it was not told with --allowed-host. flush_interval -1 turns response buffering off.
handle /mcp* {
	reverse_proxy 127.0.0.1:8081 {
		header_up Host {host}
		flush_interval -1
		transport http {
			response_header_timeout 300s
			read_timeout 300s
		}
	}
}
`;

const NGINX_SNIPPET = `# Put this inside the server block of nginx.conf, next to the location that serves the static book.
# nginx sends its upstream's name as Host unless told otherwise, and the server answers 403 to a Host it was not told with --allowed-host.
location /mcp {
    proxy_pass http://127.0.0.1:8081;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_buffering off;
    proxy_read_timeout 300s;
}
`;

function podExample(version: string): string {
  return `# A Kubernetes Pod that runs the image built from this folder. The token comes from a Secret at run time, never a literal.
# Create the Secret from your secret store, not from a file you commit:
#   kubectl create secret generic acme-brand-mcp --from-literal=token="$MCP_SERVER_TOKEN"
# blazon ${version} built the brand in this folder; the image installs that version.
apiVersion: v1
kind: Pod
metadata:
  name: acme-brand-mcp
  labels:
    app: acme-brand-mcp
spec:
  securityContext:
    runAsNonRoot: true
    runAsUser: 1000
  containers:
    - name: brand-mcp
      image: registry.acme.example/acme-brand-mcp:${version}
      args: ["--allowed-host", "brand.acme.example"]
      ports:
        - containerPort: 8081
      env:
        - name: MCP_SERVER_TOKEN
          valueFrom:
            secretKeyRef:
              name: acme-brand-mcp
              key: token
      readinessProbe:
        httpGet:
          path: /healthz
          port: 8081
          httpHeaders:
            - name: Host
              value: localhost
      livenessProbe:
        httpGet:
          path: /healthz
          port: 8081
          httpHeaders:
            - name: Host
              value: localhost
      securityContext:
        allowPrivilegeEscalation: false
`;
}

function readme(version: string): string {
  return `The brand MCP server for this book: a Docker build context
=============================================================

This folder was written by "blazon build" (blazon ${version}). It holds the brand sources the MCP server reads, in brand/, and what is
needed to build an image that serves them. The image runs blazon-mcp ${version}, the version that built the book, on exactly these sources.
blazon-mcp-bundle.json lists the files and a digest of their paths and bytes.

Build and run
-------------

  docker build -t acme-brand-mcp .
  docker run -e MCP_SERVER_TOKEN -p 8081:8081 acme-brand-mcp --allowed-host brand.acme.example

The token comes from the environment at run time, from your platform's secret store. Never pass it as a build argument or an ENV line:
an image layer keeps both. Name every host that clients use to reach the server with --allowed-host.

To rotate the token, set the new one as MCP_SERVER_TOKEN and the old one as MCP_SERVER_TOKEN_PREVIOUS, redeploy, move the clients, and
remove MCP_SERVER_TOKEN_PREVIOUS at the next deploy.

The image installs @iksnerd/blazon@${version} from the npm registry. To install a tarball from this folder instead, copy it here and run:

  docker build --build-arg BLAZON_PACKAGE=/ctx/blazon.tgz -t acme-brand-mcp .

Keep this folder private
------------------------

brand/ holds your source files. Never serve this folder from the static host, and never commit it to a public repository.

Behind Caddy or nginx
---------------------

One proxy can serve the static book and send /mcp to the container on port 8081. Add proxy/Caddyfile.snippet to your Caddyfile, or
proxy/nginx.conf.snippet to your nginx server block. Both pass the original Host header, allow requests of 300 seconds or more and
switch response buffering off.

On Kubernetes, pod.example.yaml runs the image with the token from a Secret.
`;
}

/** Writes the Dockerfile, the proxy snippets, the pod example and the README into the bundle folder, which already holds brand/ and the manifest. */
export function writeMcpContext(bundleDir: string, version: string = BLAZON_VERSION): void {
  const files: Record<string, string> = {
    Dockerfile: mcpDockerfile(version),
    '.dockerignore': DOCKERIGNORE,
    'proxy/Caddyfile.snippet': CADDY_SNIPPET,
    'proxy/nginx.conf.snippet': NGINX_SNIPPET,
    'pod.example.yaml': podExample(version),
    'README.txt': readme(version),
  };
  for (const [name, text] of Object.entries(files)) {
    const dest = path.join(bundleDir, name);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, text);
  }
}
