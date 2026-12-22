// The finding codes this plugin reports, printed in its manifest for `blazon explain` (RFC 0005 section 3.8).
export const FINDING_CODES = [
  { code: 'option-invalid', summary: 'An option in the config entry of this plugin is wrong', fix: 'Correct the option the message names; the manual lists what the plugin takes' },
  {
    code: 'file-missing',
    summary: "A logo's file is not in the built site, or its path leaves it, so the logo is left out",
    fix: 'Check that the file exists under the assets folder, then build again',
  },
  { code: 'press-left-out', summary: 'A press file needs review, or is generated and not reviewed, so it is not in the kit', fix: 'Review the file and set its review status' },
  { code: 'press-no-alt', summary: 'A press file states no alt in its sidecar', fix: 'Add alt, one plain line, to the sidecar' },
  {
    code: 'include-missing',
    summary: 'An included plugin left no file in its folder, so nothing from it is in the kit',
    fix: 'List that plugin before blazon.press-kit in plugins',
  },
  {
    code: 'include-stale',
    summary: 'An included file is older than the build tokens, so it is from an earlier build',
    fix: 'List its plugin before blazon.press-kit in plugins, or delete the old folder',
  },
  { code: 'logo-left-out', summary: 'A logo needs review, or is generated and not reviewed, so it is not in the kit', fix: 'Review the logo and set its review status' },
  { code: 'logo-none', summary: 'No logo is ready to go in the kit', fix: 'Add a logo asset, or finish its review' },
  { code: 'logo-no-variant', summary: 'No logo in the kit is made for light backgrounds, or none for dark ones', fix: 'Add a logo variant for that background' },
  { code: 'logo-background-unstated', summary: 'A logo states no background, so a reader of the kit must choose', fix: 'State the background in the sidecar of the logo' },
  { code: 'color-left-out', summary: 'A color token needs review, so it is not in the kit', fix: 'Review it, or set the unreviewed option to true' },
  { code: 'color-not-hex', summary: 'A color is not hex or rgb(), so the kit gives it as written' },
  { code: 'color-none', summary: 'The brand has no color token, so the kit carries no colors' },
  { code: 'font-license-unstated', summary: 'A font has no license stated in the brand data', fix: 'State the license on the token, or add a license file beside the font file' },
  { code: 'font-none', summary: 'The brand names no font it ships or loads, so the kit has no fonts.txt' },
  { code: 'about-no-description', summary: 'The brand has no description, so about.txt says none is set', fix: 'Set the description of the brand' },
  { code: 'pdf-skipped', summary: 'The PDF is not in the kit: no Chrome, or it could not be drawn', fix: 'Install Chrome or set BLAZON_CHROME' },
  { code: 'pdf-font-fallback', summary: 'A family the brand names is not embedded as a font file, so the PDF is not set in it', fix: 'Add the font file to the fonts config' },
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
