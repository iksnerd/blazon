import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { SectionIndex } from '@/components/blazon/section-index';
import { ArrowLeftIcon, ArrowRightIcon } from 'lucide-react';
import type { BlazonData, DocItem } from '../../../types/index.js';
import { LOGO_PLATES, pageLogo } from '@/lib/brand';
import { usePrintBook } from '@/lib/print-book';

/** Page gutter shared by headers, sections and footers, as in the deck. */
export const GUTTER = 'px-[clamp(24px,5vw,72px)]';

/** The cover's staged entrance (motion-b.css): the part's name picks its delay, and `data-motion-ok` keeps an opacity-only fade for a reader who asked for less motion. */
export type CoverPart = 'label' | 'title' | 'description' | 'logo' | 'ticks';
export const entrance = (part: CoverPart) => ({ 'data-cover-part': part, 'data-motion-ok': '' });

/**
 * What a page needs to make its groups enter: the classes and the `data-motion-ok` attribute, or nothing in the print book. The token
 * pages are drawn in the print book too (`PrintBookContext`), and it never moves, so every one of them asks here instead of writing
 * the classes itself.
 */
export function useEntrance() {
  const print = usePrintBook();
  return {
    stagger: print ? undefined : 'blazon-stagger',
    rise: print ? undefined : 'blazon-rise',
    lift: print ? undefined : 'blazon-lift',
    /** Spread on an element that rises, so a reader who asked for less motion gets a fade */
    ok: print ? {} : { 'data-motion-ok': '' },
    /** Spread on a section head that reveals as it scrolls into view */
    reveal: print ? {} : { 'data-reveal': '', 'data-motion-ok': '' },
  };
}

export function PageHeader({ label, title, intro, children }: { label: string; title: string; intro?: string; children?: ReactNode }) {
  const print = usePrintBook();
  const enter = (part: CoverPart) => (print ? {} : entrance(part));
  return (
    <>
      {/* Keyed by the page, so a new page replays the entrance even where React keeps the component */}
      <header key={`${label}/${title}`} className={cn(GUTTER, 'border-b pt-12 pb-10')}>
        <p {...enter('label')} className="mb-3 text-[length:var(--blazon-caption-size,0.8125rem)] font-semibold">
          {label}
        </p>
        <h1
          {...enter('title')}
          className="font-heading text-[clamp(32px,4.5vw,56px)] leading-[1.05] font-[weight:var(--blazon-display-weight,600)] tracking-[var(--blazon-display-tracking,0)]"
        >
          {title}
        </h1>
        {intro && (
          <p {...enter('description')} className="mt-4 max-w-[40em] text-muted-foreground">
            {intro}
          </p>
        )}
        {children}
      </header>
      <SectionIndex />
    </>
  );
}

/**
 * The brand's lockup, the book's title and where the page sits. The footer has no mode of its own, and `data` is optional (a page that does not pass it shows no logo), so a brand with a logo per
 * background gets both files and the `dark` class on <html> shows the right one; a brand with one file gets one image.
 */
export function PageFooter({ title, trail, data, neighbours }: { title: string; trail: string; data?: BlazonData; neighbours?: { previous?: DocItem; next?: DocItem } }) {
  const [onLight, onDark] = (['light', 'dark'] as const).map((mode) => {
    const { src, plate } = data ? pageLogo(data, mode) : {};
    return { src, plate: plate && LOGO_PLATES[plate] };
  });
  const logos =
    onLight!.src === onDark!.src && onLight!.plate === onDark!.plate
      ? [{ ...onLight!, className: onLight!.plate }]
      : [
          { ...onLight!, className: cn(onLight!.plate, 'dark:hidden') },
          { ...onDark!, className: cn('hidden dark:block', onDark!.plate) },
        ];
  return (
    <footer data-page-footer="" className={cn(GUTTER, 'mt-12 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t py-6 text-xs text-muted-foreground')}>
      <span className="flex items-center gap-3">
        {logos.map(({ src, className }) => src && <img key={`${src} ${className}`} src={src} alt="" height={24} loading="lazy" className={cn('h-6 w-auto', className)} />)}
        <span>{title}</span>
      </span>
      <span>{trail}</span>
      {(neighbours?.previous || neighbours?.next) && (
        <nav aria-label="Pages" className="grid basis-full grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border">
          {neighbours.previous ? <PagerLink doc={neighbours.previous} direction="previous" /> : <span className="bg-background" />}
          {neighbours.next ? <PagerLink doc={neighbours.next} direction="next" /> : <span className="bg-background" />}
        </nav>
      )}
    </footer>
  );
}

function PagerLink({ doc, direction }: { doc: DocItem; direction: 'previous' | 'next' }) {
  const isNext = direction === 'next';
  return (
    <a
      href={`#doc/${doc.slug}`}
      rel={direction === 'previous' ? 'prev' : 'next'}
      className={cn(
        'flex flex-col gap-1 bg-background p-4 text-foreground outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
        isNext && 'items-end text-right',
      )}
    >
      <span className="flex items-center gap-1.5 text-[11px] tracking-[var(--blazon-label-tracking,0)] text-muted-foreground marks:font-mono marks:uppercase">
        {!isNext && <ArrowLeftIcon aria-hidden className="size-3.5" />}
        {isNext ? 'Next' : 'Previous'}
        {isNext && <ArrowRightIcon aria-hidden className="size-3.5" />}
      </span>
      <span className="font-heading text-sm font-medium [overflow-wrap:anywhere]">{doc.title}</span>
    </a>
  );
}

export function Doc({ children }: { children: ReactNode }) {
  return (
    <div data-page-body="" className={GUTTER}>
      {children}
    </div>
  );
}

/**
 * A section's anchor id from its heading and path: "Primary" + "color.primary" -> "section-primary-color-primary".
 * Both, because two sections can share a path (a palette and the proportion documented on its group).
 */
function sectionId(path: string | undefined, heading: ReactNode): string | undefined {
  const key = [typeof heading === 'string' ? heading : undefined, path].filter(Boolean).join(' ');
  return key
    ? `section-${key
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')}`
    : undefined;
}

export function Section({
  heading,
  count,
  path,
  wide,
  stagger,
  children,
}: {
  heading?: ReactNode;
  /** How many things the section lists, shown beside the heading */
  count?: number;
  path?: string;
  wide?: boolean;
  stagger?: boolean;
  children: ReactNode;
}) {
  const id = sectionId(path, heading);
  const { reveal, stagger: staggerClass } = useEntrance();
  const print = usePrintBook();
  return (
    <section
      id={id}
      data-section={typeof heading === 'string' ? heading : undefined}
      data-path={path}
      // The print book is cut into pages by what it measures: its sections keep the spacing they were counted with
      className={cn('blazon-section relative grid scroll-mt-28 grid-cols-1 border-t first:border-t-0', print ? 'gap-y-6 py-10' : 'gap-y-6 py-[var(--blazon-section-gap,3rem)]')}
    >
      <div {...reveal} className="blazon-section-head flex flex-col gap-1">
        {heading && (
          <div className="flex items-center gap-3">
            <h2
              className={cn(
                'font-heading font-[weight:var(--blazon-display-weight,600)] tracking-[var(--blazon-display-tracking,0)]',
                print ? 'text-2xl leading-tight' : 'text-[length:var(--type-h2)] leading-[1.1] [overflow-wrap:anywhere]',
              )}
            >
              {heading}
            </h2>
            {count !== undefined && <Badge variant="secondary">{count}</Badge>}
          </div>
        )}
        {path && <code className="font-mono text-[0.86em] text-muted-foreground">{path}</code>}
      </div>
      <div className={cn('min-w-0', !wide && 'max-w-[1120px]', stagger && staggerClass)}>{children}</div>
    </section>
  );
}

export function Note({ children }: { children: ReactNode }) {
  return <p className="text-[length:var(--blazon-caption-size,0.8125rem)] text-muted-foreground">{children}</p>;
}
