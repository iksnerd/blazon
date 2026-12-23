import type { BlazonConfig, ViewerOptions } from '../../types/index.js';

export const DEFAULT_CONFIG: BlazonConfig = {
  title: 'Blazon Brand Book',
  description: 'Design tokens and brand guidelines',
  tokensDir: './tokens',
  docsDir: './docs',
  assetsDir: './assets',
  outDir: './dist/site',
  tokensOutDir: './dist/tokens',
  cssPrefix: '--',
  cssSelector: ':root',
  port: 3000,
};

/** What the viewer does with no `viewer` block: the behaviour the web book had before the block existed */
export const DEFAULT_VIEWER_OPTIONS: ViewerOptions = {
  sidebar: 'open',
  tokensPageSize: 25,
  searchNavigate: 'enter',
  colorDots: true,
  motion: 'full',
  breadcrumb: true,
  linkStyle: 'button',
  searchPlaceholder: 'Search tokens and pages',
  technicalMarks: false,
  overview: true,
  hiddenPickers: [],
};
