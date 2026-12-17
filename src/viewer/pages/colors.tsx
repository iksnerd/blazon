import type { BlazonData, TokenItem } from '../../types/index.js';
import { findingsFor, groupMetaFor } from '@/lib/brand';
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
      className="blazon-swatch h-28 w-full rounded-md p-0 outline-offset-2 hover:ring-1 hover:ring-foreground/25 active:scale-[0.97]"
      style={{ background: value, color: inkOn(value) }}
      onPointerMove={followPointer}
      onClick={() => copy(variable)}
    >
      <span className="sr-only">Copy {name}</span>
    </Button>
  );
  return (
    <Card size="sm" {...ok} className={cn(rise, 'relative min-w-0')}>
      <CardContent>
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
      <CardFooter className="flex-col items-start gap-0.5">
        <span className="w-full truncate font-medium" title={name}>
          {name}
        </span>
        <span className="w-full truncate font-mono text-xs text-muted-foreground">{isGradient ? token.path : `HEX ${value.toUpperCase()}`}</span>
        {isPrintBook && specs.length > 0 && <SpecList specs={specs} />}
      </CardFooter>
      {review && <ReviewFlag className="absolute top-3 right-3 bg-background" />}
    </Card>
  );
}

function Ramp({ data, tokens }: { data: BlazonData; tokens: TokenItem[] }) {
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
              className="blazon-ramp-stop blazon-rise relative h-auto min-h-20 min-w-0 flex-1 flex-col items-start justify-end gap-0.5 overflow-hidden rounded-none p-2 text-left font-mono text-[11px] hover:bg-transparent"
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
interface Bucket {
  key: string;
  share: number;
  label: string;
  /** What the bar is painted with: the named tokens, or a sample of the group */
  tokens: TokenItem[];
  /** What the bucket stands for, as the legend lists it: the named tokens, or the whole group */
  covers: string[];
}

function bucketsOf(data: BlazonData, proportion: NonNullable<BlazonData['tokens']['groupMeta'][number]['blazon']['proportion']>): Bucket[] {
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

/**
 * The documented share of each palette in a composition (dev.blazon proportion), one stacked bar per
 * group that has one. A bucket covering several tokens is drawn as one stripe per token, and the bar
 * is outlined so a bucket in the page's own background color (white on white) still shows.
 */
function Proportions({ data }: { data: BlazonData }) {
  return data.tokens.groupMeta
    .filter((meta) => meta.blazon.proportion)
    .map((meta) => {
      const buckets = bucketsOf(data, meta.blazon.proportion!);
      return (
        <Section key={meta.path} heading="Proportions" path={meta.path}>
          <div className="blazon-swatch flex min-h-24 overflow-hidden rounded-lg">
            {buckets.map((bucket) => {
              const ink = inkOn(String(bucket.tokens[0]?.value ?? ''));
              return (
                <span key={bucket.key} data-bucket className="@container relative flex min-w-0 border-r border-[var(--blazon-edge)] last:border-r-0" style={{ flex: bucket.share }}>
                  <span className="absolute inset-0 flex flex-col">
                    {bucket.tokens.length > 0 ? (
                      bucket.tokens.map((token) => <span key={token.path} data-swatch className="flex-1" style={{ background: String(token.value) }} />)
                    ) : (
                      <span className="flex-1 bg-muted" />
                    )}
                  </span>
                  {/* A narrow segment shows only its share; the legend below always has the label */}
                  <span className="relative mt-auto p-1 text-xs font-semibold @[7rem]:p-3 @[7rem]:text-sm" style={{ color: bucket.tokens.length ? ink : undefined }}>
                    {Math.round(bucket.share * 100)}%<span className="hidden @[7rem]:inline"> {bucket.label}</span>
                  </span>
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

export function ColorsPage({ data }: { data: BlazonData }) {
  const tokens = data.tokens.items.filter((t) => t.type === 'color' || t.type === 'gradient');
  const described = new Set<string>();
  const { stagger } = useEntrance();

  return (
    <>
      <PageHeader label="Tokens" title="Colors" intro="Click a color to copy its CSS variable." />
      <Doc>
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
                    <div key={key} className={cn(stagger, 'grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-3')}>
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
