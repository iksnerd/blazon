// The finding codes this plugin reports, printed in its manifest for `blazon explain` (RFC 0005 section 3.8).
export const FINDING_CODES = [
  { code: 'variable-duplicate', summary: 'Two tokens with different values write one Tailwind variable or utility', fix: 'Rename one of the tokens' },
  { code: 'option-invalid', summary: 'The entry gives an option, which this plugin does not take, or options is not an object', fix: 'Remove the options of the entry' },
  {
    code: 'findings-left-out',
    summary: 'There were more findings than an answer can hold, so only the first are shown, errors before warnings',
    fix: 'Fix the ones shown and run again',
  },
];
