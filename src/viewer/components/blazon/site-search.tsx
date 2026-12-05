import { useState } from 'react';
import { SearchIcon } from 'lucide-react';
import type { BlazonData } from '../../../types/index.js';
import { search, TOKEN_PAGES } from '@/lib/brand';
import { Combobox, ComboboxCollection, ComboboxContent, ComboboxEmpty, ComboboxGroup, ComboboxInput, ComboboxItem, ComboboxLabel, ComboboxList } from '@/components/ui/combobox';
import { InputGroupAddon } from '@/components/ui/input-group';

const SUGGESTIONS_PER_GROUP = 5;

interface Suggestion {
  label: string;
  /** The hash that opens it. */
  hash: string;
}

interface SuggestionGroup {
  value: string;
  items: Suggestion[];
}

/** The page that holds a token; a type no page draws falls back to the list of every token. */
function tokenHash(item: BlazonData['tokens']['items'][number]): string {
  const page = TOKEN_PAGES.find((p) => p.has(item));
  return `${page?.hash ?? '#tokens/all'}?token=${item.path}`;
}

function suggestionGroups(data: BlazonData, query: string): SuggestionGroup[] {
  if (!query.trim()) return [];
  const found = search(data, query);
  const groups: SuggestionGroup[] = [
    { value: 'Pages', items: found.docs.slice(0, SUGGESTIONS_PER_GROUP).map((doc) => ({ label: doc.title, hash: `#doc/${doc.slug}` })) },
    { value: 'Tokens', items: found.tokens.slice(0, SUGGESTIONS_PER_GROUP).map((token) => ({ label: token.path, hash: tokenHash(token) })) },
  ];
  return groups.filter((group) => group.items.length > 0);
}

/**
 * The top bar's search. The typed text stays the viewer's query, which opens the full results page; the popup offers the
 * best few matches to jump to, so the combobox filters nothing itself.
 */
export function SiteSearch({ data, query, onQueryChange }: { data: BlazonData; query: string; onQueryChange: (query: string) => void }) {
  // Escape and a click away close the popup; typing opens it again
  const [isDismissed, setIsDismissed] = useState(false);
  const groups = suggestionGroups(data, query);

  return (
    <Combobox
      items={groups}
      filter={null}
      value={null}
      inputValue={query}
      open={query.trim() !== '' && !isDismissed}
      onOpenChange={(next) => setIsDismissed(!next)}
      onInputValueChange={(text, details) => {
        // Only typing is a new query: choosing a suggestion or closing the popup also rewrites the input, which would end the search
        if (details.reason !== 'input-change') return;
        setIsDismissed(false);
        onQueryChange(text);
      }}
      onValueChange={(suggestion: Suggestion | null) => {
        if (!suggestion) return;
        window.location.hash = suggestion.hash;
        onQueryChange('');
      }}
      itemToStringLabel={(suggestion: Suggestion) => suggestion.label}
    >
      <ComboboxInput
        showTrigger={false}
        placeholder="Search tokens and pages"
        aria-label="Search"
        className="h-11 w-[clamp(140px,28vw,320px)] md:h-8 *:data-[slot=input-group-control]:h-full"
      >
        <InputGroupAddon>
          <SearchIcon aria-hidden="true" />
        </InputGroupAddon>
      </ComboboxInput>
      <ComboboxContent>
        <ComboboxEmpty>No matches</ComboboxEmpty>
        <ComboboxList>
          {(group: SuggestionGroup) => (
            <ComboboxGroup key={group.value} items={group.items}>
              <ComboboxLabel>{group.value}</ComboboxLabel>
              <ComboboxCollection>
                {(suggestion: Suggestion) => (
                  <ComboboxItem key={suggestion.hash} value={suggestion}>
                    {suggestion.label}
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
