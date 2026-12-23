import type { BlazonData, TokenItem } from '../../../types/index.js';
import { copy } from '@/lib/copy';
import { inkOn } from '@/lib/theme/color';
import { humanize, styleLabel } from '@/lib/tokens/format';
import { previewKind } from '@/lib/tokens/preview';
import { tokensAt } from '@/lib/tokens/token-links';
import { Preview } from '@/components/blazon/previews';
import { TokenPath } from '@/components/blazon/token-path';
import { ColorText } from '@/components/blazon/color-text';
import { ColorBadge } from '@/components/blazon/color-badge';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

/** A token's name as the brand writes it: a short description (CIAM, not Ciam), else the humanized key. */
export function tokenTitle(token: TokenItem): string {
  return token.description && token.description.length < 32 ? token.description : humanize(token.name);
}

/** One token as a compact card: a swatch, a type specimen, or the token page's own preview. */
function TokenCard({ token, title, print }: { token: TokenItem; title: string; print: boolean }) {
  const value = String(token.value);
  const kind = previewKind(token);
  // A color or a gradient is its own preview: paint a swatch with it
  const paintable = token.type === 'color' || token.type === 'gradient';
  // On screen a color is a square, its name and its value; the path and the copy hint are in the tooltip, and the path stays in the text for a screen reader.
  // The printed book has no tooltip: its card keeps the path and the value in view, as it always had.
  if (paintable && !print) {
    return (
      <Tooltip>
        <TooltipTrigger
          render={
            <button
              type="button"
              data-token={token.path}
              className="flex min-w-0 flex-col gap-2 rounded-lg p-1.5 text-left hover:bg-muted/50"
              onClick={() => copy(`var(${token.cssVariable})`)}
            />
          }
        >
          <span data-swatch className="aspect-[4/3] w-full rounded-md border" style={{ background: value, color: inkOn(value) }} />
          <span className="px-0.5 text-sm font-semibold">{title}</span>
          <TokenPath path={token.path} className="sr-only" />
          {/* A gradient's value is a whole CSS function: too long for a card, so it stays for a screen reader and the tooltip */}
          <span data-value className={token.type === 'color' ? '-mt-1.5 truncate px-0.5 font-mono text-xs text-muted-foreground' : 'sr-only'}>
            {value}
          </span>
        </TooltipTrigger>
        <TooltipContent className="flex-col items-start gap-0.5 font-mono">
          <span>{token.path}</span>
          <span>{value}</span>
          <span className="font-sans opacity-70">{`Click to copy var(${token.cssVariable})`}</span>
        </TooltipContent>
      </Tooltip>
    );
  }
  return (
    <button
      type="button"
      data-token={token.path}
      className="flex min-w-0 flex-col gap-2 rounded-lg border p-3 text-left hover:bg-muted/50"
      title={`Copy var(${token.cssVariable})`}
      onClick={() => copy(`var(${token.cssVariable})`)}
    >
      {token.type === 'typography' && (
        <>
          {/* The style's own family and weight, at a size that fits a card */}
          <span className="text-4xl leading-none" style={{ fontFamily: String(token.parts?.fontFamily ?? 'inherit'), fontWeight: String(token.parts?.fontWeight ?? 'inherit') }}>
            Aa
          </span>
          <span className="text-xs">{styleLabel(token)}</span>
        </>
      )}
      {!paintable && token.type !== 'typography' && kind && <Preview token={token} kind={kind} />}
      {paintable && <span data-swatch className="h-14 rounded-md border" style={{ background: value, color: inkOn(value) }} />}
      {/* A short description names the token as the brand does (CIAM, not Ciam), as on the Colors page */}
      <span className="text-sm font-semibold">{title}</span>
      <TokenPath path={token.path} className="text-muted-foreground" />
      {paintable && <ColorBadge paint={value} />}
      {!paintable && token.type !== 'typography' && (
        <span className="font-mono text-xs">
          <ColorText text={value} />
        </span>
      )}
    </button>
  );
}

/** The `<!-- blazon:tokens path ... -->` directive: live previews of the named tokens inside a doc. */
export function TokenPreviews({ data, paths, print = false }: { data: BlazonData; paths: string[]; print?: boolean }) {
  const found = paths.map((path) => tokensAt(data, path));
  const names = found.flat().map(tokenTitle);
  // Two groups can hold a role of the same name (text.inverse, surface.inverse): on screen such a card names its group too
  const titleOf = (token: TokenItem) => {
    const title = tokenTitle(token);
    const group = token.path.split('.').at(-2);
    return !print && group && names.indexOf(title) !== names.lastIndexOf(title) ? `${humanize(group)} / ${title}` : title;
  };
  return (
    <div className="blazon-cards not-prose my-4 grid grid-cols-[repeat(auto-fill,minmax(184px,1fr))] gap-2.5">
      {paths.flatMap((path, index) => {
        const tokens = found[index]!;
        if (tokens.length === 0) {
          return [
            <p key={path} className="col-span-full text-[length:var(--blazon-caption-size,0.8125rem)] text-destructive">
              No token at {path}
            </p>,
          ];
        }
        return tokens.map((token) => <TokenCard key={`${path}:${token.path}`} token={token} title={titleOf(token)} print={print} />);
      })}
    </div>
  );
}
