import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, read } from '../support/spec-helpers.js';

// A plugin README is the first page an installed user, or an agent working for one, opens. Each one says how to start (blazon installed
// in the project, then `npx blazon doctor`) and keeps the notes for people changing blazon in a
// section that says it applies to a source checkout only, because an installed package has no src/ folder.
const names = fs.readdirSync(path.join(ROOT, 'plugins')).filter((name) => fs.existsSync(path.join(ROOT, 'plugins', name, 'README.md')));

describe('the README of each shipped plugin', () => {
  it('finds the shipped plugins', () => {
    expect(names.length).toBeGreaterThanOrEqual(16);
  });

  it.each(names)('%s tells a first-time user how to start', (name) => {
    const text = read(`plugins/${name}/README.md`);
    expect(text, 'a section "Install and first run"').toContain('## Install and first run');
    expect(text, 'the warning about the unrelated npx package').toContain('unrelated');
    expect(text, 'the doctor step').toContain('npx blazon doctor');
    expect(text, 'a section for people changing blazon').toContain('## Development (a blazon source checkout only)');
  });
});
