import { describe, it, expect } from 'vitest';
import { cutToFit, planLook } from '../../../../src/shipped/motion/brand.js';
import { readMotion } from '../../../../src/shipped/motion/motion.js';
import { parseOptions } from '../../../../src/shipped/motion/options.js';
import { DEFAULT_MOTION } from '../../../../src/shipped/motion/timeline.js';
import { NAME } from '../../../../src/shipped/motion/request.js';
import { world } from './helpers.js';

// What a video reads from the brand: its text, its colors and its motion. Seam: planLook and readMotion.

const plan = (w: ReturnType<typeof world>, video: object) => {
  const { videos, findings } = parseOptions({ videos: [video] });
  expect(findings).toEqual([]);
  return planLook(w.brand, videos[0]!, w.siteDir);
};
const codes = (found: { findings: { code: string; severity: string }[] }) => found.findings.map((item) => `${item.code.replace(`${NAME}/`, '')}:${item.severity}`);

describe('the text of a title card and a lower third', () => {
  it('is the brand title and the brand description cut to one line, when the video names none', () => {
    const { look, findings } = plan(world({ brand: { description: 'Acme makes anvils, hammers and tongs for every smith in the valley, and has done since long before anyone wrote it down.' } }), { template: 'title-card' });
    expect(findings).toEqual([]);
    expect(look!.title).toBe('Acme Brand Book');
    expect(look!.subtitle!.length).toBeLessThanOrEqual(90);
    expect(look!.subtitle).toMatch(/…$/);
    expect(look!.subtitle).toBe('Acme makes anvils, hammers and tongs for every smith in the valley, and has done since…');
  });

  it('is what the video says, as it was written', () => {
    const { look } = plan(world(), { template: 'lower-third', title: 'Ada Acme', subtitle: 'Head of Brand' });
    expect([look!.title, look!.subtitle]).toEqual(['Ada Acme', 'Head of Brand']);
  });

  it('has no subtitle when the brand has no description, and a missing-text error when it has no title either', () => {
    expect(plan(world({ brand: { description: undefined } }), { template: 'title-card' }).look!.subtitle).toBeUndefined();
    expect(codes(plan(world({ brand: { title: undefined } }), { template: 'title-card' }))).toEqual(['missing-text:error']);
    expect(plan(world({ brand: { title: undefined } }), { template: 'title-card', title: 'Acme' }).findings).toEqual([]);
  });

  it('is cut at a word, with an ellipsis, only when it is longer than the room', () => {
    expect(cutToFit('short enough', 40)).toBe('short enough');
    expect(cutToFit('one two three four five', 14)).toBe('one two three…');
    expect(cutToFit('unbrokenwordthatislong', 10)).toBe('unbrokenw…');
  });
});

describe('contrast', () => {
  it('warns, and still draws, a title card whose text is under 4.5:1 on its surface', () => {
    const found = plan(world({ roles: { inverseText: '#3A3B3E' } }), { template: 'title-card' });
    expect(codes(found)).toEqual(['text-contrast:warning']);
    expect(found.look).toBeDefined();
  });

  it('does not warn about the example colors: bone on graphite', () => {
    expect(plan(world(), { template: 'title-card' }).findings).toEqual([]);
  });

  it('makes a lower third whose best text color on the accent plate is under 4.5:1 an error, and draws nothing', () => {
    const found = plan(world({ roles: { accent: '#808080', accentText: '#909090', text: '#8A8A8A', inverseText: '#858585', background: '#888888', inverse: '#868686' } }), { template: 'lower-third' });
    expect(codes(found)).toEqual(['text-contrast:error']);
    expect(found.look).toBeUndefined();
  });

  it('picks, for the plate, the theme role that reads best on the accent', () => {
    const found = plan(world({ roles: { accent: '#FF5A1F', accentText: '#FFFFFF' } }), { template: 'lower-third' });
    expect(found.findings).toEqual([]);
    expect(found.look!.ink).toBe('#1E1F21');
  });

  it('draws the line of a logo sting in the accent when it reads 3:1 on the surface, and in the text role that reads best when it does not', () => {
    expect(plan(world(), { template: 'logo-sting' }).look!.ink).toBeUndefined();
    const dim = plan(world({ roles: { accent: '#2A2B2E' } }), { template: 'logo-sting' });
    expect(dim.findings).toEqual([]);
    expect(dim.look!.ink).toBe('#F2F0EB');
  });

  it('does not need a logo or a surface for a lower third that is only a WebM, and needs the surface for an MP4', () => {
    const bare = world({ roles: { inverse: undefined, background: undefined }, logo: { onDark: undefined, onLight: undefined } });
    expect(plan(bare, { template: 'lower-third' }).findings).toEqual([]);
    expect(codes(plan(bare, { template: 'lower-third', formats: ['mp4'] }))).toEqual(['missing-token:error']);
  });
});

describe('the motion of the brand', () => {
  const token = (path: string, type: string, resolvedValue: unknown) => ({ path, type, value: '', resolvedValue });

  it('is the default without duration and cubicBezier tokens', () => {
    expect(readMotion(world().brand)).toEqual(DEFAULT_MOTION);
  });

  it('takes the reveal from four times the longest duration token and the curve from the first easing token', () => {
    const root = world({
      tokens: [
        token('motion.duration.snap', 'duration', { value: 120, unit: 'ms' }),
        token('motion.duration.slow', 'duration', '300ms'),
        token('motion.easing.mechanical', 'cubicBezier', [0.2, 0, 0, 1]),
        token('motion.easing.other', 'cubicBezier', [0.4, 0, 0.2, 1]),
      ],
    }).brand;
    expect(readMotion(root)).toEqual({ revealSeconds: 1.2, curve: [0.2, 0, 0, 1] });
  });

  it('holds the reveal between 0.4 and 1.2 s, and leaves out an easing token it cannot read', () => {
    expect(readMotion(world({ tokens: [token('d', 'duration', '10ms'), token('e', 'cubicBezier', [2, 0, 0, 1]), token('f', 'cubicBezier', 'nope')] }).brand)).toEqual({ revealSeconds: 0.4, curve: DEFAULT_MOTION.curve });
    expect(readMotion(world({ tokens: [token('d', 'duration', '5s')] }).brand).revealSeconds).toBe(1.2);
  });

  it('reaches the look of every template', () => {
    const w = world({ tokens: [token('motion.duration.move', 'duration', '200ms'), token('motion.easing.x', 'cubicBezier', [0.2, 0, 0, 1])] });
    expect(plan(w, { template: 'logo-sting' }).look!.motion).toEqual({ revealSeconds: 0.8, curve: [0.2, 0, 0, 1] });
  });
});
