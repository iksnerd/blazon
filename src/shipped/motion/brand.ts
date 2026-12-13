import path from 'node:path';
import { isObject, requireBrand, type Finding } from '../shared/plugin.js';
import { readLogo, readRoles, text } from '../shared/brand.js';
import { contrast, parseColor, toHex, type Rgb } from '../shared/color.js';
import { siteFile } from '../shared/site.js';
import { readMotion } from './motion.js';
import { finding, isLogoOnly, MAX_SUBTITLE_CHARS, type Video } from './options.js';
import type { Motion } from './timeline.js';

// What the videos read from brand.json (the `brand` of the request): the theme's surface, accent and text colors, the logo for that surface, the
// brand's title and description, the font roles and stylesheets, and how the brand moves. It trusts none of it: a field of the wrong shape is a field
// that is not there, and the colors a template needs are never made up.

export interface FontRole {
  /** A CSS font stack, as the theme role writes it */
  stack: string;
  weight: number;
  letterSpacing: string;
  lineHeight: number;
}

/** What the page is drawn from. The colors are `#RRGGBB`. */
export interface Look {
  /** What the MP4 is drawn on, and what the text of a title card is read against. Absent for a lower third that is only a WebM */
  surface?: string;
  accent: string;
  /** The color of the text: on the surface (title card) or on the accent plate (lower third). For a logo sting, the color of its line when the accent is under 3:1 on the surface; absent otherwise */
  ink?: string;
  /** The logo as a `data:` address, so the page loads nothing. Absent for a lower third */
  logo?: string;
  title?: string;
  subtitle?: string;
  /** The stylesheets that load the brand's fonts: addresses blazon fetches under its policy, and `data:` stylesheets the project embeds */
  fonts: string[];
  display: FontRole;
  body: FontRole;
  motion: Motion;
}

const MEDIA: Record<string, string> = {
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
};

/** The least contrast the logo's ink needs against the surface, the WCAG ratio for a graphical object. */
const MIN_LOGO_CONTRAST = 3;
/** The least contrast text needs against what it is on, the WCAG ratio for text. */
const MIN_TEXT_CONTRAST = 4.5;
/** A description used as a subtitle by default is cut to this many characters, at a word. */
const DEFAULT_SUBTITLE_CHARS = 90;
const SYSTEM_STACK = 'system-ui, sans-serif';

/** The logo for the sting as a data address, or undefined when it cannot be had. A logo that names a file is read from the site; one the brand embeds is used as it is. */
function logoAddress(file: string, siteDir: string): string | undefined {
  if (file.startsWith('data:image/')) return file;
  const media = MEDIA[path.extname(file).toLowerCase()];
  const data = media ? siteFile(siteDir, file) : undefined;
  return data && `data:${media};base64,${data.toString('base64')}`;
}

/** `value` cut at the last space before `max` characters, with an ellipsis, when it is longer. */
export function cutToFit(value: string, max: number): string {
  const one = value.replace(/\s+/g, ' ').trim();
  if (one.length <= max) return one;
  const room = one.slice(0, max - 1);
  const space = room.lastIndexOf(' ');
  return `${(space > max / 2 ? room.slice(0, space) : room).replace(/[\s,;:.-]+$/, '')}…`;
}

/** A font role: the theme's stack for it, and the weight, spacing and line height of the typography token that sets the display type. */
function fontRole(stack: string | undefined, token: Record<string, unknown> | undefined, defaults: Pick<FontRole, 'weight' | 'lineHeight'>): FontRole {
  const parts = isObject(token?.parts) ? token.parts : {};
  return {
    stack: stack ?? SYSTEM_STACK,
    weight: typeof parts.fontWeight === 'number' ? parts.fontWeight : defaults.weight,
    letterSpacing: text(parts.letterSpacing) ?? '0em',
    lineHeight: typeof parts.lineHeight === 'number' ? parts.lineHeight : defaults.lineHeight,
  };
}

/**
 * The look of one video, or findings that say what the brand lacks. A dark video sits on the `inverse` role with its `inverseText`, and uses the
 * `onDark` logo; a light one sits on `background` with `text` and uses `onLight`. The logo's ink is the one its sidecar declares, else black on
 * light and white on dark; a logo whose ink is under 3:1 against the surface is drawn, with a warning. A title card or social video whose text is under 4.5:1 on
 * its surface is drawn with a warning. A lower third picks, of the theme's text roles, the one that reads best on the accent plate, and is not
 * drawn when even that is under 4.5:1. A logo sting whose accent line is under 3:1 against the surface draws it in the text role that reads best on the surface.
 */
export function planLook(brand: unknown, video: Video, siteDir: string): { look?: Look; findings: Finding[] } {
  const root = requireBrand(brand);
  const roles = readRoles(root);
  const findings: Finding[] = [];
  const at = (field: string) => `videos.${video.name}.${field}`;
  const isDark = video.theme === 'dark';
  const [surfaceRole, textRole] = isDark ? (['inverse', 'inverseText'] as const) : (['background', 'text'] as const);

  const color = (role: string): Rgb | undefined => {
    const value = parseColor(roles[role]);
    if (!value)
      findings.push(
        finding(
          'missing-token',
          'error',
          `theme.roles.${role}`,
          `the ${video.template} ${video.name} needs the ${role} role of the theme as a hex or rgb() color, and the brand has ${roles[role] ? JSON.stringify(roles[role]) : 'none'}`,
        ),
      );
    return value;
  };
  const needsSurface = video.template !== 'lower-third' || video.formats.includes('mp4');
  const surface = needsSurface ? color(surfaceRole) : undefined;
  const accent = color('accent');
  const isCard = video.template === 'title-card' || video.template === 'social-video';
  const textOnSurface = isCard ? color(textRole) : undefined;

  let logo: string | undefined;
  let logoInk: Rgb | undefined;
  const which = isDark ? 'onDark' : 'onLight';
  if (video.template !== 'lower-third') {
    const file = readLogo(root)[which];
    logo = file === undefined ? undefined : logoAddress(file, siteDir);
    if (logo === undefined)
      findings.push(
        finding(
          'missing-logo',
          'error',
          `logo.${which}`,
          file === undefined
            ? `the ${video.theme} ${video.template} needs logo.${which}, and the brand has none`
            : `logo.${which} names ${file}, which is not an image in the built site`,
        ),
      );
    const declared = isObject(root.logo) ? parseColor(text(root.logo[`${which}Ink`])) : undefined;
    logoInk = declared ?? (isDark ? [255, 255, 255] : [0, 0, 0]);
  }

  const brandInfo = isObject(root.brand) ? root.brand : {};
  let title: string | undefined;
  let subtitle: string | undefined;
  if (!isLogoOnly(video.template)) {
    title = video.title ?? text(brandInfo.title)?.trim();
    if (title === undefined)
      findings.push(finding('missing-text', 'error', at('title'), `the ${video.template} ${video.name} has no title: the brand has none, so give the video a title`));
    const description = text(brandInfo.description);
    subtitle = video.subtitle ?? (description && cutToFit(description, Math.min(DEFAULT_SUBTITLE_CHARS, MAX_SUBTITLE_CHARS)));
  }

  /** Of the theme's text roles, the color that reads best on `base` */
  const bestOn = (base: Rgb): Rgb | undefined => {
    const candidates = ['accentText', 'text', 'inverseText', 'background', 'inverse'].flatMap((role) => {
      const value = parseColor(roles[role]);
      return value ? [value] : [];
    });
    return candidates.sort((a, b) => contrast(b, base) - contrast(a, base))[0];
  };
  let ink: Rgb | undefined = textOnSurface;
  if (video.template === 'logo-sting' && accent && surface && contrast(accent, surface) < MIN_LOGO_CONTRAST) ink = bestOn(surface);
  if (video.template === 'lower-third' && accent) {
    ink = bestOn(accent);
    if (!ink)
      findings.push(
        finding(
          'missing-token',
          'error',
          'theme.roles.accentText',
          'the lower third needs a text color for its accent plate: the theme has no accentText, text, inverseText, background or inverse role that is a hex or rgb() color',
        ),
      );
    else if (contrast(ink, accent) < MIN_TEXT_CONTRAST)
      findings.push(
        finding(
          'text-contrast',
          'error',
          at('title'),
          `the best text color of the theme on the accent plate is ${contrast(ink, accent).toFixed(1)}:1, under ${MIN_TEXT_CONTRAST}:1, so the lower third is not drawn`,
        ),
      );
  }

  if (findings.some((item) => item.severity === 'error')) return { findings };
  if (isCard && ink && surface && contrast(ink, surface) < MIN_TEXT_CONTRAST)
    findings.push(
      finding(
        'text-contrast',
        'warning',
        at('title'),
        `the ${textRole} role is ${contrast(ink, surface).toFixed(1)}:1 on the ${surfaceRole} role, under ${MIN_TEXT_CONTRAST}:1, so the title is hard to read`,
      ),
    );
  if (logoInk && surface) {
    const ratio = contrast(logoInk, surface);
    if (ratio < MIN_LOGO_CONTRAST)
      findings.push(
        finding(
          'logo-contrast',
          'warning',
          `logo.${which}`,
          `the ${which} logo's ink is ${ratio.toFixed(1)}:1 against the ${surfaceRole} role, under ${MIN_LOGO_CONTRAST}:1, so the video will be hard to read`,
        ),
      );
  }

  const theme = isObject(root.theme) ? root.theme : {};
  const displayToken = (Array.isArray(root.tokens) ? root.tokens : []).filter(isObject).find((token) => token.path === 'type.display');
  const hex = (value: Rgb | undefined) => (value ? `#${toHex(value)}` : undefined);
  return {
    look: {
      ...(surface && { surface: hex(surface)! }),
      accent: hex(accent)!,
      ...(ink && { ink: hex(ink)! }),
      ...(logo && { logo }),
      ...(title !== undefined && { title }),
      ...(subtitle !== undefined && { subtitle }),
      fonts: (Array.isArray(theme.fonts) ? theme.fonts : []).filter((url): url is string => typeof url === 'string' && /^(https?:\/\/|data:text\/css[;,])/.test(url)),
      display: fontRole(roles.fontDisplay, displayToken, { weight: 700, lineHeight: 1.1 }),
      body: fontRole(roles.fontBody, undefined, { weight: 400, lineHeight: 1.4 }),
      motion: readMotion(root),
    },
    findings,
  };
}
