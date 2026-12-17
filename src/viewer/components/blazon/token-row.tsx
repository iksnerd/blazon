import type { ReactNode } from 'react';
import type { TokenItem } from '../../../types/index.js';
import { copy } from '@/lib/copy';
import { cn } from '@/lib/utils';
import { humanize } from '@/lib/tokens/format';
import { TokenPath } from '@/components/blazon/token-path';
import { ColorText } from '@/components/blazon/color-text';
import { CopyButton } from '@/components/blazon/copy-button';
import { useEntrance } from '@/components/blazon/page';
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle } from '@/components/ui/item';

/**
 * One token on a token page: a live demo on the left, its name, path and value on the right.
 * Clicking the row copies the CSS variable, as on every other token page; the row is not a button, so the keyboard reaches the copy button instead.
 * `enter` makes it rise with its siblings inside a `.blazon-stagger` list.
 */
export function TokenRow({ token, demo, detail, enter = false }: { token: TokenItem; demo: ReactNode; detail?: ReactNode; enter?: boolean }) {
  const { lift, rise, ok } = useEntrance();
  const variable = `var(${token.cssVariable})`;
  return (
    <Item
      data-token={token.path}
      {...(enter ? ok : {})}
      className={cn(lift, 'cursor-pointer items-center gap-x-6 gap-y-3 rounded-none border-0 border-b px-0 py-4 last:border-b-0 hover:bg-muted/50', enter && rise)}
      title={`Copy ${variable}`}
      onClick={() => copy(variable)}
    >
      <ItemMedia className="min-h-12 w-full justify-start sm:w-40 sm:shrink-0">{demo}</ItemMedia>
      <ItemContent className="min-w-0 basis-0 gap-1 max-sm:basis-full">
        <ItemTitle className="line-clamp-none font-semibold">{humanize(token.name)}</ItemTitle>
        <TokenPath path={token.path} className="text-muted-foreground" />
        <div className="font-mono text-xs">{typeof detail === 'string' || detail === undefined ? <ColorText text={detail ?? String(token.value)} /> : detail}</div>
        {token.description && (
          <ItemDescription className="line-clamp-none text-[13px] [overflow-wrap:anywhere]">
            <ColorText text={token.description} />
          </ItemDescription>
        )}
      </ItemContent>
      <ItemActions>
        <CopyButton value={variable} />
      </ItemActions>
    </Item>
  );
}
