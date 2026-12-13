import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createExportJob } from './export-job.mjs';

const shot = (dest, extra = {}) => ({
  revision: 3,
  input: 'a.svg',
  presetId: 'genesis',
  overrides: {},
  exportOptions: { destination: dest, resolution: '720p', name: 'logo', ...extra },
});
const fake =
  (wait = 0) =>
  async (s, { workDir, signal, onProgress }) => {
    onProgress(0.5);
    await new Promise((r) => setTimeout(r, wait));
    signal.throwIfAborted();
    const file = path.join(workDir, 'out.mp4');
    await fs.writeFile(file, 'mp4');
    return { file };
  };

test('publishes, never overwrites, cleans work dir', async () => {
  const dest = await fs.mkdtemp(path.join(os.tmpdir(), 'exp-'));
  const events = [];
  const job = createExportJob({ render: fake(), onEvent: (e) => events.push(e.type) });
  assert.equal((await job.start(shot(dest))).ok, true);
  assert.deepEqual(events, ['progress', 'done']);
  assert.equal((await job.start(shot(dest))).ok, false); // EEXIST
  assert.deepEqual(await fs.readdir(dest), ['logo-720p.mp4']);
});

test('1080p is a size an export can name, and an unknown size is refused before any work', async () => {
  const dest = await fs.mkdtemp(path.join(os.tmpdir(), 'exp-'));
  const job = createExportJob({ render: fake() });
  assert.equal((await job.start(shot(dest, { resolution: '1080p' }))).ok, true);
  assert.deepEqual(await fs.readdir(dest), ['logo-1080p.mp4']);
  const refused = await job.start(shot(dest, { resolution: '1440p' }));
  assert.deepEqual([refused.ok, refused.code, refused.message], [false, 'bad-resolution', 'Choose 720p, 1080p or UHD']);
});

test('one job at a time and cancel leaves nothing', async () => {
  const dest = await fs.mkdtemp(path.join(os.tmpdir(), 'exp-'));
  const job = createExportJob({ render: fake(50) });
  const first = job.start(shot(dest));
  assert.equal((await job.start(shot(dest))).code, 'busy');
  assert.equal(job.cancel(3), true);
  assert.equal((await first).code, 'cancelled');
  assert.deepEqual(await fs.readdir(dest), []);
  assert.equal(job.busy, false);
});

test('shot is frozen copy', async () => {
  const dest = await fs.mkdtemp(path.join(os.tmpdir(), 'exp-'));
  let seen;
  const job = createExportJob({
    render: async (s, o) => {
      seen = s;
      return fake()(s, o);
    },
  });
  const input = shot(dest);
  await job.start(input);
  assert.ok(Object.isFrozen(seen) && Object.isFrozen(seen.exportOptions) && seen !== input);
});
