// The finding codes this plugin reports, printed in its manifest for `blazon explain` (RFC 0005 section 3.8).
export const FINDING_CODES = [
  { code: 'option-invalid', summary: 'An option in the config entry of this plugin is wrong', fix: 'Correct the option the message names; the manual lists what the plugin takes' },
  { code: 'text-too-long', summary: 'A title or subtitle is over its character limit, or does not fit its box', fix: 'Shorten it' },
  { code: 'missing-token', summary: 'A theme role the template needs is absent, or is not a hex or rgb() color', fix: 'Set the role to a hex or rgb() color' },
  { code: 'missing-logo', summary: 'The logo the video needs is not set, or is not an image in the built site', fix: 'Set logo.onDark, or logo.onLight for a light video' },
  { code: 'missing-text', summary: 'The video needs a title and neither it nor the brand has one', fix: 'Give the video a title' },
  {
    code: 'text-contrast',
    summary: 'The text of a video has under 4.5:1 contrast on its surface; on a lower third it is an error and the video is not drawn',
    fix: 'Change the theme colors',
  },
  { code: 'logo-contrast', summary: "The logo's ink is under 3:1 against the surface; the video is still made", fix: 'Use a logo variant made for that surface' },
  {
    code: 'font-fallback',
    summary: 'A font role names a font that was not loaded, so the text is set in the fallback of its stack',
    fix: 'Add a { family, file } entry to the fonts of blazon.json',
  },
  { code: 'ffmpeg-missing', summary: 'ffmpeg cannot be started', fix: 'Install ffmpeg or set BLAZON_FFMPEG' },
  { code: 'ffmpeg-failed', summary: 'ffmpeg stopped before it finished; the message holds what it said', fix: 'Install a current ffmpeg or set BLAZON_FFMPEG' },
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
