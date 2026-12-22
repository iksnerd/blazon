import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { BlazonData, ViewerSidebar } from '../types/index.js';
import { DEFAULT_VIEWER_OPTIONS } from '../core/config/defaults.js';
import { useBlazonData } from '@/lib/blazon-data';
import { headingTarget } from '@/lib/doc-links';
import { applyTheme, useMode, type Mode } from '@/lib/theme/theme';
import { applyMotion } from '@/lib/theme/motion';
import { ViewerOptionsContext } from '@/lib/viewer-options';
import { consumeFirstLoad, isPrintRoute, routeTransitionIsSkipped, runViewTransition, trackInput } from '@/lib/theme/view-transition';
import { scopeData } from '@/lib/scope';
import { assetCategories, categoryKind, defaultHash, docGroup, TOKEN_PAGES } from '@/lib/brand';
import { notify } from '@/lib/copy';
import { useFavicons, type Favicons } from '@/lib/favicons';
import { contextFor, effectiveData, modeModifier, useSelectedContexts, withMode } from '@/lib/theme/contexts';
import { MoonIcon, SearchIcon, SunIcon } from 'lucide-react';
import { AppSidebar, Brand } from '@/components/app-sidebar';
import { ConnectAgent } from '@/components/blazon/connect-agent';
import { SiteLinks } from '@/components/blazon/site-links';
import { ContextSwitcher } from '@/components/blazon/context-switcher';
import { LogoStage } from '@/components/blazon/logo-stage';
import { PageBoundary } from '@/components/blazon/page-boundary';
import { SiteSearch } from '@/components/blazon/site-search';
import { Button } from '@/components/ui/button';
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@/components/ui/breadcrumb';
import { SidebarInset, SidebarProvider, SidebarTrigger, useSidebar } from '@/components/ui/sidebar';
import { Toaster } from '@/components/ui/toast';
import { Toggle } from '@/components/ui/toggle';
import { cn } from '@/lib/utils';
import { Separator } from '@/components/ui/separator';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { DocPage } from '@/pages/doc';
import { OverviewPage } from '@/pages/overview';
import { SearchPage } from '@/pages/tokens';
import { TOKEN_VIEWS } from '@/pages/token-views';
import { ReviewPage } from '@/pages/review';
import { AssetsPage } from '@/pages/assets';
import { FaviconsPage } from '@/pages/favicons';
import { NotFoundPage } from '@/pages/not-found';
import { PrintBook } from '@/pages/print';
import { parsePrintHash } from '@/pages/print/selection';

/** The address is the router. A change of page is a view transition (see view-transition.ts), unless it touches the print route. */
function useHash(): string {
  const [hash, setHash] = useState(() => window.location.hash);
  const shown = useRef(hash);
  useEffect(() => {
    const onChange = () => {
      const next = window.location.hash;
      // Nothing changes for the same address, so there is nothing to transition
      const skip = next === shown.current || routeTransitionIsSkipped(shown.current, next);
      shown.current = next;
      runViewTransition(() => setHash(next), { kind: 'route', skip });
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return hash;
}

/**
 * `data` is the brand book as compiled (docs, review, assets); `view` is it as the chosen resolver
 * contexts resolve it, which every token page renders from.
 */
function Page({
  data,
  full,
  view,
  hash,
  query,
  mode,
  favicons,
}: {
  data: BlazonData;
  /** Every page and asset whatever the context, which the Review page reports on */
  full: BlazonData;
  view: BlazonData;
  hash: string;
  query: string;
  mode: Mode;
  favicons: Favicons | null | undefined;
}) {
  if (query) return <SearchPage data={view} query={query} />;
  if (hash === '#overview' && (view.viewer?.overview ?? true)) return <OverviewPage data={view} mode={mode} />;
  if (hash.startsWith('#doc/')) {
    const doc = data.docs.find((d) => d.slug === hash.slice('#doc/'.length));
    // In the chosen contexts, as the token pages: a dark theme's colors on the Color page too
    if (doc) return <DocPage data={view} doc={doc} mode={mode} />;
  }
  const View = TOKEN_VIEWS[hash];
  if (View) return <View data={view} />;
  if (hash === '#review') return <ReviewPage data={full} />;
  // The plugin's copy is asked for at load: a reload at #favicons shows nothing until it is known, not "not found"
  if (hash === '#favicons' && favicons !== null) return favicons ? <FaviconsPage data={data} favicons={favicons} /> : null;
  if (hash.startsWith('#assets/')) {
    const found = assetCategories(data).find((c) => `#assets/${c.category}` === hash);
    if (found)
      return (
        <AssetsPage
          data={data}
          assets={found.assets}
          title={found.label}
          description={found.description}
          rules={found.rules}
          kind={categoryKind(found)}
          stage={found.category === 'logos' && <LogoStage data={view} />}
        />
      );
  }
  return <NotFoundPage data={data} />;
}

/** Where the reader is, as the breadcrumb shows it: the index section, then the page. */
function location(data: BlazonData, hash: string, query: string, favicons: Favicons | null | undefined): { section: string; page: string } {
  if (query) return { section: 'Search', page: query };
  if (hash.startsWith('#doc/')) {
    const doc = data.docs.find((d) => d.slug === hash.slice('#doc/'.length));
    if (doc) return { section: docGroup(doc), page: doc.title };
  }
  if (hash === '#overview') return { section: data.title, page: 'Overview' };
  if (hash === '#tokens/all') return { section: 'Tokens', page: 'All tokens' };
  const tokenPage = TOKEN_PAGES.find((p) => p.hash === hash);
  if (tokenPage) return { section: 'Tokens', page: tokenPage.label };
  if (hash === '#review') return { section: 'Quality', page: 'Review' };
  if (hash === '#favicons' && favicons !== null) return { section: 'Assets', page: 'Favicons' };
  const assets = assetCategories(data).find((c) => `#assets/${c.category}` === hash);
  if (assets) return { section: 'Assets', page: assets.label };
  return { section: data.title, page: 'Not found' };
}

/** Where the reader's choice to close the sidebar on a wide screen is kept, so the next visit opens as they left it. */
const SIDEBAR_KEY = 'blazon:sidebar-open';

/** The reader's saved choice wins; without one, the brand's `viewer.sidebar` says how a first visit starts. */
function readSidebarOpen(sidebar: ViewerSidebar): boolean {
  const firstVisit = sidebar !== 'rail';
  try {
    const saved = localStorage.getItem(SIDEBAR_KEY);
    return saved === null ? firstVisit : saved !== 'false';
  } catch {
    return firstVisit;
  }
}

function writeSidebarOpen(open: boolean): void {
  try {
    localStorage.setItem(SIDEBAR_KEY, String(open));
  } catch {
    // Storage blocked: the sidebar still opens and closes, for this visit
  }
}

/**
 * The top bar's left end: the toggle, as in shadcn's sidebar blocks (it closes the sidebar on a wide screen and opens the drawer
 * on a narrow one; absent on a wide screen when `viewer.sidebar` is false), then the logo. The logo's column is as wide as the sidebar under it while the sidebar is open.
 */
function HeaderStart({ isFixed, children }: { isFixed: boolean; children: ReactNode }) {
  const { open } = useSidebar();
  return (
    <div className={cn('flex min-w-0 items-center gap-1', open && 'lg:w-[calc(var(--sidebar-width)-1rem)]')}>
      {/* A sidebar that is fixed open on a wide screen has nothing to toggle there; below 1024 px it is still the drawer's button */}
      <SidebarTrigger className={cn('-ml-1 size-11 md:size-8', isFixed && 'lg:hidden')} />
      {children}
    </div>
  );
}

/**
 * The search field at md and up; under md an icon button opens it as a full-width row under the top bar, where the field has room
 * to show its placeholder. One field, so the page has one "Search" control either way.
 */
function HeaderSearch({ data, query, onQueryChange }: { data: BlazonData; query: string; onQueryChange: (query: string) => void }) {
  const [isOpen, setIsOpen] = useState(false);
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (isOpen) row.current?.querySelector('input')?.focus();
  }, [isOpen]);
  return (
    <>
      <Button variant="ghost" size="icon" aria-label="Open search" aria-expanded={isOpen} className="size-11 md:hidden" onClick={() => setIsOpen((wasOpen) => !wasOpen)}>
        <SearchIcon />
      </Button>
      <div
        ref={row}
        onKeyDown={(event) => {
          if (event.key === 'Escape') setIsOpen(false);
        }}
        className={cn(
          'min-w-0 max-md:[&_[data-slot=input-group]]:w-full',
          isOpen ? 'max-md:absolute max-md:inset-x-0 max-md:top-full max-md:border-b max-md:bg-background max-md:p-2' : 'max-md:hidden',
        )}
      >
        <SiteSearch data={data} query={query} onQueryChange={onQueryChange} />
      </div>
    </>
  );
}

export function App() {
  const data = useBlazonData();
  const rawHash = useHash();
  const [mode, setMode] = useMode();
  // The search belongs to the page it was typed on: a new hash ends it before anything is committed with the old query
  const [typed, setTyped] = useState({ text: '', hash: rawHash });
  if (typed.hash !== rawHash) setTyped({ text: '', hash: rawHash });
  const query = typed.text;
  const setQuery = (text: string) => setTyped({ text, hash: rawHash });
  const [contexts, selectStoredContext] = useSelectedContexts(data);
  const selectContext = useCallback(
    (modifier: string, context: string) => runViewTransition(() => selectStoredContext(modifier, context), { kind: 'fade' }),
    [selectStoredContext],
  );
  const modeToggle = useRef<HTMLButtonElement>(null);
  const [isIntro] = useState(consumeFirstLoad);
  const options = useMemo(() => ({ ...DEFAULT_VIEWER_OPTIONS, ...data.viewer }), [data.viewer]);
  const isSidebarFixed = options.sidebar === false;
  const [sidebarOpen, setSidebarOpen] = useState(() => readSidebarOpen(options.sidebar));
  // A fixed sidebar is controlled as open, so the toggle, the rail's edge and Cmd/Ctrl+B change nothing on a wide screen
  const chooseSidebarOpen = useCallback(
    (open: boolean) => {
      if (isSidebarFixed) return;
      setSidebarOpen(open);
      writeSidebarOpen(open);
    },
    [isSidebarFixed],
  );
  useEffect(() => trackInput(window), []);
  // The `marks:` variant and the section ticks read it (showcase.css)
  useLayoutEffect(() => {
    document.documentElement.toggleAttribute('data-technical-marks', options.technicalMarks);
  }, [options.technicalMarks]);
  // Before the first paint, so an entrance a brand turned off never starts. The print book never moves, whatever the brand chose
  const isPrint = isPrintRoute(rawHash);
  useLayoutEffect(() => applyMotion(isPrint ? 'full' : options.motion), [isPrint, options.motion]);
  // The mouse's click reveals the new mode from the button; a key press changes it at once (runViewTransition)
  const chooseMode = (chosen: Mode) => {
    const box = modeToggle.current?.getBoundingClientRect();
    runViewTransition(() => setMode(chosen), { kind: 'reveal', origin: box && { x: box.left + box.width / 2, y: box.top + box.height / 2 } });
  };
  const favicons = useFavicons();
  // The mode switch also picks the brand's light or dark tokens, when the resolver has them
  const resolved = useMemo(() => effectiveData(data, withMode(data, contexts, mode)), [data, contexts, mode]);
  // Pages and assets scoped to another context are not in the book on screen: `book` as compiled, `view` as resolved, both without them
  const book = useMemo(() => scopeData(data, withMode(data, contexts, mode)), [data, contexts, mode]);
  const view = useMemo(() => scopeData(resolved, withMode(data, contexts, mode)), [data, resolved, contexts, mode]);
  const main = useRef<HTMLElement>(null);
  const firstData = useRef(data);
  // "#tokens/colors?token=color.primary.indigo": the page, then the token to open it at
  const [route, search] = rawHash.split('?');
  const hash = route || (options.overview ? '#overview' : defaultHash(book));
  const focusToken = new URLSearchParams(search ?? '').get('token');

  // The theme as the chosen contexts resolve it, so a locale's typeface dresses the whole book
  useEffect(() => applyTheme(view), [view]);
  // Dark mode paints from the brand's own dark theme when the mode switch drives one (index.css)
  useEffect(() => {
    document.documentElement.toggleAttribute('data-mode-themed', modeModifier(data) !== undefined);
  }, [data]);
  useEffect(() => {
    if (data !== firstData.current) notify('Updated');
  }, [data]);
  // A link to a heading on the page scrolls to it: the address is the router, so letting it change would leave the page
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.('a[href^="#"]');
      const target = headingTarget(link?.getAttribute('href') ?? null);
      if (!target) return;
      event.preventDefault();
      target.scrollIntoView?.({ block: 'start' });
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);
  // A new page starts at the top
  useEffect(() => {
    window.scrollTo?.(0, 0);
  }, [rawHash]);

  // A link from a doc opens its token page at the token, and flashes it once
  useEffect(() => {
    if (!focusToken) return;
    const matches = [...document.querySelectorAll<HTMLElement>(`[data-token="${CSS.escape(focusToken)}"]`)];
    const target = matches.find((el) => el.getClientRects().length > 0) ?? matches[0];
    if (!target) return;
    target.scrollIntoView?.({ block: 'center' });
    target.classList.remove('blazon-flash');
    void target.offsetWidth;
    target.classList.add('blazon-flash');
    // Reduced motion zeroes durations except on an opted-in element, so the gentle fade of the flash needs the opt-in for its length
    if (!target.hasAttribute('data-motion-ok')) {
      target.setAttribute('data-motion-ok', '');
      window.setTimeout(() => target.removeAttribute('data-motion-ok'), 1200);
    }
  }, [focusToken, hash]);

  // The print book has no sidebar: a headless browser prints it as the brand book's PDF
  if (isPrintRoute(hash)) {
    // The print book is the whole brand on paper: it holds what every context has
    return <PrintBook data={data} view={resolved} mode={mode} {...parsePrintHash(rawHash)} favicons={favicons} />;
  }

  const needle = query.trim().toLowerCase();
  const here = location(book, hash, needle, favicons);

  return (
    <Toaster>
      <ViewerOptionsContext.Provider value={options}>
        <TooltipProvider>
          <SidebarProvider open={isSidebarFixed || sidebarOpen} onOpenChange={chooseSidebarOpen} className="flex-col">
            {/* The first stop for a keyboard: it moves focus past the top bar and the sidebar into the page. A plain button-like link, since "#main" would change the route (the address is the router) */}
            <a
              href="#"
              onClick={(event) => {
                event.preventDefault();
                main.current?.focus();
              }}
              className="sr-only z-50 rounded-md bg-background px-3 py-2 text-sm font-medium shadow-md ring-2 ring-ring focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
            >
              Skip to content
            </a>
            {/* The top bar spans the window, as on most documentation sites: the logo over the sidebar, then where the reader is */}
            <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center gap-1 border-b bg-background/95 px-2 backdrop-blur sm:gap-2 sm:px-4">
              <HeaderStart isFixed={isSidebarFixed}>
                <Brand data={view} mode={mode} />
              </HeaderStart>
              {options.breadcrumb ? (
                <Breadcrumb className="hidden min-w-0 flex-1 overflow-hidden md:flex">
                  <BreadcrumbList className="min-w-0 flex-nowrap gap-2 text-xs">
                    {/* Under 1280 px the section name goes, so the page name keeps its room beside the search box and the context switcher (at 1024 px the section wrapped to two lines and cut the page name to three letters) */}
                    <BreadcrumbItem className="hidden tracking-[var(--blazon-label-tracking,0)] whitespace-nowrap text-muted-foreground marks:font-mono marks:uppercase xl:inline-flex">
                      {here.section}
                    </BreadcrumbItem>
                    <BreadcrumbSeparator className="hidden xl:block" />
                    <BreadcrumbItem className="min-w-0">
                      <BreadcrumbPage className="truncate font-heading text-sm font-semibold">{here.page}</BreadcrumbPage>
                    </BreadcrumbItem>
                  </BreadcrumbList>
                </Breadcrumb>
              ) : (
                <span className="flex-1" />
              )}
              {/* Search, the resolver's contexts and the viewer's mode, at the right as on most documentation sites */}
              <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
                <SiteLinks links={data.siteLinks} />
                <HeaderSearch data={view} query={query} onQueryChange={setQuery} />
                <ContextSwitcher data={data} selected={contexts} onSelect={selectContext} exclude={modeModifier(data)} className="hidden md:flex" />
                <ConnectAgent />
                {/* The viewer's own light and dark mode, apart from the resolver's contexts to its left: a rule between them says they are two things */}
                <Separator orientation="vertical" className="mx-1 hidden h-6 self-center md:block" />
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Toggle
                        ref={modeToggle}
                        aria-label="Viewer theme: dark mode"
                        pressed={mode === 'dark'}
                        onPressedChange={(pressed) => chooseMode(pressed ? 'dark' : 'light')}
                        className="size-11 md:size-8"
                      />
                    }
                  >
                    {/* Both icons stay in the button and swap by turning, so the change is a motion and not a cut (motion-a.css) */}
                    <span className="grid place-items-center *:col-start-1 *:row-start-1">
                      <SunIcon data-theme-icon data-shown={mode === 'dark'} data-motion-ok />
                      <MoonIcon data-theme-icon data-shown={mode !== 'dark'} data-motion-ok />
                    </span>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">Viewer theme: {mode === 'dark' ? 'dark' : 'light'}. Changes this page only, not the brand's tokens.</TooltipContent>
                </Tooltip>
              </div>
              {/* The brand's accent as a rule under the bar, fading out toward the right */}
              <span
                aria-hidden="true"
                data-accent-rule
                data-draw={isIntro || undefined}
                data-motion-ok={isIntro || undefined}
                className="pointer-events-none absolute inset-x-0 bottom-[-1px] h-0.5 bg-linear-to-r from-primary via-primary/40 to-transparent"
              />
            </header>
            <div className="flex flex-1">
              <AppSidebar
                data={book}
                view={view}
                hash={hash}
                mode={mode}
                favicons={favicons}
                contexts={contexts}
                onSelectContext={selectContext}
                className="lg:top-16 lg:h-[calc(100svh-4rem)]"
              />
              {/* :lang() rules and glyph shaping follow the chosen locale */}
              <SidebarInset ref={main} tabIndex={-1} lang={contextFor(data, 'locale', contexts)} className="min-w-0 outline-none">
                {/* The sidebar and the top bar stay up when one page throws; the next route draws afresh */}
                <PageBoundary resetKey={`${hash}|${needle}`}>
                  <Page data={book} full={data} view={view} hash={hash} query={needle} mode={mode} favicons={favicons} />
                </PageBoundary>
              </SidebarInset>
            </div>
          </SidebarProvider>
        </TooltipProvider>
      </ViewerOptionsContext.Provider>
    </Toaster>
  );
}
