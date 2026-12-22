import { Tabs } from '@base-ui/react/tabs';
import { CheckIcon, ChevronsUpDownIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '@/lib/theme/motion';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

interface Entry {
  id: string;
  label: string;
}

/** Below this many sections a page is short enough to scroll. */
const MIN_SECTIONS = 4;

/**
 * The sections a page rendered, one entry per DOM id. Two sections can share an id (a page that draws the same heading
 * twice): the entries are the keys of the tabs and the targets of the jumps, so the first one keeps the id and the rest are
 * left out, and a section with no id has nothing to jump to.
 */
export function readEntries(page: ParentNode | null | undefined): Entry[] {
  const sections = [...(page?.querySelectorAll<HTMLElement>('section[data-section]') ?? [])];
  const counts = new Map<string, number>();
  for (const s of sections) counts.set(s.dataset.section!, (counts.get(s.dataset.section!) ?? 0) + 1);
  const seen = new Set<string>();
  const entries: Entry[] = [];
  for (const s of sections) {
    if (!s.id || seen.has(s.id)) continue;
    seen.add(s.id);
    entries.push({
      id: s.id,
      label: counts.get(s.dataset.section!)! > 1 && s.dataset.path ? `${s.dataset.section} · ${s.dataset.path}` : s.dataset.section!,
    });
  }
  return entries;
}

export function sameEntries(a: Entry[], b: Entry[]): boolean {
  return a.length === b.length && a.every((entry, i) => entry.id === b[i]!.id && entry.label === b[i]!.label);
}

/**
 * The section being read: the last whose top has reached its own scroll margin, which is where a jump to it puts it (the
 * margin clears the bars at the top, so it is the same wherever the index sits), or the last when the page ends.
 */
function current(entries: Entry[]): string | undefined {
  const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
  if (atEnd) return entries.at(-1)?.id;
  let found = entries[0]?.id;
  for (const entry of entries) {
    const el = document.getElementById(entry.id);
    if (!el) continue;
    const margin = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
    if (el.getBoundingClientRect().top - margin <= 8) found = entry.id;
  }
  return found;
}

/** Scrolls to a section the way a jump to it does: smoothly, unless the reader asked for less motion. */
function jumpTo(id: string) {
  document.getElementById(id)?.scrollIntoView?.({ block: 'start', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
}

/**
 * "On this page": a jump link per section of the page it sits on, read from the sections the page
 * rendered, so every page gets one without listing its sections twice. Two sections with the same
 * heading are told apart by their path. It marks the section being read. Below 1280px it is one row that sticks under
 * the top bar, naming that section and opening a menu of all of them; from 1280px it is a list in a column at the right,
 * beside the content (index.css makes the room). Both are rendered and the breakpoint picks one, so neither waits on a measurement.
 */
export function SectionIndex() {
  const ref = useRef<HTMLElement>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [active, setActive] = useState<string>();

  // Read after every render of this component, because the page's sections change without any prop of ours changing (new data,
  // another context), so a dependency list would miss them. What stops a loop is that the state is set only when the sections
  // differ from the ones held: an equal read sets nothing and renders nothing.
  const held = useRef<Entry[]>([]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the missing list is the point, as the comment above says
  useEffect(() => {
    const page = ref.current?.closest('main');
    // The print book hides this bar (pages/print/css.ts) and must never wait on it: its tabs measure and re-render, and a
    // page that does not stop changing is a page the browser cannot print
    if (page?.hasAttribute('data-print-book')) return;
    const next = readEntries(page);
    if (sameEntries(held.current, next)) return;
    held.current = next;
    setEntries(next);
  });

  useEffect(() => {
    if (entries.length < MIN_SECTIONS) return;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setActive(current(entries)));
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [entries]);

  // An id the page no longer lists marks nothing
  const marked = entries.some((entry) => entry.id === active) ? active : undefined;
  const markedLabel = entries.find((entry) => entry.id === (marked ?? entries[0]?.id))?.label;

  return (
    <nav
      ref={ref}
      data-section-index=""
      aria-label="On this page"
      hidden={entries.length < MIN_SECTIONS}
      // Below xl the row sticks under the top bar. From xl the nav is a point of no height that sticks there, and the list hangs from it at the right
      className="sticky top-14 z-[5] border-b bg-background/95 backdrop-blur xl:h-0 xl:border-b-0 xl:bg-transparent xl:backdrop-blur-none"
    >
      {entries.length >= MIN_SECTIONS && (
        <>
          <div className="xl:hidden">
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="ghost" className="h-10 w-full justify-between gap-3 rounded-none px-[clamp(24px,5vw,72px)]" />}>
                <span className="flex min-w-0 items-baseline gap-2">
                  <span className="shrink-0 text-muted-foreground">On this page</span>
                  <span className="truncate">{markedLabel}</span>
                </span>
                <ChevronsUpDownIcon aria-hidden data-icon="inline-end" />
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-[calc(100vw-1rem)]">
                {entries.map((entry) => (
                  <DropdownMenuItem key={entry.id} aria-current={entry.id === marked ? 'true' : undefined} onClick={() => jumpTo(entry.id)} className="min-h-11">
                    {entry.label}
                    {entry.id === marked && <CheckIcon aria-hidden className="ml-auto" />}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          {/* The page gutter (GUTTER in page.tsx, which imports this file). The primitives are used instead of ui/tabs.tsx: its
              wrappers hard-code the h-8 height and the bg-muted pill, which group-data variants cannot override cleanly.
              There is no panel: a tab jumps to its section, and the sections are the content. Arrowing moves focus only
              (activateOnFocus stays off) so it does not scroll the page. */}
          <Tabs.Root
            value={marked ?? null}
            orientation="vertical"
            className="hidden xl:absolute xl:top-10 xl:right-[clamp(24px,5vw,72px)] xl:block xl:max-h-[calc(100vh-8rem)] xl:w-56 xl:overflow-y-auto"
          >
            <p className="pb-3 pl-3 text-xs font-semibold tracking-[var(--blazon-label-tracking,0)] text-muted-foreground marks:uppercase">On this page</p>
            <Tabs.List className="relative flex flex-col">
              {/* The column's mark: one bar for the whole list, which motion-c.css slides to the marked tab, in place of a rule on each tab.
                  Base UI measures the tab's offsets and writes them as variables. */}
              <Tabs.Indicator data-section-indicator="" className="absolute top-0 left-0 h-(--active-tab-height) w-0.5 translate-y-(--active-tab-top) bg-primary" />
              {entries.map((entry) => (
                <Tabs.Tab
                  key={entry.id}
                  value={entry.id}
                  // onClick, not onValueChange: that does not fire for the tab already marked, which must still scroll back to its section
                  onClick={() => jumpTo(entry.id)}
                  className="border-l-2 border-transparent px-3 py-1.5 text-left text-[length:var(--blazon-caption-size,0.8125rem)] text-muted-foreground transition-colors hover:text-foreground data-active:font-semibold data-active:text-foreground"
                >
                  {entry.label}
                </Tabs.Tab>
              ))}
            </Tabs.List>
          </Tabs.Root>
        </>
      )}
    </nav>
  );
}
