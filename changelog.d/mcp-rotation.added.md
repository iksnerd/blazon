`blazon-mcp --http` accepts a second token, `MCP_SERVER_TOKEN_PREVIOUS`, so a
deployment can rotate its token without downtime, and `--legacy reject`, which
answers a client from before MCP revision 2026-07-28 with the unsupported-version
error instead of serving it. `createBrandMcp` takes the same two as `previousToken`
and `legacy`.
