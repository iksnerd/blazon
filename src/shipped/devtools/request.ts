import { buildJob, Cannot } from '../shared/plugin.js';
import { FINDING_CODES } from './codes.js';

/** The plugin's name, which blazon's config names it by, and the prefix of its finding codes */
export const NAME = 'blazon.devtools';

export const MANIFEST = {
  finding_codes: FINDING_CODES,
  v: 2,
  roles: ['build'],
  title: 'Developer tools',
  description: "Writes the files a developer tool's brand needs from its tokens and logo: terminal themes, a CLI color palette, a README banner and badges.",
  version: '1.0.0',
  timeout_ms: 60000,
  env: [],
};

export { Cannot };

/** What one build request asks: the site the logo files are read from, where to write, the brand, and the options as given. */
export interface Job {
  siteDir: string;
  outDir: string;
  brand: unknown;
  options: unknown;
}

/** The job a build request asks for, or Cannot with the reason (NeedsSite when there is no site, as under blazon tokens). The options are checked later, and wrong ones are findings. */
export function jobFor(text: string): Job {
  return buildJob(text);
}
