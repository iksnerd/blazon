// The finding codes this plugin reports, printed in its manifest for `blazon explain` (RFC 0005 section 3.8).
export const FINDING_CODES = [
  { code: 'option-unknown', summary: 'The options hold a key other than skip', fix: 'Remove the key' },
  { code: 'option-invalid', summary: 'The options are not an object, or skip is not a list of text', fix: 'Give skip as a list of asset categories' },
  { code: 'skip-unknown', summary: 'A name in skip is no asset category of the brand, so nothing is left out for it', fix: 'Use one of the categories the message lists' },
  {
    code: 'font-not-used',
    summary: 'A font file cannot be used: variable, italic, a collection, a license that forbids embedding, or not a font',
    fix: 'Supply a static, upright font file whose license allows embedding',
  },
  {
    code: 'favicons-not-drawn',
    summary: 'The favicons.json beside the plugin is for a symbol the brand does not have, so the deck has no Favicons part',
    fix: 'List blazon.favicons before blazon.brand-deck in plugins and build again',
  },
  { code: 'page-count', summary: 'The PDF does not have the planned number of pages' },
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
