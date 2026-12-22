import fs from 'node:fs';
import { inProject } from './confine.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Finding } from '../types/index.js';
import { finding } from './checker/catalogue.js';
import { DEFAULT_CONFIG } from './config/defaults.js';

// The starter is a neutral placeholder brand, `examples/starter/`, copied by `blazon init` (RFC 0003). A file that is still the
// starter's, byte for byte, is text nobody has written yet (RFC 0001 §4, `starter-file-unchanged`). There is one copy: from source
// the starter is that folder, and in blazon's package `template/` is it, made by `npm run build-starter`
// when the package is packed and never committed.

/** What a copy of the starter leaves out: a build's output, installed packages and a project's plugin folder. */
const LEFT_OUT = new Set(['dist', 'node_modules', '.blazon', '.DS_Store']);

/** The starter's folder: `examples/starter/` when run from source, else the package's `template/`. */
export function getTemplateDir(): string {
  let dir = path.dirname(fileURLToPath(import.meta.url));
  for (;;) {
    // The source first: a `template/` left in a checkout by `npm pack` must not shadow it
    for (const candidate of [path.join(dir, 'examples', 'starter'), path.join(dir, 'template')]) {
      if (fs.existsSync(path.join(candidate, 'blazon.json'))) return candidate;
    }
    const parent = path.dirname(dir);
    if (parent === dir) return path.resolve(process.cwd(), 'examples', 'starter');
    dir = parent;
  }
}

/**
 * The plugins a copy enables: the ones that need Node only and write files a new book can use at once. blazon's own book
 * (`examples/blazon/`) lists more, and a copy of it is cut to these.
 */
const STARTER_PLUGINS = ['blazon.copy', 'blazon.tailwind', 'blazon.shadcn'];

/**
 * A config as a new book's: its `plugins` list cut to the ones in `STARTER_PLUGINS`, so a first `blazon build` does not need a
 * browser; JSON has no comments, so the others are left out, and the manual (chapter 12) says how to add one. A config already
 * cut comes back as it is.
 *
 * A minimal book (`blazon init --minimal`) also has no pages, no custom sections and no font list: `sections` is empty, and the
 * fonts were files and stylesheets, which a minimal copy does not carry.
 */
export function starterConfig(source: string, { minimal = false }: { minimal?: boolean } = {}): string {
  const config = JSON.parse(source) as { plugins?: { name: string }[]; sections?: string[]; customSections?: unknown; fonts?: unknown; resolver?: unknown };
  if (Array.isArray(config.plugins)) config.plugins = config.plugins.filter((entry) => STARTER_PLUGINS.includes(entry.name));
  if (minimal) {
    config.sections = [];
    delete config.customSections;
    delete config.fonts;
    delete config.resolver;
  }
  return `${JSON.stringify(config, null, 2)}\n`;
}

/**
 * The files of a minimal book, the smallest brand that passes `blazon check` and `blazon build`: the four token files that give the book its
 * colors, radius, spacing and type (without `form.json` the theme's `radius` role does not resolve), the logo folder (both logos, the mark and
 * their sidecars) and the config. There is no dark theme and no resolver (the tokens load as they are), no pages, no fonts, no icons, no
 * social formats, and no `AGENTS.md` or `CLAUDE.md`: that guide describes the pages, the resolver and the dark theme a minimal book does not have.
 */
const MINIMAL_FILES = new Set(['blazon.json', 'tokens/colors.json', 'tokens/form.json', 'tokens/spacing.json', 'tokens/typography.json']);
export const isMinimalFile = (rel: string): boolean => MINIMAL_FILES.has(rel) || rel.startsWith('assets/logos/');

/** The starter's files, as paths relative to its folder. */
export function starterFiles(template: string = getTemplateDir()): string[] {
  return filesUnder(template)
    .map((f) => path.relative(template, f).split(path.sep).join('/'))
    .sort();
}

/**
 * Copies the starter into `dest`, leaving a file that is already there as it is; returns the files it wrote and the ones it kept (absolute).
 * `filter` limits the copy to the files it accepts (relative paths); `minimal` is the filter of a minimal book and its config.
 */
export function copyStarter(
  dest: string,
  template: string = getTemplateDir(),
  { filter, minimal = false }: { filter?: (rel: string) => boolean; minimal?: boolean } = {},
): { written: string[]; kept: string[] } {
  const written: string[] = [];
  const kept: string[] = [];
  const wanted = filter ?? (minimal ? isMinimalFile : () => true);
  for (const rel of starterFiles(template).filter(wanted)) {
    const to = path.join(dest, rel);
    if (fs.existsSync(to)) {
      kept.push(to);
      continue;
    }
    fs.mkdirSync(path.dirname(to), { recursive: true });
    if (rel === 'blazon.json') fs.writeFileSync(to, starterConfig(fs.readFileSync(path.join(template, rel), 'utf-8'), { minimal }));
    else fs.copyFileSync(path.join(template, rel), to);
    written.push(to);
  }
  return { written, kept };
}

const ignoreKey = (line: string): string => line.trim().replace(/^\//, '').replace(/\/+$/, '');

/** The lines a git ignore file needs for the build output: the folder both output folders sit under, or each folder when they do not share one. */
export function buildOutputIgnores(config: { outDir?: unknown; tokensOutDir?: unknown } = {}): string[] {
  const folders = [config.outDir, config.tokensOutDir].map((value, i) =>
    typeof value === 'string' && value.trim() ? value : [DEFAULT_CONFIG.outDir, DEFAULT_CONFIG.tokensOutDir][i]!,
  );
  const parts = folders.map((folder) => path.posix.normalize(folder.split(path.sep).join('/')).replace(/^\.\//, '').replace(/\/+$/, '').split('/'));
  // A folder that leaves the project or is the project itself is not for a project ignore file to name
  const inside = parts.filter((p) => p[0] !== '..' && p[0] !== '.' && p[0] !== '' && !path.isAbsolute(p.join('/')));
  const shared = inside.length === 2 && inside[0]![0] === inside[1]![0] && (inside[0]!.length > 1 || inside[1]!.length > 1) ? [inside[0]![0]!] : inside.map((p) => p.join('/'));
  return [...new Set(shared)].map((line) => `${line}/`);
}

/**
 * Makes sure `dest/.gitignore` ignores the build output (manual chapter 15: keep `dist/` out of git). A missing file is written; an existing one only
 * gets the lines it lacks, at the end, and is never rewritten otherwise. The file comes from here and not from the starter because npm leaves a file named
 * `.gitignore` out of a package. Returns what it did.
 */
export function ensureBuildIgnored(dest: string): { file: string; status: 'created' | 'updated' | 'unchanged'; added: string[] } {
  const file = path.join(dest, '.gitignore');
  let config: { outDir?: unknown; tokensOutDir?: unknown } = {};
  try {
    config = JSON.parse(fs.readFileSync(path.join(dest, 'blazon.json'), 'utf-8')) as typeof config;
  } catch {
    // no readable config yet: the defaults
  }
  const wanted = buildOutputIgnores(config);
  const existing = fs.existsSync(file) ? fs.readFileSync(file, 'utf-8') : undefined;
  const has = new Set((existing ?? '').split(/\r?\n/).map(ignoreKey));
  const added = wanted.filter((line) => !has.has(ignoreKey(line)));
  if (added.length === 0) return { file, status: 'unchanged', added };
  const lead = existing === undefined || existing === '' || existing.endsWith('\n') ? '' : '\n';
  fs.writeFileSync(file, `${existing ?? ''}${lead}${added.join('\n')}\n`);
  return { file, status: existing === undefined ? 'created' : 'updated', added };
}

const same = (a: string, b: string): boolean => {
  try {
    return fs.realpathSync(a) === fs.realpathSync(b);
  } catch {
    return false;
  }
};

/** Whether a folder is, or sits in, another: the repo's own examples are not starters. */
function inside(folder: string, parent: string): boolean {
  try {
    const rel = path.relative(fs.realpathSync(parent), fs.realpathSync(folder));
    return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
  } catch {
    return false;
  }
}

function filesUnder(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (LEFT_OUT.has(entry.name)) return [];
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? filesUnder(full) : entry.isFile() ? [full] : [];
  });
}

const WORDMARK = /(<text\b[^>]*>)[^<]*(<\/text>)/;
const WORDMARK_SIZE = /viewBox="0 0 \d+ 40" width="\d+"/;

const sizeFor = (width: number): string => `viewBox="0 0 ${width} 40" width="${width * 2}"`;

/** The placeholder wordmark with the brand's name in it, its box as wide as the name needs at 28px bold. */
export function nameWordmark(svg: string, name: string): string {
  const text = name.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return svg.replace(WORDMARK, (_, open: string, close: string) => `${open}${text}${close}`).replace(WORDMARK_SIZE, sizeFor(56 + Math.ceil([...name].length * 17)));
}

/** Whether a file is still the starter's. A wordmark differs only in the name `init` wrote into it, so the name is not compared. */
function isStarterCopy(bytes: Buffer, starter: Buffer): boolean {
  if (bytes.equals(starter)) return true;
  const unnamed = (svg: string) => svg.replace(WORDMARK, '$1$2').replace(WORDMARK_SIZE, sizeFor(0));
  const original = starter.toString('utf8');
  return WORDMARK.test(original) && unnamed(bytes.toString('utf8')) === unnamed(original);
}

/**
 * A warning when a configured logo file is byte for byte the starter's: the book would show a placeholder under the
 * brand's name. The `starter-file-unchanged` note says the same in passing, and is easy to miss among the others.
 */
export function starterLogoFindings(cwd: string, logoFiles: string[], template: string = getTemplateDir()): Finding[] {
  const examples = path.basename(path.dirname(template)) === 'examples' ? path.dirname(template) : path.join(template, '..', 'examples');
  if (!fs.existsSync(template) || same(cwd, template) || inside(cwd, examples)) return [];
  const starters = filesUnder(path.join(template, 'assets', 'logos')).map((file) => fs.readFileSync(file));
  return logoFiles.flatMap((file) => {
    const full = path.resolve(cwd, file);
    if (!inProject(cwd, full) || !fs.existsSync(full) || !fs.statSync(full).isFile()) return [];
    const bytes = fs.readFileSync(full);
    if (!starters.some((starter) => isStarterCopy(bytes, starter))) return [];
    const shown = path.relative(cwd, full).split(path.sep).join('/');
    return [
      finding('starter-logo-unchanged', {
        path: file,
        message: `The logo ${shown} is still the starter's placeholder: replace it with the brand's logo.`,
      }),
    ];
  });
}

/**
 * One info finding for each file in the docs, tokens, assets or fonts folder (sidecars included) that is byte for byte the
 * file `blazon init` put there. The fonts folder is `fonts/` beside the config, as `init` makes it. The config is left out,
 */
export function starterFileFindings(cwd: string, folders: { docs: string; tokens: string; assets: string }, template: string = getTemplateDir()): Finding[] {
  const examples = path.basename(path.dirname(template)) === 'examples' ? path.dirname(template) : path.join(template, '..', 'examples');
  if (!fs.existsSync(template) || same(cwd, template) || inside(cwd, examples)) return [];
  const findings: Finding[] = [];
  for (const [name, folder] of Object.entries({ ...folders, fonts: 'fonts' })) {
    const root = path.resolve(cwd, folder);
    for (const file of filesUnder(root)) {
      const original = path.join(template, name, path.relative(root, file));
      if (!fs.existsSync(original) || !isStarterCopy(fs.readFileSync(file), fs.readFileSync(original))) continue;
      const shown = path.relative(cwd, file).split(path.sep).join('/');
      findings.push(finding('starter-file-unchanged', { path: shown, message: `${shown} is still the starter's text: replace it with the brand's own.` }));
    }
  }
  return findings;
}
