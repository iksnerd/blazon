import { buildJob, Cannot } from '../shared/plugin.js';
import { FINDING_CODES } from './codes.js';

/** The plugin's name, which blazon's config names it by, and the prefix of its finding codes */
export const NAME = 'blazon.motion';

export const MANIFEST = {
  finding_codes: FINDING_CODES,
  v: 2,
  roles: ['build'],
  title: 'Motion',
  description: "Renders brand motion video from the brand's tokens and logo: a logo sting as MP4 and as WebM with an alpha channel.",
  version: '1.0.0',
  timeout_ms: 60000,
  env: ['BLAZON_CHROME', 'BLAZON_FFMPEG', 'HOME', 'TMPDIR'],
};

export { Cannot };

/** What one build request asks: the site whose files the video reads, where to write, the brand, and the options as given. */
export interface Job {
  siteDir: string;
  outDir: string;
  brand: unknown;
  options: unknown;
}

/** The job a build request asks for, or Cannot with the reason. The options are checked later, and wrong ones are findings. */
export function jobFor(text: string): Job {
  return buildJob(text);
}
