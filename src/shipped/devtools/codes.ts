// The finding codes this plugin reports, printed in its manifest for `blazon explain` (RFC 0005 section 3.8).
export const FINDING_CODES = [
  { code: 'option-invalid', summary: 'An option in the config entry of this plugin is wrong', fix: 'Correct the option the message names; the manual lists what the plugin takes' },
  { code: 'ansi-unset', summary: 'ansi is not set, so the terminal themes and the palette are not written', fix: 'Set the ansi option to map each terminal slot to a color token' },
  { code: 'ansi-contrast', summary: 'A terminal color has too little contrast against the background in one variant', fix: 'Point the slot at a token with more contrast' },
  { code: 'banner-unset', summary: 'The banner has no tagline, so none was drawn', fix: 'Set banner.tagline' },
  { code: 'badges-unset', summary: 'The badges list is not set or empty, so no badge was drawn', fix: 'List at least one badge in badges' },
  { code: 'badge-contrast', summary: "A badge's label or message has less than 4.5:1 contrast on its fill", fix: 'Give the badge a color token with more contrast' },
  { code: 'logo-missing', summary: 'The banner for a light or a dark surface has no usable SVG logo, so it is not drawn', fix: 'Set logo.onLight or logo.onDark to an SVG file' },
  {
    code: 'needs-site',
    summary: 'The call had no built site, as under blazon tokens, so nothing was written',
    fix: 'Run blazon build, which builds the site and then runs the plugin',
  },
  {
    code: 'findings-left-out',
    summary: 'There were more findings than an answer can hold, so only the first are shown, errors before warnings',
    fix: 'Fix the ones shown and run again',
  },
];
