// The finding codes this plugin reports, printed in its manifest for `blazon explain` (RFC 0005 section 3.8).
export const FINDING_CODES = [
  { code: 'option-invalid', summary: 'An option in the config entry of this plugin is wrong', fix: 'Correct the option the message names; the manual lists what the plugin takes' },
  {
    code: 'file-missing',
    summary: "An asset's file is not in the built site, or its path leaves it",
    fix: 'Check that the file exists under the assets folder, then run blazon build again',
  },
  { code: 'no-size', summary: 'A file does not give its width and height, so it cannot be laid out', fix: 'Add width and height to the file' },
  { code: 'no-partnership-rule', summary: 'A logo you named states no partnership, so it gets no lockup', fix: 'State partnership in the sidecar of the logo' },
  { code: 'initiative-mark-missing', summary: "A logo's initiative.mark names an asset the brand does not have", fix: 'Point initiative.mark at an asset id of the brand' },
  { code: 'no-clear-space', summary: 'A logo you named states no clearSpace, so it gets no sheet', fix: 'State clearSpace in the sidecar of the logo' },
  {
    code: 'nothing-to-draw',
    summary: 'No logo states a partnership, an initiative or a clear space, or none could be laid out, so the kit is empty',
    fix: 'State one of them in the sidecar of a logo',
  },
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
