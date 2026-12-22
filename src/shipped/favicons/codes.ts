// The finding codes this plugin reports, printed in its manifest for `blazon explain` (RFC 0005 section 3.8).
export const FINDING_CODES = [
  { code: 'option-invalid', summary: 'An option in the config entry of this plugin is wrong', fix: 'Correct the option the message names; the manual lists what the plugin takes' },
  { code: 'min-size', summary: 'In a 16 px favicon the symbol is smaller than the minSize of its sidecar', fix: 'Use a simpler symbol for small sizes' },
  {
    code: 'contrast',
    summary: 'The favicon has under 3:1 contrast on a light or dark tab, or the symbol on the app icon ground',
    fix: 'Pick a color or ground with more contrast',
  },
  { code: 'maskable-safe-zone', summary: 'The symbol reaches past the safe circle of a maskable icon, so a launcher mask may cut it', fix: 'Lower share.app' },
  { code: 'adaptive-safe-zone', summary: "The symbol reaches past the safe circle of Android's adaptive icon", fix: 'Lower share.app' },
  { code: 'symbol-not-drawn', summary: 'Nothing of the symbol is drawn in the Android layer', fix: "Check the symbol's viewBox" },
  { code: 'supplied', summary: 'A file the project supplies is used in place of the drawn one' },
  {
    code: 'needs-site',
    summary: 'The call had no built site, as under blazon tokens, so nothing was written',
    fix: 'Run blazon build, which builds the site and then runs the plugin',
  },
  {
    code: 'network-blocked',
    summary: 'A page the plugin draws asked for an address on the network that was refused or could not be read',
    fix: "Put the file in the brand's own assets and name it there; a web font is a { family, file } entry of the fonts config",
  },
  {
    code: 'findings-left-out',
    summary: 'There were more findings than an answer can hold, so only the first are shown, errors before warnings',
    fix: 'Fix the ones shown and run again',
  },
];
