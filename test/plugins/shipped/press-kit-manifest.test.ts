import { describe, it, expect } from 'vitest';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';
import { spawnSync } from '../../support/spawn';
import { parseOptions } from '../../../src/shipped/press-kit/options.js';
import { altOf, manifestOf } from '../../../src/shipped/press-kit/manifest.js';
import { NAME } from '../../../src/shipped/press-kit/request.js';
import { ROOT_DIR } from '../support/spec.js';
import { readIncluded } from '../../../src/shipped/press-kit/include.js';
import { tempDir } from '../../support/project';

// The press kit's manifest, the `include` option and the `press` category, run as blazon runs the plugin and read back from disk.

const ENTRY = path.join(ROOT_DIR, 'src/shipped/press-kit/main.ts');
const TSX = pathToFileURL(path.join(ROOT_DIR, 'node_modules/tsx/dist/esm/index.mjs')).href;
const SCHEMA = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'plugins/blazon.press-kit/press-kit.schema.json'), 'utf-8'));
const validate = new Ajv2020({ strict: true, allErrors: true }).compile(SCHEMA);

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 40" width="100" height="40"><rect width="100" height="40"/></svg>';
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]), Buffer.from('IHDR'), Buffer.from([0, 0, 4, 176, 0, 0, 2, 88]), Buffer.alloc(8)]);
const sha = (data: Buffer | string) => createHash('sha256').update(data).digest('hex');

const asset = (id: string, file: string, format: string, meta: object = {}, extra: object = {}) => ({ id, name: id.split('/')[1], category: id.split('/')[0], file, format, meta, ...extra });
const BRAND = {
  format: 'blazon-brand',
  version: 2,
  brand: { title: 'Acme Co', description: 'Acme makes anvils.' },
  theme: { roles: {} },
  logo: { onLight: 'brand-assets/logos/mark.svg' },
  tokens: [{ path: 'color.ink', type: 'color', value: '#1E1F21', resolvedValue: '#1E1F21' }],
  assets: [
    asset('logos/mark', 'brand-assets/logos/mark.svg', 'svg', { background: 'light', alt: 'The Acme anvil mark' }, { width: 100, height: 40 }),
    asset('press/team', 'brand-assets/press/team.png', 'png', { alt: 'The team at the forge' }, { width: 1200, height: 600 }),
    asset('press/office', 'brand-assets/press/office.png', 'png', {}, { width: 10, height: 10 }),
    asset('press/draft', 'brand-assets/press/draft.png', 'png', { alt: 'x', review: { status: 'needs-review' } }),
  ],
};

function world(options: object = {}, siblings: Record<string, Record<string, Buffer | string>> = {}) {
  const siteDir = tempDir('blazon-pk-site-');
  const tokensDir = tempDir('blazon-pk-tokens-');
  const outDir = path.join(tokensDir, 'blazon.press-kit');
  fs.mkdirSync(outDir);
  fs.mkdirSync(path.join(siteDir, 'brand-assets/logos'), { recursive: true });
  fs.mkdirSync(path.join(siteDir, 'brand-assets/press'), { recursive: true });
  fs.writeFileSync(path.join(siteDir, 'index.html'), '<html></html>');
  fs.writeFileSync(path.join(siteDir, 'brand-assets/logos/mark.svg'), SVG);
  for (const name of ['team', 'office', 'draft']) fs.writeFileSync(path.join(siteDir, `brand-assets/press/${name}.png`), PNG);
  for (const [plugin, files] of Object.entries(siblings)) {
    fs.mkdirSync(path.join(tokensDir, plugin));
    for (const [file, content] of Object.entries(files)) fs.writeFileSync(path.join(tokensDir, plugin, file), content);
  }
  const request = JSON.stringify({ v: 2, type: 'build', brand: BRAND, options: { pdf: false, ...options }, site_dir: siteDir, tokens_dir: tokensDir, out_dir: outDir });
  return { outDir, request };
}

function run(request: string) {
  const result = spawnSync(process.execPath, ['--import', TSX, ENTRY], { input: request, encoding: 'utf-8', env: { PATH: '/usr/bin:/bin', HOME: os.homedir() } });
  expect(result.status, result.stdout + result.stderr).toBe(0);
  return (JSON.parse(result.stdout.split('\n')[0]!) as { findings: { code: string; severity: string; path: string; message: string }[] }).findings;
}

const kitManifest = (outDir: string) => JSON.parse(fs.readFileSync(path.join(outDir, 'acme-co-press-kit/press-kit.json'), 'utf-8'));

describe('the manifest', () => {
  it('lists every file of the kit but itself, sorted, and validates against the schema', () => {
    const made = world();
    run(made.request);
    const manifest = kitManifest(made.outDir);
    expect(validate(manifest), JSON.stringify(validate.errors)).toBe(true);
    const paths = manifest.files.map((file: { path: string }) => file.path);
    expect(paths).toEqual([...paths].sort());
    expect(paths).not.toContain('press-kit.json');
    expect(paths).toEqual(expect.arrayContaining(['README.txt', 'about.txt', 'colors/colors.json', 'index.html', 'logos/logos.txt', 'logos/on-light-backgrounds/mark.svg', 'press/team.png']));
    expect(manifest).toMatchObject({ schema: 1, name: 'acme-co-press-kit' });
    expect(manifest.zip).toBeUndefined();
  });

  it('describes a logo and a press image with kind, role, hash, size and alt', () => {
    const made = world();
    run(made.request);
    const files = kitManifest(made.outDir).files as { path: string }[];
    const byPath = (file: string) => files.find((item) => item.path === file);
    expect(byPath('logos/on-light-backgrounds/mark.svg')).toEqual({
      path: 'logos/on-light-backgrounds/mark.svg',
      kind: 'logo',
      role: 'Logo, for light backgrounds',
      mime: 'image/svg+xml',
      bytes: Buffer.byteLength(SVG),
      sha256: sha(SVG),
      width: 100,
      height: 40,
      alt: 'The Acme anvil mark',
    });
    expect(byPath('press/team.png')).toMatchObject({ kind: 'image', mime: 'image/png', sha256: sha(PNG), width: 1200, height: 600, alt: 'The team at the forge' });
    expect(byPath('press/office.png')).not.toHaveProperty('alt');
    expect(byPath('colors/colors.css')).toMatchObject({ kind: 'color', mime: 'text/css' });
    expect(byPath('about.txt')).toMatchObject({ kind: 'doc', mime: 'text/plain' });
  });

  it('describes the zip in a manifest beside it, and the zip file is the one hashed', () => {
    const made = world();
    run(made.request);
    const beside = JSON.parse(fs.readFileSync(path.join(made.outDir, 'acme-co-press-kit.manifest.json'), 'utf-8'));
    expect(validate(beside), JSON.stringify(validate.errors)).toBe(true);
    const zip = fs.readFileSync(path.join(made.outDir, 'acme-co-press-kit.zip'));
    expect(beside.zip).toEqual({ file: 'acme-co-press-kit.zip', bytes: zip.length, sha256: sha(zip) });
    expect(beside.files).toEqual(kitManifest(made.outDir).files);
  });

  it('is byte-identical on a rebuild, and is in the zip root of the kit folder', () => {
    const made = world();
    run(made.request);
    const first = fs.readFileSync(path.join(made.outDir, 'acme-co-press-kit/press-kit.json'));
    run(made.request);
    expect(fs.readFileSync(path.join(made.outDir, 'acme-co-press-kit/press-kit.json')).equals(first)).toBe(true);
    expect(fs.readFileSync(path.join(made.outDir, 'acme-co-press-kit.zip')).includes(Buffer.from('acme-co-press-kit/press-kit.json'))).toBe(true);
  });

  it('keeps an unsafe alt out of the manifest', () => {
    expect(altOf('one\ntwo')).toBeUndefined();
    expect(altOf('x'.repeat(201))).toBeUndefined();
    expect(altOf('  ')).toBeUndefined();
    expect(altOf(3)).toBeUndefined();
    expect(altOf(' fine ')).toBe('fine');
  });

  it('omits a size that is not above zero', () => {
    const manifest = manifestOf('k', [['a.png', 'x']], new Map([['a.png', { kind: 'image', role: 'r', width: 0, height: 5 }]]));
    expect(manifest.files[0]).not.toHaveProperty('width');
    expect(manifest.files[0]).not.toHaveProperty('height');
  });

  it('fails the schema for an alt of spaces only', () => {
    const manifest = { schema: 1, name: 'k', files: [{ path: 'a.png', kind: 'image', role: 'r', mime: 'image/png', bytes: 1, sha256: sha('x'), alt: '   ' }] };
    expect(validate(manifest)).toBe(false);
  });

  it('counts an alt in code points, as the schema does', () => {
    expect(altOf('😀'.repeat(200))).toBe('😀'.repeat(200));
    expect(altOf('😀'.repeat(201))).toBeUndefined();
  });

  it('is byte-identical in the zip on a rebuild', () => {
    const made = world();
    run(made.request);
    const first = fs.readFileSync(path.join(made.outDir, 'acme-co-press-kit.zip'));
    const beside = fs.readFileSync(path.join(made.outDir, 'acme-co-press-kit.manifest.json'));
    run(made.request);
    expect(fs.readFileSync(path.join(made.outDir, 'acme-co-press-kit.zip')).equals(first)).toBe(true);
    expect(fs.readFileSync(path.join(made.outDir, 'acme-co-press-kit.manifest.json')).equals(beside)).toBe(true);
  });

  it('omits the size of a file that is not an image', () => {
    const manifest = manifestOf('k', [['about.txt', 'x']], new Map([['about.txt', { kind: 'doc', role: 'r', width: 1, height: 1 }]]));
    expect(manifest.files[0]).not.toHaveProperty('width');
  });
});

describe('the press category', () => {
  it('copies the files to press/, holds back an unchecked one, and warns for a file with no alt', () => {
    const made = world();
    const findings = run(made.request);
    expect(fs.existsSync(path.join(made.outDir, 'acme-co-press-kit/press/team.png'))).toBe(true);
    expect(fs.existsSync(path.join(made.outDir, 'acme-co-press-kit/press/office.png'))).toBe(true);
    expect(fs.existsSync(path.join(made.outDir, 'acme-co-press-kit/press/draft.png'))).toBe(false);
    expect(findings.filter((f) => f.code === `${NAME}/press-no-alt`).map((f) => [f.severity, f.path])).toEqual([['warning', 'press/office']]);
    expect(findings.filter((f) => f.code === `${NAME}/press-left-out`).map((f) => f.path)).toEqual(['press/draft']);
  });
});

describe('press file names', () => {
  it('keeps three files apart when the fallback name of one is another one\'s name, and names that differ only in case', () => {
    const made = world();
    const request = JSON.parse(made.request);
    const press = (id: string, file: string) => asset(id, file, 'png');
    request.brand.assets = [press('press/a', 'brand-assets/p/x.png'), press('press/aa', 'brand-assets/p/press-b-x.png'), press('press/b', 'brand-assets/q/x.png'), press('press/c', 'brand-assets/r/Team.png'), press('press/d', 'brand-assets/s/team.png')];
    request.brand.logo = {};
    const site = request.site_dir as string;
    for (const dir of ['p', 'q', 'r', 's']) fs.mkdirSync(path.join(site, 'brand-assets', dir), { recursive: true });
    for (const file of ['p/x', 'p/press-b-x', 'q/x', 'r/Team', 's/team']) fs.writeFileSync(path.join(site, `brand-assets/${file}.png`), file);
    run(JSON.stringify(request));
    const kept = fs.readdirSync(path.join(made.outDir, 'acme-co-press-kit/press'));
    expect(kept).toHaveLength(5);
    expect(new Set(kept.map((name) => name.toLowerCase())).size).toBe(5);
  });
});

describe('files that leave the folder they are read from', () => {
  it('copies no press file that is a link out of the site', () => {
    const made = world();
    const request = JSON.parse(made.request);
    const outside = path.join(tempDir('blazon-pk-outside-'), 'secret.png');
    fs.writeFileSync(outside, 'secret');
    fs.rmSync(path.join(request.site_dir, 'brand-assets/press/team.png'));
    fs.symlinkSync(outside, path.join(request.site_dir, 'brand-assets/press/team.png'));
    const findings = run(JSON.stringify(request));
    expect(fs.existsSync(path.join(made.outDir, 'acme-co-press-kit/press/team.png'))).toBe(false);
    expect(findings.some((f) => f.code === `${NAME}/file-missing` && f.path === 'press/team')).toBe(true);
  });

  it('bundles no included file that is a link out of tokens_dir', () => {
    const made = world({ include: ['social-cards'] }, { 'blazon.social-cards': { 'launch.png': PNG } });
    const tokens = path.dirname(made.outDir);
    const outside = path.join(tempDir('blazon-pk-outside-'), 'secret.png');
    fs.writeFileSync(outside, 'secret');
    fs.symlinkSync(outside, path.join(tokens, 'blazon.social-cards/leak.png'));
    run(made.request);
    expect(fs.readdirSync(path.join(made.outDir, 'acme-co-press-kit/social'))).toEqual(['launch.png']);
  });
});

describe('a PNG header', () => {
  it('gives no size when the header is not an IHDR with a size above zero', () => {
    const tokens = tempDir('blazon-pk-png-');
    fs.mkdirSync(path.join(tokens, 'blazon.social-cards'));
    const zeroes = Buffer.concat([PNG.subarray(0, 8), Buffer.alloc(16)]);
    fs.writeFileSync(path.join(tokens, 'blazon.social-cards/zero.png'), zeroes);
    const [file] = readIncluded(tokens, ['social-cards']).files;
    expect(file!.described).not.toHaveProperty('width');
    expect(file!.described).not.toHaveProperty('height');
  });
});

describe('a sibling output from an earlier build', () => {
  const past = new Date(Date.now() - 100_000);
  function staged(age: 'old' | 'fresh') {
    const made = world({ include: ['social-cards'] }, { 'blazon.social-cards': { 'launch.png': PNG } });
    const tokens = path.dirname(made.outDir);
    const [older, newer] = age === 'old' ? ['blazon.social-cards/launch.png', 'tokens.json'] : ['tokens.json', 'blazon.social-cards/launch.png'];
    fs.writeFileSync(path.join(tokens, 'tokens.json'), '{}');
    fs.utimesSync(path.join(tokens, older), past, past);
    fs.utimesSync(path.join(tokens, newer), new Date(), new Date());
    return made;
  }

  it('warns include-stale, and still bundles the file, when it is older than the token files of this build', () => {
    const made = staged('old');
    const stale = run(made.request).filter((f) => f.code === `${NAME}/include-stale`);
    expect(stale).toHaveLength(1);
    expect(stale[0]).toMatchObject({ severity: 'warning', path: 'options.include' });
    expect(fs.existsSync(path.join(made.outDir, 'acme-co-press-kit/social/launch.png'))).toBe(true);
  });

  it('says nothing about a file written after the token files', () => {
    expect(run(staged('fresh').request).filter((f) => f.code === `${NAME}/include-stale`)).toEqual([]);
  });
});

describe('a press category marked experimental', () => {
  it('puts nothing in press/', () => {
    const made = world();
    const request = JSON.parse(made.request);
    request.brand.categories = [{ category: 'press', experimental: true }];
    run(JSON.stringify(request));
    expect(fs.existsSync(path.join(made.outDir, 'acme-co-press-kit/press'))).toBe(false);
  });
});

describe('the include option', () => {
  const siblings = { 'blazon.print-book': { 'brand-book.pdf': '%PDF-1', 'brand-book.pptx': 'x' }, 'blazon.social-cards': { 'launch.png': PNG, 'launch@2x.png': PNG, 'notes.txt': 'x' } };

  it('puts the brand book PDF in books/ and the cards in social/, with their kinds', () => {
    const made = world({ include: ['brand-book', 'social-cards'] }, siblings);
    const findings = run(made.request);
    expect(findings.filter((f) => f.code.endsWith('include-missing'))).toEqual([]);
    const folder = path.join(made.outDir, 'acme-co-press-kit');
    expect(fs.existsSync(path.join(folder, 'books/brand-book.pdf'))).toBe(true);
    expect(fs.existsSync(path.join(folder, 'books/brand-book.pptx'))).toBe(false);
    expect(fs.existsSync(path.join(folder, 'social/launch@2x.png'))).toBe(true);
    expect(fs.existsSync(path.join(folder, 'social/notes.txt'))).toBe(false);
    const manifest = kitManifest(made.outDir);
    expect(validate(manifest), JSON.stringify(validate.errors)).toBe(true);
    const byPath = (file: string) => manifest.files.find((item: { path: string }) => item.path === file);
    expect(byPath('books/brand-book.pdf')).toMatchObject({ kind: 'brand-book', mime: 'application/pdf' });
    expect(byPath('social/launch.png')).toMatchObject({ kind: 'social-card', mime: 'image/png', width: 1200, height: 600 });
  });

  it('warns, and writes the rest, when the plugin was not listed first', () => {
    const made = world({ include: ['brand-book', 'social-cards'] }, { 'blazon.social-cards': siblings['blazon.social-cards'] });
    const findings = run(made.request);
    const missing = findings.filter((f) => f.code === `${NAME}/include-missing`);
    expect(missing).toHaveLength(1);
    expect(missing[0]).toMatchObject({ severity: 'warning', path: 'options.include' });
    expect(missing[0]!.message).toContain('blazon.print-book');
    expect(fs.existsSync(path.join(made.outDir, 'acme-co-press-kit/social/launch.png'))).toBe(true);
  });

  it('adds nothing without the option', () => {
    const made = world({}, siblings);
    run(made.request);
    expect(fs.existsSync(path.join(made.outDir, 'acme-co-press-kit/books'))).toBe(false);
  });

  it.each([['brand-books'], [7], [[]], ['brand-book']])('refuses %j as option-invalid', (value) => {
    const { options, findings } = parseOptions({ include: value }, new Set());
    expect(findings.map((f) => [f.code, f.path])).toEqual([[`${NAME}/option-invalid`, 'options.include']]);
    expect(options.include).toBeUndefined();
  });

  it('keeps the known names beside an unknown one, once each', () => {
    const { options, findings } = parseOptions({ include: ['social-cards', 'bogus', 'social-cards'] }, new Set());
    expect(findings).toHaveLength(1);
    expect(options.include).toEqual(['social-cards']);
  });
});
