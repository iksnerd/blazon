import { ArrowUpRightIcon } from 'lucide-react';
import type { SiteLink } from '../../../types/index.js';
import { SidebarFooter, SidebarGroup, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';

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
 * The brand's `siteLinks` in the top bar, from 768px wide: plain text, no selected state, so they are not taken for the context
 * tabs. Under 768px the links are at the foot of the drawer ({@link SiteLinksFooter}). Nothing is drawn when there are none.
 */
export function SiteLinks({ links }: { links: SiteLink[] }) {
  if (links.length === 0) return null;
  return (
    <nav aria-label="Site links" className="mr-1 hidden shrink-0 items-center gap-1 md:flex">
      {links.map((link) => (
        <a
          key={link.href}
          {...anchor(link)}
          className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-sm font-medium text-foreground/60 outline-hidden hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          {link.label}
          <External link={link} />
        </a>
      ))}
    </nav>
  );
}

/** The same links at the foot of the sidebar drawer, where the top bar has no room (under 768px). */
export function SiteLinksFooter({ links }: { links: SiteLink[] }) {
  if (links.length === 0) return null;
  return (
    <SidebarFooter className="border-t md:hidden">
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
