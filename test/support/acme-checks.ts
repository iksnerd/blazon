import path from 'node:path';
import { REPO } from './paths.js';
import { copyProject } from './examples.js';

// A small invented brand ("Acme") that is tracked in the repository, so the tests that used to need a third party's brand guidelines
// (test/support/reference.ts) can run in a worktree and in CI. It has what those tests rely on: a palette with print values, usage and
// logo rules, contrast pairs and a proportion, locale contexts, a display family the book cannot load, logo files with sidecar rules,
// PNG figures, and the brand-deck and print-book plugins. Like an example, it is built and checked in a copy, never in place.

/** The folder of the fixture: the brand project beside the goldens made from it. */
export const ACME_CHECKS_ROOT = path.join(REPO, 'test/fixtures/acme-checks');

/** The brand project itself. Read it, never build in it: a build writes dist/ there. */
export const ACME_CHECKS_SOURCE = path.join(ACME_CHECKS_ROOT, 'project');

/** The expected outputs of the project (`UPDATE_GOLDEN=1` writes here). */
export const ACME_CHECKS_GOLDEN = path.join(ACME_CHECKS_ROOT, 'golden');

/** A temporary copy of the Acme project. */
export function acmeChecksProject(): string {
  return copyProject(ACME_CHECKS_SOURCE);
}
