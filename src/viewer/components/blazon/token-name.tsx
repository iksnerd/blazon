import { paintLabel } from '@/lib/theme/color';
import { useViewerOptions } from '@/lib/viewer-options';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

/**
 * A color or gradient token's name written in text, on screen: the plain name in code type behind a round dot in the token's
 * color, linked to the token's page. The tooltip shows the path and the value on hover and on focus; the link's name carries
 * both for a screen reader, so a copied selection holds the path only. `viewer.colorDots: false` leaves the dot out. The print book has no
 * hover and draws a badge instead.
 */
export function TokenName({ path, paint, href }: { path: string; paint: string; href: string }) {
  const label = paintLabel(paint);
  const { colorDots } = useViewerOptions();
  return (
    <Tooltip>
      <TooltipTrigger render={<a className="blazon-token-link" href={href} aria-label={`${path}: ${label}`} />}>
        <code>
          {colorDots && <span data-token-dot className="blazon-dot" style={{ background: paint }} />}
          {path}
        </code>
      </TooltipTrigger>
      <TooltipContent className="font-mono">{`${path}: ${label}`}</TooltipContent>
    </Tooltip>
  );
}
