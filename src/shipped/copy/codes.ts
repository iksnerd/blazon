// The finding codes this plugin reports, printed in its manifest for `blazon explain` (RFC 0005 section 3.8).
export const FINDING_CODES = [
  { code: 'option-invalid', summary: 'An option of the copy rules is wrong; that option is left out and the others stay', fix: 'Correct the option the message names' },
  {
    code: 'avoided-term',
    summary: 'A term the brand avoids appears in a page or a sidecar',
    fix: 'Rewrite the text as the finding advises, or narrow the group with only or skip',
  },
  { code: 'heading-case', summary: 'A heading is in title case and the brand sets headings in sentence case', fix: 'Capitalize only the first word and the names listed in names' },
  { code: 'heading-length', summary: 'A heading has more words than headings.maxWords', fix: 'Shorten the heading' },
  { code: 'sentence-length', summary: 'A sentence has more words than sentences.maxWords', fix: 'Split the sentence' },
  {
    code: 'findings-left-out',
    summary: 'There were more findings than an answer can hold, so only the first are shown, errors before warnings',
    fix: 'Fix the ones shown and run again',
  },
];
