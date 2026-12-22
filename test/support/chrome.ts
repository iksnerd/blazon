import fs from 'node:fs';
import { chromium, type Browser } from 'playwright-core';
import { closeChrome, recordChromePid } from '../../src/shipped/shared/chrome.js';
import { CHROME_LAUNCH_TIMEOUT_MS } from './chrome-limits.js';

// The one place a test starts and closes Chrome. It sets the time limit of the start and remembers every browser it started, so that
// test/support/browser-setup.ts can close what a file left open, including when its test or hook threw: a Chrome left behind keeps
// its CPU and a /tmp/playwright_chromiumdev_profile-* folder.

const MAC_CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
/** The Chrome the tests start: BLAZON_CHROME, else the installed one on macOS; empty when there is none, and the test skips. */
export const CHROME = process.env.BLAZON_CHROME || (fs.existsSync(MAC_CHROME) ? MAC_CHROME : '');

const open = new Set<Browser>();

/** Starts the Chrome at `executablePath`; throws, and Playwright kills the process, when it is not up in CHROME_LAUNCH_TIMEOUT_MS. */
export async function launchBrowser(executablePath: string): Promise<Browser> {
  const browser = await chromium.launch({ executablePath, timeout: CHROME_LAUNCH_TIMEOUT_MS });
  open.add(browser);
  browser.on('disconnected', () => open.delete(browser));
  await recordChromePid(browser);
  return browser;
}

/**
 * Closes a browser from `launchBrowser`: its contexts (and their pages) first, then Chrome, for at most CHROME_CLOSE_MS. A Chrome that has
 * not exited by then is killed, with its helpers, by the process group Playwright started it in (its own pid), never by name, and the call
 * waits CHROME_KILL_WAIT_MS more for Playwright to see it gone. It never throws and never takes longer than the two together, which is well
 * under a test file's afterAll limit.
 *
 * A hung shutdown is cleanup, not a test result. This runs in afterAll, after every assertion of the file passed. On a loaded machine
 * Chrome's own exit took 11 to 30 s (the main process runnable for seconds with its pages gone, then a helper holding the stdio pipe
 * Playwright waits on), and the file failed with a HookTimeoutError on output that was right. What the file checks is the pages it drew;
 * how long Chrome takes to exit says nothing about them, so the kill is reported on stderr and the file passes.
 */
export async function closeBrowser(browser: Browser | undefined): Promise<void> {
  if (!browser) return; // a file whose beforeAll did not get as far as starting one
  try {
    await closeChrome(browser);
  } finally {
    open.delete(browser);
  }
}

/** Closes every browser started here and still open. Never throws: a close that hangs is killed and reported, and the run goes on. */
export async function closeLaunched(): Promise<void> {
  await Promise.all([...open].map((browser) => closeBrowser(browser)));
}
