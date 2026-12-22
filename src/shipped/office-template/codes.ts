// The finding codes this plugin reports, printed in its manifest for `blazon explain` (RFC 0005 section 3.8).
export const FINDING_CODES = [
  { code: 'option-invalid', summary: 'An option in the config entry of this plugin is wrong', fix: 'Correct the option the message names; the manual lists what the plugin takes' },
  {
    code: 'file-missing',
    summary: "An asset's file is not in the built site, or its path leaves it",
    fix: 'Check that the file exists under the assets folder, then run blazon build again',
  },
  { code: 'color-role-missing', summary: 'A theme role the template needs is absent or not a color, so a default is used', fix: 'Set the role to a hex or rgb() color' },
  { code: 'low-contrast', summary: 'The text color has under 4.5:1 contrast on the background', fix: 'Change the text or background color' },
  { code: 'font-fallback', summary: 'A font role names no font, so the theme uses Arial', fix: 'Set fontDisplay and fontBody' },
  {
    code: 'font-not-embedded',
    summary: 'The theme names a font a template cannot carry and not every computer has',
    fix: 'Install the font on each computer that opens the template',
  },
  { code: 'logo-none', summary: 'The brand has no logo asset, so the template carries none', fix: 'Add a logo asset' },
  { code: 'logo-no-variant', summary: 'No logo is made for the light surfaces, or for the dark ones', fix: 'Add a logo variant for that surface' },
  { code: 'logo-denied', summary: 'A logo.deny rule forbids the logo a surface would carry', fix: 'Allow another logo on that surface, or change the deny rule' },
  { code: 'logo-no-size', summary: 'A logo does not give its width and height, so it cannot be placed', fix: 'Add width and height to the file' },
  { code: 'logo-no-clear-space', summary: 'A logo states no clear space, so a quarter of its height is kept clear', fix: 'State clearSpace in the sidecar of the logo' },
  { code: 'logo-not-vector', summary: 'An SVG logo is too complex to become shapes and is embedded as a picture', fix: 'Simplify the SVG: no transform, stroke, gradient or text' },
  { code: 'logo-format-unsupported', summary: 'The format of a logo is not SVG, PNG, JPEG or GIF', fix: 'Supply the logo as SVG, PNG, JPEG or GIF' },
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
