// The Google Fonts stylesheets blazon knows how to link, shared by `blazon init` and what it reads from a site.

/** The families a built-in stylesheet link is written for. Any other family needs its stylesheet added by hand. */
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

/** The link for a family blazon knows; `weights` are the ones the brand's tokens use, asked for besides 400 to 700. A weight a static family lacks becomes its nearest one. */
export function googleFontsUrl(family: string, weights: number[] = []): string | undefined {
  const known = GOOGLE_FAMILIES.find((f) => f.toLowerCase() === family.toLowerCase());
  if (!known) return undefined;
  const offered = STATIC_WEIGHTS[known];
  const nearest = (w: number): number => (offered ? offered.reduce((a, b) => (Math.abs(b - w) < Math.abs(a - w) ? b : a)) : w);
  const asked = [...new Set([...DEFAULT_WEIGHTS, ...weights].map(nearest))].sort((a, b) => a - b);
  return `https://fonts.googleapis.com/css2?family=${known.replace(/ /g, '+')}:wght@${asked.join(';')}&display=swap`;
}
