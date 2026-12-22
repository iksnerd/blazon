// The finding codes this plugin reports, printed in its manifest for `blazon explain` (RFC 0005 section 3.8).
export const FINDING_CODES = [
  { code: 'card-text-contrast', summary: 'The headline is under 4.5:1 even with the strongest scrim', fix: 'Pick another background or text color' },
  { code: 'card-text-overflow', summary: 'The headline does not fit the safe area at the smallest type step', fix: 'Shorten it or use a larger format' },
  {
    code: 'card-logo-clear-space',
    summary: 'The logo or its clear space leaves the card, or the text is inside that space',
    fix: 'Use a larger format, a smaller logoWidth or a shorter headline',
  },
  {
    code: 'card-text-logo-overlap',
    summary: 'The text hangs from the same edge as the logo and is inside its clear space',
    fix: 'Move the logo, narrow it, or shorten the headline',
  },
  { code: 'card-text-keep-clear', summary: 'A line of text reaches into an area kept clear', fix: 'Shorten or narrow the text, or move it with anchor and align' },
  { code: 'card-logo-keep-clear', summary: 'The logo reaches into an area kept clear', fix: 'Move it with logoCorner, or narrow it with logoWidth' },
  {
    code: 'card-logo-contrast',
    summary: 'The logo is under 3:1 against the picture under it',
    fix: 'Use a logo variant for that surface, move the logo, or pick another background',
  },
  { code: 'card-logo-width-clamped', summary: 'logoWidth is under the minSize of the logo, so the minimum is used', fix: 'Raise logoWidth' },
  { code: 'card-logo-corner-unlisted', summary: 'The logo is in a corner its placement does not list', fix: 'Change logoCorner, or list the corner in placement' },
  { code: 'card-background-generated-unreviewed', summary: 'The background is generated and has not been reviewed', fix: 'Review it and set review.status to ok' },
  { code: 'card-background-small', summary: 'The background has fewer pixels than the card, so it is enlarged', fix: 'Use a larger image or an SVG' },
  { code: 'card-option-invalid', summary: 'An option of a card is wrong, so the card is not drawn', fix: 'Correct the option the message names' },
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
