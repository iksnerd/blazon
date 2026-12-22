import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { loadConfig } from '../../../src/core/config/index.js';
import { compileBlazonData } from '../../../src/core/index.js';
import { summarizeFindings } from '../../../src/core/checker/index.js';
import { starterFiles as allStarterFiles } from '../../../src/core/starter.js';
import { starterProject } from '../../support/init-project';
import { REPO } from '../../support/paths';
import { hasReference, referencePath } from '../../support/reference';
import { acmeChecksProject } from '../../support/acme-checks';

// `starter-file-unchanged` (RFC 0001 §4): a note for each file still byte for byte what `blazon init` wrote.

async function notes(root: string): Promise<string[]> {
  const data = await compileBlazonData(await loadConfig(root), root);
  return data.findings
    .filter((f) => f.code === 'starter-file-unchanged')
    .map((f) => f.path)
    .sort();
}

// The config, the resolver document and the agent notes are not scanned: docs/, tokens/, assets/ and fonts/ are
const NOT_SCANNED = new Set(['blazon.json', 'blazon.resolver.json', 'AGENTS.md', 'CLAUDE.md']);
const starterFiles = (): string[] => allStarterFiles().filter((f) => !NOT_SCANNED.has(f));

describe('starter-logo-unchanged', () => {
  it("warns for each configured logo that is the starter's placeholder, and not once the file is replaced", async () => {
    const root = await starterProject();
    const logos = async () => (await compileBlazonData(await loadConfig(root), root)).findings.filter((f) => f.code === 'starter-logo-unchanged');
    const before = await logos();
    expect(before.map((f) => f.severity)).toEqual(['warning', 'warning']);
    expect(before.map((f) => f.path).sort()).toEqual(['./assets/logos/placeholder-dark.svg', './assets/logos/placeholder-light.svg']);
    fs.writeFileSync(path.join(root, 'assets/logos/placeholder-dark.svg'), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"/></svg>');
    expect((await logos()).map((f) => f.path)).toEqual(['./assets/logos/placeholder-light.svg']);
  });
});

describe('starter-file-unchanged', () => {
  it('notes each file of a fresh project once, the config left out', async () => {
    const root = await starterProject();
    const found = await notes(root);
    expect(found).toEqual(starterFiles());
    expect(found).toContain('docs/01-principles.md');
    expect(found).not.toContain('blazon.json');
  });

  it('flags every placeholder until it is edited: the logos, the tokens and the pages', async () => {
    const found = await notes(await starterProject());
    for (const placeholder of [
      'assets/logos/placeholder-dark.svg',
      'assets/logos/placeholder-light.svg',
      'tokens/typography.json',
      'tokens/colors.json',
      'docs/01-principles.md',
      'docs/02-logo.md',
      'docs/04-type.md',
    ])
      expect(found, placeholder).toContain(placeholder);
    // and the type scale stays flagged while only the colors are the brand's: init's colour answer edits colors.json alone
    const root = await starterProject();
    fs.appendFileSync(path.join(root, 'tokens/colors.json'), '\n');
    const after = await notes(root);
    expect(after).not.toContain('tokens/colors.json');
    expect(after).toContain('tokens/typography.json');
    expect(after).toContain('assets/logos/placeholder-dark.svg');
  });

  it('drops the note for a file the project edited, and only that one', async () => {
    const root = await starterProject();
    const before = await notes(root);
    fs.appendFileSync(path.join(root, 'docs/01-principles.md'), '\nOur own words.\n');
    const after = await notes(root);
    expect(after).toEqual(before.filter((f) => f !== 'docs/01-principles.md'));
  });

  it('says what to do, as a note', async () => {
    const root = await starterProject();
    const data = await compileBlazonData(await loadConfig(root), root);
    const note = data.findings.find((f) => f.code === 'starter-file-unchanged' && f.path === 'docs/01-principles.md');
    expect(note).toMatchObject({ severity: 'info', message: "docs/01-principles.md is still the starter's text: replace it with the brand's own." });
  });

  it("reports none for blazon's own brand book, the starter's source", async () => {
    expect(await notes(path.join(REPO, 'examples', 'blazon'))).toEqual([]);
  });

  it('never fails a check, strict or not', async () => {
    const root = await starterProject();
    const data = await compileBlazonData(await loadConfig(root), root);
    expect(data.findings.some((f) => f.code === 'starter-file-unchanged')).toBe(true);
    expect(summarizeFindings(data.findings, { strict: true }).errors.filter((f) => f.code === 'starter-file-unchanged')).toEqual([]);
    expect(
      summarizeFindings(
        data.findings.filter((f) => f.code === 'starter-file-unchanged'),
        { strict: true },
      ).passed,
    ).toBe(true);
  });
});

describe('starter-file-unchanged in the repo examples', () => {
  it('reports none for the Acme fixture', async () => {
    expect(await notes(acmeChecksProject())).toEqual([]);
  });

  it.skipIf(!hasReference('examples/auth0'))('reports none for the reference brand', async () => {
    expect(await notes(referencePath('examples/auth0'))).toEqual([]);
  });
});
