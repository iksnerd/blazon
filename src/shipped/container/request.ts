import { buildJob, Cannot, type BuildJob } from '../shared/plugin.js';
import { FINDING_CODES } from './codes.js';

/** The plugin's name, which blazon's config names it by, and the prefix of its finding codes */
export const NAME = 'blazon.container';

export const MANIFEST = {
  finding_codes: FINDING_CODES,
  v: 2,
  roles: ['build'],
  title: 'Container',
  description: 'Writes a folder that docker build turns into an image serving the built brand book: a Dockerfile, a Caddyfile, a copy of the site and a README.txt.',
  version: '1.0.0',
  timeout_ms: 60000,
  env: [],
};

export { Cannot };

/** What one build request asks: the site to copy, where to write, the brand, and the options as given. */
export type Job = BuildJob;

/** The job a build request asks for, or Cannot with the reason (NeedsSite when there is no site, as under blazon tokens). The options are checked later, and wrong ones are findings. */
export function jobFor(text: string): Job {
  return buildJob(text);
}
