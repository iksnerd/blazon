import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { SectionIndex } from '@/components/blazon/section-index';
import { ArrowLeftIcon, ArrowRightIcon } from 'lucide-react';
import type { BlazonData, DocItem } from '../../../types/index.js';
import { logoForPage } from '@/lib/brand';

/** Page gutter shared by headers, sections and footers, as in the deck. */
export const GUTTER = 'px-[clamp(24px,5vw,72px)]';

export function PageHeader({ label, title, intro, children }: { label: string; title: string; intro?: string; children?: ReactNode }) {
  return (
    <>
      <header className={cn(GUTTER, 'border-b pt-12 pb-10')}>
        <p className="mb-3 text-[13px] font-semibold">{label}</p>
        <h1 className="font-heading text-[clamp(32px,4.5vw,56px)] leading-[1.05] font-[weight:var(--blazon-display-weight,600)] tracking-[var(--blazon-display-tracking,-0.03em)]">
          {title}
        </h1>
        {intro && <p className="mt-4 max-w-[40em] text-muted-foreground">{intro}</p>}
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
  const onLight = data && logoForPage(data, 'light');
  const onDark = data && logoForPage(data, 'dark');
  const logos =
    onLight === onDark
      ? [{ src: onLight, className: '' }]
      : [
          { src: onLight, className: 'dark:hidden' },
          { src: onDark, className: 'hidden dark:block' },
        ];
  return (
    <footer
      data-page-footer=""
      className={cn(GUTTER, 'mt-12 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t-2 border-foreground py-6 text-xs text-muted-foreground')}
    >
      <span className="flex items-center gap-3">
        {logos.map(({ src, className }) => src && <img key={src} src={src} alt="" height={24} loading="lazy" className={cn('h-6 w-auto', className)} />)}
        <span>{title}</span>
      </span>
      <span>{trail}</span>
      {(neighbours?.previous || neighbours?.next) && (
        <nav aria-label="Pages" className="grid basis-full grid-cols-2 gap-px border-2 border-foreground bg-foreground">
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
      <span className="flex items-center gap-1.5 font-mono text-[11px] tracking-wider text-muted-foreground uppercase">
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

export function Section({ heading, path, wide, children }: { heading?: ReactNode; path?: string; wide?: boolean; children: ReactNode }) {
  const id = sectionId(path, heading);
  return (
    <section
      id={id}
      data-section={typeof heading === 'string' ? heading : undefined}
      data-path={path}
      className="blazon-section relative grid scroll-mt-28 grid-cols-1 gap-y-6 border-t py-10 first:border-t-0"
    >
      <div className="blazon-section-head flex flex-col gap-1">
        {heading && (
          <h2 className="font-heading text-2xl leading-tight font-[weight:var(--blazon-display-weight,600)] tracking-[var(--blazon-display-tracking,-0.02em)]">{heading}</h2>
        )}
        {path && <code className="font-mono text-[0.86em] text-muted-foreground">{path}</code>}
      </div>
      <div className={cn('min-w-0', !wide && 'max-w-[1120px]')}>{children}</div>
    </section>
  );
}

export function Note({ children }: { children: ReactNode }) {
  return <p className="text-[13px] text-muted-foreground">{children}</p>;
}
