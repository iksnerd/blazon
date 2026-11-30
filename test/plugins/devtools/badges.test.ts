import { describe, expect, it } from 'vitest';
import { badgeSvg, textWidth } from '../../../src/shipped/devtools/badges.js';
import { Cannot } from '../../../src/shipped/shared/plugin.js';

// blazon.devtools badges: the shields "flat" geometry drawn from a width table, so the bytes never depend on the machine.

const BADGE = { label: 'license', message: 'MIT', labelFill: '#0A0A0A', labelText: '#FAFAFA', messageFill: '#2563EB', messageText: '#FFFFFF', fontStack: '"Inter", sans-serif' };

const attr = (svg: string, name: string) => new RegExp(`<svg[^>]*\\s${name}="([^"]*)"`).exec(svg)?.[1];

describe('textWidth', () => {
  it('grows with the text and with the size', () => {
    expect(textWidth('')).toBe(0);
    expect(textWidth('MIT')).toBeGreaterThan(textWidth('il'));
    expect(textWidth('abc', 22)).toBeCloseTo(textWidth('abc', 11) * 2, 1);
  });

  it('defaults to 11px and gives a wide character more room than a narrow one', () => {
    expect(textWidth('m')).toBe(textWidth('m', 11));
    expect(textWidth('W')).toBeGreaterThan(textWidth('i') * 3);
    expect(textWidth('漢')).toBe(11);
  });
});

describe('badgeSvg', () => {
  it('is 20px high, as wide as both parts, and named "label: message" for a screen reader', () => {
    const svg = badgeSvg(BADGE);
    expect(attr(svg, 'height')).toBe('20');
    expect(svg).toContain('role="img"');
    expect(svg).toContain('aria-label="license: MIT"');
    expect(svg).toContain('<title>license: MIT</title>');
    const left = Math.ceil(textWidth('license')) + 12;
    const right = Math.ceil(textWidth('MIT')) + 12;
    expect(attr(svg, 'width')).toBe(String(left + right));
    expect(svg).toContain(`H${left}V20`);
  });

  it('fills the label part and the message part with their own colors and 11px text in the font stack', () => {
    const svg = badgeSvg(BADGE);
    expect(svg).toContain('fill="#0A0A0A"');
    expect(svg).toContain('fill="#2563EB"');
    expect(svg).toMatch(/<text[^>]*fill="#FAFAFA"[^>]*>license<\/text>/);
    expect(svg).toMatch(/<text[^>]*fill="#FFFFFF"[^>]*>MIT<\/text>/);
    expect(svg).toContain('font-size="11"');
    expect(svg).toContain('font-family="&quot;Inter&quot;, sans-serif"');
  });

  it('rounds the outer corners 3px', () => {
    expect(badgeSvg(BADGE)).toContain('A3 3 0 0 1');
  });

  it('escapes the text', () => {
    const svg = badgeSvg({ ...BADGE, label: 'a<b>&"c"', message: "it's" });
    expect(svg).not.toContain('a<b>');
    expect(svg).toContain('a&lt;b&gt;&amp;&quot;c&quot;');
    expect(svg).toContain('it&apos;s');
  });

  it('gives the same bytes for the same input', () => {
    expect(badgeSvg({ ...BADGE })).toBe(badgeSvg(BADGE));
  });

  it('refuses an empty label or message', () => {
    expect(() => badgeSvg({ ...BADGE, label: ' ' })).toThrow(Cannot);
    expect(() => badgeSvg({ ...BADGE, message: '' })).toThrow(Cannot);
  });
});
