import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from '../../../support/spawn';
import { CHROME, FFMPEG, plugin, world } from './helpers.js';
import { timelines, DEFAULT_MOTION } from '../../../../src/shipped/motion/timeline.js';
import { readMotion } from '../../../../src/shipped/motion/motion.js';

// Nothing is hard-coded to the example brand: two brands that differ in surface, accent, logo shape, font and motion are drawn by every template,
// and each picture is the brand's own. The pictures are read back from the encoded MP4, pixel by pixel.
const missing = !CHROME ? 'no Chrome to draw with (set BLAZON_CHROME)' : !FFMPEG ? 'no ffmpeg to decode with (set BLAZON_FFMPEG)' : '';
if (missing) {
  if (process.env.BLAZON_REQUIRE_CHROME && !CHROME) throw new Error(`BLAZON_REQUIRE_CHROME is set, and there is ${missing}`);
  console.warn(`motion swap test: skipped, ${missing}`);
}

const WIDTH = 480;
const HEIGHT = 270;
const FPS = 12;
const SECONDS = 4;
const TEMPLATES = ['logo-sting', 'title-card', 'lower-third'] as const;
type Template = (typeof TEMPLATES)[number];
type Rgb = [number, number, number];

const token = (path: string, type: string, resolvedValue: unknown) => ({ path, type, value: '', resolvedValue });
/** A wide wordmark on a dark surface, in an orange accent, with the default motion. */
const NIGHT = { name: 'night', theme: 'dark' as const, surface: [0x1e, 0x1f, 0x21] as Rgb, accent: [0xff, 0x5a, 0x1f] as Rgb };
/** A tall stacked mark on a light surface, in a green accent, with a slower reveal and an easing that starts slowly. */
const PAPER = { name: 'paper', theme: 'light' as const, surface: [0xf5, 0xf1, 0xe6] as Rgb, accent: [0x1b, 0x7a, 0x43] as Rgb };
const TALL_MARK = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 64" width="80" height="128"><rect x="4" y="2" width="32" height="26" fill="#14301F"/><rect x="4" y="36" width="32" height="26" fill="#14301F"/></svg>';
const hex = (rgb: Rgb) => `#${rgb.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;

const brandWorld = (brand: typeof NIGHT | typeof PAPER) => {
  const night = brand === NIGHT;
  const w = world({
    roles: night
      ? { fontDisplay: "'Acme Sans', sans-serif", fontBody: "'Acme Sans', sans-serif" }
      : { background: hex(PAPER.surface), text: '#14301F', inverse: '#14301F', inverseText: hex(PAPER.surface), accent: hex(PAPER.accent), accentText: '#FFFFFF', fontDisplay: "'Acme Serif', Georgia, serif", fontBody: "'Acme Serif', Georgia, serif" },
    brand: night ? {} : { title: 'Acme Paper', description: 'Acme makes paper, and says so in one line.' },
    tokens: night ? [] : [token('motion.duration.slow', 'duration', '300ms'), token('motion.easing.slow', 'cubicBezier', [0.7, 0, 0.3, 1])],
  });
  if (!night) fs.writeFileSync(path.join(w.siteDir, 'brand-assets/logos/onlight.svg'), TALL_MARK);
  return w;
};

/** Every frame of `file` as raw RGB bytes. */
const decode = (file: string): Buffer[] => {
  const ran = spawnSync(FFMPEG, ['-v', 'error', '-i', file, '-vf', 'scale=in_color_matrix=bt709:in_range=tv', '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1'], { maxBuffer: 256 * 1024 * 1024 });
  expect(ran.status, String(ran.stderr)).toBe(0);
  const bytes = ran.stdout as Buffer;
  const size = WIDTH * HEIGHT * 3;
  return Array.from({ length: bytes.length / size }, (_, frame) => bytes.subarray(frame * size, (frame + 1) * size));
};

/** How many pixels of `frame` are within `tolerance` of `color` in every channel. */
const near = (frame: Buffer, color: Rgb, tolerance: number) => {
  let count = 0;
  for (let i = 0; i < frame.length; i += 3) if (Math.abs(frame[i]! - color[0]) <= tolerance && Math.abs(frame[i + 1]! - color[1]) <= tolerance && Math.abs(frame[i + 2]! - color[2]) <= tolerance) count++;
  return count;
};
const pixel = (frame: Buffer, x: number, y: number): Rgb => {
  const at = (y * WIDTH + x) * 3;
  return [frame[at]!, frame[at + 1]!, frame[at + 2]!];
};
const TOLERANCE = 8;
/** Pixels that are not the surface */
const marked = (frame: Buffer, surface: Rgb) => WIDTH * HEIGHT - near(frame, surface, TOLERANCE);

const drawn = new Map<string, { frames: Buffer[]; findings: { code: string; severity: string }[] }>();
const key = (brand: { name: string }, template: Template) => `${brand.name} ${template}`;

describe.skipIf(Boolean(missing))('two brands through every template', () => {
  beforeAll(() => {
    for (const brand of [NIGHT, PAPER]) {
      const w = brandWorld(brand);
      const options = {
        width: WIDTH,
        height: HEIGHT,
        fps: FPS,
        duration: SECONDS,
        theme: brand.theme,
        formats: ['mp4'],
        videos: [{ template: 'logo-sting' }, { template: 'title-card' }, { template: 'lower-third', title: 'Ada Acme', subtitle: 'Head of Brand' }],
      };
      const outDir = fs.mkdtempSync(path.join(path.dirname(w.siteDir), 'swap-out-'));
      const ran = plugin(JSON.stringify({ v: 2, type: 'build', options, brand: w.brand, site_dir: w.siteDir, out_dir: outDir }), { BLAZON_CHROME: CHROME, BLAZON_FFMPEG: FFMPEG });
      expect(ran.status, ran.out + ran.err).toBe(0);
      const findings = (JSON.parse(ran.out) as { findings: { code: string; severity: string }[] }).findings;
      expect(findings.filter((found) => found.severity === 'error' || found.severity === 'warning')).toEqual([]);
      for (const template of TEMPLATES) drawn.set(key(brand, template), { frames: decode(path.join(outDir, `${template}.mp4`)), findings });
    }
  }, 300_000);

  const mostAccent = (frames: Buffer[], brand: { accent: Rgb }) => Math.max(...frames.map((frame) => near(frame, brand.accent, TOLERANCE)));

  describe.each(TEMPLATES)('%s', (template) => {
    it.each([NIGHT, PAPER])('is on the surface of the brand $name, and in its accent where it is fully drawn, and has none of the other brand', (brand) => {
      const other = brand === NIGHT ? PAPER : NIGHT;
      const { frames } = drawn.get(key(brand, template))!;
      expect(frames).toHaveLength(SECONDS * FPS);
      const middle = frames[Math.floor(frames.length / 2)]!;
      for (const [x, y] of [[1, 1], [WIDTH - 2, HEIGHT - 2]] as const) for (const [i, channel] of pixel(middle, x, y).entries()) expect(Math.abs(channel - brand.surface[i]!), `corner ${x},${y}`).toBeLessThanOrEqual(TOLERANCE);
      // A line, a rule or a plate is at least a hundred pixels at this size; the other brand's accent is not in any frame
      expect(mostAccent(frames, brand)).toBeGreaterThan(60);
      expect(Math.max(...frames.map((frame) => near(frame, other.accent, TOLERANCE)))).toBe(0);
    });

    it.each([NIGHT, PAPER])('is empty at the first and at the last frame of the brand $name', (brand) => {
      const { frames } = drawn.get(key(brand, template))!;
      expect(marked(frames[0]!, brand.surface)).toBe(0);
      expect(marked(frames.at(-1)!, brand.surface)).toBe(0);
    });

    it('is further along at a fixed time for the brand that moves faster', () => {
      // Half a second in: how much of its accent is drawn, as a share of all it ever draws
      const progress = (brand: typeof NIGHT | typeof PAPER) => {
        const { frames } = drawn.get(key(brand, template))!;
        return near(frames[Math.round(0.5 * FPS)]!, brand.accent, TOLERANCE) / mostAccent(frames, brand);
      };
      expect(progress(NIGHT), 'the default reveal').toBeGreaterThan(progress(PAPER) + 0.1);
    });
  });

  it('the two brands move differently because their tokens do, not because anything else does', () => {
    expect(readMotion(brandWorld(NIGHT).brand)).toEqual(DEFAULT_MOTION);
    const slow = readMotion(brandWorld(PAPER).brand);
    expect(slow).toEqual({ revealSeconds: 1.2, curve: [0.7, 0, 0.3, 1] });
    expect(timelines()['lower-third'](0.5, SECONDS, DEFAULT_MOTION).plate).toBeGreaterThan(timelines()['lower-third'](0.5, SECONDS, slow).plate);
  });

  it('draws the logo of each brand at its own shape: the tall mark is narrower than the wordmark', () => {
    const logoWidth = (brand: typeof NIGHT | typeof PAPER) => {
      const { frames } = drawn.get(key(brand, 'logo-sting'))!;
      const frame = frames[Math.floor(frames.length / 2)]!;
      // The logo is the part of the picture above the line that is neither the surface nor the accent
      let left = WIDTH;
      let right = -1;
      for (let y = 0; y < HEIGHT; y++)
        for (let x = 0; x < WIDTH; x++) {
          const [r, g, b] = pixel(frame, x, y);
          const off = (color: Rgb) => Math.abs(r - color[0]) > 40 || Math.abs(g - color[1]) > 40 || Math.abs(b - color[2]) > 40;
          if (off(brand.surface) && off(brand.accent)) {
            left = Math.min(left, x);
            right = Math.max(right, x);
          }
        }
      return right - left + 1;
    };
    expect(logoWidth(PAPER)).toBeLessThan(logoWidth(NIGHT) / 2);
  });
});
