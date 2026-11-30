import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from '../../support/spawn';
import { tempDir } from '../../support/project';
import { ROOT_DIR } from '../support/spec.js';

// What the container tests share: a small built site with the kinds of file a real one has (the page, brand.json, the viewer's
// content-named script and font in assets/, brand pictures, a binary favicon), and blazon.container run as blazon runs it.

export const ENTRY = path.join(ROOT_DIR, 'src/shipped/container/main.ts');
export const TSX = pathToFileURL(path.join(ROOT_DIR, 'node_modules/tsx/dist/esm/index.mjs')).href;
export const PNG = fs.readFileSync(path.join(ROOT_DIR, 'test/support/pixel-180.png'));

export const brandOf = (title: string | null = 'Acme') => ({ format: 'blazon-brand', version: 2, ...(title !== null && { brand: { title } }), tokens: [] });

/** A logo big enough that Caddy compresses it (it leaves out a response under 512 bytes) */
export const LOGO = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 20">${'<rect width="100" height="20" fill="#0055CC"/>'.repeat(20)}</svg>\n`;

/** A site as blazon build lays one out */
export function makeSite(): string {
  const site = tempDir('blazon-container-site-');
  const files: Record<string, string | Buffer> = {
    'index.html': '<!doctype html>\n<html><head><title>Acme</title><script type="module" src="./assets/index-CgiCORuA.js"></script></head><body><div id="root"></div></body></html>\n',
    'brand.json': `${JSON.stringify(brandOf())}\n`,
    'assets/index-CgiCORuA.js': 'console.log("Acme");\n',
    'assets/geist-latin-wght-normal-BgDaEnEv.woff2': Buffer.from([0x77, 0x4f, 0x46, 0x32, 0x00, 0x01, 0x00, 0x00, 0xff, 0xfe]),
    'brand-assets/logos/acme.svg': LOGO,
    'favicons/favicon-tabs.png': PNG,
  };
  for (const [file, data] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(site, file)), { recursive: true });
    fs.writeFileSync(path.join(site, file), data);
  }
  return site;
}

export interface Ran {
  status: number | null;
  stdout: string;
  findings: { code: string; severity: string; path: string; message: string }[];
  out: string;
}

/** One build request on standard input, as blazon sends it. `umask` runs the plugin under that umask (through sh). */
export function run({ site, options = {}, brand = brandOf(), out = tempDir('blazon-container-out-'), umask }: { site?: string; options?: unknown; brand?: object; out?: string; umask?: string }): Ran {
  const input = JSON.stringify({ v: 2, type: 'build', ...(site !== undefined && { site_dir: site }), out_dir: out, brand, options });
  const env = { PATH: '/usr/bin:/bin', HOME: os.homedir() };
  const ran =
    umask === undefined
      ? spawnSync(process.execPath, ['--import', TSX, ENTRY], { input, encoding: 'utf-8', env })
      : spawnSync('/bin/sh', ['-c', `umask ${umask} && exec "$0" --import "$1" "$2"`, process.execPath, TSX, ENTRY], { input, encoding: 'utf-8', env });
  return { status: ran.status, stdout: ran.stdout, findings: ran.status === 0 ? JSON.parse(ran.stdout).findings : [], out };
}

/** Every file under `dir` by its path with `/`, in path order, with its bytes */
export function filesOf(dir: string): Record<string, Buffer> {
  const files: Record<string, Buffer> = {};
  const walk = (sub: string) => {
    for (const name of fs.readdirSync(path.join(dir, sub)).sort((a, b) => (a < b ? -1 : 1))) {
      const rel = sub === '' ? name : `${sub}/${name}`;
      if (fs.statSync(path.join(dir, rel)).isDirectory()) walk(rel);
      else files[rel] = fs.readFileSync(path.join(dir, rel));
    }
  };
  walk('');
  return files;
}
