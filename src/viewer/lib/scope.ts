import type { Asset, BlazonData } from '../../types/index.js';
import { inScope } from '../../core/context-scope.js';
import { pickRepresentation } from '../../core/assets/representations.js';
import { isRatioArg } from '../../core/docs/figure-args.js';
import type { DirectiveName } from '../../core/docs/directives.js';
import { contextFor, type SelectedContexts } from '@/lib/theme/contexts';

/** The brand book's data with what belongs to other contexts taken out of its listings. */
export interface ScopedData extends BlazonData {
  /** The ids (`category/name`) of the assets taken out, so a directive that names one draws nothing instead of "No asset" */
  hiddenAssets?: ReadonlySet<string>;
  /** Every page, so a link to one that is hidden still opens its route ("Not found") and not a file the book does not serve */
  allDocs?: BlazonData['docs'];
}

const VARIANTS = [
  { variant: 'onLight', background: 'light', asset: 'onLightAsset', ink: 'onLightInk' },
  { variant: 'onDark', background: 'dark', asset: 'onDarkAsset', ink: 'onDarkInk' },
] as const;

/** An SVG as a data URI, which `logoReadsOn` can read the colors of, as it does the configured file's */
const sourceOf = (asset: Asset): string => (asset.svg ? `data:image/svg+xml,${encodeURIComponent(asset.svg)}` : asset.url);

/**
 * The configured logo variants, each replaced by a logo scoped to the chosen context and made for the same background (its sidecar's `background`),
 * the same `lockup` first. A configured file that is scoped elsewhere also gives way to an unscoped one; with no other, it stays, so the book keeps a mark.
 */
function scopedLogo(data: BlazonData, shown: readonly Asset[], hidden: ReadonlySet<string>): BlazonData['logo'] {
  if (!data.logo) return data.logo;
  const logo = { ...data.logo };
  for (const { variant, background, asset, ink } of VARIANTS) {
    const configured = data.assets.logos.find((a) => a.id === data.logo![asset]);
    if (!data.logo[variant] || (configured?.meta?.context && !hidden.has(configured.id))) continue;
    const fitting = shown.filter((a) => a.meta?.background === background);
    const scoped = fitting.filter((a) => a.meta?.context);
    const candidates = scoped.length > 0 ? scoped : configured && hidden.has(configured.id) ? fitting : [];
    const chosen = candidates.find((a) => a.meta?.lockup === configured?.meta?.lockup) ?? candidates[0];
    if (!chosen) continue;
    const file = pickRepresentation(shown, chosen.id)!;
    logo[variant] = sourceOf(file);
    logo[asset] = file.id;
    if (file.meta?.ink) logo[ink] = file.meta.ink;
    else delete logo[ink];
  }
  return logo;
}

/**
 * The book under the chosen contexts: pages and assets scoped elsewhere leave the listings (so the sidebar, search and asset pages), and a logo
 * scoped to the context takes the configured one's place. `assets.all` keeps every file, for a rule that points at another asset by id.
 */
export function scopeData(data: BlazonData, selected: SelectedContexts): ScopedData {
  if (!data.docs.some((d) => d.context) && !data.assets.all.some((a) => a.meta?.context)) return data;
  const chosen = Object.fromEntries((data.tokens.modifiers ?? []).map((m) => [m.name, contextFor(data, m.name, selected)]));
  const hidden = new Set(data.assets.all.filter((a) => !inScope(a.meta?.context, chosen)).map((a) => a.id));
  const keep = (list: Asset[]) => list.filter((a) => !hidden.has(a.id));
  const logos = keep(data.assets.logos);
  return {
    ...data,
    docs: data.docs.filter((d) => inScope(d.context, chosen)),
    assets: {
      ...data.assets,
      logos,
      icons: keep(data.assets.icons),
      custom: Object.fromEntries(Object.entries(data.assets.custom).map(([category, list]) => [category, keep(list)])),
    },
    ...(data.logo && { logo: scopedLogo(data, logos, hidden) }),
    hiddenAssets: hidden,
    allDocs: data.docs,
  };
}

/** Directives whose arguments are a folder and, after it, names in that folder; the others take whole asset ids. */
const FOLDER_DIRECTIVES: ReadonlySet<DirectiveName> = new Set(['assets', 'section', 'logo-space', 'logo-lockups', 'icons']);

/** A directive's arguments without the assets this context hides, or undefined when the directive has nothing left to draw here. */
export function scopedArgs(data: ScopedData, directive: DirectiveName, args: string[]): string[] | undefined {
  const hidden = data.hiddenAssets;
  if (!hidden?.size) return args;
  if (!FOLDER_DIRECTIVES.has(directive)) return args.some((arg) => hidden.has(arg)) ? undefined : args;
  const [folder, ...after] = args;
  const names = after.filter((arg) => !isRatioArg(arg));
  const inFolder = data.assets.all.filter((a) => a.category === folder);
  if (inFolder.length > 0 && inFolder.every((a) => hidden.has(a.id))) return undefined;
  // `icons` takes token paths after its folder, not names
  if (directive === 'icons' || names.length === 0) return args;
  const shown = names.filter((name) => !hidden.has(`${folder}/${name}`));
  return shown.length > 0 ? [folder!, ...shown, ...after.filter(isRatioArg)] : undefined;
}
