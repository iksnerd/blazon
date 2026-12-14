import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import type { Browser } from 'playwright-core';
import { closeBrowser, launchBrowser } from '../../../support/chrome';
import { planLook } from '../../../../src/shipped/motion/brand.js';
import { parseOptions } from '../../../../src/shipped/motion/options.js';
import { pageHtml, type Layout } from '../../../../src/shipped/motion/page.js';
import { NAME } from '../../../../src/shipped/motion/request.js';
import { CHROME, FFMPEG, FFPROBE, run, world } from './helpers.js';
import { spawnSync } from '../../../support/spawn';

// The social video in a real Chrome (and a real ffmpeg): where its text sits at each size, and that it renders the same bytes twice.
const missing = !CHROME ? 'no Chrome to draw with (set BLAZON_CHROME)' : !FFMPEG ? 'no ffmpeg to encode with (set BLAZON_FFMPEG)' : '';
if (missing) {
  if (process.env.BLAZON_REQUIRE_CHROME && !CHROME) throw new Error(`BLAZON_REQUIRE_CHROME is set, and there is ${missing}`);
  console.warn(`social video test: end-to-end tests skipped, ${missing}`);
}

interface Box { left: number; top: number; right: number; bottom: number }
const HEADLINE = 'Every brand decision you make once should reach every surface you ship to, with no copying';

describe.skipIf(Boolean(missing))('the social video, in a real browser', () => {
  let browser: Browser | undefined;
  beforeAll(async () => {
    browser = await launchBrowser(CHROME);
  }, 60_000);
  afterAll(() => closeBrowser(browser));

  /** The boxes of the headline's words, the rule, the subtitle and the logo, at each of `seconds` of a video of `width` by `height`, and the layout the page reported. */
  async function boxes(width: number, height: number, title: string, seconds: number[]) {
    const w = world();
    const { videos } = parseOptions({ videos: [{ template: 'social-video', width, height, title }] });
    const { look } = planLook(w.brand, videos[0]!, w.siteDir);
    const context = await browser!.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
    try {
      await context.addInitScript('globalThis.__name = (fn) => fn;');
      const page = await context.newPage();
      await page.setContent(pageHtml(look!, videos[0]!), { waitUntil: 'load' });
      const layout = await page.evaluate(() => (window as unknown as { __ready: Promise<Layout> }).__ready);
      const found: Box[][] = [];
      for (const time of seconds) {
        found.push(
          await page.evaluate((t) => {
            (window as unknown as { __seek: (s: number) => void }).__seek(t);
            return ['#head .w', '#rule', '#subMask', '#logoBox'].flatMap((selector) =>
              [...document.querySelectorAll(selector)].map((node) => {
                const { left, top, right, bottom } = node.getBoundingClientRect();
                return { left, top, right, bottom };
              }),
            );
          }, time),
        );
      }
      return { layout, found };
    } finally {
      await context.close();
    }
  }
  const inside = (box: Box, area: Box) => box.left >= area.left && box.top >= area.top && box.right <= area.right && box.bottom <= area.bottom;

  it.each([
    ['vertical 9:16', 1080, 1920, { left: 0.08, top: 0.14, right: 0.08, bottom: 0.2 }],
    ['square 1:1', 1080, 1080, { left: 0.08, top: 0.08, right: 0.08, bottom: 0.08 }],
    ['landscape 16:9', 1920, 1080, { left: 0.08, top: 0.08, right: 0.08, bottom: 0.08 }],
  ])('keeps every box of the %s video inside the safe areas, short and long, before and after the logo comes in', async (_, width, height, margin) => {
    const area = { left: width * margin.left, top: height * margin.top, right: width * (1 - margin.right), bottom: height * (1 - margin.bottom) };
    for (const title of ['Ship faster', HEADLINE]) {
      const { layout, found } = await boxes(width, height, title, [0, 2.4, 4.4, 5.9]);
      expect(layout.fits).toEqual({ title: true, subtitle: true });
      for (const [index, set] of found.entries()) for (const box of set) expect(inside(box, area), `${title.slice(0, 12)} at pose ${index}: ${JSON.stringify(box)} in ${JSON.stringify(area)}`).toBe(true);
    }
  }, 60_000);

  it('wraps a long headline in at most 4 lines at square and 6 at vertical, and never inside a word', async () => {
    for (const [width, height, lines] of [[1080, 1080, 4], [1080, 1920, 6]] as const) {
      const { found } = await boxes(width, height, HEADLINE, [2.4]);
      const words = found[0]!.slice(0, HEADLINE.split(' ').length);
      expect(new Set(words.map((box) => Math.round(box.top))).size).toBeLessThanOrEqual(lines);
      // Each word is one box as tall as one line: a word split over two lines would be taller
      expect(new Set(words.map((box) => Math.round(box.bottom - box.top))).size).toBe(1);
    }
  }, 60_000);

  it('renders an MP4 at small size, with the brand title, and the same bytes twice', () => {
    const options = { videos: [{ template: 'social-video', width: 270, height: 480, fps: 10, duration: 2 }] };
    const env = { BLAZON_CHROME: CHROME, BLAZON_FFMPEG: FFMPEG };
    const w = world();
    const first = run(w, options, env);
    expect(first.findings.filter((found) => found.severity !== 'info')).toEqual([]);
    expect(first.findings).toContainEqual(expect.objectContaining({ code: `${NAME}/font-fallback`, severity: 'info' }));
    expect(fs.readdirSync(first.outDir)).toEqual(['social-video.mp4']);
    const probed = spawnSync(FFPROBE, ['-v', 'error', '-count_frames', '-show_entries', 'stream=codec_name,pix_fmt,width,height,nb_read_frames', '-of', 'json', path.join(first.outDir, 'social-video.mp4')], { encoding: 'utf-8' });
    expect(JSON.parse(probed.stdout).streams[0]).toMatchObject({ codec_name: 'h264', pix_fmt: 'yuv420p', width: 270, height: 480, nb_read_frames: '20' });
    const second = run(w, options, env);
    expect(fs.readFileSync(path.join(second.outDir, 'social-video.mp4')).equals(fs.readFileSync(path.join(first.outDir, 'social-video.mp4')))).toBe(true);
  }, 120_000);

  it('writes nothing, and says text-too-long, for a headline that cannot fit in its lines at the smallest size', () => {
    const w = world();
    const { outDir, findings } = run(w, { videos: [{ template: 'social-video', width: 270, height: 270, title: 'W'.repeat(60) }] }, { BLAZON_CHROME: CHROME, BLAZON_FFMPEG: FFMPEG });
    expect(findings).toContainEqual(expect.objectContaining({ code: `${NAME}/text-too-long`, severity: 'error', path: 'videos.social-video.title' }));
    expect(fs.readdirSync(outDir)).toEqual([]);
  }, 120_000);
});
