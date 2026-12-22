import { buildJob, Cannot } from '../shared/plugin.js';
import { FINDING_CODES } from './codes.js';

/** The plugin's name, which blazon's config names it by, and the prefix of its finding codes */
export const NAME = 'blazon.press-kit';

export const MANIFEST = {
  finding_codes: FINDING_CODES,
  v: 2,
  roles: ['build'],
  title: 'Press kit',
  description: "Packs the brand's logos, colors, fonts and boilerplate for outsiders into one folder and one zip, with an optional one-page PDF.",
  version: '1.0.0',
  timeout_ms: 60000,
  env: ['BLAZON_CHROME', 'HOME', 'TMPDIR'],
};

export { Cannot };

/** What one build request asks: the site whose files the kit reads, where to write, the brand, and the options as given. */
export interface Job {
  siteDir: string;
  outDir: string;
  /** Where the folders of the plugins listed before this one are */
  tokensDir?: string;
  brand: unknown;
  options: unknown;
}

/** The job a build request asks for, or Cannot with the reason. The options are checked later, and wrong ones are findings. */
export function jobFor(text: string): Job {
  return buildJob(text);
}
