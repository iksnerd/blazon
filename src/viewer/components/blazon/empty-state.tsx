import type { CSSProperties, ReactNode } from 'react';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';

/** When the title and description start rising, after the mark has begun to draw. */
const TEXT_DELAYS = { title: '80ms', description: '130ms' } as const;
const delayed = (delay: string) => ({ '--delay': delay }) as CSSProperties;

/**
 * An empty page or list: a magnifier whose strokes draw in (motion-b.css), then the words. `children` sit above the mark, as the 404
 * numerals do; `action` is the way out, under the words. The shadcn `Empty` supplies the layout; the motion is in the attributes `data-motion-ok` and `blazon-rise`.
 */
export function EmptyState({ title, description, children, action }: { title: string; description: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <Empty className="mx-auto my-10 max-w-xl border">
      {children}
      <EmptyHeader>
        <EmptyMedia>
          {/* pathLength="1" lets the stylesheet draw each stroke with one dash length, whatever its real length */}
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="blazon-draw size-12 text-muted-foreground"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          >
            <circle data-motion-ok="" cx="10.5" cy="10.5" r="6.5" pathLength="1" />
            <path data-motion-ok="" d="M15.5 15.5 21 21" pathLength="1" />
            <path data-motion-ok="" d="M8 10.5h5" pathLength="1" />
          </svg>
        </EmptyMedia>
        <EmptyTitle data-motion-ok="" className="blazon-rise" style={delayed(TEXT_DELAYS.title)}>
          {title}
        </EmptyTitle>
        <EmptyDescription data-motion-ok="" className="blazon-rise" style={delayed(TEXT_DELAYS.description)}>
          {description}
        </EmptyDescription>
      </EmptyHeader>
      {action && <EmptyContent>{action}</EmptyContent>}
    </Empty>
  );
}
