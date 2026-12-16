import type { ReactNode } from 'react';
import type { TokenItem } from '../../../types/index.js';
import { copy } from '@/lib/copy';
import { cn } from '@/lib/utils';
import { humanize } from '@/lib/tokens/format';
import { TokenPath } from '@/components/blazon/token-path';
import { ColorText } from '@/components/blazon/color-text';
import { useEntrance } from '@/components/blazon/page';

/**
 * One token on a token page: a live demo on the left, its name, path and value on the right.
 * Clicking it copies the CSS variable, as on every other token page. `enter` makes it rise with its siblings inside a `.blazon-stagger` list.
 */
export function TokenRow({ token, demo, detail, enter = false }: { token: TokenItem; demo: ReactNode; detail?: ReactNode; enter?: boolean }) {
  const { lift, rise, ok } = useEntrance();
  return (
    <button
      type="button"
      data-token={token.path}
      {...(enter ? ok : {})}
      className={cn(lift, 'grid w-full grid-cols-[minmax(0,160px)_minmax(0,1fr)] items-center gap-6 border-b py-4 text-left last:border-b-0 hover:bg-muted/50', enter && rise)}
      title={`Copy var(${token.cssVariable})`}
      onClick={() => copy(`var(${token.cssVariable})`)}
    >
      <span className="flex min-h-12 items-center">{demo}</span>
      <span className="flex min-w-0 flex-col gap-1">
        <span className="font-semibold">{humanize(token.name)}</span>
        <TokenPath path={token.path} className="text-muted-foreground" />
        <span className="font-mono text-xs">{typeof detail === 'string' || detail === undefined ? <ColorText text={detail ?? String(token.value)} /> : detail}</span>
        {token.description && (
          <span className="text-[13px] text-muted-foreground [overflow-wrap:anywhere]">
            <ColorText text={token.description} />
          </span>
        )}
      </span>
    </button>
  );
}
