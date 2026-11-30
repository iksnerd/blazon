import { svgRefusal } from '../../core/init/shared/svg.js';
import { Cannot } from '../shared/plugin.js';
import { escapeXml, num, textWidth } from './badges.js';

// The README banner: the brand's logo on the left, vertically centered, and the tagline beside it, on the brand's background. The logo is
// the brand's own SVG file nested as an <svg> with its viewBox, so it stays vector. A logo that could run code or load something is refused
// with the same rules `blazon init` uses for a logo read from a site (src/core/init/shared/svg.ts), since a README shows the banner too.

export interface BannerInput {
  width: number;
  height: number;
  background: string;
  text: string;
  tagline: string;
  fontStack: string;
  /** The logo file's text */
  logoSvg: string;
}

/** The logo's height as a share of the banner's */
const LOGO_SHARE = 0.4;
/** The widest the logo may be, as a share of the width inside the margins: a wide wordmark is scaled down to leave room for the tagline */
const LOGO_MAX_WIDTH = 0.45;
/** The margin on every side, as a share of the banner's height */
const MARGIN = 0.2;
/** The tagline's largest size, and the smallest before it is set on two lines, as shares of the banner's height */
const TEXT_MAX = 0.1;
const TEXT_MIN = 0.075;
/** Where a line's baseline sits below the line's middle, as a share of the font size (cap height over two, near enough for a sans) */
const BASELINE = 0.35;
const LINE_HEIGHT = 1.25;

/** Attributes of the logo's root that the banner sets itself, or that would name the logo apart from the banner. */
const REPLACED = new Set(['xmlns', 'width', 'height', 'x', 'y', 'viewbox', 'role', 'aria-label', 'aria-labelledby', 'aria-describedby', 'preserveaspectratio']);

interface Logo {
  box: [number, number, number, number];
  /** The root's own attributes the banner keeps, each with a leading space */
  attrs: string;
  inner: string;
}

const positive = (text: string | undefined): number | undefined => {
  const value = text === undefined ? NaN : Number(text.trim().replace(/px$/, ''));
  return Number.isFinite(value) && value > 0 ? value : undefined;
};

/** The logo file taken apart: its viewBox (else its width and height), the root attributes to keep, and what the root holds. */
function readLogo(svg: string): Logo {
  const refused = svgRefusal(svg);
  if (refused) throw new Cannot(`the logo for the banner is refused: ${refused}`);
  // The prolog, a DOCTYPE without a subset and comments come off; svgRefusal has already parsed the file, so what is left is one root element
  const text = svg
    .replace(/^\uFEFF/, '')
    .replace(/<\?[\s\S]*?\?>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<!DOCTYPE[^>]*>/gi, '');
  const open = /<svg\b((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>/i.exec(text);
  if (!open) throw new Cannot('the logo for the banner is not an SVG file');
  const close = text.lastIndexOf('</svg>');
  const inner = open[2] === '/' ? '' : text.slice(open.index + open[0].length, close).trim();
  const found = new Map<string, string>();
  let attrs = '';
  for (const match of open[1]!.matchAll(/([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
    const name = match[1]!;
    const value = match[2] ?? match[3] ?? '';
    found.set(name.toLowerCase(), value);
    if (!REPLACED.has(name.toLowerCase())) attrs += ` ${name}="${value.replace(/"/g, '&quot;')}"`;
  }
  const box = found
    .get('viewbox')
    ?.trim()
    .split(/[\s,]+/)
    .map(Number);
  if (box?.length === 4 && box.every(Number.isFinite) && box[2]! > 0 && box[3]! > 0) return { box: box as Logo['box'], attrs, inner };
  const width = positive(found.get('width'));
  const height = positive(found.get('height'));
  if (!width || !height) throw new Cannot('the logo for the banner has no viewBox and no width and height in pixels');
  return { box: [0, 0, width, height], attrs, inner };
}

/** The tagline cut into two lines at the space that makes the longer line shortest, or undefined when it has no space. */
function twoLines(tagline: string): [string, string] | undefined {
  let best: [string, string] | undefined;
  let widest = Infinity;
  for (let at = tagline.indexOf(' '); at >= 0; at = tagline.indexOf(' ', at + 1)) {
    const lines: [string, string] = [tagline.slice(0, at).trim(), tagline.slice(at + 1).trim()];
    if (!lines[0] || !lines[1]) continue;
    const longer = Math.max(textWidth(lines[0], 1), textWidth(lines[1], 1));
    if (longer < widest) [best, widest] = [lines, longer];
  }
  return best;
}

/** The banner as an SVG document, `width` by `height`. Same input, same bytes. */
export function bannerSvg(input: BannerInput): string {
  const { width, height } = input;
  if (!(Number.isFinite(width) && width > 0 && Number.isFinite(height) && height > 0)) throw new Cannot(`the banner's size must be positive, not ${width} by ${height}`);
  const tagline = input.tagline.replace(/\s+/g, ' ').trim();
  if (tagline === '') throw new Cannot('the banner needs a tagline');
  const logo = readLogo(input.logoSvg);

  const margin = height * MARGIN;
  const inside = width - 2 * margin;
  const [, , boxWidth, boxHeight] = logo.box;
  const scale = Math.min((height * LOGO_SHARE) / boxHeight, (inside * LOGO_MAX_WIDTH) / boxWidth);
  const logoWidth = boxWidth * scale;
  const logoHeight = boxHeight * scale;
  const logoY = (height - logoHeight) / 2;
  const gap = margin * 0.75;
  const textX = margin + logoWidth + gap;
  const room = width - margin - textX;
  const middle = height / 2;

  // One line at the largest size that fits; below the smallest size, two lines, each as large as fits
  const fit = (line: string) => Math.min(height * TEXT_MAX, room / Math.max(textWidth(line, 1), 1e-9));
  let lines = [tagline];
  let size = fit(tagline);
  const split = size < height * TEXT_MIN ? twoLines(tagline) : undefined;
  if (split) {
    lines = split;
    size = Math.min(fit(split[0]), fit(split[1]));
  }
  const step = size * LINE_HEIGHT;
  const first = middle - (step * (lines.length - 1)) / 2 + size * BASELINE;
  const text = lines.map((line, at) => `<tspan x="${num(textX)}" y="${num(first + at * step)}">${escapeXml(line)}</tspan>`).join('');

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${num(width)}" height="${num(height)}" viewBox="0 0 ${num(width)} ${num(height)}" role="img" aria-label="${escapeXml(tagline)}">` +
    `<rect width="${num(width)}" height="${num(height)}" fill="${escapeXml(input.background)}"/>` +
    `<svg x="${num(margin)}" y="${num(logoY)}" width="${num(logoWidth)}" height="${num(logoHeight)}" viewBox="${logo.box.join(' ')}"${logo.attrs}>${logo.inner}</svg>` +
    `<text fill="${escapeXml(input.text)}" font-family="${escapeXml(input.fontStack)}" font-size="${num(size)}">${text}</text>` +
    `</svg>\n`
  );
}

/** A `<picture>` for a README that shows the dark banner in a dark color scheme and the light one otherwise. */
export function pictureSnippet(light: string, dark: string, alt: string): string {
  return [
    '<picture>',
    `  <source media="(prefers-color-scheme: dark)" srcset="${escapeXml(dark)}">`,
    `  <source media="(prefers-color-scheme: light)" srcset="${escapeXml(light)}">`,
    `  <img alt="${escapeXml(alt)}" src="${escapeXml(light)}">`,
    '</picture>',
    '',
  ].join('\n');
}
