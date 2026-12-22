// The finding codes this plugin reports, printed in its manifest for `blazon explain` (RFC 0005 section 3.8).
export const FINDING_CODES = [
  { code: 'option-invalid', summary: 'An option in the config entry of this plugin is wrong', fix: 'Correct the option the message names; the manual lists what the plugin takes' },
  {
    code: 'file-missing',
    summary: "An asset's file is not in the built site, or its path leaves it",
    fix: 'Check that the file exists under the assets folder, then run blazon build again',
  },
  { code: 'axis-not-held', summary: 'A logo lacks a symmetry axis that require names', fix: 'Correct the drawing, or remove the axis from require' },
  { code: 'not-measured', summary: 'A logo could not be measured; the message says why', fix: 'Supply a plain SVG with filled shapes, or a PNG or WebP' },
  { code: 'raster-skipped', summary: 'A PNG or WebP was not measured because there is no browser to read it with', fix: 'Install Chrome or set BLAZON_CHROME' },
  { code: 'off-grid', summary: 'Points of an SVG sit off the stated grid', fix: 'Move the points onto the grid, or correct grid' },
  { code: 'reading-limited', summary: 'Something in a measured SVG was not read, so a score may be off' },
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
