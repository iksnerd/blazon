// What the overview and the logo stage ask of a brand: which page covers a subject, and which surfaces its logo may stand on.

import Color from 'colorjs.io';
import type { BlazonData, DocItem, ThemeRole } from '../../types/index.js';
import { parseColor } from '../../core/checker/contrast';
import { isDarkBackground, logoOn, logoReadsOn, themeRoleToken } from '@/lib/brand';
import { brandPalette } from '../../core/palette';

/** The first page that declares the section, else the first whose title says so. */
export function docAbout(data: BlazonData, section: string, title: RegExp): DocItem | undefined {
  return data.docs.find((d) => (d.sections as readonly string[] | undefined)?.includes(section)) ?? data.docs.find((d) => title.test(d.title));
}

export const isLogoDoc = (doc: DocItem): boolean => (doc.sections as readonly string[] | undefined)?.includes('logo') === true || /^logos?$/i.test(doc.title);

/** Below this OKLCH chroma a color reads as a gray. */
const GRAY_CHROMA = 0.04;

/** Whether a brand's accent carries no hue, so its black or gray is a neutral and not a color field of its own. A paint that cannot be read is taken as a color. */
export function isNeutral(paint: string | undefined): boolean {
  const color = paint === undefined ? undefined : parseColor(paint);
  if (!color) return false;
  return (new Color(color).to('oklch').coords[1] ?? 0) < GRAY_CHROMA;
}

const SURFACES = [
  ['background', 'Background', 'text'],
  ['canvas', 'Canvas', 'text'],
  ['accent', 'Accent', 'accentText'],
  ['inverse', 'Inverse', 'inverseText'],
] as const;

export interface LogoSurface {
  role: (typeof SURFACES)[number][0];
  label: string;
  paint: string;
  ink?: string;
  src: string;
}

/**
 * The brand's surfaces its logo may stand on, each with the file for it: none where `logo.deny` forbids the logo or where the file would
 * not be seen. A color two roles share is offered once.
 */
export function logoSurfaces(data: BlazonData): LogoSurface[] {
  if (!data.logo) return [];
  const { roles } = brandPalette(data.theme);
  const seen = new Set<string>();
  return SURFACES.flatMap(([role, label, inkRole]) => {
    const paint = roles[role as ThemeRole] ?? (role === 'background' ? '#ffffff' : undefined);
    if (!paint || seen.has(paint.toLowerCase())) return [];
    const ink = roles[inkRole];
    const src = logoOn(data, paint, isDarkBackground(paint, ink), true, themeRoleToken(data, role));
    if (!src || !logoReadsOn(src, paint)) return [];
    seen.add(paint.toLowerCase());
    return [{ role, label, paint, ink, src }];
  });
}

/** The rows of the overview's twelve columns for `count` tiles: two large rows of two, then the rest in one row of equal tiles. */
export function sheetSpans(count: number): number[][] {
  const rows: number[][] = [];
  const first = count <= 1 ? [12] : [7, 5];
  if (count > 0) rows.push(first.slice(0, count));
  const rest = count - rows.flat().length;
  if (rest === 1) rows.push([12]);
  else if (rest >= 2) rows.push([7, 5]);
  const last = count - rows.flat().length;
  if (last > 0) rows.push(Array.from({ length: last }, () => 12 / last));
  return rows;
}
