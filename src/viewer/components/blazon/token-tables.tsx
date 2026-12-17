import type { TokenItem } from '../../../types/index.js';
import { copy } from '@/lib/copy';
import { humanize, lastSegment, parentOf } from '@/lib/tokens/format';
import { toPx } from '@/lib/tokens/preview';
import { useEntrance } from '@/components/blazon/page';
import { CopyButton } from '@/components/blazon/copy-button';
import { TokenPath } from '@/components/blazon/token-path';
import { Button } from '@/components/ui/button';
import { AspectRatio } from '@/components/ui/aspect-ratio';
import { Progress } from '@/components/ui/progress';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';

type Entry = [parent: string, tokens: TokenItem[]];

/** A group's shape: the token names it holds, in order. Sibling groups with the same shape read as the rows of one table. */
const shapeOf = (tokens: TokenItem[]) => tokens.map((t) => t.name).join(',');

export type Block = { kind: 'group'; parent: string; tokens: TokenItem[] } | { kind: 'siblings'; parent: string; groups: Entry[]; names: string[] };

/**
 * Sections for a page of token groups: sibling groups under one parent that hold the same token names (social.format.horizontal,
 * .square, .story, each with a width and a height) become one block with a row each; everything else stays a group of its own.
 */
export function blocksOf(entries: Entry[], accepts: (tokens: TokenItem[]) => boolean = () => true): Block[] {
  const siblings = new Map<string, Entry[]>();
  for (const entry of entries) {
    if (!accepts(entry[1])) continue;
    const key = `${parentOf(entry[0])}|${shapeOf(entry[1])}`;
    siblings.set(key, [...(siblings.get(key) ?? []), entry]);
  }
  const blocks: Block[] = [];
  const seen = new Set<string>();
  for (const entry of entries) {
    const key = `${parentOf(entry[0])}|${shapeOf(entry[1])}`;
    const rows = accepts(entry[1]) ? siblings.get(key)! : [];
    if (rows.length < 2) {
      blocks.push({ kind: 'group', parent: entry[0], tokens: entry[1] });
    } else if (!seen.has(key)) {
      seen.add(key);
      blocks.push({ kind: 'siblings', parent: parentOf(entry[0]), groups: rows, names: entry[1].map((t) => t.name) });
    }
  }
  return blocks;
}

/** A section heading from a group's path, so a group with no last segment of its own still has one. */
export function headingOf(parent: string): string {
  return lastSegment(parent) || humanize(parent.split('.').at(-2) ?? 'Tokens');
}

/** The proportions of a frame as a small outline, the longer side 48px. */
function Thumbnail({ width, height }: { width: number; height: number }) {
  const ratio = width / height;
  return (
    <div style={{ width: ratio >= 1 ? 48 : 48 * ratio }}>
      <AspectRatio ratio={ratio} className="rounded-sm border bg-muted" />
    </div>
  );
}

/** Sibling groups as a table: a row for each group, a column for each token name, each value copying its CSS variable. A width and a height add a thumbnail of the frame. */
export function SiblingTable({ label, groups, names }: { label: string; groups: Entry[]; names: string[] }) {
  const { stagger, rise, ok } = useEntrance();
  const hasFrame = names.includes('width') && names.includes('height');
  return (
    <Table className="min-w-lg table-fixed">
      <TableHeader>
        <TableRow>
          {hasFrame && <TableHead className="w-20" />}
          <TableHead>{label}</TableHead>
          {names.map((name) => (
            <TableHead key={name}>{humanize(name)}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody className={stagger}>
        {groups.map(([parent, tokens]) => {
          const valueOf = (name: string) => tokens.find((t) => t.name === name)!;
          return (
            <TableRow key={parent} {...ok} className={cn(rise, 'h-14')}>
              {hasFrame && (
                <TableCell>
                  <Thumbnail width={toPx(valueOf('width').value) ?? 1} height={toPx(valueOf('height').value) ?? 1} />
                </TableCell>
              )}
              <TableCell className="font-medium">{lastSegment(parent)}</TableCell>
              {tokens.map((token) => (
                <TableCell key={token.path}>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    data-token={token.path}
                    className="-ml-2 font-mono"
                    aria-label={`Copy var(${token.cssVariable})`}
                    title={token.path}
                    onClick={() => copy(`var(${token.cssVariable})`)}
                  >
                    {String(token.value)}
                  </Button>
                </TableCell>
              ))}
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

/** A scale of lengths: each bar is as long as its value is against the largest, so 4px and 64px differ the way they do in use. */
export function ScaleTable({ tokens }: { tokens: TokenItem[] }) {
  const { stagger, rise, ok } = useEntrance();
  const longest = Math.max(...tokens.map((t) => Math.abs(toPx(t.value) ?? 0)), 1);
  return (
    <Table className="min-w-lg table-fixed">
      <TableHeader>
        <TableRow>
          <TableHead className="w-2/5">Token</TableHead>
          <TableHead className="w-20">Value</TableHead>
          <TableHead>Length</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody className={stagger}>
        {tokens.map((token) => {
          const variable = `var(${token.cssVariable})`;
          return (
            <TableRow key={token.path} data-token={token.path} {...ok} className={cn(rise, 'h-10 cursor-pointer')} title={`Copy ${variable}`} onClick={() => copy(variable)}>
              <TableCell className="whitespace-normal">
                <span className="flex items-center gap-1">
                  <TokenPath path={token.path} />
                  <CopyButton value={variable} />
                </span>
              </TableCell>
              <TableCell className="font-mono text-xs">{String(token.value)}</TableCell>
              <TableCell>
                <Progress
                  value={Math.abs(toPx(token.value) ?? 0)}
                  max={longest}
                  aria-label={`${token.path} ${String(token.value)}`}
                  className="**:data-[slot=progress-track]:h-2"
                />
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
