import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { closeChrome, recordChromePid } from '../../../src/shipped/shared/chrome.js';

// A plugin call has 60 s. Playwright's own close can take 30 s of that under load, so the plugins close through closeChrome, which kills
// Chrome by the pid it recorded at launch. These tests use a stand-in browser, so nothing waits for a real Chrome or a real 30 s.

const launch = vi.hoisted(() => vi.fn());
vi.mock('playwright-core', () => ({ chromium: { launch } }));

interface Fake {
  browser: never;
  close: ReturnType<typeof vi.fn>;
}

/** A browser that reports `pid` as its main process and whose close() takes `closeTakes` (a promise that never settles for a hung one). */
function fakeBrowser(pid: number | undefined, closeTakes: Promise<void>, extra: Record<string, unknown> = {}): Fake {
  const close = vi.fn(() => closeTakes);
  const session = {
    send: async () => ({ processInfo: pid === undefined ? [{ type: 'gpu', id: 1 }] : [{ type: 'gpu', id: 1 }, { type: 'browser', id: pid }] }),
    detach: async () => undefined,
  };
  const browser = { close, contexts: () => [], newBrowserCDPSession: async () => session, ...extra } as never;
  return { browser, close };
}

describe('closeChrome', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(process.stderr, 'write').mockReturnValue(true);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('kills the recorded pid of a Chrome whose close never finishes, after the bound', async () => {
    const { browser } = fakeBrowser(4242, new Promise<void>(() => undefined));
    await recordChromePid(browser);
    const kill = vi.fn();
    const done = closeChrome(browser, { closeMs: 100, killWaitMs: 50, kill });
    await vi.advanceTimersByTimeAsync(99);
    expect(kill).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(2);
    expect(kill).toHaveBeenCalledExactlyOnceWith(4242);
    await vi.advanceTimersByTimeAsync(50);
    await done;
  });

  it('does not kill a Chrome that closes in time', async () => {
    const { browser, close } = fakeBrowser(4242, Promise.resolve());
    await recordChromePid(browser);
    const kill = vi.fn();
    await closeChrome(browser, { closeMs: 100, killWaitMs: 50, kill });
    expect(close).toHaveBeenCalledOnce();
    expect(kill).not.toHaveBeenCalled();
  });

  it('does not throw, and kills nothing, when the pid was never recorded', async () => {
    const { browser } = fakeBrowser(undefined, new Promise<void>(() => undefined));
    await recordChromePid(browser);
    const kill = vi.fn();
    const done = closeChrome(browser, { closeMs: 100, killWaitMs: 50, kill });
    await vi.advanceTimersByTimeAsync(150);
    await done;
    expect(kill).not.toHaveBeenCalled();
  });

  it('does not throw when close() rejects', async () => {
    const { browser } = fakeBrowser(4242, Promise.reject(new Error('already gone')));
    const kill = vi.fn();
    await expect(closeChrome(browser, { closeMs: 100, killWaitMs: 50, kill })).resolves.toBeUndefined();
    expect(kill).not.toHaveBeenCalled();
  });
});

describe('a plugin that fails after it launched Chrome', () => {
  afterEach(() => vi.restoreAllMocks());

  it('still closes Chrome', async () => {
    // The setup file has already loaded the real playwright-core through test/support/chrome.ts, so the plugin is loaded again under the mock
    vi.resetModules();
    const { drawPdf } = await import('../../../src/shipped/press-kit/pdf.js');
    const { browser, close } = fakeBrowser(4242, Promise.resolve(), {
      newPage: async () => {
        throw new Error('the page crashed');
      },
    });
    launch.mockResolvedValue(browser);
    await expect(drawPdf({} as never, { BLAZON_CHROME: process.execPath })).rejects.toThrow('the page crashed');
    expect(close).toHaveBeenCalledOnce();
  });
});
