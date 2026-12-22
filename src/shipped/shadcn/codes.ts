// The finding codes this plugin reports, printed in its manifest for `blazon explain` (RFC 0005 section 3.8).
export const FINDING_CODES = [
  { code: 'token-missing', summary: 'A pick in variables names a path that is not a token, so the variable falls back to its role', fix: 'Point it at a token that exists' },
  { code: 'option-invalid', summary: 'An option of the plugin is wrong', fix: 'Correct the option the message names' },
  {
    code: 'format-unconverted',
    summary: 'A variable is not a color the chosen format can write, so the authored value is kept',
    fix: 'Write it as a color, or set format to as-authored',
  },
  { code: 'chart-group-short', summary: 'The chart group has fewer than five color tokens', fix: 'Add color tokens to the chart group' },
  {
    code: 'destructive-duplicate',
    summary: 'destructive is the same color as primary, accent or ring',
    fix: 'Point variables.destructive at another color, or list the pair in allowSame',
  },
  {
    code: 'destructive-foreground-missing',
    summary: 'destructive is supplied and destructive-foreground is not',
    fix: 'Set variables.destructive-foreground if a component uses that class',
  },
  {
    code: 'findings-left-out',
    summary: 'There were more findings than an answer can hold, so only the first are shown, errors before warnings',
    fix: 'Fix the ones shown and run again',
  },
];
