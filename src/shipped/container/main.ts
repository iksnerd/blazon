import fs from 'node:fs';
import path from 'node:path';
import { text } from '../shared/brand.js';
import { writeFolder, type Entry } from '../shared/folder.js';
import { isObject, requireBrand, runPlugin } from '../shared/plugin.js';
import { caddyfile, dockerfile, readme } from './context.js';
import { optionFindings, type Finding } from './options.js';
import { jobFor, MANIFEST, NAME } from './request.js';
import { siteFiles } from './site.js';

// blazon.container: blazon's build role. Reads one request on standard input and writes into out_dir a folder that `docker build` turns
// into an image serving the built brand book: a Dockerfile, a Caddyfile, site/ (a copy of site_dir, byte for byte) and a README.txt.
// It never runs Docker and reaches no network. Under blazon tokens (no site) it answers skipped. The same brand gives the same bytes.
// It answers {"findings": [...]}. An option is a finding, since it takes none, and the files are still written. A broken request, or a
// link in the site that leads out of it, is exit 2 with the reason as the first line of standard output, and nothing is written. It
// needs Node and nothing else.

/** Readable by everyone, whatever umask wrote them: the server in the image runs as a user that is not the one who built the site */
const FILE_MODE = 0o644;
const FOLDER_MODE = 0o755;

function makeReadable(dir: string): void {
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, item.name);
    if (item.isDirectory()) {
      fs.chmodSync(full, FOLDER_MODE);
      makeReadable(full);
    } else fs.chmodSync(full, FILE_MODE);
  }
}

async function build(request: string): Promise<{ findings: Finding[] }> {
  const job = jobFor(request);
  const brand = requireBrand(job.brand);
  const title = isObject(brand.brand) ? text(brand.brand.title) : undefined;
  const findings = optionFindings(job.options);

  // The whole site is read before anything is written, so a refused link leaves out_dir as it was
  const site = siteFiles(job.siteDir, [job.outDir]);
  const entries: Entry[] = [
    ['Caddyfile', caddyfile()],
    ['Dockerfile', dockerfile(title)],
    ['README.txt', readme(title)],
    ...site.map(([name, data]): Entry => [`site/${name}`, data]),
  ];
  writeFolder(job.outDir, entries);
  makeReadable(job.outDir);
  return { findings };
}

// Not a top-level await: the built program is CommonJS (scripts/build-plugins.mjs), which has none.
void runPlugin(process.argv.slice(2), MANIFEST, build, 'the container folder could not be written', NAME).then((code) => {
  process.exitCode = code;
});
