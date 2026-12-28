import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { crc32, deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { MAX_IMAGE_BYTES, MAX_IMAGE_SIDE } from '../../src/core/assets/limits';
import { imageSize } from '../../src/core/assets/image-size';
import { blazon } from '../support/blazon-src';
import { CHROME } from '../support/chrome';
import { tempProject } from '../support/project';

// `blazon add` shrinks a raster image that is too big, in the Chrome on this computer.

/** A PNG of noise, so its size in bytes is about three per pixel. */
function noisePng(width: number, height: number): Buffer {
  const chunk = (type: string, data: Buffer): Buffer => {
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 2; // RGB
  const rows = randomBytes((width * 3 + 1) * height);
  for (let row = 0; row < height; row++) rows[row * (width * 3 + 1)] = 0; // no filter
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
}

describe.skipIf(!CHROME)('blazon add, with Chrome', () => {
  it('shrinks an image over the longest side or over the size, keeping its ratio and format', () => {
    const brand = tempProject({ 'tokens/a.json': { color: { $type: 'color', ink: { $value: '#111111' } } } });
    const downloads = tempProject();
    const images = { 'wide.png': noisePng(MAX_IMAGE_SIDE + 600, 30), 'heavy.png': noisePng(800, 600) };
    const paths = Object.entries(images).map(([name, content]) => {
      fs.writeFileSync(path.join(downloads, name), content);
      return path.join(downloads, name);
    });
    const ran = blazon('add', ...paths, 'photos', '--dir', brand, '--json');
    expect(ran.status).toBe(0);

    const added = (name: string) => fs.readFileSync(path.join(brand, 'assets/photos', name));
    expect(imageSize('png', added('wide.png'))).toEqual({ width: MAX_IMAGE_SIDE, height: 24 });
    const heavy = imageSize('png', added('heavy.png'))!;
    expect(added('heavy.png').length).toBeLessThanOrEqual(MAX_IMAGE_BYTES);
    expect(heavy.width / heavy.height).toBeCloseTo(4 / 3, 1);
    expect(added('heavy.png').subarray(1, 4).toString()).toBe('PNG');
    expect(JSON.parse(ran.stdout).added[1].resized).toMatchObject({ from: { width: 800, height: 600 }, to: heavy });
  }, 90_000);
});
