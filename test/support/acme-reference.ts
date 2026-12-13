import path from 'node:path';
import { REPO } from './paths.js';
import { copyProject } from './examples.js';

// The Acme fixture is an invented brand with the pages, tokens and assets the viewer draws (test/fixtures/acme-reference). It is tracked, so the
// viewer tests that need a full brand run in every checkout, unlike the ones that need a third party's reference material (reference.ts).

/** The folder of the fixture. Read it, never build in it: a build writes dist/ there. */
export const ACME_ROOT = path.join(REPO, 'test/fixtures/acme-reference');

/** A temporary copy of the fixture, without dist, node_modules and .blazon. */
export function acmeProject(): string {
  return copyProject(ACME_ROOT);
}
