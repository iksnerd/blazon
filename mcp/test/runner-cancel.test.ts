// The runner stops a blazon child only when no caller still waits for it. Each fake program records its pid and holds on a file the test
// removes, so nothing here depends on a timer.

import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { tempDir } from '../../test/support/project.js';
import { BlazonError, BlazonRunner, RunnerBusyError } from '../src/blazon.js';
import { fakeBlazon } from './support.js';

/** A fake blazon that writes `<first argument>.pid`, then waits while `hold` exists. */
function heldBlazon() {
  const dir = tempDir('blazon-mcp-hold-');
  const hold = path.join(dir, 'hold');
  fs.writeFileSync(hold, '');
  const bin = fakeBlazon(`echo $$ > "${dir}/$1.pid"\nwhile [ -e "${hold}" ]; do sleep 0.02; done\necho '{"kind":"brand","path":"'$1'"}'`);
  const pidFile = (name: string) => path.join(dir, `${name}.pid`);
  return {
    bin,
    release: () => fs.rmSync(hold),
    pidFile,
    started: (name: string) => vi.waitFor(() => expect(fs.existsSync(pidFile(name))).toBe(true)),
    pid: (name: string) => Number(fs.readFileSync(pidFile(name), 'utf8')),
  };
}

const isAlive = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

describe('BlazonRunner cancellation', () => {
  it('leaves a shared run alive when one of two callers cancels', async () => {
    const fake = heldBlazon();
    const runner = new BlazonRunner({ bin: fake.bin, brand: process.cwd(), cacheMs: 600_000 });
    const first = new AbortController();
    const second = new AbortController();
    const cancelled = runner.run(['a'], { signal: first.signal });
    const kept = runner.run(['a'], { signal: second.signal });
    await fake.started('a');
    first.abort();
    await expect(cancelled).rejects.toThrow(new BlazonError('The request was cancelled.'));
    expect(isAlive(fake.pid('a'))).toBe(true);
    fake.release();
    await expect(kept).resolves.toMatchObject({ document: { path: 'a' } });
  });

  it('kills the child when the last caller cancels', async () => {
    const fake = heldBlazon();
    const runner = new BlazonRunner({ bin: fake.bin, brand: process.cwd(), cacheMs: 600_000 });
    const first = new AbortController();
    const second = new AbortController();
    const one = runner.run(['a'], { signal: first.signal });
    const two = runner.run(['a'], { signal: second.signal });
    await fake.started('a');
    first.abort();
    await expect(one).rejects.toBeInstanceOf(BlazonError);
    expect(isAlive(fake.pid('a'))).toBe(true);
    second.abort();
    await expect(two).rejects.toThrow('The request was cancelled.');
    await vi.waitFor(() => expect(isAlive(fake.pid('a'))).toBe(false));
    fake.release();
  });

  it('does not keep a cancelled run in the cache', async () => {
    const fake = heldBlazon();
    const runner = new BlazonRunner({ bin: fake.bin, brand: process.cwd(), cacheMs: 600_000 });
    const controller = new AbortController();
    const cancelled = runner.run(['a'], { signal: controller.signal });
    await fake.started('a');
    controller.abort();
    await expect(cancelled).rejects.toBeInstanceOf(BlazonError);
    fake.release();
    await expect(runner.run(['a'])).resolves.toMatchObject({ document: { path: 'a' } });
  });

  it('rejects a call whose signal is already aborted without starting blazon', async () => {
    const fake = heldBlazon();
    const runner = new BlazonRunner({ bin: fake.bin, brand: process.cwd() });
    await expect(runner.run(['a'], { signal: AbortSignal.abort() })).rejects.toThrow('The request was cancelled.');
    expect(fs.existsSync(fake.pidFile('a'))).toBe(false);
    fake.release();
  });

  it('never starts a queued run whose caller cancelled', async () => {
    const fake = heldBlazon();
    const runner = new BlazonRunner({ bin: fake.bin, brand: process.cwd(), maxParallel: 1 });
    const running = runner.run(['a']);
    await fake.started('a');
    const controller = new AbortController();
    const queued = runner.run(['b'], { signal: controller.signal });
    controller.abort();
    await expect(queued).rejects.toThrow('The request was cancelled.');
    fake.release();
    await running;
    // c queues behind where b was: when it has run, b would have run first if it had stayed in the queue
    await runner.run(['c']);
    expect(fs.existsSync(fake.pidFile('b'))).toBe(false);
  });
});

describe('BlazonRunner queue bound', () => {
  it('refuses a run beyond maxWaiting and finishes the others', async () => {
    const fake = heldBlazon();
    const runner = new BlazonRunner({ bin: fake.bin, brand: process.cwd(), maxParallel: 1, maxWaiting: 1 });
    const running = runner.run(['a']);
    await fake.started('a');
    const waiting = runner.run(['b']);
    const refused = runner.run(['c']);
    await expect(refused).rejects.toBeInstanceOf(RunnerBusyError);
    await expect(refused).rejects.toBeInstanceOf(BlazonError);
    await expect(refused).rejects.toThrow(/busy.*try again/i);
    fake.release();
    await expect(running).resolves.toMatchObject({ document: { path: 'a' } });
    await expect(waiting).resolves.toMatchObject({ document: { path: 'b' } });
  });

  it('allows 16 waiting runs by default', async () => {
    const fake = heldBlazon();
    const runner = new BlazonRunner({ bin: fake.bin, brand: process.cwd(), maxParallel: 1, cacheMs: 0 });
    const running = runner.run(['a']);
    await fake.started('a');
    const waiting = Array.from({ length: 16 }, (_, i) => runner.run([`w${i}`]));
    await expect(runner.run(['extra'])).rejects.toBeInstanceOf(RunnerBusyError);
    fake.release();
    await Promise.all([running, ...waiting]);
  });
});
