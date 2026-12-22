import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { loadConfig } from '../../../src/core/config/index.js';
import { compileBlazonData } from '../../../src/core/index.js';
import { inScope, readContextScope } from '../../../src/core/context-scope.js';
import { buildBrandExport } from '../../../src/core/brand/export.js';
import { surfaceProject } from '../../support/surface-project.js';

const MODIFIERS = [
  { name: 'surface', contexts: ['app', 'landing'] },
  { name: 'theme', contexts: ['light', 'dark'] },
];

describe('reading a context scope', () => {
  it('is absent when the field is', () => {
    expect(readContextScope(undefined, MODIFIERS)).toEqual({ errors: [] });
  });

  it('takes one modifier=name or a list, each once', () => {
    expect(readContextScope('surface=landing', MODIFIERS)).toEqual({ scope: ['surface=landing'], errors: [] });
    expect(readContextScope(['surface=landing', 'theme=dark', 'surface=landing'], MODIFIERS).scope).toEqual(['surface=landing', 'theme=dark']);
  });

  it('names the pairs the brand has when a modifier or a context is unknown, and keeps the known ones', () => {
    const read = readContextScope(['surface=watch', 'platform=ios', 'theme=dark'], MODIFIERS);
    expect(read.scope).toEqual(['theme=dark']);
    expect(read.errors).toHaveLength(2);
    expect(read.errors[0]).toContain('"surface=watch"');
    expect(read.errors[0]).toContain('surface=app, surface=landing, theme=light, theme=dark');
  });

  it('refuses a value that is not modifier=name', () => {
    for (const bad of ['landing', '=x', 'surface=', 3, [], [3]]) expect(readContextScope(bad, MODIFIERS).errors, JSON.stringify(bad)).toHaveLength(1);
  });

  it('says so for a brand with no modifiers', () => {
    expect(readContextScope('surface=app', []).errors[0]).toContain('no resolver modifiers');
  });

  it('does not check the names when the modifiers are not known', () => {
    expect(readContextScope('surface=watch', undefined)).toEqual({ scope: ['surface=watch'], errors: [] });
  });
});

describe('whether something is in scope', () => {
  const picked = { surface: 'landing', theme: 'light' };
  it('is, with no scope', () => {
    expect(inScope(undefined, picked)).toBe(true);
  });
  it('takes any of the contexts of one modifier', () => {
    expect(inScope(['surface=app', 'surface=landing'], picked)).toBe(true);
    expect(inScope(['surface=app'], picked)).toBe(false);
  });
  it('needs every modifier it names', () => {
    expect(inScope(['surface=landing', 'theme=dark'], picked)).toBe(false);
    expect(inScope(['surface=landing', 'theme=light'], picked)).toBe(true);
  });
});

const MARK = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>';

function scopedProject(sidecar: unknown, frontmatter: string): string {
  const root = surfaceProject();
  fs.mkdirSync(path.join(root, 'assets/logos'), { recursive: true });
  fs.mkdirSync(path.join(root, 'docs'), { recursive: true });
  fs.writeFileSync(path.join(root, 'assets/logos/mark.svg'), MARK);
  fs.writeFileSync(path.join(root, 'assets/logos/mark.json'), JSON.stringify(sidecar));
  fs.writeFileSync(path.join(root, 'docs/01-web.md'), `---\n${frontmatter}\n---\n\nText\n`);
  return root;
}

async function compiled(root: string) {
  const config = await loadConfig(root);
  return { config, data: await compileBlazonData(config, root) };
}

describe('a scope on an asset and a page', () => {
  it('is carried by the data and by brand.json', async () => {
    const root = scopedProject({ context: 'surface=landing' }, 'context: [surface=app, surface=landing]');
    const { config, data } = await compiled(root);
    expect(data.assets.logos[0]!.meta!.context).toEqual(['surface=landing']);
    expect(data.docs[0]!.context).toEqual(['surface=app', 'surface=landing']);
    const brand = buildBrandExport(data, config, root);
    expect(brand.assets[0]!.meta!.context).toEqual(['surface=landing']);
    expect(brand.pages[0]!.context).toEqual(['surface=app', 'surface=landing']);
  });

  it('leaves brand.json alone when nothing is scoped', async () => {
    const root = scopedProject({ order: 1 }, 'title: Web');
    const { config, data } = await compiled(root);
    expect('context' in buildBrandExport(data, config, root).pages[0]!).toBe(false);
  });

  it('is a context-scope-invalid error when the brand has no such context, on each file', async () => {
    const { data } = await compiled(scopedProject({ context: 'surface=watch' }, 'context: platform=ios'));
    const found = data.findings.filter((f) => f.code === 'context-scope-invalid');
    expect(found.map((f) => f.path).sort()).toEqual(['01-web.md', 'logos/mark.json']);
    // Nothing of an unknown scope is kept, so the asset and the page stay visible
    expect(data.assets.logos[0]!.meta?.context).toBeUndefined();
    expect(data.docs[0]!.context).toBeUndefined();
  });
});
