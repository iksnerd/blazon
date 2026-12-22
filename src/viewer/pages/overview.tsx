import type { CSSProperties, ReactNode } from 'react';
import type { BlazonData } from '../../types/index.js';
import { iconSetUrl } from '@/components/blazon/icon-sets';
import { AspectRatio } from '@/components/ui/aspect-ratio';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Item, ItemContent, ItemDescription, ItemTitle } from '@/components/ui/item';
import { assetCategories, themeRoleToken } from '@/lib/brand';
import { docAbout, isLogoDoc, isNeutral, logoSurfaces, sheetSpans, type LogoSurface } from '@/lib/overview';
import { inkOn } from '@/lib/theme/color';
import { brandPalette } from '../../core/palette';
import { modeModifier } from '@/lib/theme/contexts';
import type { Mode } from '@/lib/theme/theme';
import { firstFamily, humanize } from '@/lib/tokens/format';
import { cn } from '@/lib/utils';
import { bucketsOf, ROLE_SHARES } from '@/pages/colors';

/** The page fills the screen under the top bar at this width of the page, and stacks below it. */
const SHEET = '@3xl:h-[calc(100svh-4rem)] @3xl:min-h-[38rem] @3xl:grid-cols-12 @3xl:[grid-template-rows:var(--rows)]';

interface Tile {
  id: string;
  href?: string;
  /** What the link is called */
  label: string;
  /** Takes the whole width on a phone; the others sit two to a row */
  isWide?: boolean;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}

const ON_INVERSE = 'bg-[var(--blazon-inverse)] text-[var(--blazon-inverse-text)]';

/** The name of a tile and one fact about it, at its foot, in the tile's own ink. */
function Caption({ title, detail }: { title: string; detail?: string }) {
  return (
    <Item size="xs" className="mt-auto border-0 p-0">
      <ItemContent>
        <ItemTitle className="text-sm font-semibold">{title}</ItemTitle>
        {detail && <ItemDescription className="line-clamp-2 text-xs text-current opacity-80">{detail}</ItemDescription>}
      </ItemContent>
    </Item>
  );
}

/** The logo's surface for the hero: the accent where the brand has a hue, else its inverse; in an inverted dark page, the page's own. */
function heroSurface(data: BlazonData, mode: Mode): LogoSurface | undefined {
  const surfaces = logoSurfaces(data);
  const { isDarkFirst } = brandPalette(data.theme);
  const isInverted = mode === 'dark' && !isDarkFirst && modeModifier(data) === undefined;
  const order = isNeutral(data.theme.accent) ? (isInverted ? ['background', 'inverse'] : ['inverse', 'canvas', 'background']) : ['accent', 'inverse', 'background'];
  return order.map((role) => surfaces.find((s) => s.role === role)).find((s) => s !== undefined) ?? surfaces[0];
}

function logoTile(data: BlazonData, surface: LogoSurface | undefined): Tile | undefined {
  if (!surface) return undefined;
  const doc = data.docs.find(isLogoDoc);
  const hasAssets = data.assets.logos.length > 0;
  return {
    id: 'logo',
    href: doc ? `#doc/${doc.slug}` : hasAssets ? '#assets/logos' : undefined,
    label: 'Logo',
    isWide: true,
    style: { background: surface.paint, color: surface.ink },
    children: (
      <div data-surface={surface.role} className="grid size-full place-items-center p-[8cqmin]">
        <img src={surface.src} alt={data.title} className="max-h-[62cqh] w-[72cqw] object-contain" />
      </div>
    ),
  };
}

/**
 * The size that stands a name whole on two lines of its tile, in the tile's width units: about 0.58 em to a character, with room for the
 * break between words, and never wider than the longest word.
 */
function nameSize(name: string): string {
  const longest = Math.max(...name.split(/\s+/).map((word) => word.length), 1);
  const width = Math.min(13, 172 / (name.length / 2 + 4), 150 / longest);
  return `clamp(1.25rem, min(${width.toFixed(2)}cqw, 24cqh), 7rem)`;
}

function nameTile(data: BlazonData, logo: LogoSurface | undefined): Tile {
  const isHero = !logo;
  const first = data.docs[0];
  const neutral = isNeutral(data.theme.accent);
  return {
    id: 'name',
    href: first && `#doc/${first.slug}`,
    label: first?.title ?? data.title,
    isWide: true,
    // A brand of grays sets its two large tiles apart: the name stands on the inverse where the logo does not
    className: neutral && logo?.role !== 'inverse' ? ON_INVERSE : isHero ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground',
    children: (
      <div className="flex size-full flex-col justify-end gap-[3cqmin] p-6">
        {data.version && (
          <Badge variant="outline" className="mb-auto text-current">
            {data.version}
          </Badge>
        )}
        <h1
          style={{ fontSize: nameSize(data.title) }}
          className="line-clamp-2 pb-1 font-heading leading-[1.05] font-[weight:var(--blazon-display-weight,600)] tracking-[var(--blazon-display-tracking,0)] text-balance [overflow-wrap:anywhere]"
        >
          {data.title}
        </h1>
        {data.description && <p className="line-clamp-3 max-w-[34em] text-[clamp(0.875rem,4cqmin,1.25rem)]">{data.description}</p>}
      </div>
    ),
  };
}

function colorTile(data: BlazonData): Tile | undefined {
  const proportion = data.tokens.groupMeta.find((g) => g.blazon.proportion)?.blazon.proportion;
  let fields = proportion ? bucketsOf(data, proportion).map((b) => ({ label: b.label, share: b.share, values: b.tokens.map((t) => String(t.value)) })) : [];
  if (fields.every((f) => f.values.length === 0)) {
    const seen = new Set<string>();
    fields = ROLE_SHARES.flatMap(([role, label, share]) => {
      const value = themeRoleToken(data, role) && String(themeRoleToken(data, role)!.value);
      if (!value || seen.has(value.toLowerCase())) return [];
      seen.add(value.toLowerCase());
      return [{ label, share, values: [value] }];
    });
  }
  if (fields.length === 0) return undefined;
  return {
    id: 'color',
    href: '#tokens/colors',
    label: 'Colors',
    isWide: true,
    children: (
      <div className="flex size-full">
        {fields.map((field) => (
          <span key={field.label} data-field={field.label} className="relative flex min-w-0 flex-col @container" style={{ flexGrow: field.share, flexBasis: 0 }}>
            {field.values.length === 0 && <span className="flex-1 bg-muted" />}
            {field.values.map((value, i) => (
              <span key={`${value}${i}`} className="flex flex-1 items-end overflow-hidden p-3" style={{ background: value, color: inkOn(value) }}>
                {/* A field too narrow for words keeps only its color */}
                <span className="hidden min-w-0 flex-col @[5.5rem]:flex">
                  {i === field.values.length - 1 && <span className="truncate font-heading text-sm font-semibold">{humanize(field.label)}</span>}
                  <span className="truncate font-mono text-xs">{value.startsWith('#') ? value.toUpperCase() : ''}</span>
                </span>
              </span>
            ))}
          </span>
        ))}
      </div>
    ),
  };
}

function typeTile(data: BlazonData): Tile | undefined {
  const tokens = data.tokens.items.filter((t) => t.type === 'fontFamily');
  const { fontDisplay, fontBody, fontMono } = data.theme;
  const families = [
    ...new Set([fontDisplay, fontBody, fontMono, ...(fontDisplay || fontBody ? [] : tokens.map((t) => String(t.value)))].filter(Boolean).map((f) => firstFamily(f))),
  ];
  if (families.length === 0) return undefined;
  const hasPage = data.tokens.items.some((t) => ['typography', 'fontFamily', 'fontWeight'].includes(t.type ?? ''));
  return {
    id: 'type',
    href: hasPage ? '#tokens/typography' : undefined,
    label: 'Typography',
    isWide: true,
    className: isNeutral(data.theme.accent) ? ON_INVERSE : 'bg-card text-card-foreground',
    children: (
      <div className="flex size-full flex-col p-5">
        <span
          aria-hidden
          className="my-auto font-heading text-[min(58cqh,46cqw)] leading-none font-[weight:var(--blazon-display-weight,600)] tracking-[var(--blazon-display-tracking,0)]"
        >
          Aa
        </span>
        <Caption title="Typography" detail={families.join(', ')} />
      </div>
    ),
  };
}

/** The first few icons the brand draws, or names from a package, painted in the tile's ink. */
function iconUrls(data: BlazonData): string[] {
  const own = data.assets.icons.map((a) => a.url);
  const set = data.iconSets.flatMap((s) => s.categories.flatMap((c) => c.icons).map((icon) => iconSetUrl(s, icon)));
  return [...own, ...set].slice(0, 8);
}

function iconsTile(data: BlazonData): Tile | undefined {
  const urls = iconUrls(data);
  if (urls.length === 0) return undefined;
  const doc = docAbout(data, 'icons', /^icon/i);
  return {
    id: 'icons',
    href: doc ? `#doc/${doc.slug}` : data.assets.icons.length > 0 ? '#assets/icons' : undefined,
    label: 'Icons',
    className: 'bg-card text-card-foreground',
    children: (
      <div className="flex size-full flex-col gap-2 p-5">
        <div className="my-auto grid grid-cols-4 gap-[4cqmin]">
          {urls.map((url) => (
            <AspectRatio key={url} ratio={1} className="grid place-items-center">
              <span className="blazon-icon size-3/5 max-h-10 max-w-10 bg-current" style={{ '--blazon-icon': `url("${new URL(url, document.baseURI).href}")` } as CSSProperties} />
            </AspectRatio>
          ))}
        </div>
        <Caption title="Icons" />
      </div>
    ),
  };
}

function voiceTile(data: BlazonData): Tile | undefined {
  const doc = docAbout(data, 'voice', /voice|tone of|writing/i);
  if (!doc) return undefined;
  const said = (typeof doc.meta.description === 'string' && doc.meta.description) || new DOMParser().parseFromString(doc.html, 'text/html').querySelector('p')?.textContent?.trim();
  return {
    id: 'voice',
    href: `#doc/${doc.slug}`,
    label: doc.title,
    className: isNeutral(data.theme.accent) ? 'bg-muted text-foreground' : 'bg-primary text-primary-foreground',
    children: (
      <div className="flex size-full flex-col gap-2 p-5">
        {said && <p className="line-clamp-4 font-heading text-[clamp(1rem,8cqmin,1.75rem)] leading-snug">{said}</p>}
        <Caption title={doc.title} />
      </div>
    ),
  };
}

function motionTile(data: BlazonData): Tile | undefined {
  const tokens = data.tokens.items.filter((t) => t.type === 'duration' || t.type === 'cubicBezier' || t.type === 'transition');
  if (tokens.length === 0) return undefined;
  const easing = data.theme.motionEasing ?? tokens.find((t) => t.type === 'cubicBezier')?.value;
  const [x1, y1, x2, y2] = String(easing ?? '')
    .match(/cubic-bezier\(([^)]*)\)/)?.[1]
    ?.split(',')
    .map(Number) ?? [0.25, 0.1, 0.25, 1];
  const duration = data.theme.motionDuration ?? tokens.find((t) => t.type === 'duration')?.value;
  return {
    id: 'motion',
    href: '#tokens/motion',
    label: 'Motion',
    className: 'bg-card text-card-foreground',
    children: (
      <div className="flex size-full flex-col gap-2 p-5">
        <svg aria-hidden viewBox="-4 -24 108 148" className="my-auto min-h-0 w-full flex-1" preserveAspectRatio="xMidYMid meet">
          <path d="M0 100H100M0 0H100" className="stroke-border" strokeWidth="1" />
          <path
            d={`M0 100C${x1! * 100} ${100 - y1! * 100} ${x2! * 100} ${100 - y2! * 100} 100 0`}
            fill="none"
            stroke="var(--blazon-accent-ui, var(--primary))"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <circle cx="0" cy="100" r="4" fill="currentColor" />
          <circle cx="100" cy="0" r="4" fill="currentColor" />
        </svg>
        <Caption title="Motion" detail={duration === undefined ? undefined : String(duration)} />
      </div>
    ),
  };
}

function downloadsTile(data: BlazonData): Tile | undefined {
  const categories = assetCategories(data).filter((c) => !c.experimental);
  if (categories.length === 0) return undefined;
  const files = categories.flatMap((c) => c.assets);
  const formats = [...new Set(files.map((a) => a.format.toUpperCase()))];
  return {
    id: 'downloads',
    href: `#assets/${categories[0]!.category}`,
    label: 'Downloads',
    className: 'bg-muted text-foreground',
    children: (
      <div className="flex size-full flex-col gap-2 p-5">
        <span className="my-auto font-heading text-[min(40cqh,30cqw)] leading-none font-[weight:var(--blazon-display-weight,600)] tabular-nums">{files.length}</span>
        <Caption title="Downloads" detail={`${files.length === 1 ? 'file' : 'files'}: ${formats.join(', ')}`} />
      </div>
    ),
  };
}

/** The sheet's rows as the grid takes them: the first rows taller, the last a shorter strip. */
const rowTracks = (rows: number) => ['1.35fr', '1.15fr', '0.9fr'].slice(0, rows).join(' ');

/** The brand on one screen. A tile the brand has nothing for is not drawn. */
export function OverviewPage({ data, mode }: { data: BlazonData; mode: Mode }) {
  const surface = heroSurface(data, mode);
  const tiles = [logoTile(data, surface), nameTile(data, surface), colorTile(data), typeTile(data), iconsTile(data), voiceTile(data), motionTile(data), downloadsTile(data)].filter(
    (tile): tile is Tile => tile !== undefined,
  );
  const rows = sheetSpans(tiles.length);
  const spans = rows.flat();
  // On a phone the small tiles pair up; an odd one out takes the row
  const small = tiles.filter((t) => !t.isWide);
  return (
    <div data-page-body="" className="@container">
      <div data-overview="" className={cn('grid grid-cols-2 gap-3 p-3', SHEET)} style={{ '--rows': rowTracks(rows.length) } as CSSProperties}>
        {tiles.map((tile, i) => (
          <Card
            key={tile.id}
            data-tile={tile.id}
            className={cn(
              'relative gap-0 py-0 @3xl:col-(--span) @3xl:h-auto @3xl:min-h-0',
              tile.isWide ? 'col-span-2 h-64' : small.length % 2 && tile === small.at(-1) ? 'col-span-2 h-48' : 'h-48',
              tile.href && 'has-[a:focus-visible]:ring-3 has-[a:focus-visible]:ring-ring hover:ring-foreground/30',
              tile.className,
            )}
            style={{ ...tile.style, '--i': i, '--span': `span ${spans[i]} / span ${spans[i]}` } as CSSProperties}
          >
            <div className="absolute inset-0 [container-type:size]">{tile.children}</div>
            {tile.href && (
              <a href={tile.href} className="absolute inset-0 rounded-[inherit] outline-none">
                <span className="sr-only">{tile.label}</span>
              </a>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}
