import fs from 'node:fs';
import { chromium, type Browser, type Page } from 'playwright-core';
import { Cannot } from './plugin.js';

// The browser the plugins that draw with one share. It is apart from plugin.ts so that a plugin that never draws reads no
// BLAZON_CHROME, and its manifest does not have to list it.

/** How long `closeChrome` waits for Chrome to shut down by itself. A plugin call has 60 s; Playwright's own close can take 30 s under load. */
export const CHROME_CLOSE_MS = 8_000;
/** After the kill, how long `closeChrome` waits for Playwright to see the process gone. */
export const CHROME_KILL_WAIT_MS = 4_000;

/** The process id of each browser's Chrome, as Chrome itself reports it; Playwright's Browser does not expose its process. */
const pids = new WeakMap<Browser, number>();

const INSTALL_HINT = 'install Google Chrome, or set BLAZON_CHROME to a Chrome or Chromium program';

/**
 * The browser: the program BLAZON_CHROME names, else the Google Chrome installed on this computer. It never downloads one.
 * `what` completes "no browser to ...", such as "print with".
 */
export async function launchChrome(env: NodeJS.ProcessEnv, what: string): Promise<Browser> {
  const named = env.BLAZON_CHROME;
  if (named) {
    if (!isProgram(named)) throw new Cannot(`no browser to ${what}: BLAZON_CHROME names ${named}, which is not a program; ${INSTALL_HINT}`);
    return recordChromePid(await chromium.launch({ executablePath: named }));
  }
  let browser: Browser;
  try {
    browser = await chromium.launch({ channel: 'chrome' });
  } catch {
    throw new Cannot(`no browser to ${what}: ${INSTALL_HINT}`);
  }
  return recordChromePid(browser);
}

/** Remembers the pid of `browser`'s main process for `closeChrome`, and returns the browser. A failed read is reported, not thrown: the browser is fine. */
export async function recordChromePid(browser: Browser): Promise<Browser> {
  try {
    const session = await browser.newBrowserCDPSession();
    const { processInfo } = (await session.send('SystemInfo.getProcessInfo')) as { processInfo: { type: string; id: number }[] };
    const main = processInfo.find((p) => p.type === 'browser');
    if (main) pids.set(browser, main.id);
    await session.detach();
  } catch (error) {
    // Without the pid a hung close can only be reported, not killed (closeChrome says so)
    process.stderr.write(`could not read the pid of the Chrome just started: ${(error as Error).message}\n`);
  }
  return browser;
}

/** Waits until the page's fonts and images are loaded, so what is drawn next has them. An image that cannot be decoded is not waited for. */
export async function waitForFontsAndImages(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((image) => image.decode().catch(() => undefined)));
  });
}

export interface CloseOptions {
  closeMs?: number;
  killWaitMs?: number;
  /** Ends the process group of a Chrome that did not exit; a fake in a test. */
  kill?: (pid: number) => void;
}

const settle = <T>(promise: Promise<T>, ms: number): Promise<boolean> => {
  let timer: NodeJS.Timeout | undefined;
  return Promise.race([
    promise.then(
      () => true,
      () => true,
    ),
    new Promise<boolean>((resolve) => (timer = setTimeout(() => resolve(false), ms))),
  ]).finally(() => clearTimeout(timer));
};

/**
 * Closes a browser from `launchChrome`: its contexts (and their pages) first, then Chrome, for at most `closeMs`. A Chrome that has not
 * exited by then is killed, with its helpers, by the process group Playwright started it in (its own pid), never by name, and the call
 * waits `killWaitMs` more for Playwright to see it gone. It never throws: a close that hangs is reported on standard error, not made the
 * plugin's failure, and it ends well inside the host's budget for one call.
 */
export async function closeChrome(browser: Browser, options: CloseOptions = {}): Promise<void> {
  const { closeMs = CHROME_CLOSE_MS, killWaitMs = CHROME_KILL_WAIT_MS, kill = killProcessGroup } = options;
  const shutdown = (async () => {
    await Promise.all(browser.contexts().map((context) => context.close().catch(() => undefined)));
    await browser.close();
  })();
  if (await settle(shutdown, closeMs)) return;
  const pid = pids.get(browser);
  process.stderr.write(`Chrome did not exit in ${closeMs / 1000}s; killing it (pid ${pid ?? 'unknown'})\n`);
  if (pid !== undefined) kill(pid);
  if (!(await settle(shutdown, killWaitMs))) process.stderr.write(`Chrome (pid ${pid ?? 'unknown'}) was still not gone ${killWaitMs / 1000}s after the kill\n`);
}

/** SIGKILL to Chrome's process group, which Playwright makes it lead (a detached spawn), so its helpers go too; to the process alone if not. */
function killProcessGroup(pid: number): void {
  try {
    process.kill(-pid, 'SIGKILL');
  } catch {
    try {
      process.kill(pid, 'SIGKILL');
    } catch {
      // gone already
    }
  }
}

function isProgram(file: string): boolean {
  try {
    fs.accessSync(file, fs.constants.X_OK);
    return fs.statSync(file).isFile();
  } catch {
    return false;
  }
}
