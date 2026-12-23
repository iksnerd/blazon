import type { AssetCategoryConfig, IconSetConfig } from './catalog.js';
import type { SectionId } from './docs.js';
import type { ThemeRole } from './theme.js';

/** One use of a plugin the operator allows: its name, an optional instance id, and the options blazon passes it in every request. */
export interface PluginConfig {
  name: string;
  /** The instance id (RFC 0014): what this entry is called when the plugin is listed more than once. Default: `name`. Unique in the list; names the entry's output folder and its breaker */
  as?: string;
  options?: Record<string, unknown>;
  /** The environment variables the operator lets this plugin have. A plugin starts with an empty environment; it gets a variable only when its manifest lists the name in `env` and this list approves it (RFC 0002 section 2) */
  env?: string[];
}

export interface BlazonConfig {
  /** Title of the brand book (default: package.json name or "Brand Book") */
  title: string;
  /** Subtitle or short tagline */
  description?: string;
  /** Path to design tokens directory (default: "./tokens") */
  tokensDir: string;
  /** Path to documentation markdown directory (default: "./docs") */
  docsDir: string;
  /** Path to assets directory (default: "./assets") */
  assetsDir: string;
  /** Output directory for site build (default: "./dist/site") */
  outDir: string;
  /** Output directory for token artifacts (default: "./dist/tokens") */
  tokensOutDir: string;
  /** CSS variable prefix (default: "--" or "--blazon-") */
  cssPrefix: string;
  /** CSS selector to attach variables to (default: ":root") */
  cssSelector: string;
  /** Dev server port (default: 3000) */
  port: number;
  /** Logo files (SVG or raster), relative to the project root: one path, or a variant per background */
  logo?: string | { onLight: string; onDark?: string };
  /** Brand book theme: viewer role → token path, e.g. { accent: 'interactive.primary' } */
  theme?: Partial<Record<ThemeRole, string>>;
  /** Icon packages to preview in the brand book, read from node_modules */
  iconSets?: IconSetConfig[];
  /** Settings for asset categories: label, order, description, an extra folder, rules */
  assets?: Record<string, AssetCategoryConfig>;
  /** The sections this brand expects a page for, standard or custom; `blazon check` notes each one no page holds. Default: all of them */
  sections?: SectionId[];
  /** Sections of the brand's own, next to the standard ones (RFC 0002 §1) */
  customSections?: { id: string; title: string }[];
  /** Links in the brand book's top bar, for pages the book does not build: `{ label, href }`, `href` an https URL or a path from the site root (RFC 0001 §14) */
  siteLinks?: SiteLink[];
  /** Where the web brand book is served and the picture a shared link shows: `url` an https origin, `image` a path under `assetsDir`. Without `url` the page's head carries no canonical or preview-image tags (RFC 0001 §14) */
  site?: SiteMeta;
  /** Names the brand adds to the standard lockups and usage roles (RFC 0002 §1) */
  vocabulary?: { lockups?: string[]; usageRoles?: string[] };
  /** The plugins that may run, by name: the operator's allowlist (RFC 0002 §2). The config holds no path and no command; a pin is recorded in `blazon.plugins.lock` */
  plugins?: PluginConfig[];
  /** Fonts the brand book loads: a stylesheet URL (e.g. Google Fonts), or a font file of the project that blazon embeds itself */
  fonts?: FontEntry[];
  /** DTCG resolver document (RFC 0001 §3), relative to the project root. Default: blazon.resolver.json when present */
  resolver?: string;
  /** CSS selector per resolver modifier, with {context} as the placeholder. Default: ":lang({context})" for locale, '[data-<modifier>="{context}"]' otherwise */
  contextSelectors?: Record<string, string>;
  /** Lists of resolver modifier names whose contexts are also compiled together, e.g. [["theme", "product"]]: one extra CSS block per combination of their non-default contexts (RFC 0001 §3) */
  combinations?: string[][];
  /** The brand's MCP server (RFC 0009): where `blazon build` writes a bundle of the sources the server reads, and the address it is served at. Without either, a build writes neither */
  mcp?: McpSettings;
  /** The email signature the `<!-- blazon:email-signature -->` directive generates: the hosted logo, the accepted domains and the fixed lines */
  emailSignature?: EmailSignatureConfig;
  /** How the web brand book behaves on screen: the sidebar, the token tables, the search, the color dots and the motion. The print book ignores all of it */
  viewer?: ViewerConfig;
}

/** The sidebar of the web book: `open` or `rail` is where a first visit starts (the reader's own choice wins afterwards), `false` pins it open on a wide screen with no toggle */
export type ViewerSidebar = 'open' | 'rail' | false;
/** Whether the search results page opens on Enter, or follows what is typed */
export type ViewerSearchNavigate = 'enter' | 'live';
/** The motion of the web book: `gentle` is what `prefers-reduced-motion: reduce` gives (fades only), `off` is none */
export type ViewerMotion = 'full' | 'gentle' | 'off';

/** How a `siteLinks` entry is drawn in the top bar: `button` is an outlined, button-sized control, `text` the plain ghost link */
export type ViewerLinkStyle = 'button' | 'text';

/** The `viewer` block of blazon.json. Every field is optional; an absent one has the default in `ViewerOptions` */
export interface ViewerConfig {
  sidebar?: ViewerSidebar;
  /** Rows per page in the All tokens table and the search results; 0 shows every row */
  tokensPageSize?: number;
  searchNavigate?: ViewerSearchNavigate;
  /** The colored dot beside a color token's path in prose */
  colorDots?: boolean;
  motion?: ViewerMotion;
  /** Whether the top bar shows where the reader is (section, then page) on a screen 768 px wide or more */
  breadcrumb?: boolean;
  /** How a `siteLinks` entry is drawn in the top bar */
  linkStyle?: ViewerLinkStyle;
  /** The words in the top bar's search box while it is empty; also its accessible description */
  searchPlaceholder?: string;
  /** blazon's own drafting-table details: ruler ticks on the openers, "03 / 07" counters, section numbers and uppercase monospace labels */
  technicalMarks?: boolean;
  /** Whether the book opens on the overview, a one-screen contact sheet of the brand. `false` opens it on its first page */
  overview?: boolean;
  /** Resolver modifiers the book draws no picker for; the reader always sees their default context. Their contexts are still compiled and checked */
  hiddenPickers?: string[];
}

/** `viewer` with every default filled in: what `BlazonData.viewer` holds */
export type ViewerOptions = Required<ViewerConfig>;

/** What a build writes for the MCP server. Both fields are optional and independent. */
export interface McpSettings {
  /** A folder of the project where `blazon build` writes the brand sources the server reads and `blazon-mcp-bundle.json`. It holds private source files: it may not be, hold or sit inside an input folder or the built site */
  bundleDir?: string;
  /** The public address of the server, an https URL ending in `/mcp` (http for localhost): `blazon build` writes it to `api/mcp.json` in the site */
  url?: string;
}

/** What every signature the brand book generates shares; the person fills in the rest. */
/** The address of the served web book and its preview picture, for the page head: absolute URLs are what link scrapers need */
export interface SiteMeta {
  url?: string;
  image?: string;
}

/** A link in the top bar of the brand book. The web book only: it is not in the print book, the deck or `brand.json` */
export interface SiteLink {
  label: string;
  href: string;
  /** A small icon before the label, from the fixed set in {@link SiteLinkIcon} */
  icon?: SiteLinkIcon;
}

/** The icons a `siteLinks` entry may name */
export type SiteLinkIcon = 'download' | 'book' | 'code' | 'mail' | 'help';

export interface EmailSignatureConfig {
  /** The logo as mail apps load it: an absolute https URL of a PNG, GIF or JPG. Gmail and Outlook show no SVG and no data URI */
  logoUrl: string;
  /** The size the logo is shown at, in CSS pixels; the file should be twice that for sharp screens */
  logoSize: { width: number; height: number };
  /** The logo's alternative text, shown when a mail app blocks images */
  logoAlt: string;
  /** The domains an address may have, such as `example.com`. Absent: any */
  domains?: string[];
  /** Fixed lines under the contact details, in order: a company line, a legal notice */
  lines?: string[];
}

/** A font file in the project (woff2, woff, ttf or otf), embedded in the brand book as an `@font-face` of this family */
export interface LocalFont {
  family: string;
  /** Path to the file, relative to the project root */
  file: string;
  /** CSS `font-weight` of this file: 400, or "200 1000" for a variable font */
  weight?: number | string;
  style?: 'normal' | 'italic';
}

export type FontEntry = string | LocalFont;

export type UserBlazonConfig = Partial<BlazonConfig>;
