import { Fragment, useState, type ComponentProps, type ReactNode } from 'react';
import {
  BlocksIcon,
  ChevronDownIcon,
  ChevronsDownUpIcon,
  ChevronsUpDownIcon,
  FileTextIcon,
  FolderOpenIcon,
  ImagesIcon,
  LayersIcon,
  LayoutGridIcon,
  LayoutTemplateIcon,
  MessageSquareTextIcon,
  PaletteIcon,
  ShieldCheckIcon,
  type LucideIcon,
} from 'lucide-react';
import type { BlazonData } from '../../types/index.js';
import { assetCategories, docGroups, LOGO_PLATES, pageLogo, TOKEN_PAGES } from '@/lib/brand';
import type { Favicons } from '@/lib/favicons';
import { cn } from '@/lib/utils';
import type { Mode } from '@/lib/theme/theme';
import { modeModifier, type SelectedContexts } from '@/lib/theme/contexts';
import { useViewerOptions } from '@/lib/viewer-options';
import { ContextSwitcher } from '@/components/blazon/context-switcher';
import { SiteLinksFooter } from '@/components/blazon/site-links';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from '@/components/ui/sidebar';

/** Where the reader's closed groups are kept, so the index opens as they left it. */
const CLOSED_KEY = 'blazon:nav-closed';

function readClosed(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(CLOSED_KEY) ?? '[]');
    return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

function writeClosed(closed: string[]): void {
  try {
    localStorage.setItem(CLOSED_KEY, JSON.stringify(closed));
  } catch {
    // Storage blocked (a private window, cleared site data): the groups still open and close, for this visit
  }
}

/**
 * The icon a group wears in the closed sidebar's rail. The built-in groups have their own; a group of docs is the brand's own title,
 * so it gets the icon of the nearest common word and a plain page icon when none fits. The index itself stays text.
 */
const GROUP_ICONS: [RegExp, LucideIcon][] = [
  [/token/i, PaletteIcon],
  [/asset|icon|logo|image/i, ImagesIcon],
  [/quality|review|check/i, ShieldCheckIcon],
  [/foundation|brand|principle|identity/i, LayersIcon],
  [/system|design|style|visual/i, BlocksIcon],
  [/application|apply|web|social|product|usage/i, LayoutTemplateIcon],
  [/voice|tone|writing|copy|content/i, MessageSquareTextIcon],
];

export function groupIcon(title: string): LucideIcon {
  return GROUP_ICONS.find(([word]) => word.test(title))?.[1] ?? FileTextIcon;
}

/** A page in the index: text only, the current one marked by a line in the accent color at its left edge. */
function NavLink({ href, current, label, count }: { href: string; current: string; label: string; count?: number }) {
  const active = href === current;
  return (
    <SidebarMenuItem>
      {active && <span aria-hidden="true" data-nav-bar="" className="absolute inset-y-1.5 left-0 w-1 rounded-full bg-primary" />}
      <SidebarMenuButton
        isActive={active}
        className="text-muted-foreground hover:text-foreground data-active:bg-primary/10 data-active:font-semibold data-active:text-foreground max-md:h-10"
        render={<a href={href} aria-current={active ? 'page' : undefined} />}
      >
        <span>{label}</span>
      </SidebarMenuButton>
      {count !== undefined && <SidebarMenuBadge className="text-muted-foreground">{count}</SidebarMenuBadge>}
    </SidebarMenuItem>
  );
}

/** A section of the index whose label opens and closes it, set off from the one above by a rule. */
function NavGroup({ title, index, open, onOpenChange, children }: { title: string; index: number; open: boolean; onOpenChange: (open: boolean) => void; children: ReactNode }) {
  return (
    <Collapsible
      open={open}
      onOpenChange={onOpenChange}
      render={
        <SidebarGroup className="not-first:pt-3 not-first:before:absolute not-first:before:inset-x-0 not-first:before:top-0 not-first:before:h-px not-first:before:bg-sidebar-border" />
      }
    >
      <SidebarGroupLabel
        render={<CollapsibleTrigger />}
        className="w-full cursor-pointer justify-between gap-2 max-md:h-10 text-[11px] font-medium tracking-[var(--blazon-label-tracking,0)] text-muted-foreground marks:font-mono marks:uppercase hover:bg-sidebar-accent hover:text-foreground [&[data-panel-open]>svg]:rotate-180"
      >
        <span aria-hidden="true" className="hidden text-muted-foreground/80 tabular-nums marks:inline">
          {String(index + 1).padStart(2, '0')}
        </span>
        <span className="mr-auto truncate text-left">{title}</span>
        <ChevronDownIcon aria-hidden="true" className="text-muted-foreground/70 transition-transform" />
      </SidebarGroupLabel>
      <CollapsibleContent data-motion-ok="">
        <SidebarMenu>{children}</SidebarMenu>
      </CollapsibleContent>
    </Collapsible>
  );
}

/** The brand's logo, linking home: in the top bar, and at the head of the sidebar when it is a drawer. */
export function Brand({ data, mode }: { data: BlazonData; mode: Mode }) {
  const { src, plate } = pageLogo(data, mode);
  return (
    <a href="#" aria-label="Home" className="flex h-12 min-w-0 items-center rounded-md px-2 outline-hidden focus-visible:ring-2 focus-visible:ring-sidebar-ring">
      {src ? (
        <img src={src} alt={data.title} className={cn('h-9 w-auto max-w-48 min-w-0 object-contain', plate && LOGO_PLATES[plate])} />
      ) : (
        <span className="truncate font-heading text-base font-semibold">{data.title}</span>
      )}
    </a>
  );
}

export function AppSidebar({
  data,
  view,
  hash,
  mode,
  favicons,
  contexts,
  onSelectContext,
  ...props
}: ComponentProps<typeof Sidebar> & {
  data: BlazonData;
  /** The brand as the chosen contexts resolve it, which the logo in the drawer is picked from */
  view: BlazonData;
  hash: string;
  mode: Mode;
  /** The chosen contexts, and how to choose one: the drawer shows them where the top bar has no room (under 768px) */
  contexts: SelectedContexts;
  onSelectContext: (modifier: string, context: string) => void;
  /** The blazon.favicons plugin's data when the site has it; the entry is shown only then */
  favicons: Favicons | null | undefined;
}) {
  const tokenPages = TOKEN_PAGES.filter((p) => data.tokens.items.some(p.has));
  const assets = assetCategories(data);
  const { isMobile, setOpen } = useSidebar();
  const [closed, setClosed] = useState(readClosed);
  const { sidebar, overview } = useViewerOptions();

  // One group to a title: a brand's own group of pages named like a built-in one (Assets) holds both sets of links
  const groups = new Map<string, { Icon: LucideIcon; links: ReactNode[] }>();
  const addGroup = (title: string, Icon: LucideIcon, links: ReactNode) =>
    groups.set(title, { Icon, links: [...(groups.get(title)?.links ?? []), <Fragment key={groups.get(title)?.links.length ?? 0}>{links}</Fragment>] });
  // An asset category named like a page of the same group says it is the files
  const pagesOfAssets = new Set(docGroups(data).flatMap(([title, docs]) => (title === 'Assets' ? docs.map((doc) => doc.title) : [])));
  for (const [title, docs] of docGroups(data)) {
    addGroup(
      title,
      groupIcon(title),
      docs.map((doc) => <NavLink key={doc.slug} href={`#doc/${doc.slug}`} current={hash} label={doc.title} />),
    );
  }
  addGroup(
    'Tokens',
    PaletteIcon,
    <>
      {tokenPages.map((page) => (
        <NavLink key={page.hash} href={page.hash} current={hash} label={page.label} />
      ))}
      <NavLink href="#tokens/all" current={hash} label="All tokens" count={data.tokens.items.length} />
    </>,
  );
  if (assets.length > 0 || favicons) {
    addGroup(
      'Assets',
      FolderOpenIcon,
      <>
        {assets.map((c) => (
          <NavLink key={c.category} href={`#assets/${c.category}`} current={hash} label={pagesOfAssets.has(c.label) ? `${c.label} files` : c.label} count={c.assets.length} />
        ))}
        {favicons && <NavLink href="#favicons" current={hash} label="Favicons" />}
      </>,
    );
  }
  addGroup('Quality', ShieldCheckIcon, <NavLink href="#review" current={hash} label="Review" count={data.findings.filter((f) => f.severity !== 'info').length} />);

  // Every group of the index by its title: what "Expand all" and "Collapse all" act on
  const titles = [...groups.keys()];
  const allOpen = titles.every((title) => !closed.includes(title));
  const setAll = (open: boolean) => {
    const next = open ? [] : titles;
    setClosed(next);
    writeClosed(next);
  };

  // A click on a group's icon in the rail opens the sidebar at that group, open even if the reader had closed it
  const openGroup = (title: string) => {
    const next = closed.filter((t) => t !== title);
    setClosed(next);
    writeClosed(next);
    setOpen(true);
  };
  return (
    <Sidebar collapsible="icon" {...props}>
      {/* On a wide screen the logo is in the top bar, which the sidebar sits under: the head here names the book, with no second logo */}
      {isMobile ? (
        <SidebarHeader>
          <Brand data={view} mode={mode} />
          <ContextSwitcher data={data} selected={contexts} onSelect={onSelectContext} exclude={modeModifier(data)} className="flex-wrap pt-2 md:hidden" />
        </SidebarHeader>
      ) : (
        <SidebarHeader className="gap-1 border-b px-4 py-3 group-data-[collapsible=icon]:hidden">
          <span className="text-[11px] tracking-[var(--blazon-label-tracking,0)] text-muted-foreground marks:font-mono marks:uppercase">Brand book</span>
          <span className="truncate font-heading text-base leading-tight font-semibold">{view.title}</span>
        </SidebarHeader>
      )}
      {/* The index scrolls inside the sidebar; its bottom edge fades out so a cut-off row reads as more to scroll to */}
      <SidebarContent className="[mask-image:linear-gradient(to_bottom,black_calc(100%-2rem),transparent)]">
        <SidebarMenu aria-label="Sections" role="list" className="hidden gap-1 px-2 pt-2 group-data-[collapsible=icon]:flex">
          {overview && (
            <SidebarMenuItem>
              <SidebarMenuButton tooltip="Overview" aria-label="Overview" render={<a href="#overview" />}>
                <LayoutGridIcon aria-hidden="true" />
              </SidebarMenuButton>
            </SidebarMenuItem>
          )}
          {[...groups].map(([title, { Icon }]) => (
            <SidebarMenuItem key={title}>
              <SidebarMenuButton type="button" tooltip={title} aria-label={title} onClick={() => openGroup(title)}>
                <Icon aria-hidden="true" />
                <span className="sr-only">{title}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
        <div className="flex justify-end px-3 pt-2 group-data-[collapsible=icon]:hidden">
          <Button
            type="button"
            variant="ghost"
            size="xs"
            aria-pressed={allOpen}
            onClick={() => setAll(!allOpen)}
            className="text-[11px] tracking-[var(--blazon-label-tracking,0)] text-muted-foreground marks:font-mono marks:uppercase max-md:h-10"
          >
            {allOpen ? <ChevronsDownUpIcon data-icon="inline-start" /> : <ChevronsUpDownIcon data-icon="inline-start" />}
            {allOpen ? 'Collapse all' : 'Expand all'}
          </Button>
        </div>
        <nav aria-label="Brand book" className="pb-10 group-data-[collapsible=icon]:hidden">
          {overview && (
            <SidebarMenu className="px-2 pt-1">
              <NavLink href="#overview" current={hash} label="Overview" />
            </SidebarMenu>
          )}
          {[...groups].map(([title, { links }], position) => (
            <NavGroup
              key={title}
              title={title}
              index={position}
              open={!closed.includes(title)}
              onOpenChange={(open) => {
                const next = open ? closed.filter((t) => t !== title) : [...closed, title];
                setClosed(next);
                writeClosed(next);
              }}
            >
              {links}
            </NavGroup>
          ))}
        </nav>
      </SidebarContent>
      <SiteLinksFooter links={data.siteLinks} />
      {/* The rail's edge toggles the sidebar, which `viewer.sidebar: false` pins open */}
      {sidebar !== false && <SidebarRail />}
    </Sidebar>
  );
}
