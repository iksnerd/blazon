import type { Browser } from 'playwright-core';
import type { Finding } from '../shared/plugin.js';
import { guardNetwork } from '../shared/network.js';
import type { Look } from './brand.js';
import type { Encoder } from './ffmpeg.js';
import { finding, isLogoOnly, frameCount, type Video } from './options.js';
import { pageHtml, type Layout } from './page.js';

// Draws a video in a real browser: the page is loaded once, and for each frame the browser is told the time and photographed. The photograph
// goes straight to the encoder, so no frame is ever a file.

const READY_SECONDS = 20;

/** The findings about what the page found when it was laid out, and whether the video may be drawn: text that does not fit is never clipped. */
function layoutFindings(layout: Layout, look: Look, video: Video): Finding[] {
  const found: Finding[] = [];
  if (isLogoOnly(video.template)) return found;
  const at = (field: string) => `videos.${video.name}.${field}`;
  const roles = [
    { name: 'fontDisplay', ok: layout.fonts.display, used: true },
    { name: 'fontBody', ok: layout.fonts.body, used: Boolean(look.subtitle) },
  ];
  for (const role of roles)
    if (role.used && !role.ok)
      found.push(
        finding(
          'font-fallback',
          'info',
          `theme.roles.${role.name}`,
          `the ${role.name} role names a font that was not loaded, so ${video.name} is set in the fallback of its stack. A font is an entry { "family", "file" } in the fonts of blazon.json, which blazon embeds`,
        ),
      );
  if (!layout.fits.title)
    found.push(finding('text-too-long', 'error', at('title'), `the title does not fit its box even at ${layout.sizes.titleMin}px, the smallest size. Shorten it`));
  if (!layout.fits.subtitle)
    found.push(finding('text-too-long', 'error', at('subtitle'), `the subtitle does not fit its box even at ${layout.sizes.subtitleMin}px, the smallest size. Shorten it`));
  return found;
}

/**
 * Sends every frame of `video` to `encoder`, as PNGs with an alpha channel. The browser is the caller's to close. When the text does not fit,
 * no frame is sent and the findings say why: `complete` is false.
 */
export async function drawFrames(browser: Browser, look: Look, video: Video, encoder: Encoder): Promise<{ findings: Finding[]; complete: boolean }> {
  const context = await browser.newContext({ viewport: { width: video.width, height: video.height }, deviceScaleFactor: 1 });
  try {
    // tsx wraps functions with a __name helper that does not exist in the page; the built plugin has none, and this is harmless there
    await context.addInitScript('globalThis.__name = (fn) => fn;');
    const page = await context.newPage();
    page.setDefaultTimeout(READY_SECONDS * 1000);
    // A logo sting loads nothing: its logo is inside it as data. The others load the brand's fonts, which blazon fetches for the page under its address policy
    await guardNetwork(page, { page: video.name, remote: isLogoOnly(video.template) ? 'none' : 'policy' });
    await page.setContent(pageHtml(look, video), { waitUntil: 'load' });
    const layout = await page.evaluate(() => (window as unknown as { __ready: Promise<Layout> }).__ready);
    const findings = layoutFindings(layout, look, video);
    if (findings.some((item) => item.severity === 'error')) return { findings, complete: false };
    for (let frame = 0; frame < frameCount(video); frame++) {
      await page.evaluate((seconds) => (window as unknown as { __seek: (seconds: number) => void }).__seek(seconds), frame / video.fps);
      await encoder.write(await page.screenshot({ type: 'png', omitBackground: true }));
    }
    return { findings, complete: true };
  } finally {
    await context.close();
  }
}
