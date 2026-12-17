import { ArrowUpRightIcon } from 'lucide-react';
import type { SiteLink } from '../../../types/index.js';
import { buttonVariants } from '@/components/ui/button';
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
 * The brand's `siteLinks` in the top bar, from 1280px wide: plain text, no selected state, so they are not taken for the context
 * tabs. Below that the bar is too full for them next to the breadcrumb, the search box and the context tabs (they overlapped from
 * 768px to about 1000px in 0.16.7), so the links are at the foot of the sidebar ({@link SiteLinksFooter}). Nothing is drawn when there are none.
 */
export function SiteLinks({ links }: { links: SiteLink[] }) {
  if (links.length === 0 || !inBar(links)) return null;
  return (
    <nav aria-label="Site links" className="mr-1 hidden shrink-0 items-center gap-1 xl:flex">
      {links.map((link) => (
        <a key={link.href} {...anchor(link)} className={cn(buttonVariants({ variant: 'ghost' }), 'text-foreground/60 hover:text-foreground')}>
          {link.label}
          <External link={link} />
        </a>
      ))}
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
            {links.map((link) => (
              <SidebarMenuItem key={link.href}>
                <SidebarMenuButton render={<a {...anchor(link)} />}>
                  <span>{link.label}</span>
                  <External link={link} />
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroup>
      </nav>
    </SidebarFooter>
  );
}
