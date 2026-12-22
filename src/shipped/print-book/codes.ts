// The finding codes this plugin reports, printed in its manifest for `blazon explain` (RFC 0005 section 3.8).
export const FINDING_CODES = [
  { code: 'option-invalid', summary: 'An option in the config entry of this plugin is wrong', fix: 'Correct the option the message names; the manual lists what the plugin takes' },
  { code: 'page-count', summary: 'The PDF does not have the number of pages the page laid out' },
  { code: 'slide-clipped', summary: 'Content of a slide does not fit and is cut off', fix: 'Shorten or split the content the message names' },
  {
    code: 'favicons-not-in-site',
    summary: 'The favicons were made but the site has no copy, so the book has no Favicons chapter',
    fix: 'List blazon.favicons before blazon.print-book in plugins',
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
