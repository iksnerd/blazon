import fs from 'node:fs';
import path from 'node:path';
import type { Browser } from 'playwright-core';
import pc from '../../core/colors.js';
import { BlazonError, UsageError } from '../errors.js';
import { loadProject } from '../project.js';
import { resolveCategories } from '../../core/assets/categories.js';
import { imageSize, type PixelSize } from '../../core/assets/image-size.js';
import { MAX_IMAGE_BYTES, MAX_IMAGE_SIDE } from '../../core/assets/limits.js';
import { ASSET_TYPES } from '../../core/assets/scanner.js';
import { inProject, inProjectOrApproved, outsideMessage } from '../../core/confine.js';
import { humanize } from '../../core/names.js';
import { launchShrinker, shrinkImage, SHRINKABLE } from './shrink-image.js';

const CATEGORY = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;
const REVIEW_NOTE = 'blazon add guessed the title from the file name; confirm the wording.';

interface ImageSize extends PixelSize {
  bytes: number;
}

interface Addition {
  source: string;
  /** Absolute */
  target: string;
  sidecar: string;
  sidecarWritten: boolean;
  content: Buffer;
  resized?: { from: ImageSize; to: ImageSize };
  /** Why an image over the limits was copied as it is */
  note?: string;
}

/** Anything at this path, a dangling link included. */
const isTaken = (file: string): boolean => fs.lstatSync(file, { throwIfNoEntry: false }) !== undefined;

const slugOf = (name: string): string =>
  name
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const isAnimated = (content: Buffer, mediaType: string): boolean =>
  (mediaType === 'image/png' && content.includes('acTL')) || (mediaType === 'image/webp' && content.includes('ANIM'));

/** The folder new files of `category` go into (its own `dir`, else `assets/<category>`), and every folder the catalog reads it from. */
function foldersOf(category: string, assets: Record<string, unknown> | undefined, assetsDir: string, cwd: string): { into: string; readFrom: string[] } {
  const { roots, problems } = resolveCategories(assets, cwd);
  const problem = problems.find((found) => found.path === category || found.path === `assets.${category}.dir`);
  if (problem)
    throw new UsageError(`the "${category}" category in blazon.json is not usable: ${problem.message}`, 'Fix its entry under assets in blazon.json.', 'invalid-option-value');
  const usual = path.resolve(cwd, assetsDir, category);
  const own = Object.hasOwn(roots, category) ? roots[category]!.dir : undefined;
  if (!own && !inProjectOrApproved(cwd, usual)) throw new UsageError(outsideMessage('the category folder', path.relative(cwd, usual)), undefined, 'invalid-option-value');
  return { into: own ?? usual, readFrom: own ? [own, usual] : [usual] };
}

/** What adding one image will write. It reads and checks only. */
function planned(source: string, folders: { into: string; readFrom: string[] }, earlier: Addition[], cwd: string): Addition {
  if (!fs.statSync(source, { throwIfNoEntry: false })?.isFile()) throw new UsageError(`there is no file "${source}"`, 'Give the path of an image file.', 'no-file');
  const extension = path.extname(source).toLowerCase();
  if (!Object.hasOwn(ASSET_TYPES, extension))
    throw new UsageError(`"${source}" is not an image blazon reads`, `Give one of ${Object.keys(ASSET_TYPES).join(', ')}.`, 'invalid-option-value');
  const stem = slugOf(path.basename(source, path.extname(source)));
  if (stem === '') throw new UsageError(`"${source}" has no letter or digit to make a file name from`, 'Rename the file first.', 'invalid-option-value');

  const target = path.join(folders.into, stem + extension);
  const taken = folders.readFrom.map((folder) => path.join(folder, stem + extension)).find(isTaken);
  if (taken || earlier.some((addition) => addition.target === target))
    throw new UsageError(
      `${path.relative(cwd, taken ?? target)} ${taken ? 'already exists' : 'is the name of two of these images'}`,
      'Rename the image, then add it again.',
      'file-exists',
    );

  const sidecar = path.join(folders.into, `${stem}.json`);
  const sidecarWritten = !isTaken(sidecar) && !earlier.some((addition) => addition.sidecar === sidecar);
  return { source, target, sidecar, sidecarWritten, content: fs.readFileSync(source) };
}

/** Shrinks each raster image over the limits, in memory; one Chrome for all of them, started only when there is one to shrink. */
async function shrinkOversized(additions: Addition[], env: NodeJS.ProcessEnv): Promise<void> {
  let browser: Browser | undefined;
  let hasTried = false;
  try {
    for (const addition of additions) {
      const { format, mediaType } = ASSET_TYPES[path.extname(addition.target)]!;
      if (format === 'svg') continue;
      const size = imageSize(format, addition.content);
      const isOversized = addition.content.length > MAX_IMAGE_BYTES || (size !== undefined && Math.max(size.width, size.height) > MAX_IMAGE_SIDE);
      if (!isOversized) continue;
      if (!SHRINKABLE.includes(mediaType) || isAnimated(addition.content, mediaType)) {
        addition.note = `copied unchanged: it is over the limits, and blazon cannot shrink ${isAnimated(addition.content, mediaType) ? 'an animated image' : `a ${format} image`}`;
        continue;
      }
      if (!hasTried) {
        hasTried = true;
        browser = await launchShrinker(env);
      }
      if (!browser) {
        addition.note = 'copied unchanged: it is over the limits, and no Chrome could be started to shrink it (install Google Chrome, or set BLAZON_CHROME)';
        continue;
      }
      let content: Buffer;
      try {
        content = await shrinkImage(browser, addition.content, mediaType);
      } catch (err) {
        throw new BlazonError(`Chrome could not shrink "${addition.source}": ${(err as Error).message.split('\n')[0]}`, 'Check that the file opens as an image.');
      }
      const shrunk = imageSize(format, content);
      if (size && shrunk) addition.resized = { from: { ...size, bytes: addition.content.length }, to: { ...shrunk, bytes: content.length } };
      addition.content = content;
    }
  } finally {
    await browser?.close();
  }
}

/**
 * `blazon add <images...> <category>`: copies the images into the category's folder under lowercase hyphenated names, shrinking a raster
 * image over the limits, and writes a sidecar marked needs-review where there is none. Everything is checked and shrunk before the first
 * write, and no file is overwritten. Returns the exit status.
 */
export async function runAdd(words: string[], options: { dir?: string; json?: boolean; env?: NodeJS.ProcessEnv } = {}): Promise<number> {
  const images = words.slice(0, -1);
  const category = words.at(-1);
  if (images.length === 0 || category === undefined)
    throw new UsageError('give one or more images and then the category', 'Run blazon add <images...> <category>, such as blazon add hero.jpg photography.', 'missing-argument');
  if (!CATEGORY.test(category))
    throw new UsageError(`"${category}" is not a category name`, 'Use one folder name of letters, digits, hyphens and underscores, such as photography.', 'invalid-option-value');
  const cwd = path.resolve(options.dir ?? process.cwd());
  const config = await loadProject(cwd);
  if (!inProject(cwd, path.resolve(cwd, config.assetsDir))) throw new UsageError(outsideMessage('assetsDir', config.assetsDir), undefined, 'invalid-option-value');
  const folders = foldersOf(category, config.assets as Record<string, unknown> | undefined, config.assetsDir, cwd);

  const additions: Addition[] = [];
  for (const image of images) additions.push(planned(image, folders, additions, cwd));
  await shrinkOversized(additions, options.env ?? process.env);

  fs.mkdirSync(folders.into, { recursive: true });
  for (const { target, content, sidecar, sidecarWritten } of additions) {
    fs.writeFileSync(target, content, { flag: 'wx' });
    if (!sidecarWritten) continue;
    const title = humanize(path.basename(sidecar, '.json'));
    fs.writeFileSync(sidecar, `${JSON.stringify({ title, review: { status: 'needs-review', note: REVIEW_NOTE } }, null, 2)}\n`, { flag: 'wx' });
  }

  const shown = (file: string): string => path.relative(cwd, file).split(path.sep).join('/');
  if (options.json) {
    const added = additions.map(({ source, target, sidecar, sidecarWritten, resized, note }) => ({
      source,
      file: shown(target),
      sidecar: shown(sidecar),
      sidecarWritten,
      ...(resized && { resized }),
      ...(note !== undefined && { note }),
    }));
    process.stdout.write(`${JSON.stringify({ command: 'add', passed: true, added })}\n`);
    return 0;
  }
  console.log();
  for (const { target, sidecarWritten, resized, note } of additions) {
    const change = resized ? pc.dim(`  shrunk from ${resized.from.width}x${resized.from.height} to ${resized.to.width}x${resized.to.height}`) : '';
    console.log(`  ${pc.green('added')}  ${shown(target)}${change}`);
    if (note) console.log(`         ${pc.yellow(note)}`);
    if (!sidecarWritten) console.log(pc.dim('         its sidecar was there and is unchanged'));
  }
  console.log(pc.dim('\n  New sidecars are marked needs-review: check each title, then set review.status to ok.\n'));
  return 0;
}
