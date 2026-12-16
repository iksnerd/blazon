import { Tabs } from '@base-ui/react/tabs';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

interface Entry {
  id: string;
  label: string;
}

/** Below this many sections a page is short enough to scroll. */
const MIN_SECTIONS = 4;

const XL_QUERY = '(min-width: 1280px)';

/** Whether the viewport is xl wide, where the index is a column instead of a bar. matchMedia is missing in jsdom. */
function useIsXl(): boolean {
  const [isXl, setIsXl] = useState(() => window.matchMedia?.(XL_QUERY).matches ?? false);
  useEffect(() => {
    const query = window.matchMedia?.(XL_QUERY);
    if (!query) return;
    const onChange = () => setIsXl(query.matches);
    onChange();
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);
  return isXl;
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

/**
 * "On this page": a jump link per section of the page it sits on, read from the sections the page
 * rendered, so every page gets one without listing its sections twice. Two sections with the same
 * heading are told apart by their path. It marks the section being read. Below 1280px it is a bar that sticks under
 * the top bar; from 1280px it is a list in a column at the right, beside the content (index.css makes the room).
 */
export function SectionIndex() {
  const ref = useRef<HTMLElement>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [active, setActive] = useState<string>();
  const isXl = useIsXl();

  // No dependency list: the page's sections change whenever it re-renders (new data, another context)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the missing list is the point, as the comment above says
  useEffect(() => {
    const page = ref.current?.closest('main');
    // The print book hides this bar (pages/print/css.ts) and must never wait on it: its tabs measure and re-render, and a
    // page that does not stop changing is a page the browser cannot print
    if (page?.hasAttribute('data-print-book')) return;
    const sections = [...(page?.querySelectorAll<HTMLElement>('section[data-section]') ?? [])];
    const counts = new Map<string, number>();
    for (const s of sections) counts.set(s.dataset.section!, (counts.get(s.dataset.section!) ?? 0) + 1);
    const next = sections.map((s) => ({
      id: s.id,
      label: counts.get(s.dataset.section!)! > 1 && s.dataset.path ? `${s.dataset.section} · ${s.dataset.path}` : s.dataset.section!,
    }));
    setEntries((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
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

  // A fade at the right edge while more tabs lie beyond it, so a strip that is cut off reads as scrollable. It is an attribute set on
  // the element, not state, so a scroll re-renders nothing; the column from xl has no strip to fade, and the print book has no entries.
  useEffect(() => {
    const bar = ref.current?.firstElementChild;
    if (!(bar instanceof HTMLElement) || entries.length < MIN_SECTIONS) return;
    const update = () => bar.toggleAttribute('data-more', !isXl && bar.scrollLeft + bar.clientWidth < bar.scrollWidth - 1);
    update();
    bar.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      bar.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [entries, isXl]);

  // Keep the marked tab in view when the bar is wider than the screen
  useEffect(() => {
    const bar = ref.current?.firstElementChild;
    const link = bar?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
    if (bar instanceof HTMLElement && link && (link.offsetLeft < bar.scrollLeft || link.offsetLeft + link.offsetWidth > bar.scrollLeft + bar.clientWidth)) {
      bar.scrollTo?.({ left: link.offsetLeft - 24 });
    }
  }, [marked]);

  return (
    <nav
      ref={ref}
      data-section-index=""
      aria-label="On this page"
      hidden={entries.length < MIN_SECTIONS}
      // From xl the bar is a point of no height that sticks under the top bar, and the list hangs from it at the right
      className="sticky top-14 z-[5] border-b bg-background/95 backdrop-blur xl:h-0 xl:border-b-0 xl:bg-transparent xl:backdrop-blur-none"
    >
      {entries.length >= MIN_SECTIONS && (
        // The page gutter (GUTTER in page.tsx, which imports this file). The primitives are used instead of ui/tabs.tsx: its
        // wrappers hard-code the h-8 height and the bg-muted pill, which group-data variants cannot override cleanly.
        // There is no panel: a tab jumps to its section, and the sections are the content. Arrowing moves focus only
        // (activateOnFocus stays off) so it does not scroll the page.
        <Tabs.Root
          value={marked ?? null}
          orientation={isXl ? 'vertical' : 'horizontal'}
          className="overflow-x-auto px-[clamp(24px,5vw,72px)] py-2.5 [scrollbar-width:none] data-more:[mask-image:linear-gradient(to_right,#000_calc(100%-3rem),transparent)] xl:absolute xl:top-10 xl:right-[clamp(24px,5vw,72px)] xl:max-h-[calc(100vh-8rem)] xl:w-56 xl:overflow-y-auto xl:px-0 xl:py-0"
        >
          <p className="hidden pb-3 pl-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase xl:block">On this page</p>
          <Tabs.List className="relative flex gap-1.5 xl:flex-col xl:gap-0">
            {/* The column's mark: one bar for the whole list, which motion-c.css slides to the marked tab, in place of a rule on each tab.
                Base UI measures the tab's offsets and writes them as variables. The bar is the column's: the horizontal bar marks its tab with a fill. */}
            <Tabs.Indicator data-section-indicator="" className="absolute top-0 left-0 hidden h-(--active-tab-height) w-0.5 translate-y-(--active-tab-top) bg-primary xl:block" />
            {entries.map((entry) => (
              <Tabs.Tab
                key={entry.id}
                value={entry.id}
                // onClick, not onValueChange: that does not fire for the tab already marked, which must still scroll back to its section
                onClick={() =>
                  document
                    .getElementById(entry.id)
                    ?.scrollIntoView?.({ block: 'start', behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
                }
                className={cn(
                  'min-h-11 shrink-0 rounded-[var(--blazon-button-radius,2px)] border px-3 py-1 text-[13px] whitespace-nowrap transition-colors hover:bg-muted',
                  'xl:min-h-0 xl:rounded-none xl:border-0 xl:border-l-2 xl:border-transparent xl:py-1.5 xl:text-left xl:whitespace-normal xl:text-muted-foreground xl:hover:bg-transparent xl:hover:text-foreground',
                  'data-active:border-primary data-active:bg-primary data-active:text-primary-foreground data-active:hover:bg-primary xl:data-active:bg-transparent xl:data-active:font-semibold xl:data-active:text-foreground',
                  // The brand's gradient over the flat accent, in the bar only: the column at xl marks its tab with a rule, not a fill
                  'data-active:bg-(image:--blazon-accent-gradient) xl:data-active:bg-none',
                )}
              >
                {entry.label}
              </Tabs.Tab>
            ))}
          </Tabs.List>
        </Tabs.Root>
      )}
    </nav>
  );
}
