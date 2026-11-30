import { Cannot } from '../shared/plugin.js';

// A README badge in the look of shields.io's "flat" style: a label part and a message part side by side, 20px high, the outer corners
// rounded 3px, 11px text. Pure: the text is measured from a table, not from a font, so the same badge gives the same bytes everywhere.

export interface BadgeInput {
  label: string;
  message: string;
  labelFill: string;
  labelText: string;
  messageFill: string;
  messageText: string;
  fontStack: string;
}

/**
 * Advance widths of printable ASCII (space to tilde) in a regular sans-serif, in thousandths of the font size. A badge or banner names
 * the brand's font stack, which the reader's machine may not have, so the width is an estimate; a badge pins it with `textLength`.
 */
// prettier-ignore
const ASCII = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, // space ! " # $ % & ' ( ) * + , - . /
  556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, // 0-9 : ; < = > ?
  1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, // @ A-O
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, // P-Z [ \ ] ^ _
  333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, // ` a-o
  556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584, //       p-z { | } ~
];

/** A character outside the table: a wide East Asian one takes the full em, any other an average Latin width. */
function advance(code: number): number {
  if (code >= 0x20 && code <= 0x7e) return ASCII[code - 0x20]!;
  if (code < 0x20 || (code >= 0x300 && code <= 0x36f) || code === 0x200b || code === 0xfe0f) return 0;
  if (
    (code >= 0x1100 && code <= 0x115f) ||
    (code >= 0x2e80 && code <= 0xa4cf) ||
    (code >= 0xac00 && code <= 0xd7a3) ||
    (code >= 0xf900 && code <= 0xfaff) ||
    (code >= 0xfe30 && code <= 0xfe4f) ||
    (code >= 0xff00 && code <= 0xff60) ||
    (code >= 0x1f300 && code <= 0x1faff) ||
    (code >= 0x20000 && code <= 0x3fffd)
  )
    return 1000;
  return 600;
}

/** The width of `text` set at `size` pixels, estimated from a per-character table and rounded to 0.01px. No font is loaded. */
export function textWidth(text: string, size = 11): number {
  let units = 0;
  for (const ch of text) units += advance(ch.codePointAt(0)!);
  return Math.round(units * size * 0.1) / 100;
}

/** Text for an XML text node or a double-quoted attribute. */
export const escapeXml = (text: string): string => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

/** A number written the same way on every machine: at most 2 decimals, no trailing zeros. */
export const num = (value: number): string => String(Math.round(value * 100) / 100);

const HEIGHT = 20;
const RADIUS = 3;
const SIZE = 11;
/** Space on each side of a part's text */
const PAD = 6;

/** One badge as an SVG document: label part on the left, message part on the right, its accessible name "label: message". */
export function badgeSvg(input: BadgeInput): string {
  if (input.label.trim() === '') throw new Cannot('a badge needs a label');
  if (input.message.trim() === '') throw new Cannot('a badge needs a message');
  const labelText = textWidth(input.label, SIZE);
  const messageText = textWidth(input.message, SIZE);
  const left = Math.ceil(labelText) + 2 * PAD;
  const right = Math.ceil(messageText) + 2 * PAD;
  const width = left + right;
  const r = RADIUS;
  const name = escapeXml(`${input.label}: ${input.message}`);
  const leftPart = `M${r} 0H${left}V${HEIGHT}H${r}A${r} ${r} 0 0 1 0 ${HEIGHT - r}V${r}A${r} ${r} 0 0 1 ${r} 0Z`;
  const rightPart = `M${left} 0H${width - r}A${r} ${r} 0 0 1 ${width} ${r}V${HEIGHT - r}A${r} ${r} 0 0 1 ${width - r} ${HEIGHT}H${left}Z`;
  const text = (x: number, length: number, fill: string, value: string) =>
    `<text x="${num(x)}" y="14" fill="${escapeXml(fill)}" textLength="${num(length)}" lengthAdjust="spacingAndGlyphs">${escapeXml(value)}</text>`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${HEIGHT}" viewBox="0 0 ${width} ${HEIGHT}" role="img" aria-label="${name}">` +
    `<title>${name}</title>` +
    `<path d="${leftPart}" fill="${escapeXml(input.labelFill)}"/>` +
    `<path d="${rightPart}" fill="${escapeXml(input.messageFill)}"/>` +
    `<g font-family="${escapeXml(input.fontStack)}" font-size="${SIZE}" text-anchor="middle" aria-hidden="true">` +
    text(left / 2, labelText, input.labelText, input.label) +
    text(left + right / 2, messageText, input.messageText, input.message) +
    `</g></svg>\n`
  );
}
