import { createWriter } from './saved-shot.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fork } from 'node:child_process';
import { prepare, writeAssets } from './prepare.mjs';
import { createImportSource } from './import-source.mjs';
import { createExportJob } from './export-job.mjs';

const fields = ['fps', 'angle', 'dolly', 'keyEnergy', 'rimEnergy', 'material', 'lighting', 'polish', 'intensity'];
function recipe(base, edited) {
  const result = { ...base };
  if (edited.resolution) result.resolution = edited.resolution;
  for (const field of fields) result[field] = edited[field];
  if (edited.studio?.enabled !== undefined) result.studio = { ...base.studio, enabled: edited.studio.enabled };
  return result;
}
function render(snapshot, { workDir, signal, onProgress }) {
  signal.throwIfAborted();
  const source = path.join(workDir, 'art.svg'),
    options = path.join(workDir, 'settings.json'),
    target = path.join(workDir, 'movie');
  fs.writeFileSync(source, snapshot.svg);
  fs.writeFileSync(options, JSON.stringify(snapshot.config));
  return new Promise((resolve, reject) => {
    const child = fork(new URL('./render.mjs', import.meta.url), [source, target, options, ...(snapshot.exportOptions.resolution === 'uhd' ? ['--uhd'] : [])], { silent: true });
    let error = '';
    child.stdout.resume();
    child.stderr.on('data', (data) => {
      error = (error + data).slice(-2000);
    });
    const cancel = () => child.kill('SIGTERM');
    signal.addEventListener('abort', cancel, { once: true });
    child.on('message', onProgress);
    child.once('error', reject);
    child.once('close', (code) => {
      signal.removeEventListener('abort', cancel);
      if (code === 0) resolve({ file: path.join(target, 'preview.mp4') });
      else reject(new Error(error || 'Render stopped'));
    });
  });
}

// A single editor sends one operation at a time. Cancel can interrupt an export.
export function session({ cwd, out, shot, input, settings }) {
  const walkthrough = shot.settings.smoke ? process.env.BLAZON_SMOKE_IMPORT : undefined;
  const local = (name) => path.join(cwd, name);
  function publish(name, value) {
    fs.writeFileSync(local(name + '.tmp'), JSON.stringify(value));
    fs.renameSync(local(name + '.tmp'), local(name));
  }
  const sources = new Map([[0, { shot, settings }]]);
  const writeShot = createWriter(out);
  const hdr = shot.settings.studio.hdr ? local(shot.settings.studio.hdr) : undefined;
  function save(edited) {
    const source = sources.get(edited.revision ?? 0);
    if (!source) throw new Error('Unknown artwork revision');
    writeShot({ shot: source.shot, settings: recipe(source.settings, edited), resolved: recipe(source.shot.config, edited), hdr });
  }
  function flushSave() {
    const file = local('edited.json');
    if (!fs.existsSync(file)) return;
    const received = local('saving.json');
    fs.renameSync(file, received);
    const edited = JSON.parse(fs.readFileSync(received, 'utf8'));
    try {
      save(edited);
      publish('saved.json', { id: edited.saveId, ok: true });
    } catch (error) {
      publish('saved.json', { id: edited.saveId, ok: false, message: error.message });
    }
  }
  let revision = 0,
    pending,
    closed = false;
  const importer = createImportSource({ prepare: ({ input, overrides }) => prepare(input, overrides, true) });
  // Deliver terminal events only after the renderer has released its temporary directory.
  const job = createExportJob({
    render,
    tmpRoot: cwd,
    onEvent: (event) => {
      if (event.type === 'progress') publish('response.json', event);
    },
  });
  function pruneAssets(current) {
    for (const id of sources.keys()) {
      if (id === current) continue;
      sources.delete(id);
      if (id > 0) fs.rmSync(local('asset-' + id), { recursive: true, force: true });
    }
  }
  function snapshot(edited) {
    const source = sources.get(edited.revision ?? 0);
    if (!source) throw new Error('Unknown artwork revision');
    const config = recipe(source.shot.config, edited);
    if (config.studio.hdr) config.studio = { ...config.studio, hdr: local(source.shot.settings.studio.hdr) };
    return { svg: source.shot.svg, config };
  }
  async function handle(request) {
    if (request.action === 'import') {
      pruneAssets(request.edited.revision ?? 0);
      const overrides = recipe(settings, request.edited);
      if (hdr) overrides.studio = { ...overrides.studio, hdr };
      if (path.extname(request.path).toLowerCase() === '.json') {
        delete overrides.accent;
        delete overrides.background;
      } else delete overrides.theme;
      const result = await importer.stage({ revision: ++revision, path: request.path, overrides });
      if (result.status !== 'staged') throw new Error(result.error || 'Import interrupted');
      const next = result.candidate;
      const folder = 'asset-' + revision;
      fs.mkdirSync(local(folder));
      writeAssets(local(folder), next);
      sources.set(revision, { shot: next, settings: overrides });
      publish('settings.json', {
        ...next.settings,
        walkthrough,
        uhdTest: !!walkthrough && process.env.BLAZON_SMOKE_UHD === '1',
        smoke: !!walkthrough,
        revision,
        folder: 'res://' + folder + '/',
        source: path.basename(request.path),
        output: out,
      });
      publish('response.json', { type: 'loaded' });
    } else if (request.action === 'export') {
      const result = await job.start({
        ...snapshot(request.edited),
        revision,
        exportOptions: { resolution: request.resolution, destination: out, name: 'Blazon-' + Date.now() + '-' + request.edited.fps + 'fps' },
      });
      publish('response.json', result.ok ? { type: 'done', file: result.file } : { type: result.code === 'cancelled' ? 'cancelled' : 'error', message: result.message });
    } else throw new Error('Unknown Studio operation');
  }
  publish('settings.json', { ...shot.settings, narrow: shot.settings.smoke && process.env.BLAZON_NARROW === '1', walkthrough, source: path.basename(input), output: out });
  function poll() {
    if (closed) return;
    flushSave();
    const file = local('request.json');
    if (!fs.existsSync(file)) return;
    fs.renameSync(file, local('received.json'));
    const request = JSON.parse(fs.readFileSync(local('received.json'), 'utf8'));
    if (request.action === 'cancel') {
      if (!job.cancel() && !fs.existsSync(local('response.json'))) publish('response.json', { type: 'cancelled' });
      return;
    }
    if (pending) {
      publish('response.json', { type: 'error', message: 'Studio is busy' });
      return;
    }
    pending = handle(request)
      .catch((e) => publish('response.json', { type: 'error', message: e.message }))
      .finally(() => {
        pending = null;
      });
  }
  const timer = setInterval(() => {
    try {
      poll();
    } catch (e) {
      publish('response.json', { type: 'error', message: e.message });
    }
  }, 80);
  return {
    async close() {
      flushSave();
      closed = true;
      clearInterval(timer);
      job.cancel();
      await pending;
    },
    save,
  };
}
