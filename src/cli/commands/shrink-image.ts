import type { Browser } from 'playwright-core';
import { MAX_IMAGE_BYTES, MAX_IMAGE_SIDE } from '../../core/assets/limits.js';

// The browser half of `blazon add`: a canvas in the Chrome on this computer is the one image encoder blazon has without a new dependency.

/** The formats a canvas writes. A GIF or AVIF cannot be written back, so it is never re-encoded. */
export const SHRINKABLE: readonly string[] = ['image/png', 'image/jpeg', 'image/webp'];

/** The program BLAZON_CHROME names, else the installed Google Chrome; undefined when neither starts. It never downloads one. */
export async function launchShrinker(env: NodeJS.ProcessEnv): Promise<Browser | undefined> {
  const { chromium } = await import('playwright-core');
  try {
    return await chromium.launch(env.BLAZON_CHROME ? { executablePath: env.BLAZON_CHROME } : { channel: 'chrome' });
  } catch {
    // The caller copies the image as it is and says why
    return undefined;
  }
}

/** The image scaled down, in its own format, until it is within both limits. */
export async function shrinkImage(browser: Browser, bytes: Buffer, mediaType: string): Promise<Buffer> {
  const page = await browser.newPage();
  try {
    // No named function inside: tsx would wrap it in a helper that the page does not have
    const encoded = await page.evaluate(
      async ({ base64, type, maxSide, maxBytes }) => {
        const bitmap = await createImageBitmap(await (await fetch(`data:${type};base64,${base64}`)).blob());
        let scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
        for (;;) {
          const canvas = new OffscreenCanvas(Math.max(1, Math.round(bitmap.width * scale)), Math.max(1, Math.round(bitmap.height * scale)));
          const context = canvas.getContext('2d')!;
          context.imageSmoothingQuality = 'high';
          context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
          const shrunk = await canvas.convertToBlob({ type, quality: 0.85 });
          if (shrunk.size <= maxBytes || canvas.width === 1 || canvas.height === 1) {
            const reader = new FileReader();
            await new Promise((resolve, reject) => {
              reader.onload = resolve;
              reader.onerror = reject;
              reader.readAsDataURL(shrunk);
            });
            return (reader.result as string).split(',')[1]!;
          }
          scale *= 0.85;
        }
      },
      { base64: bytes.toString('base64'), type: mediaType, maxSide: MAX_IMAGE_SIDE, maxBytes: MAX_IMAGE_BYTES },
    );
    return Buffer.from(encoded, 'base64');
  } finally {
    await page.close();
  }
}
