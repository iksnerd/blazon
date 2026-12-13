import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { RESOLUTIONS } from './prepare-core.mjs';

export { RESOLUTIONS };
const freeze = (v) => {
  if (v && typeof v === 'object' && !Object.isFrozen(v)) {
    Object.freeze(v);
    Object.values(v).forEach(freeze);
  }
  return v;
};
const fail = (code, message) => Object.assign(new Error(message), { code });

export function createExportJob({ render, onEvent = () => {}, tmpRoot = os.tmpdir() }) {
  let active = null;

  async function publish(src, dir, name) {
    const final = path.join(dir, name);
    const part = path.join(dir, `.${name}.${process.pid}.${Date.now()}.part`);
    try {
      await fs.copyFile(src, part, fs.constants.COPYFILE_EXCL);
      try {
        await fs.link(part, final); // atomic, fails with EEXIST: never overwrites
      } catch (e) {
        if (!['EPERM', 'ENOTSUP', 'EXDEV'].includes(e.code)) throw e;
        await fs.copyFile(part, final, fs.constants.COPYFILE_EXCL); // FS without hard links
      }
    } finally {
      await fs.rm(part, { force: true });
    }
    return final;
  }

  async function run(shot, workDir, signal) {
    const { destination, resolution, name } = shot.exportOptions ?? {};
    let last = 0;
    const result = await render(shot, {
      signal,
      workDir,
      onProgress: (p) => {
        last = Math.max(last, Math.min(1, Number(p) || 0));
        onEvent({ type: 'progress', revision: shot.revision, fraction: last });
      },
    });
    signal.throwIfAborted();
    const rel = path.relative(workDir, path.resolve(result?.file ?? ''));
    if (!result?.file || rel.startsWith('..') || path.isAbsolute(rel)) throw fail('bad-output', 'Render did not produce a file in its work directory');
    const base = path
      .basename(String(name || 'blazon-export'))
      .replace(/\.mp4$/i, '')
      .replace(/[^\w.-]+/g, '-');
    return publish(result.file, destination, `${base}-${resolution}.mp4`);
  }

  return {
    get busy() {
      return !!active;
    },
    cancel(revision) {
      if (!active || (revision !== undefined && revision !== active.revision)) return false;
      active.controller.abort();
      return true;
    },
    async start(input) {
      if (active) return { ok: false, code: 'busy' };
      const shot = freeze(structuredClone(input)); // frozen copy; later edits cannot affect this job
      const { destination, resolution } = shot.exportOptions ?? {};
      const controller = new AbortController();
      active = { revision: shot.revision, controller };
      let workDir;
      try {
        if (!Object.hasOwn(RESOLUTIONS, resolution)) throw fail('bad-resolution', 'Choose 720p, 1080p or UHD');
        if (!path.isAbsolute(destination ?? '')) throw fail('bad-destination', 'Choose a destination folder');
        if (!(await fs.stat(destination)).isDirectory()) throw fail('bad-destination', 'Destination is not a folder');
        await fs.access(destination, fs.constants.W_OK);
        workDir = await fs.mkdtemp(path.join(tmpRoot, 'blazon-export-'));
        const file = await run(shot, workDir, controller.signal);
        onEvent({ type: 'done', revision: shot.revision, file });
        return { ok: true, file };
      } catch (e) {
        const cancelled = controller.signal.aborted;
        const message = e.code === 'EEXIST' ? 'A file with that name already exists' : e.message;
        onEvent({ type: cancelled ? 'cancelled' : 'error', revision: shot.revision, code: e.code, message });
        return { ok: false, code: cancelled ? 'cancelled' : (e.code ?? 'error'), message };
      } finally {
        if (workDir) await fs.rm(workDir, { recursive: true, force: true });
        active = null;
      }
    },
  };
}
