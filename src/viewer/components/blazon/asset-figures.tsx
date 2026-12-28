import { useState, type KeyboardEvent, type ReactNode } from 'react';
import { Check, ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { Asset, BlazonData } from '../../../types/index.js';
import { figureArgs } from '../../../core/docs/figure-args.js';
import { assetCategories, categoryKind, type AssetCategoryView, type CategoryKind } from '@/lib/brand';
import { usePrintBook } from '@/lib/print-book';
import { humanize, rulesLine } from '@/lib/tokens/format';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { CategoryLabel } from '@/components/blazon/category-label';
import { ColorText } from '@/components/blazon/color-text';

/** "dont-stretch" -> "Don't stretch": an asset's name as a caption, with the deck's do/don't wording kept. */
export function assetCaption(name: string): string {
  return humanize(name.replace(/^dont-/, "don't-").replace(/-/g, ' '));
}

/** What to call an asset: its sidecar's title, or its file name made readable. */
export function assetTitle(asset: Asset): string {
  return asset.meta?.title ?? assetCaption(asset.name);
}

/** A usage example named do-… or dont-…: brand books pair what to do with what not to do. */
function verdict(name: string): 'do' | 'dont' | undefined {
  if (name.startsWith('dont-')) return 'dont';
  if (name.startsWith('do-')) return 'do';
  return undefined;
}

/** Wider than this, an asset (a slide band, a lockup row) takes the whole row instead of one grid cell. */
export const WIDE = 2;

/** The asset's own width and height, when known, so a figure frames it at its real proportions. */
export function ratioOf(asset: Asset): { css: string; value: number } | undefined {
  const width = Number(asset.width);
  const height = Number(asset.height);
  return width > 0 && height > 0 ? { css: `${width} / ${height}`, value: width / height } : undefined;
}

/** The do/don't mark: a semantic badge with its icon, spoken as its word when it has no visible text. */
function VerdictBadge({ kind, label }: { kind: 'do' | 'dont'; label?: string }) {
  const Icon = kind === 'do' ? Check : X;
  return (
    <Badge variant={kind === 'do' ? 'secondary' : 'destructive'} {...(label ? {} : { role: 'img', 'aria-label': kind === 'do' ? 'Do' : "Don't" })}>
      <Icon data-icon="inline-start" />
      {label}
    </Badge>
  );
}

/**
 * One asset in a frame, captioned with its file name. When a heading beside it already names the asset (`named`),
 * that name becomes the alt text and the caption keeps only the link, so the name is not said twice.
 * `framedAs` is the shape the directive asked for, in place of the asset's own; with `onEnlarge` the frame opens the dialog around it.
 */
function AssetFigure({ asset, named, markedAs, framedAs, onEnlarge }: { asset: Asset; named?: string; markedAs?: CategoryKind; framedAs?: number; onEnlarge?: () => void }) {
  const caption = named ?? assetCaption(asset.name);
  const kind = verdict(asset.name);
  const own = ratioOf(asset);
  const shape = framedAs ?? own?.value;
  const image = <img className="max-h-full max-w-full object-contain" src={asset.url} alt={caption} loading="lazy" />;
  const frame = {
    'data-frame': true,
    className: 'flex items-center justify-center overflow-hidden rounded-lg bg-muted p-3',
    style: { aspectRatio: framedAs ?? own?.css ?? '4 / 3' },
  };
  return (
    <figure data-asset={asset.id} className={`flex min-w-0 flex-col gap-2${shape && shape > WIDE ? ' col-span-full' : ''}`}>
      {onEnlarge ? (
        <DialogTrigger {...frame} className={`${frame.className} cursor-zoom-in`} aria-label={`Enlarge ${caption}`} onClick={onEnlarge}>
          {image}
        </DialogTrigger>
      ) : (
        <div {...frame}>{image}</div>
      )}
      <figcaption className="flex items-start gap-2 text-sm">
        {kind && <VerdictBadge kind={kind} />}
        <span className="min-w-0 flex-1">{named ? null : <ColorText text={caption} />}</span>
        <CategoryLabel kind={markedAs} />
        <a
          className="inline-flex min-h-6 shrink-0 items-center text-[length:var(--blazon-caption-size,0.8125rem)] text-muted-foreground underline underline-offset-2"
          href={asset.url}
          target="_blank"
          rel="noreferrer"
        >
          Full size
        </a>
      </figcaption>
    </figure>
  );
}

/**
 * The figures of one directive, with a dialog that shows any of them large and steps through the others. The print book
 * has nothing to click, so it gets the figures alone.
 */
function Enlargeable({ slides, children }: { slides: { asset: Asset; caption: string }[]; children: (enlarge: (id: string) => (() => void) | undefined) => ReactNode }) {
  const isPrintBook = usePrintBook();
  const [index, setIndex] = useState(0);
  if (isPrintBook) return children(() => undefined);

  const step = (by: number) => setIndex((from) => (from + by + slides.length) % slides.length);
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowLeft') step(-1);
    else if (event.key === 'ArrowRight') step(1);
  };
  const slide = slides[index];
  const kind = slide && verdict(slide.asset.name);
  return (
    <Dialog>
      {children((id) => () => setIndex(slides.findIndex(({ asset }) => asset.id === id)))}
      {slide && (
        <DialogContent className="sm:max-w-5xl" onKeyDown={onKeyDown}>
          <DialogHeader className="pr-8">
            <DialogTitle>{slide.caption}</DialogTitle>
            <DialogDescription>
              {index + 1} of {slides.length}
            </DialogDescription>
            {kind && <VerdictBadge kind={kind} label={kind === 'do' ? 'Do' : "Don't"} />}
          </DialogHeader>
          <div className="flex justify-center rounded-lg bg-muted p-3">
            <img className="max-h-[70vh] w-full object-contain" src={slide.asset.url} alt={slide.caption} />
          </div>
          {slides.length > 1 && (
            <div className="flex justify-between">
              <Button variant="outline" size="icon" aria-label="Previous image" onClick={() => step(-1)}>
                <ChevronLeft />
              </Button>
              <Button variant="outline" size="icon" aria-label="Next image" onClick={() => step(1)}>
                <ChevronRight />
              </Button>
            </div>
          )}
        </DialogContent>
      )}
    </Dialog>
  );
}

function Mistake({ children }: { children: ReactNode }) {
  return <p className="col-span-full text-[length:var(--blazon-caption-size,0.8125rem)] text-destructive">{children}</p>;
}

/**
 * The `<!-- blazon:assets <folder> [name ...] [ratio=W:H] -->` directive: the folder's assets inline in a doc, or only
 * the named ones in the order given, every frame at one shape when a ratio is given. A folder or name that does not exist
 * says so, so a typo shows.
 */
export function AssetFigures({ data, args }: { data: BlazonData; args: string[] }) {
  const [category, ...after] = args;
  const folder = assetCategories(data).find((c) => c.category === category);
  if (!category || !folder) return <p className="text-[length:var(--blazon-caption-size,0.8125rem)] text-destructive">No asset at {category}</p>;

  const { names, ratio, mistake } = figureArgs(after);
  const picked = pick(folder, names);
  return (
    <Enlargeable slides={picked.flatMap(({ asset }) => (asset ? [{ asset, caption: assetCaption(asset.name) }] : []))}>
      {(enlarge) => (
        <div className={`not-prose my-4 grid gap-4 ${picked.length === 1 ? 'grid-cols-1' : 'grid-cols-[repeat(auto-fill,minmax(200px,1fr))]'}`}>
          {mistake && <Mistake>{mistake}</Mistake>}
          {picked.map(({ name, asset }) =>
            asset ? (
              <AssetFigure key={asset.id} asset={asset} markedAs={categoryKind(folder)} framedAs={ratio} onEnlarge={enlarge(asset.id)} />
            ) : (
              <Mistake key={name}>
                No asset at {category}/{name}
              </Mistake>
            ),
          )}
        </div>
      )}
    </Enlargeable>
  );
}

/** The named assets in the order given, or the whole folder; a name with no asset keeps its place, so it can say so. */
function pick(folder: AssetCategoryView, names: string[]): { name: string; asset?: Asset }[] {
  return names.length ? names.map((name) => ({ name, asset: folder.assets.find((a) => a.name === name) })) : folder.assets.map((asset) => ({ name: asset.name, asset }));
}

function sourceLine(source: { doc: string; locator: string } | undefined): string | undefined {
  return source && `Source: ${source.doc}, ${source.locator}`;
}

function Statements({ label, items, kind }: { label?: string; items: string[] | undefined; kind?: 'do' | 'dont' }) {
  if (!items?.length) return null;
  return (
    <div className="flex flex-col gap-1.5">
      {label && (kind ? <VerdictBadge kind={kind} label={label} /> : <p className="text-[length:var(--blazon-caption-size,0.8125rem)] font-semibold">{label}</p>)}
      <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
        {items.map((item) => (
          <li key={item}>
            <ColorText text={item} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One asset as a guideline: its title and prose from the sidecar, beside its image. */
function SectionAsset({ asset, markedAs, framedAs, onEnlarge }: { asset: Asset; markedAs?: CategoryKind; framedAs?: number; onEnlarge?: () => void }) {
  const meta = asset.meta ?? {};
  const title = assetTitle(asset);
  const source = sourceLine(meta.source);
  return (
    <div data-section-asset={asset.id} className="grid gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <div className="flex min-w-0 flex-col gap-3">
        <h3 className="text-[15px] font-semibold">{title}</h3>
        {meta.description && (
          <p className="text-sm">
            <ColorText text={meta.description} />
          </p>
        )}
        <Statements items={meta.traits} />
        <Statements label="Do" items={meta.do} kind="do" />
        <Statements label="Don't" items={meta.dont} kind="dont" />
        {source && <p className="text-[length:var(--blazon-caption-size,0.8125rem)] text-muted-foreground">{source}</p>}
      </div>
      <AssetFigure asset={asset} named={title} markedAs={markedAs} framedAs={framedAs} onEnlarge={onEnlarge} />
    </div>
  );
}

/**
 * The `<!-- blazon:section <folder> [name ...] -->` directive: the same assets as `blazon:assets`, each with
 * the title, description, traits and do's and don'ts its sidecar gives, then the category's file rules, what
 * the guidelines leave open, and where they say it. Pages built this way render the same for every brand.
 */
export function AssetSection({ data, args }: { data: BlazonData; args: string[] }) {
  const [category, ...after] = args;
  const folder = assetCategories(data).find((c) => c.category === category);
  if (!category || !folder) return <p className="text-[length:var(--blazon-caption-size,0.8125rem)] text-destructive">No asset at {category}</p>;

  const { names, ratio, mistake } = figureArgs(after);
  const picked = pick(folder, names);
  const rules = rulesLine(folder.rules);
  const source = sourceLine(folder.source);
  return (
    // data-print-split: the print book lays each asset out as a block of its own
    <div data-print-split="" className="not-prose my-4 flex flex-col gap-8">
      {mistake && <Mistake>{mistake}</Mistake>}
      <Enlargeable slides={picked.flatMap(({ asset }) => (asset ? [{ asset, caption: assetTitle(asset) }] : []))}>
        {(enlarge) =>
          picked.map(({ name, asset }) =>
            asset ? (
              <SectionAsset key={asset.id} asset={asset} markedAs={categoryKind(folder)} framedAs={ratio} onEnlarge={enlarge(asset.id)} />
            ) : (
              <Mistake key={name}>
                No asset at {category}/{name}
              </Mistake>
            ),
          )
        }
      </Enlargeable>
      {(rules || folder.notSpecified?.length || source) && (
        <div data-section-end={category} className="flex flex-col gap-3 border-t pt-4">
          {rules && <p className="text-sm">{rules}</p>}
          <Statements label="Not specified" items={folder.notSpecified} />
          {source && <p className="text-[length:var(--blazon-caption-size,0.8125rem)] text-muted-foreground">{source}</p>}
        </div>
      )}
    </div>
  );
}
