import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from '../../../support/spawn';
import { tempDir } from '../../../support/project';
import { loadConfig } from '../../../../src/core/config/index.js';
import { compileBlazonData } from '../../../../src/core/index.js';
import { buildBrandExport } from '../../../../src/core/brand/export.js';
import { closeBrowser, launchBrowser } from '../../../support/chrome';
import { planLook } from '../../../../src/shipped/motion/brand.js';
import { parseOptions } from '../../../../src/shipped/motion/options.js';
import { pageHtml } from '../../../../src/shipped/motion/page.js';
import { NAME } from '../../../../src/shipped/motion/request.js';
import { exampleProject } from '../../../support/examples';
import { CHROME, FFMPEG, FFPROBE, plugin, world } from './helpers.js';

// blazon.motion renders the videos of blazon's own example brand, in a real Chrome and a real ffmpeg, at a small size.
const missing = !CHROME ? 'no Chrome to draw with (set BLAZON_CHROME)' : !FFMPEG ? 'no ffmpeg to encode with (set BLAZON_FFMPEG)' : '';
if (missing) {
  if (process.env.BLAZON_REQUIRE_CHROME && !CHROME) throw new Error(`BLAZON_REQUIRE_CHROME is set, and there is ${missing}`);
  console.warn(`motion plugin test: end-to-end tests skipped, ${missing}`);
}

interface Probed {
  stream: { codec_name: string; pix_fmt: string; width: number; height: number; nb_read_frames: string; tags?: { alpha_mode?: string } };
  seconds: number;
}
const probe = (file: string, decoder?: string): Probed => {
  const ran = spawnSync(FFPROBE, ['-v', 'error', '-count_frames', ...(decoder ? ['-c:v', decoder] : []), '-show_entries', 'stream=codec_name,pix_fmt,width,height,nb_read_frames:stream_tags=alpha_mode:format=duration', '-of', 'json', file], { encoding: 'utf-8' });
  expect(ran.status, ran.stderr).toBe(0);
  const found = JSON.parse(ran.stdout) as { streams: Probed['stream'][]; format: { duration: string } };
  return { stream: found.streams[0]!, seconds: Number(found.format.duration) };
};

/** The example brand as brand.json has it, without the font stylesheets that name a remote address (the test is offline), and a built site with its logos. */
async function exampleWorld() {
  const root = exampleProject('blazon');
  const config = await loadConfig(root);
  const brand = buildBrandExport(await compileBlazonData(config, root), config, root) as unknown as { theme: { fonts: string[] } };
  brand.theme.fonts = brand.theme.fonts.filter((font) => font.startsWith('data:'));
  const siteDir = tempDir('blazon-motion-site-');
  fs.writeFileSync(path.join(siteDir, 'index.html'), '<html></html>');
  fs.cpSync(path.join(root, 'assets/logos'), path.join(siteDir, 'brand-assets/logos'), { recursive: true });
  return { brand, siteDir };
}

type Found = { code: string; severity: string };
const render = (w: Awaited<ReturnType<typeof exampleWorld>>, options: object) => {
  const outDir = tempDir('blazon-motion-out-');
  const ran = plugin(JSON.stringify({ v: 2, type: 'build', options, brand: w.brand, site_dir: w.siteDir, out_dir: outDir }), { BLAZON_CHROME: CHROME, BLAZON_FFMPEG: FFMPEG });
  expect(ran.status, ran.out + ran.err).toBe(0);
  return { outDir, findings: (JSON.parse(ran.out) as { findings: Found[] }).findings };
};
const SMALL = { width: 320, height: 180, fps: 12, duration: 1 };
const same = (a: string, b: string) => fs.readFileSync(a).equals(fs.readFileSync(b));

describe.skipIf(Boolean(missing))('the motion plugin, in a real browser and a real ffmpeg', () => {
  it('keeps translucent artwork translucent through the sweep and centers the sting throughout the hold', async () => {
    const browser = await launchBrowser(CHROME);
    try {
      const w = world({ roles: { accent: '#FFFFFF' } });
      // A white sweep over white must never darken. The opening is wider than the extrusion.
      fs.writeFileSync(path.join(w.siteDir, w.brand.logo.onDark!), '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><path fill="#fff" fill-opacity=".5" fill-rule="evenodd" d="M0 0H100V100H0Z M35 35H65V65H35Z"/></svg>');
      const { videos } = parseOptions({ width: 640, height: 360, fps: 30, duration: 4, videos: [{template:'logo-glint'},{template:'logo-sting'}] });
      for (const video of videos) {
        const {look}=planLook(w.brand,video,w.siteDir);
        const page=await browser.newPage({ viewport: {width:video.width,height:video.height} });
        await page.addInitScript('globalThis.__name = (fn) => fn;');
        await page.goto('about:blank');
        await page.setContent(pageHtml(look!,video));
        const samples=await page.evaluate(async () => {
          const motion=window as unknown as {__ready: Promise<unknown>; __seek:(seconds:number)=>void};
          await motion.__ready;
          const canvas=document.querySelector('canvas')!;
          const ctx=canvas.getContext('2d')!;
          return Array.from({length:41},(_,i)=>{
            motion.__seek((40+i)/30);
            const row=ctx.getImageData(0,180,640,1).data;
            let mass=0, moment=0, darkest=255, peak=0;
            for(let x=0;x<640;x++){
              const alpha=row[4*x+3]!;
              mass+=alpha;
              moment+=(x+.5)*alpha;
              peak=Math.max(peak,alpha);
              if(alpha>110) darkest=Math.min(darkest,row[4*x]!);
            }
            return { centre:moment/mass, hole:row[320*4+3], darkest, peak };
          });
        });
        for(const sample of samples){
          expect(sample.hole).toBe(0);
          expect(sample.peak).toBeGreaterThanOrEqual(126);
          expect(sample.peak).toBeLessThanOrEqual(130);
          expect(sample.darkest).toBeGreaterThanOrEqual(250);
          if(video.template==='logo-sting') expect(Math.abs(sample.centre-320)).toBeLessThan(.1);
        }
        await page.close();
      }
    } finally { await closeBrowser(browser); }
  },60_000);

  it('renders the logo sting as an MP4 and a WebM with alpha, and the same bytes every time', async () => {
    const w = await exampleWorld();
    const first = render(w, { ...SMALL, videos: [{ template: 'logo-sting' }] });
    expect(first.findings).toEqual([]);
    expect(fs.readdirSync(first.outDir).sort()).toEqual(['logo-sting.mp4', 'logo-sting.webm']);

    const mp4 = probe(path.join(first.outDir, 'logo-sting.mp4'));
    expect(mp4.stream).toMatchObject({ codec_name: 'h264', pix_fmt: 'yuv420p', width: 320, height: 180, nb_read_frames: '12' });
    expect(mp4.seconds).toBeCloseTo(1, 1);
    const webm = probe(path.join(first.outDir, 'logo-sting.webm'), 'libvpx-vp9');
    expect(webm.stream).toMatchObject({ codec_name: 'vp9', pix_fmt: 'yuva420p', width: 320, height: 180, nb_read_frames: '12' });
    expect(webm.stream.tags?.alpha_mode).toBe('1');

    const second = render(w, { ...SMALL, videos: [{ template: 'logo-sting' }] });
    for (const file of ['logo-sting.mp4', 'logo-sting.webm']) expect(same(path.join(second.outDir, file), path.join(first.outDir, file)), `${file} differs between two runs`).toBe(true);
  }, 120_000);

  it('renders a repeatable glint and changes the transparent artwork when the brand changes', async () => {
    const options = { ...SMALL, videos: [{ template: 'logo-glint' }] };
    const first = await exampleWorld();
    const draw = (brand: typeof first) => {
      const { outDir, findings } = render(brand, options);
      expect(findings).toEqual([]);
      return path.join(outDir, 'logo-glint.webm');
    };
    const file = draw(first);
    expect(probe(file, 'libvpx-vp9').stream.pix_fmt).toBe('yuva420p');
    expect(same(file, draw(first))).toBe(true);
    expect(same(file, draw(world({ roles: { accent: '#0080FF' } })))).toBe(false);
  }, 120_000);

  it('renders the title card, with the brand title, as an MP4 and a WebM, and says which font it fell back from', async () => {
    const w = await exampleWorld();
    const { outDir, findings } = render(w, { ...SMALL, videos: [{ template: 'title-card' }] });
    expect(findings.filter((found) => found.severity !== 'info')).toEqual([]);
    // The display font is a stylesheet on the web and the test has none: the card is set in the fallback of its stack, and says so
    expect(findings).toContainEqual(expect.objectContaining({ code: `${NAME}/font-fallback`, severity: 'info', path: 'theme.roles.fontDisplay' }));
    expect(fs.readdirSync(outDir).sort()).toEqual(['title-card.mp4', 'title-card.webm']);
    expect(probe(path.join(outDir, 'title-card.mp4')).stream).toMatchObject({ codec_name: 'h264', pix_fmt: 'yuv420p', width: 320, height: 180, nb_read_frames: '12' });
    expect(probe(path.join(outDir, 'title-card.webm'), 'libvpx-vp9').stream).toMatchObject({ pix_fmt: 'yuva420p', nb_read_frames: '12' });
  }, 120_000);

  it('renders the lower third as a transparent WebM by default, and as an MP4 too when asked, with the same bytes every time', async () => {
    const w = await exampleWorld();
    const options = { ...SMALL, videos: [{ template: 'lower-third', title: 'Ada', subtitle: 'Brand' }] };
    const first = render(w, options);
    expect(first.findings.filter((found) => found.severity !== 'info')).toEqual([]);
    expect(fs.readdirSync(first.outDir)).toEqual(['lower-third.webm']);
    const webm = probe(path.join(first.outDir, 'lower-third.webm'), 'libvpx-vp9');
    expect(webm.stream).toMatchObject({ codec_name: 'vp9', pix_fmt: 'yuva420p', width: 320, height: 180, nb_read_frames: '12' });
    expect(webm.stream.tags?.alpha_mode).toBe('1');
    expect(same(path.join(render(w, options).outDir, 'lower-third.webm'), path.join(first.outDir, 'lower-third.webm'))).toBe(true);

    const both = render(w, { ...SMALL, videos: [{ template: 'lower-third', title: 'Ada', subtitle: 'Brand', formats: ['mp4', 'webm'] }] });
    expect(fs.readdirSync(both.outDir).sort()).toEqual(['lower-third.mp4', 'lower-third.webm']);
  }, 120_000);

  it('writes nothing, and says text-too-long, when the text does not fit its box at the smallest size', async () => {
    const w = await exampleWorld();
    const { outDir, findings } = render(w, { ...SMALL, videos: [{ template: 'logo-sting' }, { template: 'title-card', name: 'long', title: 'W'.repeat(90) }] });
    expect(findings).toContainEqual(expect.objectContaining({ code: `${NAME}/text-too-long`, severity: 'error', path: 'videos.long.title' }));
    expect(fs.readdirSync(outDir)).toEqual([]);
  }, 120_000);
});
