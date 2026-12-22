import type { Asset, AssetRules, DocItem, Finding, BlazonData, GroupMeta, ThemeRole, TokenItem } from '../../types/index.js';
import { brandPalette, isDarkBackground } from '../../core/palette.js';
import { humanize, parentOf } from './tokens/format';
import { logoDenialUnder } from '../../core/checker/logo-rules.js';
import { paintContrast } from '../../core/checker/contrast.js';
import { INVISIBLE_BELOW, paintedColors } from '../../core/checker/logo-surfaces.js';
import { modeModifier } from './theme/contexts';
import type { Mode } from './theme/theme';
import { darkSurfaceOn, logoCandidatesOf, logoVariantFor, selectInkedLogo, type LogoFiles } from '../../core/logo/judge.js';

/** Token types shown on the Motion page and on the Strokes & effects page. */
export const MOTION_TYPES: readonly string[] = ['duration', 'cubicBezier', 'transition'];
export const EFFECT_TYPES: readonly string[] = ['strokeStyle', 'border', 'shadow', 'number'];

export const TOKEN_PAGES = [
  { hash: '#tokens/colors', label: 'Colors', has: (t: TokenItem) => t.type === 'color' || t.type === 'gradient' },
  { hash: '#tokens/typography', label: 'Typography', has: (t: TokenItem) => ['typography', 'fontFamily', 'fontWeight'].includes(t.type ?? '') },
  { hash: '#tokens/dimensions', label: 'Dimensions', has: (t: TokenItem) => t.type === 'dimension' && !t.path.startsWith('font.') },
  { hash: '#tokens/motion', label: 'Motion', has: (t: TokenItem) => MOTION_TYPES.includes(t.type ?? '') },
  { hash: '#tokens/effects', label: 'Strokes & effects', has: (t: TokenItem) => EFFECT_TYPES.includes(t.type ?? '') },
] as const;

export function defaultHash(data: BlazonData): string {
  return data.docs[0] ? `#doc/${data.docs[0].slug}` : '#tokens/colors';
}

export function docGroup(doc: DocItem): string {
  return typeof doc.meta.group === 'string' ? doc.meta.group : 'Guidelines';
}

export function docGroups(data: BlazonData): [string, DocItem[]][] {
  const groups = new Map<string, DocItem[]>();
  for (const doc of data.docs) groups.set(docGroup(doc), [...(groups.get(docGroup(doc)) ?? []), doc]);
  return [...groups.entries()];
}

/** The docs before and after one, in the sidebar's order (grouped, each group in data order). */
export function docNeighbours(data: BlazonData, doc: DocItem): { previous?: DocItem; next?: DocItem } {
  const ordered = docGroups(data).flatMap(([, docs]) => docs);
  const index = ordered.findIndex((d) => d.slug === doc.slug);
  return index < 0 ? {} : { previous: ordered[index - 1], next: ordered[index + 1] };
}

export interface AssetCategoryView {
  category: string;
  label: string;
  description?: string;
  rules?: AssetRules;
  notSpecified?: string[];
  source?: { doc: string; locator: string };
  /** Explorations: labelled in the book, and not findings */
  experimental?: true;
  /** Kept for comparison, or supplied by someone else: labelled in the book, and not findings */
  reference?: true;
  assets: Asset[];
}

/**
 * The asset categories that have files, as the sidebar and the asset pages show them. When core sends
 * `assetCategories` (from the config's `assets` block), its labels, descriptions and order win, and a
 * category it does not list follows, by label. Without it: folder names, logos and icons first.
 */
export function assetCategories(data: BlazonData): AssetCategoryView[] {
  const custom = Object.entries(data.assets.custom).map(([category, assets]) => ({ category, label: humanize(category), assets }));
  const folders: AssetCategoryView[] = [
    { category: 'logos', label: 'Logos', assets: data.assets.logos },
    { category: 'icons', label: 'Icons', assets: data.assets.icons },
    ...custom,
  ].filter((c) => c.assets.length > 0);
  const listed = data.assetCategories;
  if (!listed) return folders;

  const byCategory = new Map(listed.map((info, index) => [info.category, { info, index }]));
  return folders
    .map((folder) => {
      const info = byCategory.get(folder.category)?.info;
      if (!info) return folder;
      const { label, description, rules, notSpecified, source, experimental, reference } = info;
      return {
        ...folder,
        label,
        ...(description && { description }),
        ...(rules && { rules }),
        ...(notSpecified && { notSpecified }),
        ...(source && { source }),
        ...(experimental && { experimental }),
        ...(reference && { reference }),
      };
    })
    .sort((a, b) => {
      const ia = byCategory.get(a.category)?.index ?? Infinity;
      const ib = byCategory.get(b.category)?.index ?? Infinity;
      return ia !== ib ? ia - ib : a.label.localeCompare(b.label);
    });
}

/** What a category is when it is not the live identity: explorations, or material kept for comparison (RFC 0001 §11). Neither, for an ordinary one. */
export type CategoryKind = 'experiment' | 'reference';

export const categoryKind = (category: { experimental?: boolean; reference?: boolean }): CategoryKind | undefined =>
  category.experimental === true ? 'experiment' : category.reference === true ? 'reference' : undefined;

/** The kind of the asset's category: a directive that draws the asset labels it. */
export function assetKind(data: BlazonData, asset: Asset): CategoryKind | undefined {
  const category = data.assetCategories?.find((c) => c.category === asset.category);
  return category ? categoryKind(category) : undefined;
}

export { isDarkBackground };

/** The logo variant for a background, per primary usage: dark artwork on light, light artwork on dark. */
export function logoFor(data: BlazonData, background: 'light' | 'dark'): string | undefined {
  if (!data.logo) return undefined;
  return background === 'dark' ? data.logo.onDark : data.logo.onLight;
}

/**
 * Whether the page the reader sees is dark: the `background` theme role as the chosen contexts resolve it, judged by `logoVariantFor`, the rule
 * `blazon check` holds the logo to in every context. In dark mode without a `theme` modifier a light brand's page is painted from its
 * inverse, so that is judged; a dark-first brand keeps its own page. The mode answers when the brand says nothing of its page.
 */
export function isDarkPage(view: BlazonData, mode: Mode): boolean {
  const { roles, isDarkFirst } = brandPalette(view.theme);
  if (!roles.background) return mode === 'dark';
  if (isInverted(view, mode, isDarkFirst)) return logoVariantFor({ background: roles.inverse, text: roles.inverseText }) === 'onDark';
  return logoVariantFor(view.theme.background ? view.theme : roles) === 'onDark';
}

/** Whether index.css paints the page from the brand's inverse pair: dark mode, for a light brand with no dark theme of its own. */
const isInverted = (view: BlazonData, mode: Mode, isDarkFirst: boolean): boolean => mode === 'dark' && !isDarkFirst && modeModifier(view) === undefined;

/**
 * The logo variant for the page the reader sees, from `view`, the brand as the chosen contexts resolve it. A brand with one variant keeps the
 * mode's choice, as `logoFor` makes it, since the page's darkness cannot pick between two files.
 */
export function logoForPage(view: BlazonData, mode: Mode): string | undefined {
  const hasBoth = view.logo?.onLight !== undefined && view.logo.onDark !== undefined;
  return logoFor(view, hasBoth && isDarkPage(view, mode) ? 'dark' : hasBoth ? 'light' : mode);
}

/** The plate a logo is set on where the page would hide it: the neutral ground its variant is drawn for. */
export const LOGO_PLATES = { light: 'rounded-md bg-white p-1', dark: 'rounded-md bg-black p-1' } as const;

/**
 * The logo to show on the page, and the plate under it if it needs one. A brand with both variants has `logoForPage`'s. A brand with one
 * keeps it in both modes: on a plate where the page is not the ground it is drawn for and its own colors are not all seen there (or cannot be read).
 */
export function pageLogo(view: BlazonData, mode: Mode): { src?: string; plate?: keyof typeof LOGO_PLATES } {
  const { onLight, onDark } = view.logo ?? {};
  if (onLight !== undefined && onDark !== undefined) return { src: logoForPage(view, mode) };
  const src = onLight ?? onDark;
  if (src === undefined || isDarkPage(view, mode) === (onDark !== undefined)) return { src, plate: undefined };
  const { roles, isDarkFirst } = brandPalette(view.theme);
  const page = isInverted(view, mode, isDarkFirst) ? roles.inverse : roles.background;
  const isSeen = paintedColors(src).length > 0 && logoReadsOn(src, page ?? (mode === 'dark' ? '#000' : '#fff'));
  return { src, plate: isSeen ? undefined : onDark !== undefined ? 'dark' : 'light' };
}

/** The token that fills a theme role (`background`, `inverse`, `accent`), when the brand maps it. */
export function themeRoleToken(data: BlazonData, role: ThemeRole): TokenItem | undefined {
  const path = data.themeTokens?.[role];
  return path ? data.tokens.items.find((t) => t.path === path) : undefined;
}

/** Whether `logo.deny` forbids a configured variant on a background token, under the variant name or the id of the asset it is. */
export function logoDeniedOn(data: BlazonData, token: TokenItem | undefined, variant: 'onLight' | 'onDark'): boolean {
  if (!token) return false;
  const asset = variant === 'onLight' ? data.logo?.onLightAsset : data.logo?.onDarkAsset;
  return Boolean(logoDenialUnder(token, data.tokens.items, asset ? [variant, asset] : [variant]));
}

/** A logo as `blazon:logo-contrast` judges it: the file, the names a `logo.deny` rule may call it, and its contrast on a paint. */
export interface LogoCandidate {
  /** `onLight` or `onDark` for a configured file, else the asset id */
  name: string;
  /** Every name `logo.deny` may use for this file: its variant name, and its asset id when it is one */
  names: string[];
  src: string;
  ratio: (paint: string) => number | undefined;
}

/** The files the viewer shows: a configured variant's `src` and an asset's `url`, where core's `pickLogo` uses project paths */
function viewerFiles(data: BlazonData): LogoFiles {
  return {
    // A configured file that is an inked asset is that asset's url, as the page showed it before; a plain one is the configured file
    variant: (variant) => {
      const [asset, ink] = variant === 'onLight' ? [data.logo?.onLightAsset, data.logo?.onLightInk] : [data.logo?.onDarkAsset, data.logo?.onDarkInk];
      return (ink && asset && data.assets.logos.find((a) => a.id === asset)?.url) || data.logo?.[variant];
    },
    asset: (id) => data.assets.logos.find((a) => a.id === id)?.url,
  };
}

/**
 * The logos the contrast grid lists, once each: the candidates core's `selectLogo` weighs. A configured file is judged as the ink its sidecar
 * declares, and as black (`onLight`) or white (`onDark`) when it declares none. A `logos` asset that declares an ink and is not a configured
 * file follows as a row of its own.
 */
export function logoCandidates(data: BlazonData): LogoCandidate[] {
  const { configured, others } = logoCandidatesOf(data, viewerFiles(data));
  // The grid lists the configured files, then the other inked assets in the order the data holds them
  const order = (c: { asset?: string }) => data.assets.logos.findIndex((a) => a.id === c.asset);
  const rest = others.filter((c) => c.declared).sort((a, b) => order(a) - order(b));
  return [...configured, ...rest].map((c): LogoCandidate => ({
    name: c.configured ? c.names[0]! : c.asset!,
    names: c.names,
    src: c.configured ? (data.logo?.[c.names[0] as 'onLight' | 'onDark'] ?? c.file) : c.file,
    ratio: (paint) => paintContrast(c.ink, paint),
  }));
}

/**
 * The logo for a paint (a color or gradient), chosen by core's `selectLogo`, the rule `blazon logo --on` applies: `logo.deny` on `background`
 * (the token the paint comes from) removes a logo, a colorway that names the background sets the bar for its logo, the rest need 3:1 by the
 * shared measure (a gradient by the average luminance of its stops). A logo whose sidecar declares an `ink` that reaches the bar is used in
 * its place of a plain configured file, the highest ratio winning; with none, a plain configured file is chosen by `dark`, which the caller states (white at 3:1 for a color token, the text color for a theme surface).
 *
 * When nothing reaches the bar, or the paint cannot be measured (none: a cover that follows the page's mode), the result is the configured
 * variant `dark` names (the other one when the brand has only one, unless `fallback` is false), unless `logo.deny` forbids it, which then gives nothing.
 */
export function logoOn(data: BlazonData, paint: string | undefined, dark: boolean, fallback = true, background?: TokenItem): string | undefined {
  const logo = data.logo;
  const variant = fallback ? (dark ? (logo?.onDark ? 'onDark' : 'onLight') : logo?.onLight ? 'onLight' : 'onDark') : dark ? 'onDark' : 'onLight';
  const picked = logo?.[variant] && !logoDeniedOn(data, background, variant) ? logo[variant] : undefined;
  if (paint === undefined) return picked;
  const input = { background, ratioOn: (ink: string) => paintContrast(ink, paint), files: viewerFiles(data) };
  // A plain configured file is chosen by `dark`, an input core does not have; only an inked logo is judged by ratio
  // A logo scoped to the chosen context (`scopeData` has taken out the others) is preferred over one that is everywhere
  const own = data.assets.logos.filter((a) => a.meta?.context);
  const scoped = own.length > 0 ? selectInkedLogo({ ...data, assets: { ...data.assets, logos: own } }, input).winner?.file : undefined;
  const chosen = scoped ?? selectInkedLogo(data, input).winner?.file;
  return chosen ?? picked;
}

/** Whether a logo file stays visible on a paint: none of the colors it draws is the paint's own, as `logo-contrast-insufficient` judges it. */
export function logoReadsOn(src: string, paint: string): boolean {
  return paintedColors(src).every((color) => {
    const ratio = paintContrast(color, paint);
    return ratio === undefined || ratio >= INVISIBLE_BELOW;
  });
}

/**
 * Whether a color or gradient token is a surface for the dark-surface logo: white reaches the bar there, which core's `darkSurfaceOn` states (the level of a
 * colorway that names the token for the `onDark` asset, else 3:1), as `blazon logo --on` holds its plain `onDark` file to.
 */
export function isDarkPaint(data: BlazonData, paint: string, background?: TokenItem): boolean {
  return darkSurfaceOn(data, { background, ratioOn: (ink) => paintContrast(ink, paint) });
}

/** The findings on a token, plus a `review-pending` on a group above it: a flagged group is listed once on the Review page, and its tokens still show the flag. */
export function findingsFor(data: BlazonData, path: string): Finding[] {
  const above = new Set<string>();
  // A token with a review of its own (even `ok`) is not covered by the group
  if (data.tokens.items.find((t) => t.path === path)?.blazon.review) return data.findings.filter((f) => f.path === path);
  for (let at = parentOf(path); at; at = parentOf(at)) above.add(at);
  return data.findings.filter((f) => f.path === path || (f.code === 'review-pending' && above.has(f.path)));
}

/** The nearest group, from the token's parent upwards, that has a description. */
export function groupMetaFor(data: BlazonData, path: string): GroupMeta | undefined {
  for (let at = path; at; at = parentOf(at)) {
    const meta = data.tokens.groupMeta.find((g) => g.path === at && g.description);
    if (meta) return meta;
  }
  return undefined;
}

export function search(data: BlazonData, query: string): { tokens: TokenItem[]; docs: DocItem[] } {
  const q = query.trim().toLowerCase();
  return {
    tokens: data.tokens.items.filter((t) => t.path.toLowerCase().includes(q) || String(t.value).toLowerCase().includes(q) || t.cssVariable.includes(q)),
    docs: data.docs.filter((d) => d.title.toLowerCase().includes(q) || d.markdown.toLowerCase().includes(q)),
  };
}
