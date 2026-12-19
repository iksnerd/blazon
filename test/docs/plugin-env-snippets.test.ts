import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, read, walk } from '../support/spec-helpers.js';

// A shipped plugin starts with an empty environment, and blazon refuses to run one whose manifest lists a variable its
// entry in `blazon.json` does not approve in `env`. A snippet that adds such a plugin without `env` fails a first-time
// user with `plugin-failed`, so every snippet carries the list its manifest needs.

/** The variable names a shipped plugin's manifest lists, read from its source, by plugin name. */
function manifestEnv(): Map<string, string[]> {
  const found = new Map<string, string[]>();
  for (const folder of fs.readdirSync(path.join(ROOT, 'src/shipped'))) {
    for (const file of ['request.ts', 'main.ts']) {
      const full = path.join(ROOT, 'src/shipped', folder, file);
      if (!fs.existsSync(full)) continue;
      const list = fs.readFileSync(full, 'utf-8').match(/^\s*env: \[([^\]]*)\]/m);
      if (list === null) continue;
      found.set(
        `blazon.${folder}`,
        [...list[1]!.matchAll(/'([^']+)'/g)].map((m) => m[1]!),
      );
    }
  }
  return found;
}

/** The text of the JSON object that holds the `"name"` at `at`: from the `{` before it to its closing `}`. */
function entryAround(text: string, at: number): string {
  let depth = 0;
  let start = at;
  for (; start >= 0; start--) {
    if (text[start] === '}') depth++;
    if (text[start] === '{') {
      if (depth === 0) break;
      depth--;
    }
  }
  depth = 0;
  for (let end = start; end < text.length; end++) {
    if (text[end] === '{') depth++;
    if (text[end] === '}' && --depth === 0) return text.slice(start, end + 1);
  }
  return text.slice(start);
}

/** Each plugin entry in the JSON of a document: a fenced block of a Markdown file, or the whole of a `.json` file. */
function entriesIn(file: string): { name: string; text: string }[] {
  const raw = read(file);
  const blocks = file.endsWith('.json') ? [raw] : [...raw.matchAll(/```json\n([\s\S]*?)```/g)].map((m) => m[1]!);
  return blocks.flatMap((block) => [...block.matchAll(/"name":\s*"(blazon\.[a-z0-9-]+)"/g)].map((m) => ({ name: m[1]!, text: entryAround(block, m.index!) })));
}

const needs = [...manifestEnv()].filter(([, names]) => names.length > 0);
const documents = [
  'README.md',
  'examples/blazon/blazon.json',
  ...walk('docs/manual').filter((file) => file.endsWith('.md')),
  ...walk('plugins').filter((file) => file.endsWith('README.md')),
];

describe('the plugin entries in the docs and the starter', () => {
  it('finds the manifests that list variables', () => {
    expect(needs.map(([name]) => name)).toEqual(expect.arrayContaining(['blazon.favicons', 'blazon.print-book', 'blazon.social-cards', 'blazon.motion-3d']));
  });

  it.each(documents)('%s approves the variables of each plugin it adds', (file) => {
    const missing: string[] = [];
    for (const { name, text } of entriesIn(file)) {
      const manifest = manifestEnv().get(name);
      if (manifest === undefined || manifest.length === 0) continue;
      if (!text.includes('"env"') || manifest.some((variable) => !text.includes(`"${variable}"`)))
        missing.push(`${name} needs env ${JSON.stringify(manifest)}: ${text.replace(/\s+/g, ' ').slice(0, 90)}`);
    }
    expect(missing).toEqual([]);
  });

  it.each(['README.md', 'docs/manual/01-getting-started.md'])('%s says an added blazon.print-book entry needs env', (file) => {
    const text = read(file);
    const at = text.indexOf('such as `blazon.print-book`');
    expect(at, 'the sentence that suggests blazon.print-book').toBeGreaterThan(-1);
    expect(text.slice(at, at + 400)).toContain('`env`');
  });
});
