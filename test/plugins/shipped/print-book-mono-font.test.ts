import { spawnSync } from '../../support/spawn';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it, expect, beforeAll } from 'vitest';
import { loadConfig } from '../../../src/core/config/index.js';
import { buildSite } from '../../../src/builder/site-builder.js';
import { ROOT_DIR } from '../support/spec.js';
import { tempDir } from '../../support/project';
import { starterProject } from '../../support/init-project';

// The print book sets code in the brand's `mono` font role. The viewer's own stylesheet falls back to Menlo, and an older
// build printed Menlo because the role never reached it. The starter brand's mono family is IBM Plex Mono, which it ships as
// a font file, so the PDF must embed that font and no Menlo.

const ENTRY = path.join(ROOT_DIR, 'src/shipped/print-book/main.ts');
const TSX = pathToFileURL(path.join(ROOT_DIR, 'node_modules/tsx/dist/esm/index.mjs')).href;

const MAC_CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const CHROME = process.env.BLAZON_CHROME || (fs.existsSync(MAC_CHROME) ? MAC_CHROME : '');
if (!CHROME) {
  if (process.env.BLAZON_REQUIRE_CHROME) throw new Error('BLAZON_REQUIRE_CHROME is set, and there is no Chrome to print with');
  console.warn('print-book mono font test: skipped, no Chrome to print with (set BLAZON_CHROME)');
}

let embeddedFonts = '';

beforeAll(async () => {
  if (!CHROME) return;
  const root = await starterProject();
  fs.writeFileSync(path.join(root, 'docs/09-code.md'), '---\ntitle: Code\nsection: overview\norder: 9\n---\n\n## Example\n\nRun it:\n\n```sh\nacme build --out dist\n```\n');
  const dir = tempDir('blazon-mono-');
  const site = path.join(dir, 'site');
  const out = path.join(dir, 'out');
  fs.mkdirSync(out);
  // The fixture brand is made to print one thing, not to pass blazon check: it builds although it has findings
  await buildSite({ ...(await loadConfig(root)), outDir: site }, root, { allowErrors: true });
  const brand = JSON.parse(fs.readFileSync(path.join(site, 'brand.json'), 'utf-8'));
  const request = JSON.stringify({ v: 2, type: 'build', options: { pages: ['doc/code'] }, brand, site_dir: site, out_dir: out });
  const ran = spawnSync(process.execPath, ['--import', TSX, ENTRY], { input: request, encoding: 'utf-8', env: { PATH: '/usr/bin:/bin', HOME: os.homedir(), BLAZON_CHROME: CHROME } });
  expect(ran.status, ran.stdout + ran.stderr).toBe(0);
  const listed = spawnSync('pdffonts', [path.join(out, 'brand-book-pages.pdf')], { encoding: 'utf-8' });
  expect(listed.status, listed.stderr).toBe(0);
  embeddedFonts = listed.stdout;
}, 240_000);

describe.skipIf(!CHROME)('the print book prints code in the brand\'s mono font', () => {
  it('embeds IBM Plex Mono and no Menlo', () => {
    expect(embeddedFonts).toMatch(/IBMPlexMono/);
    expect(embeddedFonts).not.toMatch(/Menlo/);
  });
});
