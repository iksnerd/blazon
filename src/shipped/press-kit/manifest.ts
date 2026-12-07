import { createHash } from 'node:crypto';
import type { Entry } from '../shared/folder.js';

// press-kit.json: what a website needs to list the kit's files without opening them. One record for each file, by path, with its
// kind, a short label, its type, its size and its SHA-256. It holds no date, so a rebuild gives the same bytes. The kit's own copy
// cannot hold the zip's hash (the zip holds the manifest), so the zip is described in `<name>.manifest.json` beside it, the same
// manifest with a `zip` record added. The schema is press-kit.schema.json, in the plugin's folder.

export const KINDS = ['logo', 'color', 'font', 'doc', 'pdf', 'image', 'social-card', 'brand-book', 'other'] as const;
export type Kind = (typeof KINDS)[number];

/** What the plugin knows of a file beyond its bytes: set by whoever put it in the kit; a file not described is classed by its path */
export interface Described {
  kind: Kind;
  role: string;
  width?: number;
  height?: number;
  alt?: string;
}

const MIME: Record<string, string> = {
  svg: 'image/svg+xml',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  avif: 'image/avif',
  pdf: 'application/pdf',
  json: 'application/json',
  css: 'text/css',
  html: 'text/html',
  txt: 'text/plain',
};
const RASTER_OR_SVG = new Set(['image/svg+xml', 'image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/avif']);

/** The most code points an `alt` may hold, as in a sidecar and the schema */
const ALT_MAX = 200;

/** An alt text from brand data: one plain line of up to 200 characters, or undefined. The sidecar checks the same, but a plugin trusts no brand.json. */
export function altOf(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const alt = value.trim();
  return alt !== '' && [...alt].length <= ALT_MAX && !/[\r\n]/.test(alt) ? alt : undefined;
}

/** The kind and label of a file the plugin writes itself, by its path */
function described(path: string): Described {
  if (path.startsWith('colors/')) return { kind: 'color', role: { json: 'Colors, as JSON', css: 'Colors, as CSS', txt: 'Colors, as text' }[path.split('.').pop()!] ?? 'Colors' };
  if (path === 'fonts.txt') return { kind: 'font', role: 'Fonts and their licenses' };
  if (path === 'about.txt') return { kind: 'doc', role: 'Name, description and boilerplate' };
  if (path === 'README.txt') return { kind: 'doc', role: 'What is in the kit' };
  if (path === 'index.html') return { kind: 'doc', role: 'The kit as one web page' };
  if (path === 'logos/logos.txt') return { kind: 'doc', role: 'What the brand states about each logo' };
  if (path.endsWith('.pdf')) return { kind: 'pdf', role: 'One-page summary' };
  return { kind: 'other', role: 'File' };
}

const sha256 = (data: Buffer): string => createHash('sha256').update(data).digest('hex');
const bufferOf = (data: Buffer | string): Buffer => (Buffer.isBuffer(data) ? data : Buffer.from(data, 'utf-8'));

export interface ManifestFile extends Described {
  path: string;
  mime: string;
  bytes: number;
  sha256: string;
}

/** The manifest of the kit's files (every entry, press-kit.json itself not among them), sorted by path. `what` describes the files the plugin knows more about. */
export function manifestOf(name: string, entries: Entry[], what: ReadonlyMap<string, Described>): { schema: 1; name: string; files: ManifestFile[] } {
  const files = entries.map(([path, content]): ManifestFile => {
    const data = bufferOf(content);
    const mime = MIME[path.split('.').pop()!.toLowerCase()] ?? 'application/octet-stream';
    const { kind, role, width, height, alt } = what.get(path) ?? described(path);
    return {
      path,
      kind,
      role,
      mime,
      bytes: data.length,
      sha256: sha256(data),
      ...(RASTER_OR_SVG.has(mime) && width !== undefined && height !== undefined && width > 0 && height > 0 && { width, height }),
      ...(alt !== undefined && { alt }),
    };
  });
  files.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  return { schema: 1, name, files };
}

/** A manifest as the bytes written: two-space JSON and a final newline */
export const manifestText = (manifest: object): string => `${JSON.stringify(manifest, null, 2)}\n`;

/** The manifest that sits beside the zip: the kit's, with the zip's own name, size and hash */
export function zipManifestText(manifest: ReturnType<typeof manifestOf>, zipFile: string, zip: Buffer): string {
  return manifestText({ schema: manifest.schema, name: manifest.name, zip: { file: zipFile, bytes: zip.length, sha256: sha256(zip) }, files: manifest.files });
}
