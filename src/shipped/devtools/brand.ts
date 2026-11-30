import Color from 'colorjs.io';
import { isObject, requireBrand } from '../shared/plugin.js';
import { readLogo, readRoles, text } from '../shared/brand.js';

// What the plugin reads from brand.json (the `brand` of the request): the title, every color token in the default context and in each
// other context, the theme roles with the token each one names, the logo files and the type. It trusts none of it: a field of the wrong
// shape is a field that is not there, and a color token whose value is not a color is not a color token here.

/** A color in sRGB: channels 0 to 255, alpha 0 to 1 */
export interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

export interface ContextRead {
  modifier: string;
  context: string;
  /** Only the color tokens this context changes: brand.json stores a context as its changes */
  colors: Map<string, Rgba>;
}

export interface BrandRead {
  title?: string;
  /** The color tokens of the default context, by path */
  colors: Map<string, Rgba>;
  contexts: ContextRead[];
  contextNames: Set<string>;
  /** The theme roles as CSS (`accent`, `inverse`, ...), the values of the default context */
  roles: Record<string, string>;
  /** The token path each theme role names, when brand.json says (`theme.tokens`), so a role can be read in another context */
  roleTokens: Record<string, string>;
  logo: { onLight?: string; onDark?: string };
  /** The CSS font stack for display text: the display role, else the body role, else the system stack */
  fontStack: string;
}

const byte = (unit: number): number => Math.max(0, Math.min(255, Math.round(unit * 255)));

/** Any CSS color colorjs.io reads (hex, rgb(), hsl(), oklch(), a name) as sRGB, clamped to it; undefined for anything else (a var(), a gradient). */
export function readColor(value: unknown): Rgba | undefined {
  if (typeof value !== 'string' || value.trim() === '') return undefined;
  let srgb: Color;
  try {
    srgb = new Color(value.trim()).to('srgb');
  } catch {
    return undefined;
  }
  const [r, g, b] = srgb.coords.map((channel) => byte(Number.isNaN(channel) ? 0 : (channel as number))) as [number, number, number];
  const a = Number.isNaN(srgb.alpha) ? 1 : Math.max(0, Math.min(1, Number(srgb.alpha)));
  return { r, g, b, a };
}

const colorsOf = (list: unknown): Map<string, Rgba> => {
  const colors = new Map<string, Rgba>();
  for (const item of Array.isArray(list) ? list : []) {
    if (!isObject(item) || typeof item.path !== 'string' || item.type !== 'color') continue;
    const color = readColor(item.resolvedValue) ?? readColor(item.value);
    if (color) colors.set(item.path, color);
  }
  return colors;
};

const SYSTEM_STACK = 'system-ui, -apple-system, "Segoe UI", Helvetica, Arial, sans-serif';

export function readBrand(brand: unknown): BrandRead {
  const root = requireBrand(brand);
  const contexts = (Array.isArray(root.contexts) ? root.contexts : []).flatMap((item) =>
    isObject(item) && typeof item.context === 'string'
      ? [{ modifier: typeof item.modifier === 'string' ? item.modifier : '', context: item.context, colors: colorsOf(item.tokens) }]
      : [],
  );
  const theme = isObject(root.theme) ? root.theme : {};
  const roleTokens: Record<string, string> = {};
  for (const [role, path] of Object.entries(isObject(theme.tokens) ? theme.tokens : {})) if (text(path)) roleTokens[role] = path as string;
  const roles = readRoles(root);
  return {
    title: isObject(root.brand) ? text(root.brand.title) : undefined,
    colors: colorsOf(root.tokens),
    contexts,
    contextNames: new Set(contexts.map((item) => item.context)),
    roles,
    roleTokens,
    logo: readLogo(root),
    fontStack: roles.fontDisplay ?? roles.fontBody ?? SYSTEM_STACK,
  };
}

/** The color tokens as `context` has them: the default's, with the changes of every context of that name on top. No context: the default's. */
export function colorsIn(brand: BrandRead, context?: string): Map<string, Rgba> {
  const colors = new Map(brand.colors);
  if (context === undefined) return colors;
  for (const item of brand.contexts) if (item.context === context) for (const [path, color] of item.colors) colors.set(path, color);
  return colors;
}

/** A theme role's color in `context`: the token the role names, read there; else the role's own value (the default context's). */
export function roleColor(brand: BrandRead, role: string, context?: string): Rgba | undefined {
  const path = brand.roleTokens[role];
  const fromToken = path === undefined ? undefined : colorsIn(brand, context).get(path);
  return fromToken ?? readColor(brand.roles[role]);
}
