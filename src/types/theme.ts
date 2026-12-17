/** Viewer roles the brand book takes from the brand's own tokens. */
export type ThemeRole =
  | 'background'
  | 'canvas'
  | 'text'
  | 'muted'
  | 'border'
  | 'accent'
  | 'accentText'
  | 'inverse'
  | 'inverseText'
  | 'fontDisplay'
  | 'fontBody'
  /** The monospace typeface of code, labels and values */
  | 'fontMono'
  /** Corner radius of the viewer's own surfaces (cards, inputs, menus) */
  | 'radius'
  /** Corner radius of the viewer's buttons and the tabs of its page index; a brand that is square but has pill buttons sets it apart from `radius` */
  | 'buttonRadius'
  /** A gradient that fills the viewer's accent buttons and active tab in place of the flat accent; `accentText` is the text on it */
  | 'accentGradient'
  /** Weight of the viewer's page titles and headings */
  | 'displayWeight'
  /** Weight of the viewer's body text */
  | 'bodyWeight'
  /** Letter spacing of the viewer's large page titles; `0` for a brand that is not tracked in */
  | 'displayTracking'
  /** Letter spacing of the viewer's small uppercase labels (sidebar groups, breadcrumb, page kicker, "On this page"); `0` without it */
  | 'labelTracking'
  /** Font size of the viewer's captions and notes (13px without it) */
  | 'captionSize'
  /** Vertical padding of a page's sections on screen (2rem without it) */
  | 'sectionGap'
  /** How long the viewer's own transitions take (hover, focus and color changes) */
  | 'motionDuration'
  /** The curve of the viewer's own transitions */
  | 'motionEasing';

export type BrandTheme = Partial<Record<ThemeRole, string>>;

export interface LogoSet {
  onLight: string;
  onDark?: string;
  /** The id of the `logos` asset that `onLight` is, when it is one (matched by file, not by content) */
  onLightAsset?: string;
  onDarkAsset?: string;
  /** The ink that asset's sidecar declares, as a CSS color. Absent: the file is judged as black on light (`onLight`) or white on dark (`onDark`) */
  onLightInk?: string;
  onDarkInk?: string;
}
