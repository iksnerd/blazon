import fs from 'node:fs';
import path from 'node:path';
import { artwork as defaultArtwork } from './artwork.mjs';

const LIMITS = { '.svg': 5_000_000, '.json': 1_000_000 };

function freeze(value) {
  if (value && typeof value === 'object') Object.values(value).forEach(freeze);
  return Object.freeze(value);
}

export function validateSource(file, overrides = {}, artwork = defaultArtwork) {
  if (typeof file !== 'string' || file.includes('\0') || !path.isAbsolute(file)) throw new Error('Expected an absolute file path');
  const ext = path.extname(file).toLowerCase();
  if (!Object.hasOwn(LIMITS, ext)) throw new Error('Choose an SVG or brand.json file');
  const real = fs.realpathSync(file);
  const stat = fs.statSync(real);
  if (path.extname(real).toLowerCase() !== ext || !stat.isFile() || stat.size === 0 || stat.size > LIMITS[ext])
    throw new Error('File is empty, too large or not a regular ' + ext + ' file');
  const { svg } = artwork(real, overrides); // brand.json is validated here, including logo containment
  if (!/<svg[\s>]/i.test(svg)) throw new Error('File is not SVG artwork');
  return real;
}

export function createImportSource({ prepare, artwork = defaultArtwork }) {
  let newest = -1;
  let active = null;
  let committed = null;
  return {
    get preview() {
      return committed;
    },
    async stage({ revision, path: file, presetId = null, overrides = {}, exportOptions = {} }, { signal } = {}) {
      if (!Number.isInteger(revision) || revision <= newest) return { status: 'stale', revision };
      newest = revision;
      active?.abort();
      const ctl = new AbortController();
      active = ctl;
      const relay = () => ctl.abort();
      if (signal?.aborted) ctl.abort();
      signal?.addEventListener('abort', relay, { once: true });
      const superseded = () => revision !== newest || ctl.signal.aborted;
      try {
        const input = validateSource(file, overrides, artwork);
        const shot = freeze({ revision, input, presetId, overrides: structuredClone(overrides), exportOptions: structuredClone(exportOptions) });
        const candidate = await prepare(shot, { signal: ctl.signal });
        if (superseded()) return { status: 'stale', revision };
        committed = { revision, input, candidate };
        return { status: 'staged', revision, input, candidate };
      } catch (error) {
        if (superseded()) return { status: 'stale', revision };
        return { status: 'failed', revision, error: String(error?.message ?? error), preview: committed };
      } finally {
        signal?.removeEventListener('abort', relay);
        if (active === ctl) active = null;
      }
    },
  };
}
