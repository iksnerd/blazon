import { inkForPaint } from '../core/checker/contrast.js';
import { toHex } from '../core/init/shared/hex.js';
import { contextTheme, MODE_KEY, modeModifier, themeVariables, type ThemeVariables } from '../core/theme-variables.js';
import { contextItems } from '../core/tokens/contexts.js';
import type { Asset, BlazonData } from '../types/index.js';
import { escapeHtml } from './escape-html.js';

// What a built page shows before the viewer's script has run: the tab's icon, the browser chrome's color, the brand's colors and light or
// dark. The viewer sets the same once it runs, from the same core/theme-variables.

export type FirstPaintData = Pick<BlazonData, 'title'> & Partial<Pick<BlazonData, 'theme' | 'themeTokens' | 'tokens' | 'assets' | 'logo'>>;

/** The viewer's accent for a brand that maps none (index.css). */
const DEFAULT_ACCENT = '#3d4ed8';

type Mode = 'light' | 'dark';

/** The variables the viewer sets in `mode`: a brand with a dark theme of its own wears that context's colors there. */
function variablesIn(data: FirstPaintData, mode: Mode): ThemeVariables {
  const theme = data.theme ?? {};
  if (modeModifier(data) === undefined) return themeVariables(theme, false);
  const { items, contexts = [] } = data.tokens!;
  const shown = contextItems(
    items,
    contexts.filter((c) => c.modifier === 'theme' && c.context === mode),
  );
  return themeVariables(contextTheme(theme, data.themeTokens, items, shown), true);
}

/**
 * Whether a brand's value stays inside the declaration it is written into: nothing that ends it, the rule or the `<style>` element, and no
 * quote, bracket or comment left open to swallow what follows.
 */
function isContainedCssValue(value: string): boolean {
  if (/[<{};\\[\]\n\r\f]|\/\*/.test(value)) return false;
  const unquoted = value.replace(/"[^"]*"|'[^']*'/g, '');
  if (/["']/.test(unquoted)) return false;
  let depth = 0;
  for (const char of unquoted) {
    if (char === '(') depth += 1;
    if (char === ')') depth -= 1;
    if (depth < 0) return false;
  }
  return depth === 0;
}

function rule(selector: string, variables: Record<string, string | undefined>): string {
  const declarations = Object.entries(variables).flatMap(([cssVar, value]) => (value && isContainedCssValue(value) ? [`${cssVar}:${value}`] : []));
  return declarations.length === 0 ? '' : `${selector}{${declarations.join(';')}}`;
}

function styleTag(data: FirstPaintData): string {
  const isThemed = modeModifier(data) !== undefined;
  const light = variablesIn(data, 'light');
  const dark = variablesIn(data, 'dark');
  const css = [
    // A themed brand's two modes are whole and apart: a variable one mode leaves unset must not come from the other
    rule(isThemed ? ':root:not(.dark)' : ':root', { ...light.root, ...light.palette }),
    rule(':root.dark', { ...(isThemed && { ...dark.root, ...dark.palette }), '--blazon-accent-ui': dark.darkAccentUi }),
    // The canvas before the viewer's stylesheet applies. Screen only: a canvas color would reach into the print book's pages.
    '@media screen{html{background-color:var(--blazon-bg)}',
    isThemed || light.isDarkFirst ? '}' : 'html.dark{background-color:var(--blazon-inverse)}}',
  ].join('');
  return `<style data-blazon-first-paint>${css}</style>`;
}

/** The viewer's choice of mode (`useMode`), made while the head is parsed. It holds no brand value. */
function modeScript(data: FirstPaintData): string {
  const isLightDarkFirst = variablesIn(data, 'light').isDarkFirst;
  const isDarkDarkFirst = variablesIn(data, 'dark').isDarkFirst;
  const body = [
    'var mode=null;',
    // Storage can be refused; the system's preference then decides
    `try{mode=localStorage.getItem('${MODE_KEY}')}catch(error){mode=null}`,
    "var isDark=mode?mode==='dark':!!window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches;",
    "if(isDark)document.documentElement.classList.add('dark');",
    `if(isDark?${isDarkDarkFirst}:${isLightDarkFirst})document.documentElement.setAttribute('data-dark-first','');`,
    ...(modeModifier(data) === undefined ? [] : ["document.documentElement.setAttribute('data-mode-themed','');"]),
  ].join('');
  return `<script data-blazon-first-paint>(function(){${body}})()</script>`;
}

function themeColorTags(data: FirstPaintData): string[] {
  const light = variablesIn(data, 'light');
  const dark = variablesIn(data, 'dark');
  // Without a dark theme of its own the viewer paints dark mode from the inverse pair, unless the brand's page is dark already
  const isDarkFromInverse = modeModifier(data) === undefined && !dark.isDarkFirst;
  const grounds: [Mode, string | undefined][] = [
    ['light', light.roles.background],
    ['dark', isDarkFromInverse ? dark.roles.inverse : dark.roles.background],
  ];
  return grounds.flatMap(([mode, ground]) => {
    const color = ground === undefined ? undefined : toHex(ground)?.hex;
    return color === undefined ? [] : [`<meta name="theme-color" media="(prefers-color-scheme: ${mode})" content="${color}" />`];
  });
}

/** The logo asset that is the brand's mark and shows on a light tab: the configured logo when it is one, else the first. */
function logoMark(data: FirstPaintData): Asset | undefined {
  const marks = (data.assets?.logos ?? []).filter((asset) => asset.meta?.lockup === 'mark' && asset.meta.background !== 'dark');
  return marks.find((asset) => asset.id === data.logo?.onLightAsset) ?? marks[0];
}

/** An SVG tile in the accent with the first letter or digit of the brand's title. Its colors are hex and its text one letter, so nothing needs escaping. */
function letterTile(data: FirstPaintData): string {
  const accent = toHex(data.theme?.accent ?? '')?.hex ?? DEFAULT_ACCENT;
  const ink = toHex(data.theme?.accentText ?? '')?.hex ?? inkForPaint(accent) ?? '#fff';
  const initial = data.title.match(/[\p{L}\p{N}]/u)?.[0].toUpperCase() ?? '';
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${accent}"/>` +
    `<text x="32" y="33" fill="${ink}" font-family="system-ui,sans-serif" font-size="38" font-weight="700" text-anchor="middle" dominant-baseline="central">${initial}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

function iconTag(data: FirstPaintData): string {
  const mark = logoMark(data);
  const type = mark?.mediaType ?? 'image/svg+xml';
  return `<link rel="icon" type="${escapeHtml(type)}" href="${escapeHtml(mark?.url ?? letterTile(data))}" />`;
}

/** The head tags of the first paint. They go after the viewer's stylesheet, whose defaults the brand's colors must win over. */
export function firstPaintTags(data: FirstPaintData): string[] {
  return [iconTag(data), ...themeColorTags(data), styleTag(data), modeScript(data)];
}
