import type { BlazonData, TokenItem } from '../../../types/index.js';
import { tokensAt as tokensIn } from '../../../core/docs/directives.js';
import { TOKEN_PAGES } from '../brand';
import { colorBadgeHtml, escapeAttr } from '../theme/color-badges';

/** The tokens a path names: the token itself, or every token under it when it is a group ("icon.marketing", "icon.marketing.*"). */
export function tokensAt(data: BlazonData, path: string): TokenItem[] {
  return tokensIn(data.tokens.items, path);
}

/** The token page that shows a token, opened at that token. */
export function tokenHref(token: TokenItem): string {
  const page = TOKEN_PAGES.find((p) => p.has(token))?.hash ?? '#tokens/all';
  return `${page}?token=${encodeURIComponent(token.path)}`;
}

/**
 * Doc HTML with every `token.path` code span that names a token (or a group of them) turned into a
 * link to that token's page. A color or gradient token is a slot on screen (ProseHtml fills it with a TokenName: a dot in the
 * token's color and the plain name, the value in a tooltip) and a badge in its own color in the print book, which has no hover.
 * Code that names no token is left alone.
 */
export function linkTokenPaths(html: string, data: BlazonData, print = false): string {
  const paintable = (path: string): TokenItem | undefined => {
    const named = tokensAt(data, path);
    // A group has no single color, whether or not it is written with `.*`
    return named.length === 1 && (named[0]!.type === 'color' || named[0]!.type === 'gradient') ? named[0] : undefined;
  };
  const mark = (path: string, token: TokenItem): string =>
    print
      ? `<a class="blazon-token-link" href="${escapeAttr(tokenHref(token))}" title="${escapeAttr(`${token.path}: ${String(token.value)}`)}">${colorBadgeHtml(String(token.value), path, 'code')}</a>`
      : `<span data-token-slot data-token-path="${escapeAttr(path)}" data-token-paint="${escapeAttr(String(token.value))}" data-token-href="${escapeAttr(tokenHref(token))}">${escapeAttr(path)}</span>`;

  // A code span that is exactly one path
  const exact = html.replace(/<code>([A-Za-z][\w-]*(?:\.[\w-]+)+(?:\.\*)?)<\/code>/g, (match, path: string) => {
    const [first] = tokensAt(data, path);
    if (!first) return match;
    const token = paintable(path);
    if (token) return mark(path, token);
    return `<a class="blazon-token-link" href="${escapeAttr(tokenHref(first))}" title="${escapeAttr(`${first.path}: ${String(first.value)}`)}">${match}</a>`;
  });

  // A code span with more in it (`blazon can text.primary surface.background --role ui`): each color path in its text is a mark,
  // and the code around it stays code
  const inCode = exact.replace(/<code>((?:[^<]|<(?!\/code>)[^>]*>)*)<\/code>/g, (match, inner: string) => {
    let found = false;
    const parts = inner.split(/(<[^>]*>)/).map((part) =>
      part.startsWith('<')
        ? part
        : part.replace(/(^|[\s(,])([A-Za-z][\w-]*(?:\.[\w-]+)+)(?=$|[\s),;:])/g, (m, lead: string, path: string) => {
            const token = paintable(path);
            if (!token) return m;
            found = true;
            return `${lead}</code>${mark(path, token)}<code>`;
          }),
    );
    return found ? `<code>${parts.join('')}</code>`.replace(/<code><\/code>/g, '') : match;
  });

  // A table cell that holds only a color path
  return inCode.replace(/(<t[dh](?:\s[^>]*)?>)([A-Za-z][\w-]*(?:\.[\w-]+)+)(<\/t[dh]>)/g, (match, open: string, path: string, close: string) => {
    const token = paintable(path);
    return token ? `${open}${mark(path, token)}${close}` : match;
  });
}
