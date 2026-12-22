// The Google Fonts stylesheets blazon knows how to link, shared by `blazon init` and what it reads from a site.

/** The families blazon knows the spelling and weights of. A site's font gets a link only when it is one; a family the user names gets one anyway. */
export const GOOGLE_FAMILIES = [
  'Inter',
  'Roboto',
  'Open Sans',
  'Lato',
  'Montserrat',
  'Poppins',
  'Manrope',
  'Mulish',
  'Nunito',
  'Source Sans 3',
  'Noto Sans',
  'Noto Serif',
  'DM Sans',
  'Work Sans',
  'IBM Plex Sans',
  'Space Grotesk',
  'Playfair Display',
  'JetBrains Mono',
];

const DEFAULT_WEIGHTS = [400, 500, 600, 700];

/** The weights a static family offers, where it is not a variable font that covers 100 to 900: a request for any other weight is refused for the whole stylesheet. */
const STATIC_WEIGHTS: Record<string, number[]> = {
  'IBM Plex Sans': [100, 200, 300, 400, 500, 600, 700],
  'Space Grotesk': [300, 400, 500, 600, 700],
  Lato: [100, 300, 400, 700, 900],
};

const knownFamily = (family: string): string | undefined => GOOGLE_FAMILIES.find((f) => f.toLowerCase() === family.toLowerCase());

export const isKnownGoogleFamily = (family: string): boolean => knownFamily(family) !== undefined;

/** The link for a family blazon knows, else undefined: a site's own font may not be on Google Fonts. */
export function googleFontsUrl(family: string, weights: number[] = []): string | undefined {
  return isKnownGoogleFamily(family) ? anyGoogleFontsUrl(family, weights) : undefined;
}

/**
 * The link for a family the user names; `weights` are the ones the brand's tokens use, asked for besides 400 to 700. A weight a known static
 * family lacks becomes its nearest one. Google Fonts names are case-sensitive, so an unknown one gets a capital on each word.
 */
export function anyGoogleFontsUrl(family: string, weights: number[] = []): string {
  const known = knownFamily(family) ?? family.replace(/(^| )[a-z]/g, (start) => start.toUpperCase());
  const offered = STATIC_WEIGHTS[known];
  const nearest = (w: number): number => (offered ? offered.reduce((a, b) => (Math.abs(b - w) < Math.abs(a - w) ? b : a)) : w);
  const asked = [...new Set([...DEFAULT_WEIGHTS, ...weights].map(nearest))].sort((a, b) => a - b);
  return `https://fonts.googleapis.com/css2?family=${known.replace(/ /g, '+')}:wght@${asked.join(';')}&display=swap`;
}
