import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';

// The viewer's motion rules, kept by a scan of its source: no transition of every property, no ease-in (it starts slow and feels late), no
// scale from zero (nothing in the world appears from nothing), no motion in the print book, and the shared motion files play only for
// a reader who has not asked for less motion.

const viewer = path.resolve(process.cwd(), 'src/viewer');

function files(dir: string, extensions: string[]): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return files(full, extensions);
    return extensions.some((extension) => entry.name.endsWith(extension)) ? [full] : [];
  });
}

const stripComments = (text: string) => text.replace(/\/\*[^]*?\*\//g, '').replace(/(^|[^:'"`])\/\/[^\n]*/g, '$1');
const read = (file: string) => stripComments(fs.readFileSync(file, 'utf8'));
const relative = (file: string) => path.relative(viewer, file);

const sources = files(viewer, ['.css', '.tsx']).map((file) => ({ name: relative(file), text: read(file) }));

// Each pattern is a thing a motion rule must not say. `ease-in` is matched only as a whole word, so `ease-in-out` passes.
const forbidden: Array<[string, RegExp]> = [
  ['transition-all', /transition-all/],
  ['transition: all', /transition(-property)?:\s*all\b/],
  ['ease-in', /(?<![\w-])ease-in(?![\w-])/],
  ['scale(0)', /scale\(\s*0\s*[,)]/],
  ['scale-0', /(?<![\w-])scale-0(?![\w-])/],
];

describe('the viewer source', () => {
  it('has files to scan', () => {
    expect(sources.length).toBeGreaterThan(20);
    expect(sources.map((source) => source.name)).toContain('index.css');
  });

  for (const [label, pattern] of forbidden) {
    it(`never says ${label}`, () => {
      const hits = sources.filter((source) => pattern.test(source.text)).map((source) => source.name);
      expect(hits).toEqual([]);
    });
  }

  it('has no motion in the print book', () => {
    const printSources = sources.filter((source) => source.name.startsWith(path.join('pages', 'print') + path.sep));
    expect(printSources.length).toBeGreaterThan(0);
    const hits = printSources.filter((source) => /transition|animation|@keyframes/.test(source.text)).map((source) => source.name);
    expect(hits).toEqual([]);
  });
});

// Removes the blocks that are allowed at the top level of a motion file: keyframes, and a prefers-reduced-motion media query. What is
// left must be empty, so a rule that moves for everyone fails. Braces are counted, so a media query that holds rules is removed whole.
function withoutAllowedBlocks(text: string): string {
  let rest = text;
  for (const start of [/@keyframes\s+[\w-]+\s*\{/, /@media\s*\(prefers-reduced-motion:\s*(?:no-preference|reduce)\)\s*\{/]) {
    for (let match = start.exec(rest); match; match = start.exec(rest)) {
      let depth = 1;
      let end = match.index + match[0].length;
      while (depth > 0 && end < rest.length) {
        if (rest[end] === '{') depth++;
        if (rest[end] === '}') depth--;
        end++;
      }
      rest = rest.slice(0, match.index) + rest.slice(end);
    }
  }
  return rest.trim();
}

// The app shell (header and sidebar) sits outside `main`, so its motion cannot be scoped by `main:not([data-print-book])`. It needs no
// scope: the print route returns the print book before the shell is built (App.tsx), never starts a view transition, and the print pages
// carry none of these attributes. These are the only selectors motion-a.css may use for it.
const SHELL_SELECTORS = [
  /^html\[data-vt(='[a-z]+')?\]::view-transition-(old|new|group)\((root|blazon-page)\)$/,
  /^::view-transition-group\(nav-bar\)$/,
  /^html\[data-vt='route'\] \[data-nav-bar\]$/,
  /^\[data-theme-icon\](\[[^\]]+\])*$/,
  /^\[data-accent-rule\](\[[^\]]+\])*$/,
  /^html\[data-instant\] \[data-slot='[a-z-]+'\]$/,
];
const isShellSelector = (selector: string) => SHELL_SELECTORS.some((pattern) => pattern.test(selector));

// A comma inside parentheses, as in `:not(:disabled, [aria-haspopup])`, does not separate two selectors.
function splitTopLevel(list: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const char of list) {
    if (char === '(') depth++;
    if (char === ')') depth--;
    if (char === ',' && depth === 0) {
      parts.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  parts.push(current);
  return parts;
}

function selectorsOf(name: string): string[] {
  return [
    ...read(path.join(viewer, name))
      .replace(/@[^{;]*\{/g, '{')
      .matchAll(/([^{}]+)\{/g),
  ]
    .flatMap((match) => splitTopLevel(match[1]!))
    .map((selector) => selector.trim())
    .filter((selector) => selector && !/^(from|to|\d+%)/.test(selector));
}

describe('the motion files', () => {
  for (const name of ['motion.css', 'motion-a.css', 'motion-b.css', 'motion-c.css']) {
    it(`${name} holds only keyframes and prefers-reduced-motion rules`, () => {
      expect(withoutAllowedBlocks(read(path.join(viewer, name)))).toBe('');
    });
  }

  it('every rule in them that moves is scoped away from the print book', () => {
    for (const name of ['motion.css', 'motion-a.css', 'motion-b.css', 'motion-c.css']) {
      const unscoped = selectorsOf(name).filter(
        (selector) => !selector.includes('main:not([data-print-book])') && !/:not\([^)]*\bmain \*\)$/.test(selector) && !isShellSelector(selector),
      );
      expect(unscoped, name).toEqual([]);
    }
  });

  it('lets only motion-a.css name the app shell, and only by the selectors it needs', () => {
    for (const name of ['motion.css', 'motion-b.css', 'motion-c.css']) {
      expect(selectorsOf(name).filter(isShellSelector), name).toEqual([]);
    }
  });

  it('is imported by index.css in the order motion, a, b, c', () => {
    const css = fs.readFileSync(path.join(viewer, 'index.css'), 'utf8');
    const order = ['./motion.css', './motion-a.css', './motion-b.css', './motion-c.css'].map((file) => css.indexOf(`@import '${file}'`));
    expect(order.every((index) => index > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });
});

describe('the app shell (header and sidebar) outside main: print has no shell, so its selectors need no print scope', () => {
  const app = fs.readFileSync(path.join(viewer, 'App.tsx'), 'utf8');

  it('returns the print book before the shell is built', () => {
    expect(app.indexOf('isPrintRoute(hash)')).toBeGreaterThan(0);
    expect(app.indexOf('isPrintRoute(hash)')).toBeLessThan(app.indexOf('<SidebarProvider'));
  });

  it('is not in any print page', () => {
    const attributes = /data-(nav-bar|theme-icon|accent-rule|instant|vt)\b/;
    const hits = sources.filter((source) => source.name.startsWith(path.join('pages', 'print') + path.sep) && attributes.test(source.text));
    expect(hits.map((source) => source.name)).toEqual([]);
  });
});
