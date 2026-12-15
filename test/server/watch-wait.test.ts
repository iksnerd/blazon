import { describe, it, expect, vi, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import type { ViteDevServer } from 'vite';
import { starterProject } from '../support/init-project';
import { loadConfig } from '../../src/core/config/index.js';
import { createBlazonVitePlugin } from '../../src/server/plugin.js';

// After a config reload that moves a folder, the update waits until the watcher reports the new folder, so an edit made as soon as the page
// has the update is not lost. The watcher is a stand-in and the test decides when the folder is watched, so no timing is involved.

afterEach(() => vi.useRealTimers());

function fakeWatcher() {
  const handlers = new Map<string, (file: string) => void>();
  const watchedFolders = new Set<string>();
  let polls = 0;
  let onPoll: (count: number) => void = () => {};
  return {
    folderWatched: (folder: string) => watchedFolders.add(folder),
    onPoll: (callback: (count: number) => void) => (onPoll = callback),
    emit: (event: string, file: string) => handlers.get(event)?.(file),
    watcher: {
      add() {},
      unwatch() {},
      on(event: string, handler: (file: string) => void) {
        handlers.set(event, handler);
      },
      getWatched() {
        onPoll(++polls);
        return Object.fromEntries([...watchedFolders].map((folder) => [folder, []]));
      },
    },
  };
}

describe('the dev server waits for a moved folder to be watched', () => {
  it('sends the update only once the watcher reports the new folder', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const project = await starterProject();
    const extras = path.join(project, 'extras');
    fs.mkdirSync(extras);

    const fake = fakeWatcher();
    const sent: { watchedAtSend: boolean }[] = [];
    let extrasWatched = false;
    const devServer = {
      watcher: fake.watcher,
      middlewares: { use() {} },
      ws: { send: () => sent.push({ watchedAtSend: extrasWatched }) },
      httpServer: undefined,
    } as unknown as ViteDevServer;
    const plugin = createBlazonVitePlugin(await loadConfig(project), project);
    (plugin.configureServer as (server: ViteDevServer) => void)(devServer);

    const config = path.join(project, 'blazon.json');
    fs.writeFileSync(config, fs.readFileSync(config, 'utf-8').replace('"tokensDir": "./tokens"', '"tokensDir": "./extras"'));
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    // The wait has polled the watcher twice: it saw the folder missing, slept, and looked again
    const waiting = new Promise<void>((resolve) => fake.onPoll((count) => count >= 2 && resolve()));
    const updated = vi.waitFor(() => expect(sent.length).toBeGreaterThan(0), { timeout: 5000, interval: 5 });
    fake.emit('change', config);
    await vi.advanceTimersByTimeAsync(75);
    while (sent.length === 0 && !(await Promise.race([waiting.then(() => true), vi.advanceTimersByTimeAsync(10).then(() => false)]))) {
      // The reload is still being read from disk: step the clock until the wait starts
    }
    expect(sent).toEqual([]);

    extrasWatched = true;
    fake.folderWatched(extras);
    await vi.advanceTimersByTimeAsync(10);
    await updated;
    expect(sent.map((one) => one.watchedAtSend)).toEqual([true]);
  });
});
