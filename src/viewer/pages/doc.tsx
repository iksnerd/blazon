import type { ReactNode } from 'react';
import type { DocItem, BlazonData, ThemeRole } from '../../types/index.js';
import { type DirectiveName } from '../../core/docs/directives.js';
import { docGroup, docNeighbours, isDarkBackground, isDarkPage, LOGO_PLATES, logoDeniedOn, logoOn, logoReadsOn, pageLogo, themeRoleToken } from '@/lib/brand';
import { LogoStage } from '@/components/blazon/logo-stage';
import { isLogoDoc } from '@/lib/overview';
import type { Mode } from '@/lib/theme/theme';
import { cn } from '@/lib/utils';
import { GUTTER, PageFooter, entrance, type CoverPart } from '@/components/blazon/page';
import { SectionIndex } from '@/components/blazon/section-index';
import { TokenPreviews } from '@/components/blazon/token-preview';
import { scopedArgs } from '@/lib/scope';
import { AssetFigures, AssetSection } from '@/components/blazon/asset-figures';
import { IconRows, LogoContrast, LogoOn, LogoSpace, SampleCards, SpotTiles, StrokeSamples } from '@/components/blazon/built-previews';
import { FormatFrames, PatternTiles } from '@/components/blazon/layout-previews';
import { IconSetBrowser } from '@/components/blazon/icon-sets';
import { LogoColorways } from '@/components/blazon/logo-colorways';
import { LogoInitiative, LogoLockups, LogoMisuse, LogoPartner, LogoPlacement } from '@/components/blazon/logo-rules';
import { badgeColorCodes, escapeAttr } from '@/lib/theme/color-badges';
import { linkTokenPaths } from '@/lib/tokens/token-links';
import { linkDocPages } from '@/lib/doc-links';
import { splitCodeBlocks } from '@/lib/markup/code-fences';
import { alignNumericColumns } from '@/lib/markup/numeric-columns';
import { scrollTables } from '@/lib/markup/scroll-tables';
import { DocCode } from '@/components/blazon/doc-code';
import { EmailSignature } from '@/components/blazon/email-signature';
import { ProseHtml } from '@/components/blazon/prose-html';
import { ColorText } from '@/components/blazon/color-text';
import { Separator } from '@/components/ui/separator';

const COVERS = {
  // In dark the muted tone is the page mixed with white: a flat grey that carries nothing of the brand beside the inverse and accent covers.
  // The dark canvas cover takes a tint of the brand's accent instead, so a canvas page reads as the same brand in both modes.
  canvas: 'bg-muted text-foreground dark:bg-[color-mix(in_srgb,var(--background)_82%,var(--primary))]',
  accent: 'bg-primary text-primary-foreground',
  inverse: 'bg-[var(--blazon-inverse)] text-[var(--blazon-inverse-text)]',
} as const;

type Cover = keyof typeof COVERS;

const RULE_MIX = 'color-mix(in srgb, currentColor 40%, transparent)';
const TICK_MIX = 'color-mix(in srgb, currentColor 45%, transparent)';

/** A ruler's ticks along the foot of an opener, drawn in the cover's own text colour so it suits any cover and theme. */
const RULER_TICKS = {
  backgroundImage: `repeating-linear-gradient(to right, ${TICK_MIX} 0 1px, transparent 1px 12px), repeating-linear-gradient(to right, ${TICK_MIX} 0 1px, transparent 1px 60px)`,
  backgroundSize: '100% 6px, 100% 12px',
  backgroundPosition: 'left bottom',
  backgroundRepeat: 'no-repeat',
} as const;

/** The page's place among the docs ("03 / 07"), or nothing for a page outside the list. */
function partIndex(data: BlazonData, doc: DocItem): string | undefined {
  const position = data.docs.findIndex((item) => item.slug === doc.slug);
  if (position < 0) return undefined;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(position + 1)} / ${pad(data.docs.length)}`;
}

/** Whether the brand's rules forbid a logo variant on the token that fills a theme role. */
function logoForbidden(data: BlazonData, role: ThemeRole, variant: 'onLight' | 'onDark'): boolean {
  return logoDeniedOn(data, themeRoleToken(data, role), variant);
}

/**
 * The logo of a brand with one file, on a plate, where the cover would hide it or leaves it out. Nothing when the file reads on the
 * cover, when the brand has a logo per background, or when `logo.deny` forbids it on the cover's token.
 */
function platedLogo(data: BlazonData, shown: string | undefined, paint: string | undefined, role: ThemeRole, mode: Mode): { src: string; plate: string } | undefined {
  const { onLight, onDark } = data.logo ?? {};
  if ((onLight === undefined) === (onDark === undefined)) return undefined;
  const src = (onLight ?? onDark)!;
  if (logoForbidden(data, role, onLight === undefined ? 'onDark' : 'onLight')) return undefined;
  // A canvas cover is the page itself, which `pageLogo` already judges
  if (paint === undefined) {
    const { plate } = pageLogo(data, mode);
    return plate && { src, plate: LOGO_PLATES[plate] };
  }
  if (shown !== undefined && logoReadsOn(shown, paint)) return undefined;
  return { src, plate: LOGO_PLATES[logoReadsOn(src, '#ffffff') ? 'light' : 'dark'] };
}

/** Logo usage tiles for the `<!-- blazon:logo-usage -->` directive: each variant on the background it is made for. */
function logoUsage(data: BlazonData): string {
  if (!data.logo) return '<p class="text-[length:var(--blazon-caption-size,0.8125rem)] text-muted-foreground">No logo is configured (blazon.json → logo).</p>';
  const accent = logoOn(data, data.theme.accent, isDarkBackground(data.theme.accent, data.theme.accentText), false, themeRoleToken(data, 'accent'));
  // A surface the brand forbids this logo on is not shown with it: the rule says so on the token, and the page says it in words
  const forbidden = (role: ThemeRole, variant: 'onLight' | 'onDark'): boolean => logoForbidden(data, role, variant);
  // A dark theme makes the background the dark surface and the inverse the light one: each variant then stands on the other
  const swapped = isDarkBackground(data.theme.background, data.theme.text) && !isDarkBackground(data.theme.inverse, data.theme.inverseText);
  const background = { role: 'background' as const, className: 'bg-[var(--blazon-bg)] text-[var(--blazon-text)] border' };
  const inverse = { role: 'inverse' as const, className: 'bg-[var(--blazon-inverse)] text-[var(--blazon-inverse-text)]' };
  const [light, dark] = swapped ? [inverse, background] : [background, inverse];
  const tiles = [
    { label: 'On light backgrounds', className: light.className, src: forbidden(light.role, 'onLight') ? undefined : data.logo.onLight },
    { label: 'On dark backgrounds', className: dark.className, src: forbidden(dark.role, 'onDark') ? undefined : data.logo.onDark },
    {
      label: 'On the accent color',
      className: 'bg-primary text-primary-foreground',
      src:
        accent && accent === data.logo.onDark && forbidden('accent', 'onDark')
          ? undefined
          : accent && accent === data.logo.onLight && forbidden('accent', 'onLight')
            ? undefined
            : accent,
    },
  ].filter((t) => t.src);
  const figures = tiles.map(
    (t) =>
      `<figure class="flex min-h-40 flex-col justify-between gap-6 rounded-lg p-6 ${t.className}"><img class="my-auto h-7 w-auto self-center" src="${escapeAttr(t.src!)}" alt="" /><figcaption class="text-[length:var(--blazon-caption-size,0.8125rem)]">${t.label}</figcaption></figure>`,
  );
  return `<div class="not-prose mt-4 grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-2.5">${figures.join('')}</div>`;
}

/** Directives with no arguments expand to HTML before the page is split into sections. */
const HTML_DIRECTIVES: Record<string, (data: BlazonData) => string> = { 'logo-usage': logoUsage };

type Argued = Exclude<DirectiveName, 'logo-usage'>;
type Renderer = (props: { data: BlazonData; args: string[]; print?: boolean }) => ReactNode;

/** One component per directive that takes arguments; a directive added to the core table without one fails to compile. */
const RENDERERS: Record<Argued, Renderer> = {
  tokens: ({ data, args, print }) => <TokenPreviews data={data} paths={args} print={print} />,
  assets: AssetFigures,
  section: AssetSection,
  icons: IconRows,
  'logo-on': LogoOn,
  'logo-contrast': LogoContrast,
  'logo-space': LogoSpace,
  'logo-lockups': LogoLockups,
  'logo-partner': LogoPartner,
  'logo-initiative': LogoInitiative,
  'logo-placement': LogoPlacement,
  'logo-misuse': LogoMisuse,
  'logo-colorways': ({ data, args, print }) => <LogoColorways data={data} args={args} print={print} />,
  cards: SampleCards,
  strokes: StrokeSamples,
  spots: SpotTiles,
  'icon-set': IconSetBrowser,
  formats: FormatFrames,
  patterns: PatternTiles,
  'email-signature': EmailSignature,
};

const ARGUED = (Object.keys(RENDERERS) as Argued[]).join('|');

function expandDirectives(html: string, data: BlazonData): string {
  return (
    html
      // `<!-- blazon:tokens a.b -->`, `<!-- blazon:assets folder name -->` and the other directives drawn by a
      // component (`blazon:email-signature` takes no arguments) become placeholders that survive sectionize; DocBody renders them
      .replace(
        new RegExp(`<!--\\s*blazon:(${ARGUED})(?:\\s+([^>]*?))?\\s*-->`, 'g'),
        (_, kind: string, args: string | undefined) => `<div data-blazon-${kind}="${(args ?? '').replace(/"/g, '')}"></div>`,
      )
      .replace(/<!--\s*blazon:([\w-]+)\s*-->/g, (match, name: string) => HTML_DIRECTIVES[name]?.(data) ?? match)
  );
}

const PLACEHOLDER = new RegExp(`<div data-blazon-(${ARGUED})="([^"]*)"></div>`, 'g');

/**
 * A section body: prose, with token paths linked, and live token cards or asset figures where the doc asked for them. A
 * table scrolls in its own box on screen; the print book gets none, because its splitter cuts a table by its rows and the
 * box would stand between the block and them.
 */
function DocBody({ html, data, print = false }: { html: string; data: BlazonData; print?: boolean }) {
  // split() with two capture groups repeats [prose, kind, args]; the prose comes first and last
  const parts = html.split(PLACEHOLDER);
  const blocks = [];
  for (let i = 0; i < parts.length; i += 3) {
    const prose = parts[i]!;
    splitCodeBlocks(prose).forEach((piece, j) => {
      if ('code' in piece) blocks.push(<DocCode key={`${i}-${j}`} code={piece.code} language={piece.language} />);
      else if (piece.html) {
        // The print step turns a link to a page file (`03-color.md`) into ", p. N" and a PDF link, and it can only read the file name: the route `linkDocPages` writes for the web book has none, so the print book keeps the link as written
        const markup = badgeColorCodes(
          linkTokenPaths(print ? alignNumericColumns(piece.html) : linkDocPages(scrollTables(alignNumericColumns(piece.html)), data), data, print),
          print,
        );
        // A plain div in the print book: a stateful component there can keep it from settling
        blocks.push(print ? <div key={`${i}-${j}`} data-print-split="" dangerouslySetInnerHTML={{ __html: markup }} /> : <ProseHtml key={`${i}-${j}`} html={markup} />);
      }
    });
    const kind = parts[i + 1];
    const args = (parts[i + 2] ?? '').split(/\s+/).filter(Boolean);
    const shownArgs = kind ? scopedArgs(data, kind as Argued, args) : undefined;
    if (shownArgs) {
      const Render = RENDERERS[kind as Argued];
      blocks.push(<Render key={`${i}-${kind}`} data={data} args={shownArgs} print={print} />);
    }
  }
  return <div className="blazon-prose min-w-0 max-w-[980px]">{blocks}</div>;
}

/** Splits doc HTML at each h2: the heading goes in the left column, what follows it on the right. */
function sectionize(html: string): { heading: string; body: string }[] {
  const root = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html').body.firstElementChild!;
  const sections: { heading: string; body: string }[] = [];
  let current = { heading: '', body: '' };
  const flush = () => {
    if (current.heading || current.body) sections.push(current);
    current = { heading: '', body: '' };
  };
  for (const node of Array.from(root.children)) {
    if (node.tagName === 'H2') {
      flush();
      current.heading = node.innerHTML;
    } else if (node.tagName !== 'H1') {
      // the cover already shows the title
      current.body += node.outerHTML;
    }
  }
  flush();
  return sections;
}

/** A heading's text without its markup: "Logo <em>sizes</em>" -> "Logo sizes". */
function headingText(heading: string): string {
  return new DOMParser().parseFromString(heading, 'text/html').body.textContent?.trim() ?? '';
}

/** A section's anchor from its heading's text: "Logo sizes" -> "section-logo-sizes". */
function headingId(text: string): string | undefined {
  const slug = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '');
  return slug ? `section-${slug}` : undefined;
}

/**
 * Each section with its heading text and an id that is its own: two headings with the same text get -2, -3 after the
 * first, and a heading of only symbols (no letters or digits to make a slug from) gets its position. The lead, before
 * the first heading, has none.
 */
function sectionIds<T extends { heading: string }>(sections: T[]): { section: T; text: string; id: string | undefined }[] {
  const seen = new Map<string, number>();
  return sections.map((section, index) => {
    const text = headingText(section.heading);
    if (!text) return { section, text, id: undefined };
    const base = headingId(text) ?? `section-${index + 1}`;
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return { section, text, id: n === 1 ? base : `${base}-${n}` };
  });
}

/**
 * The full cover opens the book's first page and every chapter of the print book; the other pages open with a short
 * header, so a reader looking something up sees content on the first screen. `opener: full | compact` overrides it.
 */
function fullOpener(data: BlazonData, doc: DocItem): boolean {
  if (doc.meta.opener === 'full' || doc.meta.opener === 'compact') return doc.meta.opener === 'full';
  return data.docs[0]?.slug === doc.slug;
}

export function DocPage({ data, doc, mode, print = false }: { data: BlazonData; doc: DocItem; mode: Mode; print?: boolean }) {
  const full = print || fullOpener(data, doc);
  // The book's first page, when its brand chose neither a cover nor an opener, opens in the brand's accent: the flat canvas grey carries nothing of the brand.
  // Only when the brand's logo reads there: an orange mark on an orange cover is not a cover the brand would choose
  const accentPaint = data.theme.accent;
  const accentLogo = accentPaint && logoOn(data, accentPaint, isDarkBackground(accentPaint, data.theme.accentText), false, themeRoleToken(data, 'accent'));
  const isDefaultFirstPage =
    !print && doc.meta.cover === undefined && doc.meta.opener === undefined && data.docs[0]?.slug === doc.slug && (!accentLogo || logoReadsOn(accentLogo, accentPaint));
  const cover: Cover = String(doc.meta.cover) in COVERS ? (String(doc.meta.cover) as Cover) : isDefaultFirstPage ? 'accent' : 'canvas';
  const group = docGroup(doc);
  // The canvas cover follows the page the reader sees; the accent and inverse covers keep their brand pair in both
  const dark =
    cover === 'canvas'
      ? isDarkPage(data, mode)
      : cover === 'accent'
        ? isDarkBackground(data.theme.accent, data.theme.accentText)
        : isDarkBackground(data.theme.inverse, data.theme.inverseText);
  const coverPaint = cover === 'accent' ? data.theme.accent : cover === 'inverse' ? data.theme.inverse : undefined;
  const coverRole: ThemeRole = cover === 'accent' ? 'accent' : cover === 'inverse' ? 'inverse' : 'background';
  // The cover's logo follows the brand's `logo.deny` on the surface it stands on, as the usage tiles do: none where it is forbidden
  const logo = logoOn(data, coverPaint, dark, false, themeRoleToken(data, coverRole));
  // Screen only: the print book keeps its covers as they were
  const plated = print ? undefined : platedLogo(data, logo, coverPaint, coverRole, mode);
  const mark = plated?.src ?? logo;
  const description = typeof doc.meta.description === 'string' ? doc.meta.description : undefined;
  const sections = sectionIds(sectionize(expandDirectives(doc.html, data)));
  const part = print ? undefined : partIndex(data, doc);
  // The cover and the section heads enter on screen only: the print book is cut into pages by what it measures and never moves
  const enter = (coverPart: CoverPart) => (print ? {} : entrance(coverPart));
  // Cover paint is already a brand pair; the canvas cover rests on the theme's own border colour
  const ruleStyle = { borderBottomColor: cover === 'canvas' ? 'var(--border)' : RULE_MIX };
  // The number of each heading is its place among the page's headings, counted before rendering
  const headingNumbers = sections.reduce<number[]>((all, { section }) => [...all, (all[all.length - 1] ?? 0) + (section.heading ? 1 : 0)], []);

  return (
    <>
      {full ? (
        <section
          key={doc.slug}
          className={cn(
            GUTTER,
            COVERS[cover],
            'relative flex flex-col justify-center',
            // The print book is cut into pages by height: its cover keeps the measure it always had
            print ? 'min-h-[min(78vh,720px)] pt-8 pb-24' : 'min-h-[40vh] border-b-2 pt-16 pb-24 sm:min-h-[min(78vh,720px)] sm:pt-8',
          )}
          style={print ? undefined : ruleStyle}
        >
          <p data-opener-label="" {...enter('label')} className="absolute top-7 text-[length:var(--blazon-caption-size,0.8125rem)] font-semibold">
            {group}
          </p>
          {part && (
            <p aria-hidden {...enter('label')} className="absolute top-7 right-[clamp(24px,5vw,72px)] hidden font-mono text-xs tabular-nums marks:block">
              {part}
            </p>
          )}
          {/* 44px at the narrowest: a long one-word title (Photography) is wider than a phone at 64px; hyphenation, then a break, is the last resort */}
          <h1
            {...enter('title')}
            className="mb-7 font-heading text-[clamp(44px,11vw,152px)] leading-[0.95] font-[weight:var(--blazon-display-weight,600)] tracking-[var(--blazon-display-tracking,0)] hyphens-auto [overflow-wrap:anywhere]"
          >
            {doc.title}
          </h1>
          {description && (
            <p {...enter('description')} className="max-w-[34em] text-base">
              <ColorText text={description} />
            </p>
          )}
          {mark && (
            <img
              data-opener-mark=""
              {...enter('logo')}
              className={cn('absolute w-auto', print ? 'bottom-7 h-[22px]' : 'bottom-9 h-[clamp(32px,5vw,56px)] max-w-[40%] object-contain object-left', plated?.plate)}
              src={mark}
              alt=""
            />
          )}
          {!print && <div aria-hidden {...enter('ticks')} className="pointer-events-none absolute inset-x-0 bottom-0 hidden h-3 marks:block" style={RULER_TICKS} />}
        </section>
      ) : (
        <section key={doc.slug} className={cn(GUTTER, COVERS[cover], print ? 'pt-12 pb-10' : 'relative min-h-48 border-b-2 pt-12 pb-12')} style={print ? undefined : ruleStyle}>
          <div className="mb-3 flex items-baseline justify-between gap-4">
            <p data-opener-label="" {...enter('label')} className="text-[length:var(--blazon-caption-size,0.8125rem)] font-semibold">
              {group}
            </p>
            {part && (
              <p aria-hidden {...enter('label')} className="hidden font-mono text-xs tabular-nums marks:block">
                {part}
              </p>
            )}
          </div>
          <h1
            {...enter('title')}
            className="font-heading text-[clamp(32px,4.5vw,56px)] leading-[1.05] font-[weight:var(--blazon-display-weight,600)] tracking-[var(--blazon-display-tracking,0)] [overflow-wrap:anywhere]"
          >
            {doc.title}
          </h1>
          {description && (
            <p {...enter('description')} className="mt-4 max-w-[40em] text-base">
              <ColorText text={description} />
            </p>
          )}
          {!print && <div aria-hidden {...enter('ticks')} className="pointer-events-none absolute inset-x-0 bottom-0 hidden h-3 marks:block" style={RULER_TICKS} />}
        </section>
      )}
      {/* The print book is one long flow cut into slides: an index and the room it asks for would only narrow the measure */}
      {!print && data.logo && isLogoDoc(doc) && <LogoStage data={data} />}
      {!print && <SectionIndex />}
      <article data-page-body="" className={cn(GUTTER, 'min-w-0')}>
        {sections.map(({ section, text, id }, index) => {
          return (
            <section
              key={index}
              id={id}
              data-section={text || undefined}
              className={cn(
                'grid scroll-mt-28',
                // On screen the heading's own rule divides the sections, so the lead and the sections have no rule below them
                print ? 'gap-y-6 border-b py-10 last:border-b-0' : 'gap-y-6 py-[var(--blazon-section-gap,3rem)]',
                // A page's lead, before its first heading, starts at the header's edge. On screen the heading sits above its body,
                // which gets the whole measure; the print book sets it beside the body.
                section.heading && print && 'gap-x-12 lg:grid-cols-[minmax(140px,220px)_minmax(0,1fr)]',
              )}
            >
              {section.heading && (
                <div {...(print ? {} : { 'data-reveal': '', 'data-motion-ok': '' })}>
                  {!print && <Separator className="mb-3" />}
                  {!print && (
                    <p aria-hidden className="mb-2 hidden font-mono text-xs tabular-nums text-muted-foreground marks:block">
                      {String(headingNumbers[index]).padStart(2, '0')}
                    </p>
                  )}
                  <h2
                    className={
                      print
                        ? 'text-[15px] font-[weight:var(--blazon-display-weight,600)]'
                        : 'font-heading text-[length:var(--type-h2)] leading-[1.1] font-[weight:var(--blazon-display-weight,600)] tracking-[var(--blazon-display-tracking,0)] [overflow-wrap:anywhere]'
                    }
                    dangerouslySetInnerHTML={{ __html: section.heading }}
                  />
                </div>
              )}
              <DocBody html={section.body} data={data} print={print} />
            </section>
          );
        })}
      </article>
      <PageFooter data={data} title={data.title} trail={group === doc.title ? group : `${group} / ${doc.title}`} neighbours={print ? undefined : docNeighbours(data, doc)} />
    </>
  );
}
