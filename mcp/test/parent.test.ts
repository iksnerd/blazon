// watchParent ends a server whose parent is gone. The interval is injected so no test waits two seconds.

import { spawn } from 'node:child_process';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { parentPidFrom, watchParent } from '../src/parent.js';

const stops: Array<() => void> = [];

afterEach(() => {
  for (const stop of stops.splice(0)) stop();
});

/** A process that lives until `end()` and whose exit has been seen when `exited` settles. */
function shortLivedProcess() {
  const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' });
  const exited = new Promise<void>((done) => child.once('exit', () => done()));
  return { pid: child.pid!, exited, end: () => child.kill('SIGKILL') };
}

describe('watchParent', () => {
  it('calls onGone once the process is gone', async () => {
    const parent = shortLivedProcess();
    const onGone = vi.fn();
    stops.push(watchParent(parent.pid, onGone, { intervalMs: 10 }));
    parent.end();
    await parent.exited;
    await vi.waitFor(() => expect(onGone).toHaveBeenCalledTimes(1), { timeout: 5000 });
  });

  it('never calls onGone while the process lives', async () => {
    const parent = shortLivedProcess();
    const onGone = vi.fn();
    stops.push(watchParent(parent.pid, onGone, { intervalMs: 5 }));
    await new Promise((done) => setTimeout(done, 100));
    parent.end();
    await parent.exited;
    expect(onGone).not.toHaveBeenCalled();
  });

  it('stops polling when the returned function is called', async () => {
    const parent = shortLivedProcess();
    const onGone = vi.fn();
    const stop = watchParent(parent.pid, onGone, { intervalMs: 5 });
    stop();
    parent.end();
    await parent.exited;
    await new Promise((done) => setTimeout(done, 100));
    expect(onGone).not.toHaveBeenCalled();
  });
});

describe('parentPidFrom', () => {
  it('reads a positive integer', () => {
    expect(parentPidFrom('4321')).toBe(4321);
  });

  it.each([undefined, '', '0', '-5', '1.5', 'abc', '12abc', '1e3'])('ignores %j', (value) => {
    expect(parentPidFrom(value)).toBeUndefined();
  });
});
