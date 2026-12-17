import type { ReactNode } from 'react';
import { ScrollArea } from '@base-ui/react/scroll-area';

/**
 * Content wider than its column scrolls sideways at its own size. The shadcn `ScrollArea` draws only a vertical bar, so this uses the
 * Base UI primitive it wraps, with a horizontal one; the viewport takes focus so the keyboard can scroll it.
 */
export function ScrollX({ children, label }: { children: ReactNode; label: string }) {
  return (
    <ScrollArea.Root className="relative">
      <ScrollArea.Viewport aria-label={label} className="rounded-[inherit] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
        {children}
      </ScrollArea.Viewport>
      <ScrollArea.Scrollbar orientation="horizontal" className="flex h-2.5 touch-none flex-col border-t border-t-transparent p-px select-none">
        <ScrollArea.Thumb className="relative flex-1 rounded-full bg-border" />
      </ScrollArea.Scrollbar>
    </ScrollArea.Root>
  );
}
