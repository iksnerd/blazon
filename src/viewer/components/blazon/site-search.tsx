import { useEffect, useRef, useState } from 'react';
import { FileTextIcon, HashIcon, SearchIcon } from 'lucide-react';
import type { BlazonData } from '../../../types/index.js';
import { search } from '@/lib/brand';
import { useViewerOptions } from '@/lib/viewer-options';
import { tokenHash } from '@/components/blazon/token-table';
import { Combobox, ComboboxCollection, ComboboxContent, ComboboxEmpty, ComboboxGroup, ComboboxInput, ComboboxItem, ComboboxLabel, ComboboxList } from '@/components/ui/combobox';
import { InputGroupAddon } from '@/components/ui/input-group';

const SUGGESTIONS_PER_GROUP = 5;

interface Suggestion {
  /** What the item reads, and what the input would hold for it */
  label: string;
  /** The hash that opens it; the "see all" item has none, it opens the results page */
  hash?: string;
  /** A page, a token, or the item that shows every result */
  kind: 'page' | 'token' | 'all';
  /** The token's type, shown beside its path */
  detail?: string;
  /** A color token's paint, drawn as a swatch */
  paint?: string;
}

interface SuggestionGroup {
  value: string;
  items: Suggestion[];
}

function suggestionGroups(data: BlazonData, query: string): SuggestionGroup[] {
  if (!query.trim()) return [];
  const found = search(data, query);
  const groups: SuggestionGroup[] = [
    { value: 'Pages', items: found.docs.slice(0, SUGGESTIONS_PER_GROUP).map((doc): Suggestion => ({ label: doc.title, hash: `#doc/${doc.slug}`, kind: 'page' })) },
    {
      value: 'Tokens',
      items: found.tokens.slice(0, SUGGESTIONS_PER_GROUP).map((token): Suggestion => ({
        label: token.path,
        hash: tokenHash(token),
        kind: 'token',
        detail: token.type ?? 'none',
        ...(token.type === 'color' || token.type === 'gradient' ? { paint: String(token.value) } : {}),
      })),
    },
  ].filter((group) => group.items.length > 0);
  if (groups.length === 0) return groups;
  return [...groups, { value: 'All', items: [{ label: `See all results for "${query.trim()}"`, kind: 'all' }] }];
}

function SuggestionLead({ suggestion }: { suggestion: Suggestion }) {
  if (suggestion.kind === 'page') return <FileTextIcon data-suggestion-page="" aria-hidden="true" />;
  if (suggestion.kind === 'all') return <SearchIcon aria-hidden="true" />;
  if (suggestion.paint) return <span data-suggestion-swatch="" aria-hidden="true" className="blazon-chip shrink-0" style={{ background: suggestion.paint }} />;
  return <HashIcon aria-hidden="true" />;
}

/**
 * The top bar's search. The popup offers the best few matches to jump to, so the combobox filters nothing itself. Typing
 * only fills the popup: the results page opens on Enter with no suggestion picked, or on the last item, and `onQueryChange`
 * is the app's query only then. With `viewer.searchNavigate` set to `live` the app's query follows every keystroke instead.
 */
export function SiteSearch({ data, query, onQueryChange }: { data: BlazonData; query: string; onQueryChange: (query: string) => void }) {
  const { searchNavigate, searchPlaceholder } = useViewerOptions();
  const [text, setText] = useState(query);
  // Escape, a click away and opening the results close the popup; typing opens it again
  const [isDismissed, setIsDismissed] = useState(false);
  // The suggestion the arrow keys are on: Enter opens it, and with none the results page opens
  const highlighted = useRef<Suggestion | undefined>(undefined);
  const groups = suggestionGroups(data, text);

  // A new page ends the search: its text goes with it. An event for the address the page opened at (a browser reports one
  // late when the hash was set just before mount) is not a new page.
  useEffect(() => {
    let shown = window.location.hash;
    const clear = () => {
      if (window.location.hash === shown) return;
      shown = window.location.hash;
      setText('');
    };
    window.addEventListener('hashchange', clear);
    return () => window.removeEventListener('hashchange', clear);
  }, []);

  const showResults = () => {
    setIsDismissed(true);
    onQueryChange(text);
  };

  return (
    <Combobox
      items={groups}
      filter={null}
      value={null}
      inputValue={text}
      open={text.trim() !== '' && !isDismissed}
      onOpenChange={(next) => setIsDismissed(!next)}
      onItemHighlighted={(suggestion: Suggestion | undefined) => {
        highlighted.current = suggestion;
      }}
      onInputValueChange={(next, details) => {
        // Only typing is new text: choosing a suggestion or closing the popup also rewrites the input, which would end the search
        if (details.reason !== 'input-change') return;
        setIsDismissed(false);
        setText(next);
        if (searchNavigate === 'live') onQueryChange(next);
      }}
      onValueChange={(suggestion: Suggestion | null) => {
        if (!suggestion) return;
        if (suggestion.kind === 'all') {
          showResults();
          return;
        }
        window.location.hash = suggestion.hash!;
        setText('');
        onQueryChange('');
      }}
      itemToStringLabel={(suggestion: Suggestion) => suggestion.label}
    >
      <ComboboxInput
        showTrigger={false}
        placeholder={searchPlaceholder}
        aria-label="Search"
        className="h-11 w-[clamp(140px,28vw,320px)] md:h-8 *:data-[slot=input-group-control]:h-full"
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !highlighted.current && text.trim()) showResults();
        }}
      >
        <InputGroupAddon>
          <SearchIcon aria-hidden="true" />
        </InputGroupAddon>
      </ComboboxInput>
      <ComboboxContent>
        <ComboboxEmpty>No matches</ComboboxEmpty>
        {/* Room for five pages, five tokens and the see-all item without a scroll, so the last item is never cut off */}
        <ComboboxList className="max-h-[min(28rem,calc(var(--available-height)-2.25rem))]">
          {(group: SuggestionGroup) => (
            <ComboboxGroup key={group.value} items={group.items}>
              {group.value !== 'All' && <ComboboxLabel>{group.value}</ComboboxLabel>}
              <ComboboxCollection>
                {(suggestion: Suggestion) => (
                  <ComboboxItem key={suggestion.hash ?? suggestion.kind} value={suggestion}>
                    <SuggestionLead suggestion={suggestion} />
                    <span className="min-w-0 flex-1 truncate">{suggestion.label}</span>
                    {suggestion.detail && <span className="text-xs text-muted-foreground">{suggestion.detail}</span>}
                  </ComboboxItem>
                )}
              </ComboboxCollection>
            </ComboboxGroup>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
