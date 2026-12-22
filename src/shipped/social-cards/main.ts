import fs from 'node:fs';
import path from 'node:path';
import { readBrand, type BrandRead } from './brand.js';
import { takeBlocked } from '../shared/network.js';
import { launch } from './browser.js';
import { closeChrome } from '../shared/chrome.js';
import type { Finding } from './checks.js';
import { parseOptions, type Known } from './options.js';
import { drawCards } from './render.js';
import { runPlugin } from '../shared/plugin.js';
import { jobFor, MANIFEST, NAME } from './request.js';

// blazon.social-cards: blazon's build role. Reads one request on standard input, draws each card the options ask for as a
// PNG in out_dir, and answers {"findings": [...]}. Wrong options are findings, not a failure. When the request is broken
// or there is no browser to draw with, it exits 2 with the reason as the first line of standard output, and writes nothing.

const IMAGES = new Set(['svg', 'png', 'jpg', 'gif', 'webp', 'avif']);

/** What the options may name: the formats, the image assets and color or gradient tokens as backgrounds, the color tokens. */
function knownOf(brand: BrandRead): Known {
  const tokens = [...brand.tokens];
  return {
    formats: new Set(brand.formats.keys()),
    backgrounds: new Set([
      ...[...brand.assets.values()].filter((asset) => IMAGES.has(asset.format)).map((asset) => asset.id),
      ...tokens.filter(([, token]) => token.type === 'color' || token.type === 'gradient').map(([name]) => name),
    ]),
    colors: new Set(tokens.filter(([, token]) => token.type === 'color').map(([name]) => name)),
  };
}

async function build(text: string): Promise<{ findings: Finding[] }> {
  const job = jobFor(text);
  const brand = readBrand(job.brand);
  const { cards, scale, findings } = parseOptions(job.options, knownOf(brand));
  if (cards.length === 0) return { findings };
  const browser = await launch(process.env);
  let drawn;
  try {
    drawn = await drawCards(browser, job, brand, cards, scale);
  } finally {
    await closeChrome(browser);
  }
  // Written once, whole, after the browser is done: a call that ends earlier leaves out_dir empty
  for (const card of drawn) {
    for (const [name, png] of card.files) fs.writeFileSync(path.join(job.outDir, name), png);
    findings.push(...card.findings);
  }
  findings.push(...takeBlocked(NAME));
  return { findings };
}

// Not a top-level await: the built program is CommonJS (scripts/build-plugins.mjs), which has none.
void runPlugin(process.argv.slice(2), MANIFEST, build, 'the browser could not draw the cards', NAME).then((code) => {
  process.exitCode = code;
});
