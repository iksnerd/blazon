import type { BlazonData } from '../../../types/index.js';
import { contextFor, type SelectedContexts } from '@/lib/theme/contexts';
import { humanize } from '@/lib/tokens/format';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';

/** A modifier with more contexts than this (a locale, say) is a select: a row of tabs would not fit the bar. */
const MAX_TABS = 4;

/** One control per resolver modifier (blazon.resolver.json): tabs for 2 to 4 contexts, a select for more, e.g. Locale: en (default), ja, de, fr, es. The resolver's description is the tooltip. */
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
  const modifiers = (data.tokens.modifiers ?? []).filter((m) => m.name !== exclude);
  if (modifiers.length === 0) return null;
  return (
    <div className={cn('flex items-center gap-3', className)}>
      {modifiers.map((m) => {
        const label = (context: string) => (context === m.default ? `${humanize(context)} (default)` : humanize(context));
        const current = contextFor(data, m.name, selected);
        return (
          <div key={m.name} title={m.description} className="flex items-center gap-2 text-[length:var(--blazon-caption-size,0.8125rem)] whitespace-nowrap text-muted-foreground">
            {m.contexts.length <= MAX_TABS ? (
              <>
                <span aria-hidden="true">{humanize(m.name)}</span>
                <Tabs value={current} onValueChange={(context) => onSelect(m.name, String(context))}>
                  <TabsList variant="line" aria-label={humanize(m.name)}>
                    {m.contexts.map((c) => (
                      <TabsTrigger key={c} value={c} className="px-2.5 data-active:font-semibold">
                        {label(c)}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                </Tabs>
              </>
            ) : (
              <label className="flex items-center gap-2">
                {humanize(m.name)}
                <NativeSelect size="sm" aria-label={humanize(m.name)} value={current} onChange={(e) => onSelect(m.name, e.target.value)}>
                  {m.contexts.map((c) => (
                    <NativeSelectOption key={c} value={c}>
                      {c === m.default ? `${c} (default)` : c}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </label>
            )}
          </div>
        );
      })}
    </div>
  );
}
