import { describe, it, expect } from 'vitest';
import { parseOptions } from '../../../../src/shipped/motion/options.js';
import { planLook } from '../../../../src/shipped/motion/brand.js';
import { DEFAULT_MOTION, timelines, type Motion } from '../../../../src/shipped/motion/timeline.js';
import { NAME } from '../../../../src/shipped/motion/request.js';
import { world } from './helpers.js';

// The social video: what it is by default, how its words move as a function of time, and what it asks of the brand. Seam: timelines, parseOptions, planLook.

const T = timelines();
const D = 6;
const FPS = 30;
const times = Array.from({ length: D * FPS + 1 }, (_, frame) => frame / FPS);
const pose = (t: number, words = 4, motion: Motion = DEFAULT_MOTION, length = D) => T['social-video'](t, length, motion, words);
const nonDecreasing = (values: number[]) => values.every((value, i) => i === 0 || value >= values[i - 1]!);
const nonIncreasing = (values: number[]) => values.every((value, i) => i === 0 || value <= values[i - 1]!);
const firstBelow = (values: number[]) => values.findIndex((value) => value < 1);

describe('the social video options', () => {
  it('is a 1080 by 1080 MP4 of 6 s at 30 fps by default', () => {
    const { videos, findings } = parseOptions({ videos: [{ template: 'social-video' }] });
    expect(findings).toEqual([]);
    expect(videos[0]).toMatchObject({ template: 'social-video', name: 'social-video', width: 1080, height: 1080, fps: 30, durationSeconds: 6, formats: ['mp4'] });
  });

  it('takes the size of 9:16 and 16:9 from width and height, from the entry or from the options as a whole, and allows a WebM', () => {
    const { videos, findings } = parseOptions({
      width: 1080,
      height: 1920,
      videos: [{ template: 'social-video' }, { template: 'social-video', name: 'wide', width: 1920, height: 1080, formats: ['webm'] }],
    });
    expect(findings).toEqual([]);
    expect(videos.map(({ width, height, formats }) => ({ width, height, formats }))).toEqual([
      { width: 1080, height: 1920, formats: ['mp4'] },
      { width: 1920, height: 1080, formats: ['webm'] },
    ]);
  });

  it.each([
    ['an odd width', { width: 1081 }, 'width must be an even whole number'],
    ['a height over the bound', { height: 4000 }, 'height must be an even whole number'],
    ['an fps over the bound', { fps: 61 }, 'fps must be a whole number'],
    ['a duration under the bound', { duration: 0.5 }, 'duration must be a number of seconds'],
    ['an aspect option, which is the size', { aspect: '9:16' }, 'unknown option "aspect"'],
    ['a headline over 100 characters', { title: 'x'.repeat(101) }, 'title is 101 characters; at most 100'],
  ])('reports %s', (_, entry, message) => {
    const { findings } = parseOptions({ videos: [{ template: 'social-video', ...entry }] });
    expect(findings.map((finding) => finding.message).join('\n')).toContain(message);
    expect(findings.every((finding) => finding.severity === 'error')).toBe(true);
  });

  it('refuses two social videos of one name, and takes two of different names', () => {
    expect(parseOptions({ videos: [{ template: 'social-video' }, { template: 'social-video' }] }).findings.map((finding) => finding.message).join()).toContain('two videos are named "social-video"');
    expect(parseOptions({ videos: [{ template: 'social-video' }, { template: 'social-video', name: 'story', height: 1920 }] }).findings).toEqual([]);
  });
});

describe('the social video text and colors', () => {
  const plan = (w: ReturnType<typeof world>, entry: object = {}) => planLook(w.brand, parseOptions({ videos: [{ template: 'social-video', ...entry }] }).videos[0]!, w.siteDir);

  it('is the brand title and the description cut to fit, and the logo of the theme, when the video names none', () => {
    const { look, findings } = plan(world());
    expect(findings).toEqual([]);
    expect(look).toMatchObject({ title: 'Acme Brand Book', subtitle: 'Acme makes anvils, and the brand says so in one line.' });
    expect(look!.logo).toMatch(/^data:image\/svg\+xml;base64,/);
    expect(look!.ink).toBe('#F2F0EB');
  });

  it('warns that the text is hard to read when it is under 4.5:1 on the surface, and still draws it', () => {
    const { look, findings } = plan(world({ roles: { inverseText: '#3A3B3E' } }));
    expect(look).toBeDefined();
    expect(findings.map((item) => `${item.code}:${item.severity}`)).toContain(`${NAME}/text-contrast:warning`);
  });

  it('is not drawn without a text color, a logo or a headline', () => {
    expect(plan(world({ roles: { inverseText: undefined } })).findings.map((item) => item.code)).toContain(`${NAME}/missing-token`);
    expect(plan(world({ logo: { onDark: undefined } })).findings.map((item) => item.code)).toContain(`${NAME}/missing-logo`);
    expect(plan(world({ brand: { title: undefined } })).findings.map((item) => item.code)).toContain(`${NAME}/missing-text`);
  });
});

describe('the social video motion', () => {
  it('has every part out of sight at the first and at the last moment', () => {
    for (const t of [0, D]) {
      const p = pose(t);
      expect([p.rule, p.lockup, p.subtitleY, ...p.wordY]).toEqual([0, 0, 1, 1, 1, 1, 1]);
    }
    expect(pose(0).logoDrop).toBe(1);
  });

  it('has the words hidden at progress 0, and in place while it holds', () => {
    expect(pose(0, 9).wordY).toEqual(Array(9).fill(1));
    const held = pose(D * 0.4, 9);
    expect(held.wordY).toEqual(Array(9).fill(0));
    expect([held.rule, held.subtitleY]).toEqual([1, 0]);
  });

  it('brings the words in one after another, in reading order, and takes the last one out first', () => {
    const entry = (index: number) => firstBelow(times.map((t) => pose(t).wordY[index]!));
    const exit = (index: number) => times.map((t) => pose(t).wordY[index]!).lastIndexOf(0);
    for (let index = 1; index < 4; index++) {
      expect(entry(index)).toBeGreaterThan(entry(index - 1));
      expect(exit(index)).toBeLessThan(exit(index - 1));
    }
    // The rule is first in and last out, and the subtitle follows the last word
    expect(times.findIndex((t) => pose(t).rule > 0)).toBeLessThan(entry(0));
    expect(entry(3)).toBeLessThanOrEqual(firstBelow(times.map((t) => pose(t).subtitleY)) + 2);
    expect(times.map((t) => pose(t).rule).lastIndexOf(1)).toBeGreaterThan(exit(0));
  });

  it('rises and falls once for each word, the rule and the lockup, with a hold in between', () => {
    for (const key of ['rule', 'lockup'] as const) {
      const values = times.map((t) => pose(t)[key]);
      expect(nonDecreasing(values.slice(0, values.indexOf(1) + 1))).toBe(true);
      expect(nonIncreasing(values.slice(values.lastIndexOf(1)))).toBe(true);
      expect(values.indexOf(1)).toBeLessThan(values.lastIndexOf(1));
    }
    for (const index of [0, 3]) {
      const values = times.map((t) => pose(t).wordY[index]!);
      expect(values.every((value) => value >= 0 && value <= 1)).toBe(true);
      expect(nonIncreasing(values.slice(0, values.indexOf(0) + 1))).toBe(true);
      expect(nonDecreasing(values.slice(values.lastIndexOf(0)))).toBe(true);
    }
  });

  it('brings the logo in after the headline is in, and takes it out before the headline goes', () => {
    const lockup = times.map((t) => pose(t).lockup);
    const lastWordIn = times.findIndex((t) => pose(t).wordY[3] === 0);
    const subtitleIn = times.findIndex((t) => pose(t).subtitleY === 0);
    expect(lockup.findIndex((value) => value > 0)).toBeGreaterThan(Math.max(lastWordIn, subtitleIn));
    // It holds for a good while, and the headline has been in for longer
    expect(lockup.lastIndexOf(1) - lockup.indexOf(1)).toBeGreaterThan(FPS / 4);
    expect(lockup.lastIndexOf(1)).toBeLessThan(times.map((t) => pose(t).subtitleY).lastIndexOf(0));
  });

  it('keeps every value in range for any number of words and any duration, and is the same pose at the same time', () => {
    for (const duration of [1, 2.5, 6, 30]) {
      for (const words of [1, 2, 7, 20]) {
        for (let step = 0; step <= 100; step++) {
          const p = pose((duration * step) / 100, words, DEFAULT_MOTION, duration);
          expect(p.wordY).toHaveLength(words);
          for (const value of [p.rule, p.subtitleY, p.lockup, p.logoDrop, p.drift, ...p.wordY]) expect(value >= 0 && value <= 1 && Number.isFinite(value)).toBe(true);
        }
        const last = pose(duration, words, DEFAULT_MOTION, duration);
        expect([last.rule, last.lockup, last.subtitleY, ...last.wordY]).toEqual([0, 0, 1, ...Array(words).fill(1)]);
      }
    }
    expect(pose(1.234)).toEqual(pose(1.234));
  });

  it('hides every word whose mask is under 10% open, so no sliver of it shows', () => {
    for (const t of times) for (const y of pose(t, 6).wordY) if (y >= 0.9) expect(T.textOpacity(y)).toBe(0);
  });

  it('is a pure function: it reads nothing outside itself, so the page can run it from its source text', () => {
    const alone = new Function(`return (${timelines.toString()})()`)() as ReturnType<typeof timelines>;
    expect(alone['social-video'](1.234, D, DEFAULT_MOTION, 5)).toEqual(pose(1.234, 5));
  });
});
