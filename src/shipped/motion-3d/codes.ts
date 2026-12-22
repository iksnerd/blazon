// The finding codes this plugin reports, printed in its manifest for `blazon explain` (RFC 0005 section 3.8).
export const FINDING_CODES = [
  { code: 'option-invalid', summary: 'An option in the config entry of this plugin is wrong', fix: 'Correct the option the message names; the manual lists what the plugin takes' },
  { code: 'missing-token', summary: 'A theme role the clip needs is absent, or is not a hex or rgb() color', fix: 'Set the role to a hex or rgb() color' },
  { code: 'missing-logo', summary: 'The logo the clip needs is not set, or is not an image in the built site', fix: 'Set logo.onDark, or logo.onLight for a light clip' },
  { code: 'logo-contrast', summary: "The logo's ink is under 3:1 against the surface; the clip is still made", fix: 'Use a logo variant made for that surface' },
  { code: 'logo-unsupported', summary: 'The logo cannot be drawn in 3D by the chosen preset', fix: 'Use a flat preset (eclipse, studio or minimal), which draws any logo' },
  {
    code: 'godot-missing',
    summary: 'Godot is not available, so no 3D clip was made',
    fix: 'Install Godot on a Mac with Metal or set BLAZON_GODOT, or remove blazon.motion-3d from plugins',
  },
  { code: 'ffmpeg-missing', summary: 'ffmpeg cannot be started', fix: 'Install ffmpeg or set BLAZON_FFMPEG' },
  { code: 'render-failed', summary: 'The clip could not be rendered; the message says why' },
  { code: 'render-timeout', summary: 'Rendering did not finish in time', fix: 'Lower the render resolution or quality in the options' },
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
