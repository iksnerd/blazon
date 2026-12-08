import type { Ctx } from './context.js';
import type { ColorsWritten } from './sections/colors.js';
import type { FontsWritten } from './sections/fonts.js';
import type { LogoFiles } from './sections/logo.js';
import type { FromSiteSummary, StarterLine, TookLine } from './types.js';

/** The most colors named on one line; the rest are counted. */
const MAX_COLORS = 5;

/** What the sections reported: each one says what it wrote, so the summary cannot claim more than the files hold. */
export interface Written {
  colors: ColorsWritten;
  fonts: FontsWritten;
  logoFiles: LogoFiles;
  config: { title: string | undefined; description: string | undefined; titleFrom?: string };
}

const withoutDot = (file: string): string => file.replace(/^\.\//, '');

/**
 * The end-of-run summary of `--from` and `--from-dir`: one line for each thing taken from the site, with where it was read, and one for
 * each thing that still holds blazon's value, with the file to edit. Built from what the sections wrote and from the files this run
 * created, so it holds no date and the same site gives the same lines.
 */
export function summarize(ctx: Ctx, written: Written): FromSiteSummary {
  const { created, result } = ctx;
  const wrote = (file: string): boolean => result.written.includes(file);
  const took: TookLine[] = [];
  const starter: StarterLine[] = [];
  // A file this run did not create is the person's own, and init never touched it: it is not blazon's value to replace
  const mine = (file: string): boolean => created.has(file);

  const { title, description, titleFrom } = written.config;
  if (title && wrote('blazon.json')) took.push({ what: 'name', detail: `${title} (${titleFrom})` });
  else if (mine('blazon.json')) starter.push({ what: 'name', file: 'blazon.json (title)' });
  if (description && wrote('blazon.json')) took.push({ what: 'description', detail: 'the page <meta name="description">' });
  else if (mine('blazon.json')) starter.push({ what: 'description', file: 'blazon.json (description)' });

  const { colors, primary } = written.colors;
  if (colors.length > 0) {
    const named = colors.slice(0, MAX_COLORS).map((c) => `${c.cssVar} ${c.hex}${c.cssVar === primary ? ' (primary)' : ''}`);
    const more = colors.length - named.length;
    took.push({ what: 'colors', detail: `${named.join(', ')}${more > 0 ? `, and ${more} more` : ''}` });
    if (!primary && mine('tokens/colors.json')) starter.push({ what: 'primary color', file: 'tokens/colors.json (interactive.primary)' });
  } else if (mine('tokens/colors.json')) starter.push({ what: 'colors', file: 'tokens/colors.json' });

  if (written.fonts.families.length > 0) {
    took.push({ what: 'fonts', detail: `${written.fonts.families.map((f) => `${f.family} (${f.role})`).join(', ')}, from the font-family rules` });
    // The mono face is never read from a site
    if (mine('tokens/typography.json')) starter.push({ what: 'mono font', file: 'tokens/typography.json' });
  } else if (mine('tokens/typography.json')) starter.push({ what: 'fonts', file: 'tokens/typography.json' });

  const { logoFiles } = written;
  const saved = [logoFiles.onLight, logoFiles.onDark, logoFiles.single].filter((f): f is string => Boolean(f)).map(withoutDot);
  if (saved.length > 0 && logoFiles.from) took.push({ what: 'logo', detail: `${logoFiles.from}, saved as ${saved.join(' and ')}` });
  else if (mine('blazon.json')) starter.push({ what: 'logo', file: 'assets/logos/ and logo in blazon.json' });

  // Everything below is blazon's own and a site's stylesheet cannot say it: the pages are about blazon, the artwork is blazon's
  const pages = [...created].filter((f) => /^docs\/[^/]+\.md$/.test(f) && !(f === 'docs/01-principles.md' && wrote(f))).sort();
  if (pages.length > 0) starter.push({ what: 'pages', file: pages.length === 1 ? pages[0]! : `${pages[0]} to ${pages[pages.length - 1]}` });
  const artwork = ['icons', 'backgrounds', 'construction'].filter((d) => [...created].some((f) => f.startsWith(`assets/${d}/`)));
  if (artwork.length > 0) starter.push({ what: 'artwork', file: artwork.map((d) => `assets/${d}/`).join(', ') });
  return { took, starter };
}
