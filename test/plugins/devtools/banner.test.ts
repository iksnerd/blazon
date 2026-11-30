import { describe, expect, it } from 'vitest';
import { bannerSvg, pictureSnippet } from '../../../src/shipped/devtools/banner.js';
import { textWidth } from '../../../src/shipped/devtools/badges.js';
import { Cannot } from '../../../src/shipped/shared/plugin.js';

// blazon.devtools banner: the brand's logo nested as vector on the left, the tagline beside it, and a <picture> for a README.

const MARK = '<?xml version="1.0"?>\n<!-- Acme -->\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="64" height="64" role="img" aria-label="Acme" fill="#123456"><circle cx="16" cy="16" r="12"/></svg>\n';
const WORDMARK = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 32"><rect width="160" height="32"/></svg>';
const INPUT = { width: 1280, height: 320, background: '#FFFFFF', text: '#0A0A0A', tagline: 'Acme builds things.', fontStack: '"Inter", sans-serif', logoSvg: MARK };

/** The nested logo element's attributes */
const nested = (svg: string) => {
  const tag = /<svg x="[^"]*"[^>]*>/.exec(svg)![0];
  const get = (name: string) => Number(new RegExp(`\\s${name}="([^"]*)"`).exec(tag)![1]);
  return { tag, x: get('x'), y: get('y'), width: get('width'), height: get('height') };
};

describe('bannerSvg', () => {
  it('is a width by height document on the background color', () => {
    const svg = bannerSvg(INPUT);
    expect(svg).toMatch(/^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" width="1280" height="320" viewBox="0 0 1280 320"/);
    expect(svg).toContain('<rect width="1280" height="320" fill="#FFFFFF"/>');
  });

  it('nests the logo with its viewBox at 40% of the height, vertically centered, without its prolog', () => {
    const svg = bannerSvg(INPUT);
    expect(svg).not.toContain('<?xml');
    expect(svg).not.toContain('<!--');
    const logo = nested(svg);
    expect(logo.tag).toContain('viewBox="0 0 32 32"');
    expect(logo.height).toBe(128);
    expect(logo.width).toBe(128);
    expect(logo.y + logo.height / 2).toBe(160);
    expect(logo.x).toBe(64);
    expect(svg).toContain('<circle cx="16" cy="16" r="12"/></svg>');
  });

  it("keeps the logo root's presentation attributes and drops its size and accessible name", () => {
    const logo = nested(bannerSvg(INPUT));
    expect(logo.tag).toContain('fill="#123456"');
    expect(logo.tag).not.toContain('aria-label');
    expect(logo.tag).not.toContain('role=');
  });

  it('scales a wide wordmark down to leave room for the tagline', () => {
    const logo = nested(bannerSvg({ ...INPUT, logoSvg: WORDMARK }));
    expect(logo.width).toBeLessThan(1280 / 2);
    expect(logo.width / logo.height).toBeCloseTo(5, 5);
    expect(logo.y + logo.height / 2).toBeCloseTo(160, 5);
  });

  it('sets the tagline to the right of the logo in the text color and font stack, sized to fit the room left', () => {
    const svg = bannerSvg({ ...INPUT, logoSvg: WORDMARK, tagline: 'Search your code. Follow the graph.' });
    const logo = nested(svg);
    const text = /<text fill="#0A0A0A" font-family="&quot;Inter&quot;, sans-serif" font-size="([^"]*)"><tspan x="([^"]*)"/.exec(svg)!;
    const size = Number(text[1]);
    const x = Number(text[2]);
    expect(x).toBeGreaterThan(logo.x + logo.width);
    expect(size).toBeLessThanOrEqual(32);
    expect(x + textWidth('Search your code. Follow the graph.', size)).toBeLessThanOrEqual(1280 - 64 + 0.01);
  });

  it('sets a tagline too long for one line on two', () => {
    const tagline = 'Acme makes a long sentence about what the product does for the people who use it every day of the week';
    const svg = bannerSvg({ ...INPUT, logoSvg: WORDMARK, tagline });
    expect(svg.match(/<tspan/g)).toHaveLength(2);
    expect(Number(/font-size="([^"]*)"/.exec(svg)![1])).toBeGreaterThanOrEqual(320 * 0.075 - 4);
  });

  it('escapes the tagline and names the banner with it', () => {
    const svg = bannerSvg({ ...INPUT, tagline: 'Acme <b> & "co"' });
    expect(svg).toContain('aria-label="Acme &lt;b&gt; &amp; &quot;co&quot;"');
    expect(svg).toContain('>Acme &lt;b&gt; &amp; &quot;co&quot;</tspan>');
  });

  it('gives the same bytes for the same input', () => {
    expect(bannerSvg({ ...INPUT })).toBe(bannerSvg(INPUT));
  });

  it('takes the size from width and height when the logo has no viewBox', () => {
    const logo = nested(bannerSvg({ ...INPUT, logoSvg: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="10"><rect width="20" height="10"/></svg>' }));
    expect(logo.tag).toContain('viewBox="0 0 20 10"');
  });

  it.each([
    ['a script', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><script>alert(1)</script></svg>'],
    ['an event handler', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1" onload="alert(1)"><rect width="1" height="1"/></svg>'],
    ['a foreignObject', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><foreignObject><div/></foreignObject></svg>'],
    ['an external href', '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 1 1"><image xlink:href="https://acme.example/x.png"/></svg>'],
    ['no size', '<svg xmlns="http://www.w3.org/2000/svg"><rect width="1" height="1"/></svg>'],
    ['not an SVG', '<html/>'],
  ])('refuses a logo with %s', (_, logoSvg) => {
    expect(() => bannerSvg({ ...INPUT, logoSvg })).toThrow(Cannot);
  });

  it('keeps an href inside the logo', () => {
    const logoSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><defs><rect id="a" width="1" height="1"/></defs><use href="#a"/></svg>';
    expect(bannerSvg({ ...INPUT, logoSvg })).toContain('<use href="#a"/>');
  });

  it('refuses an empty tagline or a size that is not positive', () => {
    expect(() => bannerSvg({ ...INPUT, tagline: '  ' })).toThrow(Cannot);
    expect(() => bannerSvg({ ...INPUT, width: 0 })).toThrow(Cannot);
  });
});

describe('pictureSnippet', () => {
  it('shows the dark banner in a dark color scheme and the light one otherwise', () => {
    const html = pictureSnippet('banner/banner-light.svg', 'banner/banner-dark.svg', 'Acme');
    expect(html).toBe(
      [
        '<picture>',
        '  <source media="(prefers-color-scheme: dark)" srcset="banner/banner-dark.svg">',
        '  <source media="(prefers-color-scheme: light)" srcset="banner/banner-light.svg">',
        '  <img alt="Acme" src="banner/banner-light.svg">',
        '</picture>',
        '',
      ].join('\n'),
    );
  });

  it('escapes the alt text', () => {
    expect(pictureSnippet('a.svg', 'b.svg', 'Acme "tools"')).toContain('alt="Acme &quot;tools&quot;"');
  });
});
