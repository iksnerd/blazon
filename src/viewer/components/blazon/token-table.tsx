import { useRef, useState } from 'react';
import type { TokenItem } from '../../../types/index.js';
import { TOKEN_PAGES } from '@/lib/brand';
import { usePrintBook } from '@/lib/print-book';
import { useViewerOptions } from '@/lib/viewer-options';
import { humanize } from '@/lib/tokens/format';
import { cn } from '@/lib/utils';
import { ColorBadge } from '@/components/blazon/color-badge';
import { ColorText } from '@/components/blazon/color-text';
import { CopyButton } from '@/components/blazon/copy-button';
import { GUTTER, useEntrance } from '@/components/blazon/page';
import { TokenPath } from '@/components/blazon/token-path';
import { Badge } from '@/components/ui/badge';
import { Item, ItemActions, ItemContent, ItemTitle } from '@/components/ui/item';
import { Pagination, PaginationContent, PaginationItem, PaginationNext, PaginationPrevious } from '@/components/ui/pagination';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

/** The page that holds a token; a type no page draws falls back to the list of every token. */
export function tokenHash(item: TokenItem): string {
  const page = TOKEN_PAGES.find((p) => p.has(item));
  return `${page?.hash ?? '#tokens/all'}?token=${item.path}`;
}

/** The token a "#page?token=a.b" address asks to open at. Read from the address, as the app's own highlight is. */
function focusedToken(): string | null {
  return new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('token');
}

/**
 * The page of tokens on show. A new `resetKey` (a filter changed) or a new focused token (a deep link) moves to the page that
 * holds it, or the first; the page is worked out while rendering, so a deep link never paints the wrong page first. A `pageSize` of 0
 * is one page of every token.
 */
function usePage(tokens: TokenItem[], resetKey: string, pageSize: number) {
  const focus = focusedToken();
  const key = `${resetKey}\n${focus ?? ''}`;
  const start = () =>
    pageSize === 0
      ? 1
      : Math.floor(
          Math.max(
            0,
            tokens.findIndex((token) => token.path === focus),
          ) / pageSize,
        ) + 1;
  const [state, setState] = useState({ key, page: start() });
  if (state.key !== key) setState({ key, page: start() });
  const pageCount = pageSize === 0 ? 1 : Math.max(1, Math.ceil(tokens.length / pageSize));
  const page = Math.min(state.key === key ? state.page : start(), pageCount);
  return { page, pageCount, setPage: (next: number) => setState({ key, page: next }) };
}

/** A color or gradient is a chip in its own color; any other value is text. */
function TokenValue({ token }: { token: TokenItem }) {
  return token.type === 'color' || token.type === 'gradient' ? <ColorBadge paint={String(token.value)} /> : <ColorText text={String(token.value)} />;
}

function TokenName({ token, label = humanize(token.name) }: { token: TokenItem; label?: string }) {
  return (
    <a href={tokenHash(token)} className="font-medium underline-offset-4 hover:underline">
      {label}
    </a>
  );
}

function PageButton({ label, direction, isDisabled, onSelect }: { label: string; direction: 'previous' | 'next'; isDisabled: boolean; onSelect: () => void }) {
  const Control = direction === 'previous' ? PaginationPrevious : PaginationNext;
  // The address is the router, so a page button cannot be a link to "#": it is an anchor that behaves as a button
  return (
    <Control
      role="button"
      tabIndex={isDisabled ? -1 : 0}
      aria-label={label}
      aria-disabled={isDisabled}
      className={cn(isDisabled && 'pointer-events-none opacity-50')}
      onClick={(event) => {
        event.preventDefault();
        if (!isDisabled) onSelect();
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        if (!isDisabled) onSelect();
      }}
    />
  );
}

/**
 * Tokens as a table where there is room and as one line each on a phone (under 640 px), `viewer.tokensPageSize` to a page (25 unless the
 * brand set it). The print book gets every row in the table alone, with no copy buttons and no pager.
 */
export function TokenList({ tokens, resetKey }: { tokens: TokenItem[]; resetKey: string }) {
  const isPrintBook = usePrintBook();
  const { stagger, rise, ok } = useEntrance();
  const { tokensPageSize } = useViewerOptions();
  const { page, pageCount, setPage } = usePage(tokens, resetKey, tokensPageSize);
  const top = useRef<HTMLDivElement>(null);
  const shown = isPrintBook || tokensPageSize === 0 ? tokens : tokens.slice((page - 1) * tokensPageSize, page * tokensPageSize);
  // Only the rows the page opened with rise: a row a filter or the pager brings in later appears at once
  const [openingPaths] = useState(() => new Set(shown.map((token) => token.path)));
  const enters = (token: TokenItem) => openingPaths.has(token.path);
  const goTo = (next: number) => {
    setPage(next);
    top.current?.scrollIntoView?.({ block: 'start' });
  };

  return (
    <div ref={top} className={cn(GUTTER, 'scroll-mt-20')}>
      {!isPrintBook && (
        <ul aria-label="Tokens" className={cn(stagger, 'flex flex-col sm:hidden')}>
          {shown.map((token) => (
            <Item
              key={token.path}
              size="xs"
              render={<li />}
              data-token={token.path}
              {...(enters(token) ? ok : {})}
              className={cn('flex-nowrap border-0 border-b rounded-none', enters(token) && rise)}
            >
              <ItemContent className="min-w-0">
                {/* The path, not the name: on a phone two tokens can share a name ("Primary") and only the path tells them apart */}
                <ItemTitle className="max-w-full truncate font-mono">
                  <TokenName token={token} label={token.path} />
                </ItemTitle>
              </ItemContent>
              <ItemActions className="min-w-0 shrink text-xs [overflow-wrap:anywhere]">
                <TokenValue token={token} />
                <CopyButton value={`var(${token.cssVariable})`} />
              </ItemActions>
            </Item>
          ))}
        </ul>
      )}
      <Table className={cn('table-fixed', !isPrintBook && 'hidden sm:table')}>
        <TableHeader>
          <TableRow>
            <TableHead className="w-[44%]">Token</TableHead>
            <TableHead className="w-[32%]">Value</TableHead>
            <TableHead className="w-28">Type</TableHead>
            <TableHead className="w-12">
              <span className="sr-only">Copy</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className={stagger}>
          {shown.map((token) => (
            <TableRow key={token.path} data-token={token.path} {...(enters(token) ? ok : {})} className={enters(token) ? rise : undefined}>
              <TableCell className="py-2 whitespace-normal">
                <div className="flex flex-col gap-0.5">
                  <TokenName token={token} />
                  <TokenPath path={token.path} className="text-muted-foreground" />
                </div>
              </TableCell>
              <TableCell className="whitespace-normal [overflow-wrap:anywhere]">
                <span className="flex items-center gap-2">
                  <TokenValue token={token} />
                </span>
              </TableCell>
              <TableCell>
                <Badge variant="secondary">{token.type ?? 'none'}</Badge>
              </TableCell>
              <TableCell className="text-right">{!isPrintBook && <CopyButton value={`var(${token.cssVariable})`} />}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {!isPrintBook && pageCount > 1 && (
        <Pagination className="mt-6">
          <PaginationContent>
            <PaginationItem>
              <PageButton label="Go to previous page" direction="previous" isDisabled={page <= 1} onSelect={() => goTo(page - 1)} />
            </PaginationItem>
            <PaginationItem>
              <span className="px-3 text-sm text-muted-foreground">
                Page {page} of {pageCount}
              </span>
            </PaginationItem>
            <PaginationItem>
              <PageButton label="Go to next page" direction="next" isDisabled={page >= pageCount} onSelect={() => goTo(page + 1)} />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      )}
    </div>
  );
}
