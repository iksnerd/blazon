// The address of a brand's MCP server, as the config and `blazon mcp --print-config --url` take it (RFC 0009 section 7).

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/** Why `value` is not an address a client can be told to connect to, as the end of a sentence; undefined when it is one. */
export function mcpUrlProblem(value: string): string | undefined {
  const shape = 'must be an https URL ending in /mcp, such as "https://brand.acme.example/mcp" (http is allowed for localhost only)';
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return shape;
  }
  const secure = url.protocol === 'https:' || (url.protocol === 'http:' && LOCAL_HOSTS.has(url.hostname));
  const plain = url.username === '' && url.password === '' && url.search === '' && url.hash === '';
  return secure && plain && url.pathname.endsWith('/mcp') ? undefined : shape;
}
