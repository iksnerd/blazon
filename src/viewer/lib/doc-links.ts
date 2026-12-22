import type { BlazonData } from '../../types/index.js';
import type { ScopedData } from '@/lib/scope';

/** The leading order number of a page's file name: `03-color` is the page `color` (the same rule the parser uses for the slug). */
const ORDER_PREFIX = /^\d+(?:\.\d+)?[-_.]/;

/**
 * Turns a link from one page to another page's file (`[the color page](03-color.md)`) into the route that page has (`#doc/color`). The
 * book is one page that routes by its address hash, so the file name is a dead link there. A link to a file that is no page of this brand
 * is left as written, and a `#fragment` after the file name is dropped: the router cannot carry it.
 */
export function linkDocPages(html: string, data: BlazonData): string {
  return html.replace(/href="([^"#:?]+)\.md(?:#[^"]*)?"/g, (match, name: string) => {
    const slug = (name.split('/').pop() ?? name).replace(ORDER_PREFIX, '');
    const doc = ((data as ScopedData).allDocs ?? data.docs).find((candidate) => candidate.slug === slug);
    return doc ? `href="#doc/${doc.slug}"` : match;
  });
}

/** The routes of the book itself: a hash that starts with one of these is a page, any other hash may name a heading on the page. */
const ROUTE = /^#(?:doc|tokens|assets|print|review|favicons|colors|typography)\b/;

/**
 * The element a link like `[the logo](#the-logo-on-the-web)` means: a hash that is not one of the book's routes and names an element of
 * the page. The caller scrolls to it instead of letting the address change, because the address is the router.
 */
export function headingTarget(href: string | null, root: Document = document): HTMLElement | null {
  if (!href || !href.startsWith('#') || href === '#' || ROUTE.test(href)) return null;
  const name = decodeURIComponent(href.slice(1));
  // A section's id is its heading's slug behind `section-`, which a link written from the heading's text does not carry
  return root.getElementById(name) ?? root.getElementById(`section-${name}`);
}
