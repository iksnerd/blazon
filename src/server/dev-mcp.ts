import { spawn } from 'node:child_process';
import { constants } from 'node:os';
import readline from 'node:readline';
import type { ViteDevServer } from 'vite';

/** How long blazon-mcp has to say where it listens before `blazon dev --mcp` gives up. */
export const MCP_STARTUP_TIMEOUT_MS = 10_000;

const LISTENING = /^blazon-mcp listening on (http:\/\/\S+)$/;
/** All the child needs: where to find programs and a home, the temp folder and locale, and blazon's own settings. Never a token. */
const CHILD_ENV = /^(PATH|HOME|TMPDIR|LANG|BLAZON_.*)$/;

export interface McpCompanion {
  /** The address blazon-mcp reported, `http://127.0.0.1:<port>/mcp`. */
  url: string;
  /** Ends the child. Safe to call more than once and after the child is gone. */
  stop(): void;
}

/**
 * Starts blazon-mcp (`entry`, the built mcp/dist/index.js) over HTTP for one brand folder, on loopback with no token, and waits for the
 * line in which it says where it listens. `port` 0 takes a free port. Rejects, with the child ended, when it exits first or stays silent.
 * src cannot import mcp/, so the server runs as a child process.
 */
export function startMcpCompanion(entry: string, brand: string, options: { port: number; startupTimeoutMs?: number }): Promise<McpCompanion> {
  const env = Object.fromEntries(Object.entries(process.env).filter(([name, value]) => CHILD_ENV.test(name) && value !== undefined));
  // SIGKILL runs no handler here, so the child watches this process and ends itself when it is gone (mcp/src/parent.ts).
  env.BLAZON_MCP_PARENT_PID = String(process.pid);
  const child = spawn(process.execPath, [entry, '--brand', brand, '--http', '--port', String(options.port), '--no-auth'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  const stop = (): void => {
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGTERM');
  };
  // The pipes are read to their end and dropped, so a server that logs never blocks on a full pipe.
  child.stdout!.resume();
  const lines = readline.createInterface({ input: child.stderr! });

  return new Promise((resolve, reject) => {
    let lastLine = '';
    const fail = (message: string): void => {
      clearTimeout(timer);
      stop();
      reject(new Error(`${message}${lastLine === '' ? '' : `: ${lastLine}`}`));
    };
    const timer = setTimeout(() => fail('blazon-mcp did not say where it listens in time'), options.startupTimeoutMs ?? MCP_STARTUP_TIMEOUT_MS);
    lines.on('line', (line) => {
      const url = LISTENING.exec(line)?.[1];
      if (url === undefined) {
        if (line.trim() !== '') lastLine = line.trim();
        return;
      }
      clearTimeout(timer);
      lines.close();
      child.stderr!.resume();
      child.off('exit', onExit);
      resolve({ url, stop });
    });
    const onExit = (code: number | null, signal: NodeJS.Signals | null): void => fail(`blazon-mcp exited (${signal ?? `status ${code}`}) before it listened`);
    child.once('exit', onExit);
    child.once('error', (error) => fail(`blazon-mcp could not be started (${error.message})`));
  });
}

/**
 * Ends the child with the dev server: when the server closes, when the process exits, and on SIGINT or SIGTERM (which end the process
 * after the server has closed). No path leaves the child running.
 */
export function stopWithServer(server: ViteDevServer, companion: McpCompanion): void {
  const onSignal = (signal: NodeJS.Signals): void => {
    companion.stop();
    void server.close().finally(() => process.exit(128 + constants.signals[signal]));
  };
  process.on('exit', companion.stop);
  process.on('SIGINT', onSignal);
  process.on('SIGTERM', onSignal);
  server.httpServer?.once('close', () => {
    companion.stop();
    process.off('exit', companion.stop);
    process.off('SIGINT', onSignal);
    process.off('SIGTERM', onSignal);
  });
}
