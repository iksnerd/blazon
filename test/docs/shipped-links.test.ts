import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, read } from '../support/spec-helpers.js';

// The npm package holds only what package.json `files` lists, plus the root README.md, LICENSE and package.json that npm always adds.
// A relative link in a shipped page to anything else is dead for whoever installed blazon, so the page links the file by its address
// in the public repository (https://github.com/iksnerd/blazon) instead.
const ALWAYS_SHIPPED = ['README.md', 'LICENSE', 'package.json'];
const LINK = /\]\((?!https?:|#|mailto:)([^)\s#]+)/g;

const entries = [...(JSON.parse(read('package.json')) as { files: string[] }).files, ...ALWAYS_SHIPPED];

// The pre-commit hook tests a snapshot with no .git, so the set is read from the folders, not from git.
function walk(relative: string): string[] {
  const full = path.join(ROOT, relative);
  if (!fs.existsSync(full)) return [];
  if (!fs.statSync(full).isDirectory()) return [relative];
  return fs.readdirSync(full).flatMap((name) => (name === 'node_modules' ? [] : walk(path.posix.join(relative, name))));
}
const shipped = new Set(entries.flatMap(walk));
const isShipped = (target: string) => shipped.has(target) || [...shipped].some((file) => file.startsWith(`${target.replace(/\/$/, '')}/`));

// README.md is shipped but is the repository's front page, with links into the repository by design.
const pages = [...shipped].filter((file) => file.endsWith('.md') && file !== 'README.md');

describe('relative links in the shipped markdown', () => {
  it('point only at files that are in the package', () => {
    const dead = pages.flatMap((file) =>
      [...read(file).matchAll(LINK)]
        .map((match) => match[1]!)
        .filter((target) => !isShipped(path.posix.normalize(path.posix.join(path.posix.dirname(file), target))))
        .map((target) => `${file} -> ${target}`),
    );
    expect(dead, 'these links are dead for an installed blazon; link it by its GitHub address instead').toEqual([]);
  });
});
