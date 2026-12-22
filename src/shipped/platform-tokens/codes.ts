// The finding codes this plugin reports, printed in its manifest for `blazon explain` (RFC 0005 section 3.8).
export const FINDING_CODES = [
  { code: 'option-invalid', summary: 'An option in the config entry of this plugin is wrong', fix: 'Correct the option the message names; the manual lists what the plugin takes' },
  { code: 'filter-unmatched', summary: 'An include or exclude entry matches no token', fix: 'Check the spelling: it matches a whole name or a group of names' },
  { code: 'tokens-skipped', summary: 'Tokens of types the plugin does not write were not written' },
  { code: 'typography-unreadable', summary: 'A typography, fontFamily or fontWeight token cannot be read, so it is left out', fix: 'Give it a readable fontSize and parts' },
  {
    code: 'gradient-unreadable',
    summary: 'A gradient has fewer than two stops, or a stop that cannot be read, so it is left out',
    fix: 'Give it two or more stops with a color and a position',
  },
  {
    code: 'motion-unreadable',
    summary: 'A duration or cubicBezier token cannot be read, so it is left out',
    fix: 'Write a duration in ms or s, and a curve as four numbers with the first and third within 0 and 1',
  },
  { code: 'border-style-dropped', summary: 'A border style other than solid cannot be carried; only the width is written' },
  { code: 'color-unreadable', summary: 'A color token is not a color the plugin can read, so it is left out', fix: 'Write a CSS color value' },
  { code: 'color-out-of-gamut', summary: 'A color is outside sRGB, so each channel was clamped', fix: 'Pick a color inside sRGB' },
  { code: 'dimension-unreadable', summary: 'A dimension or border width is not in px or rem, so it is left out', fix: 'Write it in px or rem' },
  { code: 'name-collision', summary: 'Two tokens make the same name on a platform, so the later one got a number', fix: 'Rename one of the tokens' },
  { code: 'name-reserved', summary: "A token's name is a keyword on a platform, so it got a suffix", fix: 'Rename the token' },
  { code: 'dark-ambiguous', summary: 'Two modifiers each have a context with the dark name, so no dark values were written', fix: 'Rename one of the contexts' },
  { code: 'dark-unmatched', summary: 'The dark context sets a color the main tokens do not have, so it is left out', fix: 'Add the color to the main tokens' },
  { code: 'dark-dimensions-ignored', summary: 'The dark context changes dimensions, which are written once with the main values' },
  { code: 'dark-empty', summary: 'The dark context changes no color, so no dark values were written' },
  { code: 'no-tokens', summary: 'The brand has no color, dimension, typography, gradient or motion token to write' },
  {
    code: 'findings-left-out',
    summary: 'There were more findings than an answer can hold, so only the first are shown, errors before warnings',
    fix: 'Fix the ones shown and run again',
  },
];
