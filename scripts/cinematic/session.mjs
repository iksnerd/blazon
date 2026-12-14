import { createWriter } from './saved-shot.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fork } from 'node:child_process';
import { prepare, prepareSvg, writeAssets } from './prepare.mjs';
import { studioEdits, lookSettings, lookOf, LOOK_NAMES } from './looks.mjs';
import { createImportSource } from './import-source.mjs';
import { createExportJob } from './export-job.mjs';
import { MESH_DEFAULTS } from './mesh-core.mjs';

const fields = ['fps', 'angle', 'dolly', 'keyEnergy', 'rimEnergy', 'material', 'lighting', 'polish', 'intensity'];
// Newer editor fields. An editor that does not send one leaves the base as it was.
const optional = ['iridescence', 'mist', 'quality', 'lightYaw', 'lightPitch', 'softboxWidth'];
const colors = ['accent', 'background'];
/** The mesh settings the editor's sliders start from. */
const meshValues = ({ config }) => ({ depth: config.depth ?? MESH_DEFAULTS.depth, bevel: config.bevel ?? MESH_DEFAULTS.bevel });
/** The colors the editor changed from the ones the artwork opened with. An untouched color stays out of the recipe, so a brand keeps supplying it. */
export function colorEdits(opened, edited) {
  const result = {};
  for (const key of colors) if (typeof edited[key] === 'string' && opened && edited[key].toLowerCase() !== String(opened[key]).toLowerCase()) result[key] = edited[key];
  return result;
}
export function recipe(base, edited, opened) {
  const result = { ...base, ...colorEdits(opened, edited) };
  if (edited.resolution) result.resolution = edited.resolution;
  for (const field of fields) result[field] = edited[field];
  for (const field of optional) if (edited[field] !== undefined) result[field] = edited[field];
  if (edited.studio) result.studio = studioEdits(base.studio, edited.studio);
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
    const child = fork(
      new URL('./render.mjs', import.meta.url),
      [source, target, options, '--renderer', snapshot.exportOptions.renderer, ...({ uhd: ['--uhd'], '1080p': ['--hd'] }[snapshot.exportOptions.resolution] ?? [])],
      {
        silent: true,
      },
    );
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
export function session({ cwd, out, shot, input, settings, renderer = 'mobile' }) {
  const walkthrough = shot.settings.smoke ? process.env.BLAZON_SMOKE_IMPORT : undefined;
  // A smoke run can name the window it lays out, in points, and the display scale: 1440x900 or 868x1389@2.
  const smokeWindow = shot.settings.smoke && /^\d{3,4}x\d{3,4}(@[123])?$/.test(process.env.BLAZON_SMOKE_WINDOW ?? '') ? process.env.BLAZON_SMOKE_WINDOW : undefined;
  const local = (name) => path.join(cwd, name);
  function publish(name, value) {
    fs.writeFileSync(local(name + '.tmp'), JSON.stringify(value));
    fs.renameSync(local(name + '.tmp'), local(name));
  }
  const sources = new Map([[0, { shot, settings, name: path.basename(input) }]]);
  const writeShot = createWriter(out);
  const hdr = shot.settings.studio.hdr ? local(shot.settings.studio.hdr) : undefined;
  function save(edited) {
    const source = sources.get(edited.revision ?? 0);
    if (!source) throw new Error('Unknown artwork revision');
    const opened = source.shot.settings;
    writeShot({ shot: source.shot, settings: recipe(source.settings, edited, opened), resolved: recipe(source.shot.config, edited, opened), hdr });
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
    const config = recipe(source.shot.config, edited, source.shot.settings);
    if (config.studio.hdr) config.studio = { ...config.studio, hdr: local(source.shot.settings.studio.hdr) };
    return { svg: source.shot.svg, config };
  }
  // What the editor reads: the shot's settings, which artwork folder holds its assets, and the looks it can switch to.
  function publishShot(next, name) {
    publish('settings.json', {
      ...next.settings,
      look: lookOf(next.settings),
      lookNames: LOOK_NAMES,
      ...meshValues(next),
      window: smokeWindow,
      walkthrough,
      uhdTest: !!walkthrough && process.env.BLAZON_SMOKE_UHD === '1',
      smoke: !!walkthrough,
      revision,
      folder: 'res://asset-' + revision + '/',
      source: name,
      output: out,
    });
    publish('response.json', { type: 'loaded' });
  }
  function keepAssets(next, base, name) {
    fs.mkdirSync(local('asset-' + revision));
    writeAssets(local('asset-' + revision), next);
    sources.set(revision, { shot: next, settings: base, name });
  }
  function stageAssets(next, base, name) {
    keepAssets(next, base, name);
    publishShot(next, name);
  }
  async function handle(request) {
    if (request.action === 'look') {
      // The same artwork, prepared again with another look: particles and depth change the mesh and its particle targets.
      const current = sources.get(request.edited.revision ?? 0);
      if (!current) throw new Error('Unknown artwork revision');
      const opened = current.shot.settings;
      const { fps, resolution, quality, lightYaw, lightPitch, softboxWidth, studio } = request.edited;
      const base = lookSettings(current.settings, request.name, { fps, resolution, quality, lightYaw, lightPitch, softboxWidth, studio, ...colorEdits(opened, request.edited) });
      const { theme: _theme, ...config } = base;
      if (hdr && config.studio?.hdr) config.studio = { ...config.studio, hdr };
      const next = await prepareSvg(current.shot.svg, { accent: opened.accent, background: opened.background, ...config }, true);
      pruneAssets(request.edited.revision ?? 0);
      revision++;
      stageAssets(next, base, current.name);
    } else if (request.action === 'remesh') {
      // The same artwork and look with another depth, bevel or particle count. The editor swaps the mesh in place, so no
      // settings are published and nothing reloads. The request's own revision stays until the next operation, because the
      // editor may save before it has read the answer.
      const opened = request.edited.revision ?? 0;
      const current = sources.get(opened);
      if (!current) throw new Error('Unknown artwork revision');
      const { depth, bevel, particles } = request.edited;
      const mesh = { depth, bevel, ...(current.shot.config.particles ? { particles } : {}) };
      const base = { ...current.settings, ...mesh };
      const { accent, background } = current.shot.settings;
      const config = { accent, background, ...current.shot.config, ...mesh };
      if (hdr && config.studio?.hdr) config.studio = { ...config.studio, hdr };
      const next = await prepareSvg(current.shot.svg, config, true);
      pruneAssets(opened);
      revision++;
      keepAssets(next, base, current.name);
      publish('response.json', { type: 'remeshed', revision, folder: 'res://asset-' + revision + '/', ...mesh });
    } else if (request.action === 'import') {
      pruneAssets(request.edited.revision ?? 0);
      const overrides = recipe(settings, request.edited, sources.get(request.edited.revision ?? 0)?.shot.settings);
      if (hdr) overrides.studio = { ...overrides.studio, hdr };
      if (path.extname(request.path).toLowerCase() === '.json') {
        delete overrides.accent;
        delete overrides.background;
      } else delete overrides.theme;
      const result = await importer.stage({ revision: ++revision, path: request.path, overrides });
      if (result.status !== 'staged') throw new Error(result.error || 'Import interrupted');
      stageAssets(result.candidate, overrides, path.basename(request.path));
    } else if (request.action === 'export') {
      const result = await job.start({
        ...snapshot(request.edited),
        revision,
        exportOptions: { renderer, resolution: request.resolution, destination: out, name: 'Blazon-' + Date.now() + '-' + request.edited.fps + 'fps' },
      });
      publish('response.json', result.ok ? { type: 'done', file: result.file } : { type: result.code === 'cancelled' ? 'cancelled' : 'error', message: result.message });
    } else throw new Error('Unknown Studio operation');
  }
  publish('settings.json', {
    ...shot.settings,
    look: lookOf(shot.settings),
    lookNames: LOOK_NAMES,
    ...meshValues(shot),
    narrow: shot.settings.smoke && process.env.BLAZON_NARROW === '1',
    window: smokeWindow,
    walkthrough,
    source: path.basename(input),
    output: out,
  });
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
