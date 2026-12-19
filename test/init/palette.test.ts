import { describe, expect, it } from 'vitest';
import { contrast, contrastOf, hexToRgb, labelOn, level, nearestPassing } from '../../src/core/init/palette.js';

// The contrast math is pure: strings in, numbers and hex out.

describe('contrast', () => {
  it('is 21 for black on white and 1 for a color on itself', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrast('#2563eb', '#2563eb')).toBeCloseTo(1, 5);
  });
  it('matches a published value: #767676 on white is 4.54', () => {
    expect(contrast('#767676', '#ffffff')).toBeCloseTo(4.54, 2);
  });
  it('names the WCAG level', () => {
    expect([7, 4.5, 3, 2.9].map(level)).toEqual(['AAA', 'AA', 'AA-large', 'fail']);
  });
  it('says whether white text fits on a color', () => {
    expect(contrastOf('#2563eb').carriesWhiteText).toBe(true);
    expect(contrastOf('#ffd24a').carriesWhiteText).toBe(false);
    expect(contrastOf('#ffd24a').onNearBlack.level).toBe('AAA');
  });
});

describe('the ink on a color', () => {
  it("is blazon's graphite where it reaches AA, then bone, and says when neither does", () => {
    expect(labelOn('#ff5a1f')).toMatchObject({ ink: 'graphite', aa: true });
    expect(labelOn('#2563eb')).toMatchObject({ ink: 'bone', aa: true });
    expect(labelOn('#e00000')).toMatchObject({ ink: 'white', aa: true });
    expect(labelOn('#808080')).toMatchObject({ ink: 'black', aa: true });
    expect(labelOn('#777777')).toMatchObject({ aa: false });
  });
});

describe('the nearest color a label reaches AA on', () => {
  const lightness = (hex: string): number => {
    const rgb = hexToRgb(hex)!;
    return (Math.max(...rgb) + Math.min(...rgb)) / 2;
  };

  it('is a small lightness shift for a mid-tone no ink reaches AA on', () => {
    expect(labelOn('#d9480f').aa).toBe(false);
    const near = nearestPassing('#d9480f');
    expect(labelOn(near).aa).toBe(true);
    expect(Math.abs(lightness(near) - lightness('#d9480f'))).toBeLessThan(0.15);
  });
  it('is the color itself when it already passes', () => {
    expect(nearestPassing('#ffd24a')).toBe('#ffd24a');
    expect(nearestPassing('#2563eb')).toBe('#2563eb');
  });
});
