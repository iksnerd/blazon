import { useState } from 'react';
import { FileTextIcon, SearchIcon } from 'lucide-react';
import { EmptyState } from '@/components/blazon/empty-state';
import type { BlazonData } from '../../types/index.js';
import { search } from '@/lib/brand';
import { usePrintBook } from '@/lib/print-book';
import { GUTTER, PageFooter, PageHeader } from '@/components/blazon/page';
import { TokenList } from '@/components/blazon/token-table';
import { Badge } from '@/components/ui/badge';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import { Item, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from '@/components/ui/item';
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

const ALL = 'all';

/** A filter dropdown: every value the tokens have, and "all" first. */
function FilterSelect({ label, allLabel, values, value, onChange }: { label: string; allLabel: string; values: string[]; value: string; onChange: (next: string) => void }) {
  const items = [{ value: ALL, label: allLabel }, ...values.map((v) => ({ value: v, label: v }))];
  return (
    <Select items={items} value={value} onValueChange={(next) => onChange(next ?? ALL)}>
      <SelectTrigger size="sm" aria-label={label} className="min-w-32 pointer-coarse:h-11!">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}

export function TokensPage({ data }: { data: BlazonData }) {
  const isPrintBook = usePrintBook();
  const all = data.tokens.items;
  const [text, setText] = useState('');
  const [type, setType] = useState(ALL);
  const [group, setGroup] = useState(ALL);
  const types = [...new Set(all.map((t) => t.type ?? 'none'))].sort();
  const groups = [...new Set(all.map((t) => t.group))];
  const needle = text.trim().toLowerCase();
  const tokens = all.filter(
    (t) =>
      (type === ALL || (t.type ?? 'none') === type) &&
      (group === ALL || t.group === group) &&
      (!needle || t.path.toLowerCase().includes(needle) || String(t.value).toLowerCase().includes(needle)),
  );

  return (
    <>
      <PageHeader label="Tokens" title="All tokens" intro={`${all.length} tokens. Copy a variable with the button on its row.`} />
      {!isPrintBook && (
        <div className={`${GUTTER} flex flex-wrap items-center gap-2 py-6`}>
          <InputGroup className="w-full sm:w-72 pointer-coarse:h-11">
            <InputGroupAddon>
              <SearchIcon aria-hidden="true" />
            </InputGroupAddon>
            <InputGroupInput aria-label="Filter tokens" placeholder="Filter by path or value" value={text} onChange={(event) => setText(event.target.value)} />
          </InputGroup>
          <FilterSelect label="Type" allLabel="All types" values={types} value={type} onChange={setType} />
          <FilterSelect label="Group" allLabel="All groups" values={groups} value={group} onChange={setGroup} />
          <Badge variant="secondary" className="sm:ml-auto">
            {tokens.length} of {all.length}
          </Badge>
        </div>
      )}
      {tokens.length > 0 ? (
        <TokenList tokens={tokens} resetKey={`${needle}\n${type}\n${group}`} />
      ) : (
        <div className={GUTTER}>
          <EmptyState title="No tokens match these filters." description="Change the text, or clear a type or a group, to see tokens again." />
        </div>
      )}
      <PageFooter data={data} title={data.title} trail="Tokens / All tokens" />
    </>
  );
}

export function SearchPage({ data, query }: { data: BlazonData; query: string }) {
  const { tokens, docs } = search(data, query);
  const title = `Results for "${query}"`;
  return (
    <>
      <PageHeader
        label="Search"
        title={title}
        intro={`${docs.length} ${docs.length === 1 ? 'page' : 'pages'} and ${tokens.length} ${tokens.length === 1 ? 'token' : 'tokens'} match.`}
      />
      {docs.length === 0 && tokens.length === 0 ? (
        <div className={GUTTER}>
          <EmptyState title="Nothing matches." description="Try a shorter word, or part of a token path." />
        </div>
      ) : (
        <Tabs defaultValue={docs.length > 0 ? 'pages' : 'tokens'} className="gap-4 pt-6">
          <TabsList variant="line" className={GUTTER}>
            <TabsTrigger value="pages">
              Pages
              <Badge variant="secondary">{docs.length}</Badge>
            </TabsTrigger>
            <TabsTrigger value="tokens">
              Tokens
              <Badge variant="secondary">{tokens.length}</Badge>
            </TabsTrigger>
          </TabsList>
          <TabsContent value="pages" className={GUTTER}>
            {docs.length > 0 ? (
              <ItemGroup className="gap-1">
                {docs.map((doc) => (
                  <Item key={doc.slug} variant="outline" size="sm" render={<a href={`#doc/${doc.slug}`} />}>
                    <ItemMedia variant="icon">
                      <FileTextIcon aria-hidden="true" />
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle>{doc.title}</ItemTitle>
                      {doc.meta.description && <ItemDescription>{doc.meta.description}</ItemDescription>}
                    </ItemContent>
                  </Item>
                ))}
              </ItemGroup>
            ) : (
              <EmptyState title="No pages match." description="The tokens tab has the matches." />
            )}
          </TabsContent>
          <TabsContent value="tokens">
            {tokens.length > 0 ? <TokenList tokens={tokens} resetKey={query} /> : <EmptyState title="No tokens match." description="The pages tab has the matches." />}
          </TabsContent>
        </Tabs>
      )}
      <PageFooter data={data} title={data.title} trail={`Search / ${title}`} />
    </>
  );
}
