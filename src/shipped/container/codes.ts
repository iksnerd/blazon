// The finding codes this plugin reports, printed in its manifest for `blazon explain` (RFC 0005 section 3.8).
export const FINDING_CODES = [
  { code: 'option-invalid', summary: 'The options are not an object, or hold a key; the plugin takes none', fix: 'Remove the options of the entry' },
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
