import { describe, it, expect } from 'vitest';
import { DEFAULT_MOTION, timelines, type Motion } from '../../../../src/shipped/motion/timeline.js';

// The motion of the templates is a function of time alone. Seam: timelines.

const T = timelines();
const D = 4;
const FPS = 30;
const times = (duration: number) => Array.from({ length: Math.round(duration * FPS) + 1 }, (_, frame) => frame / FPS);
const series = <K extends string>(template: 'logo-sting' | 'title-card' | 'lower-third', key: K, duration = D, motion: Motion = DEFAULT_MOTION) =>
  times(duration).map((t) => (T[template](t, duration, motion) as unknown as Record<K, number>)[key]);
const nonDecreasing = (values: number[]) => values.every((value, i) => i === 0 || value >= values[i - 1]!);
const nonIncreasing = (values: number[]) => values.every((value, i) => i === 0 || value <= values[i - 1]!);

describe('the brand curve', () => {
  it('starts at 0 and ends at 1, rises without going back, and its time reversal starts slowly', () => {
    const { easeOut, easeIn } = T.curves(DEFAULT_MOTION);
    expect([easeOut(0), easeOut(1), easeIn(0), easeIn(1)]).toEqual([0, 1, 0, 1]);
    const xs = Array.from({ length: 101 }, (_, i) => i / 100);
    expect(nonDecreasing(xs.map(easeOut))).toBe(true);
    expect(nonDecreasing(xs.map(easeIn))).toBe(true);
    expect(easeOut(0.2)).toBeGreaterThan(0.2);
    expect(easeIn(0.2)).toBeLessThan(0.2);
  });

  it('follows the curve it is given: a linear one is the identity', () => {
    const { easeOut } = T.curves({ revealSeconds: 1, curve: [0.25, 0.25, 0.75, 0.75] });
    for (const x of [0.1, 0.5, 0.9]) expect(easeOut(x)).toBeCloseTo(x, 6);
  });
});

describe('the logo sting', () => {
  it('is empty at the first and at the last moment, and fully there in the middle', () => {
    expect(T['logo-sting'](0, 3.5, DEFAULT_MOTION)).toEqual({ logoOpacity: 0, logoScale: 0.96, logoDrop: 1, lineProgress: 0, drift: 0 });
    expect(T['logo-sting'](3.5, 3.5, DEFAULT_MOTION)).toMatchObject({ logoOpacity: 0, lineProgress: 0 });
    expect(T['logo-sting'](1.75, 3.5, DEFAULT_MOTION)).toMatchObject({ logoOpacity: 1, logoScale: 1, logoDrop: 0, lineProgress: 1 });
  });

  it('draws the line first, brings the logo in while it is drawn, and settles the line under it; out, the same backwards', () => {
    const logo = series('logo-sting', 'logoOpacity', 3.5);
    const line = series('logo-sting', 'lineProgress', 3.5);
    const peak = logo.indexOf(1);
    expect(nonDecreasing(logo.slice(0, peak + 1))).toBe(true);
    expect(nonIncreasing(logo.slice(logo.lastIndexOf(1)))).toBe(true);
    expect(logo.slice(peak, logo.lastIndexOf(1) + 1).every((value) => value === 1)).toBe(true);
    expect(nonDecreasing(line.slice(0, line.indexOf(1) + 1))).toBe(true);
    expect(nonIncreasing(line.slice(line.lastIndexOf(1)))).toBe(true);
    // The line is there before any of the logo, and it is not yet whole when the logo arrives
    expect(line.findIndex((value) => value > 0)).toBeLessThan(logo.findIndex((value) => value > 0));
    expect(line[peak]!).toBeLessThan(1);
    expect(nonDecreasing(series('logo-sting', 'logoScale', 3.5).slice(0, peak + 1))).toBe(true);
  });
});

describe('the title card', () => {
  it('has every part out of sight at the first and at the last moment, and in place in the middle', () => {
    expect(T['title-card'](0, D, DEFAULT_MOTION)).toEqual({ rule: 0, titleY: 1, subtitleY: 1, logoOpacity: 0, logoDrop: 1, drift: 0 });
    expect(T['title-card'](D, D, DEFAULT_MOTION)).toEqual({ rule: 0, titleY: 1, subtitleY: 1, logoOpacity: 0, logoDrop: 0, drift: 1 });
    expect(T['title-card'](D / 2, D, DEFAULT_MOTION)).toEqual({ rule: 1, titleY: 0, subtitleY: 0, logoOpacity: 1, logoDrop: 0, drift: 0.5 });
  });

  it('brings each part in once and takes it out once, and each part is in place for a time in between', () => {
    expect(nonIncreasing(series('title-card', 'titleY').slice(0, series('title-card', 'titleY').indexOf(0) + 1))).toBe(true);
    for (const key of ['rule', 'logoOpacity'] as const) {
      const values = series('title-card', key);
      expect(nonDecreasing(values.slice(0, values.indexOf(1) + 1))).toBe(true);
      expect(nonIncreasing(values.slice(values.lastIndexOf(1)))).toBe(true);
    }
    for (const key of ['titleY', 'subtitleY'] as const) {
      const values = series('title-card', key);
      expect(values.every((value) => value >= 0 && value <= 1)).toBe(true);
      expect(nonIncreasing(values.slice(0, values.indexOf(0) + 1))).toBe(true);
      expect(nonDecreasing(values.slice(values.lastIndexOf(0)))).toBe(true);
    }
  });

  it('brings the parts in one after another, rule, title, subtitle, logo, and takes them out in the opposite order', () => {
    const entered = (key: 'rule' | 'titleY' | 'subtitleY' | 'logoOpacity') => {
      const values = series('title-card', key);
      return values.findIndex((value) => (key === 'rule' || key === 'logoOpacity' ? value > 0 : value < 1));
    };
    const left = (key: 'rule' | 'titleY' | 'subtitleY' | 'logoOpacity') => {
      const values = series('title-card', key);
      const settled = key === 'rule' || key === 'logoOpacity' ? 1 : 0;
      return values.lastIndexOf(settled);
    };
    const entering = (['rule', 'titleY', 'subtitleY', 'logoOpacity'] as const).map(entered);
    expect(entering).toEqual([...entering].sort((a, b) => a - b));
    expect(new Set(entering).size).toBe(4);
    const leaving = (['logoOpacity', 'subtitleY', 'titleY', 'rule'] as const).map(left);
    expect(leaving).toEqual([...leaving].sort((a, b) => a - b));
    expect(new Set(leaving).size).toBe(4);
  });

  it('takes as long to go out as to come in, and has nothing left on the last frame', () => {
    const logo = series('title-card', 'logoOpacity');
    const rule = series('title-card', 'rule');
    const comingIn = logo.indexOf(1) - rule.findIndex((value) => value > 0);
    const goingOut = rule.length - [...rule].reverse().findIndex((value) => value > 0) - logo.lastIndexOf(1);
    expect(comingIn).toBeGreaterThan(0);
    expect(Math.abs(goingOut - comingIn)).toBeLessThanOrEqual(2);
    expect([rule.at(-1), logo.at(-1), series('title-card', 'titleY').at(-1), series('title-card', 'subtitleY').at(-1)]).toEqual([0, 0, 1, 1]);
  });
});

describe('the lower third', () => {
  it('has the plate shut and the lines hidden at the first and at the last moment, and everything in place in the middle', () => {
    expect(T['lower-third'](0, D, DEFAULT_MOTION)).toEqual({ plate: 0, titleY: 1, subtitleY: 1, drift: 0 });
    expect(T['lower-third'](D, D, DEFAULT_MOTION)).toEqual({ plate: 0, titleY: 1, subtitleY: 1, drift: 1 });
    expect(T['lower-third'](D / 2, D, DEFAULT_MOTION)).toEqual({ plate: 1, titleY: 0, subtitleY: 0, drift: 0.5 });
  });

  it('opens the plate, brings the name up while it is still opening and then the role, and goes back the way it came', () => {
    const plate = series('lower-third', 'plate');
    const title = series('lower-third', 'titleY');
    const role = series('lower-third', 'subtitleY');
    const open = plate.indexOf(1);
    expect(nonDecreasing(plate.slice(0, open + 1))).toBe(true);
    expect(nonIncreasing(plate.slice(plate.lastIndexOf(1)))).toBe(true);
    for (const values of [title, role]) {
      expect(values.every((value) => value >= 0 && value <= 1)).toBe(true);
      expect(nonIncreasing(values.slice(0, values.indexOf(0) + 1))).toBe(true);
      expect(nonDecreasing(values.slice(values.lastIndexOf(0)))).toBe(true);
    }
    const started = (values: number[]) => values.findIndex((value) => value < 1);
    expect(started(plate.map((value) => 1 - value))).toBeLessThan(started(title));
    expect(started(title)).toBeLessThan(started(role));
    // The name starts before the plate has finished opening
    expect(started(title)).toBeLessThan(open);
    // Out, the role goes first, then the name, and the plate closes last
    expect(role.lastIndexOf(0)).toBeLessThan(title.lastIndexOf(0));
    expect(title.lastIndexOf(0)).toBeLessThan(plate.lastIndexOf(1));
  });
});

describe('every template', () => {
  it.each(['logo-sting', 'title-card', 'lower-third'] as const)('%s keeps every value in range for any duration, and is the same pose at the same time', (template) => {
    for (const duration of [1, 2.5, 30]) {
      for (let step = 0; step <= 200; step++) {
        const pose = T[template]((duration * step) / 200, duration, DEFAULT_MOTION) as unknown as Record<string, number>;
        for (const [key, value] of Object.entries(pose)) {
          expect(Number.isFinite(value), `${template} ${key}`).toBe(true);
          expect(value >= -1 && value <= 1, `${template} ${key} ${value}`).toBe(true);
        }
      }
    }
    expect(T[template](1.234, D, DEFAULT_MOTION)).toEqual(T[template](1.234, D, DEFAULT_MOTION));
  });

  it('is slower with a longer reveal, and never longer than a share of the video that leaves it time to hold', () => {
    const slow: Motion = { revealSeconds: 1.2, curve: DEFAULT_MOTION.curve };
    const settled = (motion: Motion) => times(D).findIndex((t) => T['title-card'](t, D, motion).titleY === 0);
    expect(settled(slow)).toBeGreaterThan(settled({ revealSeconds: 0.4, curve: DEFAULT_MOTION.curve }));
    expect(times(1).findIndex((t) => T['lower-third'](t, 1, slow).plate === 1) / FPS).toBeLessThan(0.5);
  });

  it('hides a masked line completely wherever the mask has not let it in yet, so no sliver of it shows at the mask edge', () => {
    expect(T.textOpacity(1)).toBe(0);
    expect(T.textOpacity(0)).toBe(1);
    const opacity = Array.from({ length: 101 }, (_, i) => T.textOpacity(1 - i / 100));
    expect(nonDecreasing(opacity)).toBe(true);
    // A line within a tenth of its mask from hidden is not visible
    expect(T.textOpacity(0.9)).toBe(0);
    for (const [template, key] of [['title-card', 'titleY'], ['title-card', 'subtitleY'], ['lower-third', 'titleY'], ['lower-third', 'subtitleY']] as const) {
      for (const t of times(D)) {
        const y = (T[template](t, D, DEFAULT_MOTION) as unknown as Record<string, number>)[key]!;
        if (Math.abs(y) >= 0.9) expect(T.textOpacity(y), `${template} ${key} at ${t}`).toBe(0);
      }
    }
  });

  it('is a pure function: it reads nothing outside itself, so the page can run it from its source text', () => {
    const alone = new Function(`return (${timelines.toString()})()`)() as ReturnType<typeof timelines>;
    for (const template of ['logo-sting', 'title-card', 'lower-third'] as const) expect(alone[template](1.234, D, DEFAULT_MOTION)).toEqual(T[template](1.234, D, DEFAULT_MOTION));
  });
});
