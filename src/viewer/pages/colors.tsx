import type { BlazonData, TokenItem } from '../../types/index.js';
import { findingsFor, groupMetaFor, themeRoleToken } from '@/lib/brand';
import { inkOn, rgbText } from '@/lib/theme/color';
import { ColorBadge } from '@/components/blazon/color-badge';
import { copy } from '@/lib/copy';
import { followPointer } from '@/lib/sheen';
import { colorBlocks, humanize, isRamp, lastSegment, parentOf, usageNote } from '@/lib/tokens/format';
import { Doc, PageFooter, PageHeader, Section, useEntrance } from '@/components/blazon/page';
import { ReviewFlag } from '@/components/blazon/review-flag';
import { ColorText } from '@/components/blazon/color-text';
import { CopyButton } from '@/components/blazon/copy-button';
import { tokenTitle } from '@/components/blazon/token-preview';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { usePrintBook } from '@/lib/print-book';
import { cn } from '@/lib/utils';
import { InfoIcon } from 'lucide-react';

function copyVar(token: TokenItem) {
  copy(`var(${token.cssVariable})`);
}

/** The print specs a color card keeps off its face: RGB, CMYK, PMS and RAL, when the brand states them. */
function printSpecs(token: TokenItem): string[] {
  const value = String(token.value);
  const print = token.blazon.print;
  return [rgbText(value) && `RGB ${rgbText(value)}`, print?.cmyk && `CMYK ${print.cmyk.join(' ')}`, print?.pms && `PMS ${print.pms}`, print?.ral && `RAL ${print.ral}`].filter(
    (spec): spec is string => Boolean(spec),
  );
}

function SpecList({ specs }: { specs: string[] }) {
  return (
    <span className="flex flex-col gap-0.5 font-mono text-xs">
      {specs.map((spec) => (
        <span key={spec}>{spec}</span>
      ))}
    </span>
  );
}

/**
 * A color or gradient as a card: the swatch fills the content and is the one thing to press, the name and the value sit in the footer.
 * The print specs open in a hover card on screen; the printed book has no hover, so it lists them under the value.
 */
function SwatchCard({ data, token }: { data: BlazonData; token: TokenItem }) {
  const isPrintBook = usePrintBook();
  const { rise, ok } = useEntrance();
  const value = String(token.value);
  const isGradient = token.type === 'gradient';
  const specs = isGradient ? [] : printSpecs(token);
  const review = findingsFor(data, token.path).some((f) => f.code === 'review-pending' || f.code === 'token-value-duplicate');
  const name = tokenTitle(token);
  const variable = `var(${token.cssVariable})`;
  const swatch = (
    <Button
      type="button"
      variant="ghost"
      data-token={token.path}
      {...ok}
      className={cn(
        'blazon-swatch w-full p-0 active:scale-[0.97]',
        isPrintBook ? 'h-28 rounded-md outline-offset-2 hover:ring-1 hover:ring-foreground/25' : 'h-64 rounded-none -outline-offset-4 focus-visible:outline-current',
      )}
      style={{ background: value, color: inkOn(value) }}
      onPointerMove={followPointer}
      onClick={() => copy(variable)}
    >
      <span className="sr-only">Copy {name}</span>
    </Button>
  );
  // On screen the card is the color itself: the swatch fills it and the name and value are printed on top. The print book keeps the card.
  return (
    <Card size="sm" {...ok} className={cn(rise, 'relative min-w-0', !isPrintBook && 'gap-0 rounded-none py-0 ring-0')}>
      <CardContent className={cn(!isPrintBook && 'px-0')}>
        {isPrintBook || specs.length === 0 ? (
          swatch
        ) : (
          <HoverCard>
            <HoverCardTrigger delay={200} render={swatch} />
            <HoverCardContent>
              <div className="flex flex-col gap-2">
                <SpecList specs={specs} />
                <span className="text-xs text-muted-foreground">Click to copy {variable}</span>
              </div>
            </HoverCardContent>
          </HoverCard>
        )}
      </CardContent>
      <CardFooter
        className={cn('flex-col items-start gap-0.5', !isPrintBook && 'pointer-events-none absolute inset-x-0 bottom-0 border-0 bg-transparent p-5')}
        style={isPrintBook ? undefined : { color: inkOn(value) }}
      >
        <span
          className={cn('w-full', isPrintBook ? 'truncate font-medium' : 'line-clamp-3 font-heading text-xl leading-tight font-semibold [overflow-wrap:anywhere]')}
          title={name}
        >
          {name}
        </span>
        <span className={cn('w-full truncate font-mono text-xs', isPrintBook && 'text-muted-foreground')}>{isGradient ? token.path : `HEX ${value.toUpperCase()}`}</span>
        {isPrintBook && specs.length > 0 && <SpecList specs={specs} />}
      </CardFooter>
      {review && <ReviewFlag className="absolute top-3 right-3 bg-background" />}
    </Card>
  );
}

function Ramp({ data, tokens }: { data: BlazonData; tokens: TokenItem[] }) {
  const isPrintBook = usePrintBook();
  return (
    <div className="grid grid-cols-[120px_minmax(0,1fr)] items-center gap-4">
      <span className="text-sm font-semibold">{lastSegment(parentOf(tokens[0]!.path))}</span>
      <div className="blazon-swatch blazon-stagger flex overflow-hidden rounded-lg">
        {tokens.map((token) => {
          const value = String(token.value);
          const review = findingsFor(data, token.path).length > 0;
          return (
            <Button
              key={token.path}
              type="button"
              variant="ghost"
              data-token={token.path}
              data-motion-ok=""
              className={cn(
                'blazon-ramp-stop blazon-rise relative h-auto min-w-0 flex-1 flex-col items-start justify-end gap-0.5 overflow-hidden rounded-none p-2 text-left font-mono text-[11px] hover:bg-transparent',
                isPrintBook ? 'min-h-20' : 'min-h-40',
              )}
              style={{ background: value, color: inkOn(value) }}
              title={`Copy var(${token.cssVariable})`}
              onClick={() => copyVar(token)}
            >
              <span className="w-full truncate">
                {humanize(token.name)}
                {review ? ' *' : ''}
              </span>
              <span className="w-full truncate">{value.toUpperCase()}</span>
            </Button>
          );
        })}
      </div>
    </div>
  );
}

/** Semantic colors that alias a palette color: the role name, what it points to, and the color. */
function Roles({ tokens }: { tokens: TokenItem[] }) {
  return (
    <Table className="min-w-lg table-fixed">
      <TableHeader>
        <TableRow>
          <TableHead className="w-2/5">Role</TableHead>
          <TableHead className="w-2/5">Alias</TableHead>
          <TableHead>Color</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {tokens.map((token) => (
          <TableRow key={token.path} data-token={token.path} className="cursor-pointer" title={`Copy var(${token.cssVariable})`} onClick={() => copyVar(token)}>
            <TableCell className="font-mono">{token.path}</TableCell>
            <TableCell className="font-mono text-muted-foreground">{token.aliasOf ?? ''}</TableCell>
            <TableCell>
              <span className="flex items-center gap-2">
                <ColorBadge paint={String(token.value)} isFocusable={false} />
                <CopyButton value={`var(${token.cssVariable})`} />
              </span>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/** A representative color for a group-path bucket: its first color that is not white. */
function groupSample(data: BlazonData, path: string) {
  return data.tokens.items.find((t) => t.path.startsWith(`${path}.`) && t.type === 'color' && !/white/i.test(t.name));
}

/** One bucket of a proportion: its share, a label, and the tokens it stands for. */
export interface Bucket {
  key: string;
  share: number;
  label: string;
  /** What the bar is painted with: the named tokens, or a sample of the group */
  tokens: TokenItem[];
  /** What the bucket stands for, as the legend lists it: the named tokens, or the whole group */
  covers: string[];
}

export function bucketsOf(data: BlazonData, proportion: NonNullable<BlazonData['tokens']['groupMeta'][number]['blazon']['proportion']>): Bucket[] {
  return Object.entries(proportion).map(([key, entry]) => {
    // A bucket is either a group path with its share, or a label with the tokens it covers
    if (typeof entry === 'number') {
      const sample = groupSample(data, key);
      return { key, share: entry, label: lastSegment(key), tokens: sample ? [sample] : [], covers: [key] };
    }
    const paths = (entry.tokens ?? []).map((alias) => alias.replace(/^\{|\}$/g, ''));
    const tokens = paths.map((p) => data.tokens.items.find((t) => t.path === p)).filter((t): t is TokenItem => Boolean(t));
    return { key, share: entry.share, label: key, tokens, covers: paths };
  });
}

/** A flush field of one color on screen: its name and value printed on it in readable ink, and a click copies its variable. */
function ColorField({ token, label }: { token: TokenItem; label?: string }) {
  const value = String(token.value);
  return (
    <Button
      type="button"
      variant="ghost"
      data-swatch=""
      aria-label={`Copy var(${token.cssVariable})`}
      title={`Copy var(${token.cssVariable})`}
      className="h-auto w-full min-w-0 flex-1 shrink flex-col items-start justify-end gap-0.5 rounded-none p-2 text-left whitespace-normal -outline-offset-4 focus-visible:outline-current @[6rem]:p-3 @[9rem]:p-5"
      style={{ background: value, color: inkOn(value) }}
      onClick={() => copyVar(token)}
    >
      {/* A field too narrow for words keeps them for a screen reader; the legend under the bar has the label */}
      <span className="sr-only @[6rem]:not-sr-only">
        {label && <span className="block text-xs font-medium">{label}</span>}
        <span className="block font-heading text-sm leading-tight font-semibold [overflow-wrap:anywhere] @[9rem]:text-xl">{humanize(token.name)}</span>
        <span className="block font-mono text-xs font-normal">{value.toUpperCase()}</span>
      </span>
    </Button>
  );
}

const PRINT_BAR = 'min-h-24';
/** On a phone the fields stack, each tall enough for its share, name and value */
const SCREEN_BAR = 'h-[clamp(22rem,60vh,40rem)] max-sm:h-[44rem] max-sm:flex-col';

/**
 * The documented share of each palette in a composition (dev.blazon proportion), one bar per group that has one: large color
 * fields on screen, a stacked bar in the print book. A bucket covering several tokens is drawn as one stripe per token, and the bar
 * is outlined so a bucket in the page's own background color (white on white) still shows.
 */
function Proportions({ data }: { data: BlazonData }) {
  const isPrintBook = usePrintBook();
  return data.tokens.groupMeta
    .filter((meta) => meta.blazon.proportion)
    .map((meta) => {
      const buckets = bucketsOf(data, meta.blazon.proportion!);
      return (
        <Section key={meta.path} heading="Proportions" path={meta.path}>
          <div className={cn('blazon-swatch flex overflow-hidden rounded-lg', isPrintBook ? PRINT_BAR : SCREEN_BAR)}>
            {buckets.map((bucket) => {
              const ink = inkOn(String(bucket.tokens[0]?.value ?? ''));
              const share = `${Math.round(bucket.share * 100)}%`;
              return (
                <span
                  key={bucket.key}
                  data-bucket
                  className={cn('@container relative flex min-w-0 border-r border-[var(--blazon-edge)] last:border-r-0', !isPrintBook && 'max-sm:min-h-44')}
                  style={{ flex: bucket.share }}
                >
                  <span className={cn('flex flex-col', isPrintBook ? 'absolute inset-0' : 'w-full')}>
                    {bucket.tokens.length === 0 ? (
                      <span className="flex-1 bg-muted" />
                    ) : (
                      bucket.tokens.map((token) =>
                        isPrintBook ? (
                          <span key={token.path} data-swatch className="flex-1" style={{ background: String(token.value) }} />
                        ) : (
                          <ColorField key={token.path} token={token} />
                        ),
                      )
                    )}
                  </span>
                  {/* A narrow segment shows only its share; the legend below always has the label */}
                  {isPrintBook ? (
                    <span className="relative mt-auto p-1 text-xs font-semibold @[7rem]:p-3 @[7rem]:text-sm" style={{ color: bucket.tokens.length ? ink : undefined }}>
                      {share}
                      <span className="hidden @[7rem]:inline"> {bucket.label}</span>
                    </span>
                  ) : (
                    <span
                      className="pointer-events-none absolute top-2 left-2 flex flex-col @[9rem]:top-4 @[9rem]:left-5"
                      style={{ color: bucket.tokens.length ? ink : undefined }}
                    >
                      <span className="font-heading text-base leading-none font-semibold @[9rem]:text-6xl">{share}</span>
                      <span className="hidden text-sm font-semibold @[9rem]:block"> {bucket.label}</span>
                    </span>
                  )}
                </span>
              );
            })}
          </div>
          <ul className="mt-4 flex flex-col gap-1 text-[length:var(--blazon-caption-size,0.8125rem)]">
            {buckets.map((bucket) => (
              <li key={bucket.key} className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-semibold">
                  {Math.round(bucket.share * 100)}% {bucket.label}
                </span>
                {bucket.covers.map((path) => (
                  <code key={path} className="font-mono text-xs text-muted-foreground">
                    {path}
                  </code>
                ))}
              </li>
            ))}
          </ul>
        </Section>
      );
    });
}

/** The theme's color roles, the widest first: how much of a page each one usually takes. */
export const ROLE_SHARES = [
  ['background', 'Background', 4],
  ['accent', 'Accent', 3],
  ['text', 'Text', 2],
  ['inverse', 'Inverse', 2],
  ['canvas', 'Canvas', 1.5],
  ['muted', 'Muted', 1.5],
] as const;

/** For a brand that states no proportion: the colors its theme names, sized by role. A color two roles share is drawn once. */
function CoreColors({ data }: { data: BlazonData }) {
  const isPrintBook = usePrintBook();
  if (isPrintBook || data.tokens.groupMeta.some((meta) => meta.blazon.proportion)) return null;
  const seen = new Set<string>();
  const fields = ROLE_SHARES.flatMap(([role, label, share]) => {
    const token = themeRoleToken(data, role);
    const value = String(token?.value).toLowerCase();
    if (!token || seen.has(value)) return [];
    seen.add(value);
    return [{ token, label, share }];
  });
  if (fields.length < 2) return null;
  return (
    <Section heading="Core colors">
      <div className={cn('blazon-swatch flex overflow-hidden rounded-lg', SCREEN_BAR)}>
        {fields.map(({ token, label, share }) => (
          <span key={token.path} className="@container flex min-w-0 flex-col max-sm:min-h-24" style={{ flex: share }}>
            <ColorField token={token} label={label} />
          </span>
        ))}
      </div>
    </Section>
  );
}

export function ColorsPage({ data }: { data: BlazonData }) {
  const tokens = data.tokens.items.filter((t) => t.type === 'color' || t.type === 'gradient');
  const described = new Set<string>();
  const { stagger } = useEntrance();
  const isPrintBook = usePrintBook();

  return (
    <>
      <PageHeader label="Tokens" title="Colors" intro="Click a color to copy its CSS variable." />
      <Doc>
        <CoreColors data={data} />
        <Proportions data={data} />
        {colorBlocks(tokens).map(({ heading, groups }) => {
          // A parent group's description is shown once, under the first palette it covers.
          const found = groupMetaFor(data, heading);
          const meta = found && !described.has(found.path) ? found : undefined;
          if (meta) described.add(meta.path);
          const note = usageNote(groups[0]![0]!);
          return (
            <Section key={heading} heading={lastSegment(heading)} path={heading}>
              <div className="flex flex-col gap-4">
                {meta?.description && (
                  <p>
                    <ColorText text={meta.description} />
                  </p>
                )}
                {note && (
                  <Alert role="note">
                    <InfoIcon />
                    <AlertDescription>{note}</AlertDescription>
                  </Alert>
                )}
                {groups.map((group) => {
                  const key = group[0]!.path;
                  if (isRamp(group)) return <Ramp key={key} data={data} tokens={group} />;
                  if (group[0]!.type !== 'gradient' && group.every((t) => t.aliasOf)) return <Roles key={key} tokens={group} />;
                  return (
                    <div
                      key={key}
                      className={cn(
                        stagger,
                        'grid',
                        isPrintBook
                          ? 'grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-3'
                          : 'blazon-fields grid-cols-[repeat(auto-fit,minmax(min(100%,220px),1fr))] overflow-hidden rounded-lg',
                      )}
                    >
                      {group.map((token) => (
                        <SwatchCard key={token.path} data={data} token={token} />
                      ))}
                    </div>
                  );
                })}
              </div>
            </Section>
          );
        })}
      </Doc>
      <PageFooter data={data} title={data.title} trail="Tokens / Colors" />
    </>
  );
}
