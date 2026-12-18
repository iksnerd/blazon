import { ArrowUpRightIcon, BookOpenIcon, CircleHelpIcon, CodeIcon, DownloadIcon, MailIcon, type LucideIcon } from 'lucide-react';
import type { SiteLink, SiteLinkIcon } from '../../../types/index.js';
import { buttonVariants } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useViewerOptions } from '@/lib/viewer-options';
import { cn } from '@/lib/utils';
import { SidebarFooter, SidebarGroup, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';

/** More links than this do not fit the top bar next to the breadcrumb (five long labels pushed it past the window at 1440px), so they stay in the sidebar at every width. */
const BAR_MAX = 3;
const inBar = (links: SiteLink[]) => links.length <= BAR_MAX;

/** A link that leaves the site (an https URL) opens in a new tab; a path from the site root stays in this one. */
const leavesSite = (link: SiteLink) => link.href.startsWith('https://');

/** The attributes an anchor to this link needs. Validation lets only an https URL or a `/path` through, so `href` is never a script. */
function anchor(link: SiteLink) {
  return leavesSite(link) ? { href: link.href, target: '_blank', rel: 'noopener noreferrer' } : { href: link.href };
}

/** The icon a link may name (`icon` in `siteLinks`): the keys are the ones validation lets through */
const ICONS: Record<SiteLinkIcon, LucideIcon> = { download: DownloadIcon, book: BookOpenIcon, code: CodeIcon, mail: MailIcon, help: CircleHelpIcon };

/** What the tooltip of a link says: where it goes, so a short label such as "Downloads" is not a guess. */
function destination(link: SiteLink): string {
  if (!leavesSite(link)) return `Opens ${link.href}`;
  return `Opens ${new URL(link.href).host} in a new tab`;
}

/** The arrow after a label that leaves the site, with the words a screen reader needs for it. */
function External({ link }: { link: SiteLink }) {
  if (!leavesSite(link)) return null;
  return (
    <>
      <ArrowUpRightIcon aria-hidden="true" className="size-3.5 shrink-0" />
      <span className="sr-only"> (opens in a new tab)</span>
    </>
  );
}

/**
 * The brand's `siteLinks` in the top bar, from 1280px wide: one button-sized control each (an outlined button with its icon, or with
 * `viewer.linkStyle` "text" a plain ghost one), never a tab, so they are not taken for the context switcher. Below that the bar is too full for them next to the breadcrumb, the search box and the context tabs (they overlapped from
 * 768px to about 1000px in 0.16.7), so the links are at the foot of the sidebar ({@link SiteLinksFooter}). Nothing is drawn when there are none.
 */
export function SiteLinks({ links }: { links: SiteLink[] }) {
  const { linkStyle } = useViewerOptions();
  if (links.length === 0 || !inBar(links)) return null;
  return (
    <nav aria-label="Site links" className="hidden shrink-0 items-center gap-1 xl:flex">
      {links.map((link) => {
        const Icon = link.icon && ICONS[link.icon];
        return (
          <Tooltip key={link.href}>
            {/* An anchor drawn with the Button's own variants (`buttonVariants`, as shadcn does for a link that looks like a button): `Button` itself would give it role="button", and a link must stay a link for a screen reader */}
            <TooltipTrigger
              render={
                <a
                  {...anchor(link)}
                  data-link-style={linkStyle}
                  className={cn(buttonVariants({ variant: linkStyle === 'text' ? 'ghost' : 'outline' }), linkStyle === 'text' && 'text-foreground/60 hover:text-foreground')}
                />
              }
            >
              {Icon && <Icon aria-hidden="true" data-site-link-icon="" />}
              {link.label}
              <External link={link} />
            </TooltipTrigger>
            <TooltipContent side="bottom">{destination(link)}</TooltipContent>
          </Tooltip>
        );
      })}
    </nav>
  );
}

/** The same links at the foot of the sidebar (the menu sheet, or the sidebar beside the page), where the top bar has no room (under 1280px). */
export function SiteLinksFooter({ links }: { links: SiteLink[] }) {
  if (links.length === 0) return null;
  return (
    <SidebarFooter className={cn('border-t group-data-[collapsible=icon]:hidden', inBar(links) && 'xl:hidden')}>
      <nav aria-label="Site links">
        <SidebarGroup className="p-0">
          <SidebarMenu>
            {links.map((link) => {
              const Icon = link.icon && ICONS[link.icon];
              return (
                <SidebarMenuItem key={link.href}>
                  <SidebarMenuButton className="max-md:h-10" render={<a {...anchor(link)} />}>
                    {Icon && <Icon aria-hidden="true" />}
                    <span>{link.label}</span>
                    <External link={link} />
                  </SidebarMenuButton>
                </SidebarMenuItem>
              );
            })}
          </SidebarMenu>
        </SidebarGroup>
      </nav>
    </SidebarFooter>
  );
}
