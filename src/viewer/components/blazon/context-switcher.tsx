import { useId } from 'react';
import type { BlazonData } from '../../../types/index.js';
import { contextFor, type SelectedContexts } from '@/lib/theme/contexts';
import { humanize } from '@/lib/tokens/format';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { useViewerOptions } from '@/lib/viewer-options';

/** A modifier with more contexts than this (a locale, say) is a select: a row of tabs would not fit the bar. */
const MAX_TABS = 4;

/** What the control says about itself when the brand's resolver gives the modifier no description. It names what changes (the tokens the book shows) and what does not (the viewer's own theme). */
const defaultHint = (name: string) =>
  `Shows this book's tokens as resolved for each ${name.toLowerCase()} context. The viewer's own light and dark mode is the separate theme button.`;

/**
 * One control per resolver modifier (blazon.resolver.json): tabs for 2 to 4 contexts, a select for more, e.g. Locale: en (default), ja, de, fr, es.
 * Each is one framed, labelled group (the modifier's name, then its contexts), so the words read as one control and not as loose text.
 * The resolver's description of the modifier is its tooltip, opened by hover or by focus on a context, and is also its accessible description.
 */
export function ContextSwitcher({
  data,
  selected,
  onSelect,
  exclude,
  className,
}: {
  data: BlazonData;
  selected: SelectedContexts;
  onSelect: (modifier: string, context: string) => void;
  /** A modifier another control drives (the mode switch drives `theme`), left out here */
  exclude?: string;
  className?: string;
}) {
  const ids = useId();
  const { hiddenPickers } = useViewerOptions();
  const modifiers = (data.tokens.modifiers ?? []).filter((m) => m.name !== exclude && !hiddenPickers.includes(m.name));
  if (modifiers.length === 0) return null;
  return (
    <div className={cn('flex items-center gap-2', className)}>
      {modifiers.map((m) => {
        const label = (context: string) => (context === m.default ? `${humanize(context)} (default)` : humanize(context));
        const current = contextFor(data, m.name, selected);
        const name = humanize(m.name);
        const labelId = `${ids}-${m.name}-label`;
        const hintId = `${ids}-${m.name}-hint`;
        const hint = m.description ?? defaultHint(m.name);
        return (
          <Tooltip key={m.name}>
            {/* The frame is the tooltip's trigger: focus on a tab or the select inside it opens the hint too, so the words are not for a mouse alone */}
            <TooltipTrigger
              render={
                <div
                  role="group"
                  aria-labelledby={labelId}
                  aria-describedby={hintId}
                  data-context-group={m.name}
                  className="inline-flex h-8 min-w-0 items-center max-md:h-12 rounded-lg border bg-background whitespace-nowrap"
                />
              }
            >
              <span id={labelId} className="px-2.5 text-[11px] tracking-[var(--blazon-label-tracking,0)] text-muted-foreground marks:font-mono marks:uppercase">
                {name}
              </span>
              <span id={hintId} className="sr-only">
                {hint}
              </span>
              <Separator orientation="vertical" className="my-1.5" />
              {m.contexts.length <= MAX_TABS ? (
                <Tabs value={current} className="max-md:h-full" onValueChange={(context) => onSelect(m.name, String(context))}>
                  {/* The default (filled) tab list reads as a segmented control: the chosen context is the raised one. h-full and no padding fit it inside the 32 px frame (48 px under md, where the sidebar's drawer holds it and a finger needs 40 px of tab) */}
                  <TabsList aria-label={name} className="h-full! gap-0.5 rounded-none bg-transparent p-0.5">
                    {m.contexts.map((c) => (
                      <TabsTrigger key={c} value={c} className="px-2.5 text-[length:var(--blazon-caption-size,0.8125rem)] data-active:bg-muted data-active:font-semibold">
                        {label(c)}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                </Tabs>
              ) : (
                <NativeSelect
                  size="sm"
                  aria-label={name}
                  value={current}
                  onChange={(e) => onSelect(m.name, e.target.value)}
                  className="[&_select]:h-full [&_select]:rounded-none [&_select]:border-0 [&_select]:bg-transparent [&_select]:dark:bg-transparent"
                >
                  {m.contexts.map((c) => (
                    <NativeSelectOption key={c} value={c}>
                      {c === m.default ? `${c} (default)` : c}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              )}
            </TooltipTrigger>
            <TooltipContent side="bottom">{hint}</TooltipContent>
          </Tooltip>
        );
      })}
    </div>
  );
}
