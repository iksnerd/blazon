`blazon dev --mcp` no longer leaves the MCP server running when the dev command is killed with SIGKILL or its terminal crashes. The server now ends when its parent process is gone.
