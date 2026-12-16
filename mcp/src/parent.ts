const DEFAULT_INTERVAL_MS = 2000;

/** The process id in `BLAZON_MCP_PARENT_PID`, or undefined when it is unset or not a positive integer. */
export function parentPidFrom(value: string | undefined): number | undefined {
  if (value === undefined || !/^[1-9]\d*$/.test(value)) return undefined;
  const pid = Number(value);
  return Number.isSafeInteger(pid) ? pid : undefined;
}

/**
 * Calls `onGone` once, when process `pid` no longer exists. `blazon dev --mcp` starts this server and cannot end it when it is killed
 * with SIGKILL, so the server watches its parent instead. Returns a function that stops the polling.
 */
export function watchParent(pid: number, onGone: () => void, options: { intervalMs?: number } = {}): () => void {
  const timer = setInterval(() => {
    try {
      process.kill(pid, 0);
    } catch (error) {
      // EPERM means the process exists but belongs to someone else.
      if ((error as NodeJS.ErrnoException).code === 'EPERM') return;
      clearInterval(timer);
      onGone();
    }
  }, options.intervalMs ?? DEFAULT_INTERVAL_MS);
  timer.unref();
  return () => clearInterval(timer);
}
