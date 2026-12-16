import path from 'node:path';
import type { ViteDevServer } from 'vite';
import pc from '../../core/colors.js';
import { isSourceCheckout, resolveMcpLaunch } from '../../core/mcp-config.js';
import { loadProject } from '../project.js';
import { startDevServer } from '../../server/dev-server.js';
import { startMcpCompanion, stopWithServer } from '../../server/dev-mcp.js';
import { BlazonError, UsageError, busyPort } from '../errors.js';

export interface DevOptions {
  strictPort?: boolean;
  host?: string | boolean;
  /** Also serve the brand over MCP: `port` 0 takes a free one; `root` is the package that holds mcp/dist/index.js (default: this blazon). */
  mcp?: { port: number; root?: string };
}

/** The built MCP server file, or the usage error that says how to get one. */
function requireMcpEntry(root?: string): string {
  const launch = resolveMcpLaunch(root);
  if (launch.built) return launch.args[0]!;
  throw new UsageError(
    isSourceCheckout(root)
      ? 'the MCP server is not built (mcp/dist/index.js is missing): run npm run build:mcp, or leave out --mcp.'
      : 'the MCP server file mcp/dist/index.js is missing from this blazon, so the install is incomplete: reinstall it (npm install @iksnerd/blazon), or leave out --mcp.',
  );
}

export async function runDev(cwd: string = process.cwd(), portOverride?: number, options: DevOptions = {}): Promise<ViteDevServer> {
  const config = await loadProject(cwd, portOverride ? { port: portOverride } : undefined);
  const mcpEntry = options.mcp ? requireMcpEntry(options.mcp.root) : undefined;
  let server: ViteDevServer;
  try {
    server = await startDevServer(config, cwd, options);
  } catch (err) {
    // Vite's own sentence, "Port 3977 is already in use", is the only sign that the port was the reason
    if (options.strictPort && err instanceof Error && /already in use/.test(err.message)) throw busyPort(config.port);
    throw err;
  }
  if (options.mcp && mcpEntry) {
    try {
      const companion = await startMcpCompanion(mcpEntry, path.resolve(cwd), { port: options.mcp.port });
      stopWithServer(server, companion);
      console.log(`  ${pc.dim('➜')}  ${pc.bold('MCP:')}     ${pc.cyan(companion.url)}\n`);
    } catch (err) {
      await server.close();
      throw new BlazonError(err instanceof Error ? err.message : String(err));
    }
  }
  return server;
}
