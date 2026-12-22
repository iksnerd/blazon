// The --blazon-* variables a brand's page wears, and which of the brand's themes a mode shows. The viewer writes them once it runs and the
// built page's first paint writes them before that, so both take them from here.

import type { BlazonData, BrandTheme, ThemeRole, TokenItem } from '../types/index.js';
import { brandPalette, GRAPHIC_CONTRAST, isDarkBackground, TEXT_CONTRAST } from './palette.js';
import { paintContrast } from './checker/contrast.js';
import { THEME_MODIFIER } from './read/theme.js';

/** Brand roles as --blazon-* variables; index.css derives shadcn's variables from them for both modes. */
export const THEME_VARS: Record<ThemeRole, string> = {
  background: '--blazon-bg',
  canvas: '--blazon-canvas',
  text: '--blazon-text',
  muted: '--blazon-muted',
  border: '--blazon-border',
  accent: '--blazon-accent',
  accentText: '--blazon-accent-text',
  inverse: '--blazon-inverse',
  inverseText: '--blazon-inverse-text',
  fontDisplay: '--blazon-font-display',
  fontBody: '--blazon-font-body',
  fontMono: '--blazon-font-mono',
  radius: '--blazon-radius',
  buttonRadius: '--blazon-button-radius',
  accentGradient: '--blazon-accent-gradient',
  displayWeight: '--blazon-display-weight',
  bodyWeight: '--blazon-body-weight',
  displayTracking: '--blazon-display-tracking',
  labelTracking: '--blazon-label-tracking',
  captionSize: '--blazon-caption-size',
  sectionGap: '--blazon-section-gap',
  motionDuration: '--blazon-motion-duration',
  motionEasing: '--blazon-motion-easing',
};

/** Where the reader's choice of light or dark is stored. */
export const MODE_KEY = 'blazon-mode';

/**
 * The modifier the viewer's light and dark mode drives: one named `theme` with a `light` and a `dark` context. The book
 * then has one switch, and the brand's dark tokens show whenever the book is dark.
 */
export function modeModifier(data: Partial<Pick<BlazonData, 'tokens'>>): string | undefined {
  return data.tokens?.modifiers?.find((m) => m.name === THEME_MODIFIER && m.contexts.includes('light') && m.contexts.includes('dark'))?.name;
}

/** The theme as the tokens `shown` in a context resolve it: a role whose token changed takes the new value. */
export function contextTheme(theme: BrandTheme, themeTokens: BlazonData['themeTokens'], items: readonly TokenItem[], shown: readonly TokenItem[]): BrandTheme {
  const dressed = { ...theme };
  for (const [role, tokenPath] of Object.entries(themeTokens ?? {}) as [ThemeRole, string][]) {
    const now = shown.find((t) => t.path === tokenPath);
    const was = items.find((t) => t.path === tokenPath);
    if (now && String(now.value) !== String(was?.value)) dressed[role] = String(now.value);
  }
  return dressed;
}

function linkColor(accent: string | undefined, background: string | undefined, text: string | undefined): string | undefined {
  if (!accent || !background || !text) return undefined;
  const ratio = paintContrast(accent, background);
  return ratio === undefined || ratio >= TEXT_CONTRAST ? accent : text;
}

/** The brand's border as the edge of a color, where it reaches graphic contrast; undefined leaves the stylesheet's mix. */
function edgeColor(border: string | undefined, background: string | undefined): string | undefined {
  if (!border || !background) return undefined;
  const ratio = paintContrast(border, background);
  // A border blazon cannot read is the brand's call, so it stays
  return ratio === undefined || ratio >= GRAPHIC_CONTRAST ? border : undefined;
}

export interface ThemeVariables {
  /** The roles the book paints with: the brand's own, the filled holes and the corrected colors */
  roles: BrandTheme;
  /** Every variable set on <html> itself; an undefined one is cleared, which leaves the stylesheet's value */
  root: Record<string, string | undefined>;
  /** What the palette adds or corrects. It is written by a stylesheet, because the dark page needs a selector beside it */
  palette: Record<string, string>;
  /** `--blazon-accent-ui` on a dark page; undefined where neither mode needs one */
  darkAccentUi: string | undefined;
  isDarkFirst: boolean;
}

/** `isModeThemed`: the mode switch drives the brand's own dark theme, so `theme` already holds the colors of the mode shown. */
export function themeVariables(theme: BrandTheme, isModeThemed: boolean): ThemeVariables {
  const { roles, isDarkFirst, accentUi } = brandPalette(theme, isModeThemed);
  const root: ThemeVariables['root'] = {};
  const palette: ThemeVariables['palette'] = {};
  for (const [role, cssVar] of Object.entries(THEME_VARS) as [ThemeRole, string][]) {
    const value = roles[role];
    root[cssVar] = value === theme[role] ? value : undefined;
    if (value && value !== theme[role]) palette[cssVar] = value;
  }
  if (accentUi.light) palette['--blazon-accent-ui'] = accentUi.light;

  // Links take the accent only where it reads as body text; elsewhere the text color, still underlined.
  // A brand whose accent is a signal color, not a text color, keeps it off its prose.
  const { accent, background, text, inverse, inverseText, border } = roles;
  root['--blazon-link-light'] = linkColor(accent, background, text);
  root['--blazon-link-dark'] = linkColor(accent, inverse, inverseText);
  // A dark theme makes the page the dark surface and the inverse the light one: a logo drawn for a light background goes on the inverse
  const isSwapped = isDarkBackground(background, text) && !isDarkBackground(inverse, inverseText);
  root['--blazon-surface-light'] = isSwapped ? 'var(--blazon-inverse)' : undefined;
  root['--blazon-surface-light-text'] = isSwapped ? 'var(--blazon-inverse-text)' : undefined;
  root['--blazon-surface-dark'] = isSwapped ? 'var(--blazon-bg)' : undefined;
  root['--blazon-surface-dark-text'] = isSwapped ? 'var(--blazon-text)' : undefined;
  // A color tile's edge is the brand's border where it shows; a pale rule on its own page does not
  root['--blazon-edge-light'] = edgeColor(border, background);

  const darkAccentUi = accentUi.dark ?? (accentUi.light ? 'var(--blazon-accent)' : undefined);
  return { roles, root, palette, darkAccentUi, isDarkFirst };
}
