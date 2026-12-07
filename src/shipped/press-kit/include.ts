import fs from 'node:fs';
import path from 'node:path';
import { siteFile } from '../shared/site.js';
import type { Described } from './manifest.js';
import { finding, type Finding, type Include } from './options.js';

// The outputs of other build plugins that the `include` option puts in the kit. Blazon writes each plugin into <tokens_dir>/<id>/ before
// it starts the next, so a plugin's output is there only when it is listed earlier in the config. The id is the plugin's name; a plugin
// listed with `as` writes to another folder and is not found.

interface Source {
  /** The plugin whose output it is, which must be listed before press-kit */
  plugin: string;
  /** Which of its files go in */
  wants: RegExp;
  /** The folder of the kit they go in */
  folder: string;
  described: Described;
}

const SOURCES: Record<Include, Source> = {
  'brand-book': { plugin: 'blazon.print-book', wants: /^brand-book[a-z-]*\.pdf$/, folder: 'books', described: { kind: 'brand-book', role: 'Brand book, as a PDF' } },
  'social-cards': { plugin: 'blazon.social-cards', wants: /\.png$/, folder: 'social', described: { kind: 'social-card', role: 'Social card' } },
};

export interface Included {
  kitPath: string;
  data: Buffer;
  described: Described;
}

/**
 * The files each wanted plugin left in `tokensDir`. A plugin with none gets a warning naming it. A file older than `tokens.json` was not
 * written by this build, which writes the token files before it runs any plugin: its plugin is listed after this one (or not at all), and
 * the file is a previous build's. It is still bundled, with a warning. Without a `tokens.json` there is nothing to compare with.
 */
export function readIncluded(tokensDir: string | undefined, include: readonly Include[]): { files: Included[]; findings: Finding[] } {
  const files: Included[] = [];
  const findings: Finding[] = [];
  const builtAt = tokensDir ? fs.statSync(path.join(tokensDir, 'tokens.json'), { throwIfNoEntry: false })?.mtimeMs : undefined;
  for (const name of include) {
    const { plugin, wants, folder, described } = SOURCES[name];
    const found = tokensDir ? names(path.join(tokensDir, plugin)).filter((file) => wants.test(file)) : [];
    const read = found.flatMap((file) => {
      const data = siteFile(tokensDir!, `${plugin}/${file}`);
      return data ? [{ file, item: { kitPath: `${folder}/${file}`, data, described: { ...described, ...pngSize(data) } } }] : [];
    });
    if (read.length === 0)
      findings.push(
        finding(
          'include-missing',
          'warning',
          'options.include',
          `include "${name}" found no file in the folder of ${plugin}, so the kit holds none; list ${plugin} before blazon.press-kit in plugins, and keep it free of \`as\`. A plugin listed after it may leave the previous build's files, which are then bundled`,
        ),
      );
    const stale = builtAt === undefined ? [] : read.filter(({ file }) => fs.statSync(path.join(tokensDir!, plugin, file)).mtimeMs < builtAt);
    if (stale.length > 0)
      findings.push(
        finding(
          'include-stale',
          'warning',
          'options.include',
          `include "${name}": ${stale.map(({ file }) => file).join(', ')} in the folder of ${plugin} ${stale.length === 1 ? 'is' : 'are'} older than this build's token files, so ${stale.length === 1 ? 'it is' : 'they are'} from an earlier build; list ${plugin} before blazon.press-kit in plugins`,
        ),
      );
    files.push(...read.map(({ item }) => item));
  }
  return { files, findings };
}

const names = (dir: string): string[] => (fs.statSync(dir, { throwIfNoEntry: false })?.isDirectory() ? fs.readdirSync(dir).sort() : []);

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** A PNG's size from its header (the signature, then an IHDR chunk), or undefined for a file that is not one or states no size */
function pngSize(data: Buffer): { width: number; height: number } | undefined {
  if (data.length < 24 || !data.subarray(0, 8).equals(PNG_SIGNATURE) || data.toString('ascii', 12, 16) !== 'IHDR') return undefined;
  const [width, height] = [data.readUInt32BE(16), data.readUInt32BE(20)];
  return width > 0 && height > 0 ? { width, height } : undefined;
}
