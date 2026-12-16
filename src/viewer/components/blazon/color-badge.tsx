import { inkOnPaint, paintLabel } from '@/lib/theme/color';
import { usePrintBook } from '@/lib/print-book';
import { cn } from '@/lib/utils';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

/**
 * A color on screen: a small square filled with the color or gradient. The value is the chip's accessible name and
 * shows in a tooltip on hover and on focus. A chip inside a button is not a tab stop of its own.
 */
export function ColorChip({ paint, isFocusable = true }: { paint: string; isFocusable?: boolean }) {
  const label = paintLabel(paint);
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span
            data-color-chip
            className={cn('blazon-chip', isFocusable && 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring')}
            style={{ background: paint }}
            tabIndex={isFocusable ? 0 : undefined}
          />
        }
      >
        <span className="sr-only">{label}</span>
      </TooltipTrigger>
      <TooltipContent className="font-mono">{label}</TooltipContent>
    </Tooltip>
  );
}

/**
 * A color written as text. On screen it is a chip; the printed book has no hover, so there it is a pill filled with the
 * color or gradient, in black or white ink by contrast, with the value inside.
 */
export function ColorBadge({ paint, isFocusable }: { paint: string; isFocusable?: boolean }) {
  const isPrintBook = usePrintBook();
  if (!isPrintBook) return <ColorChip paint={paint} isFocusable={isFocusable} />;
  const label = paintLabel(paint);
  return (
    <span data-color-badge className="blazon-badge [overflow-wrap:anywhere]" style={{ background: paint, color: inkOnPaint(paint) }} title={label === paint ? undefined : paint}>
      {label}
    </span>
  );
}
