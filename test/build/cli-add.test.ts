import fs from 'node:fs';
import path from 'node:path';
import { deflateSync, crc32 } from 'node:zlib';
import { afterEach, describe, expect, it } from 'vitest';
import { blazon } from '../support/blazon-src';
import { tempProject } from '../support/project';

// `blazon add`: copies images into a brand's asset category, writes a sidecar marked needs-review, and overwrites nothing.

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"/>';
const TOKENS = { color: { $type: 'color', ink: { $value: '#111111' } } };

/** A grey PNG of this size: small in bytes, whatever its pixel size. */
function png(width: number, height: number): Buffer {
  const chunk = (type: string, data: Buffer): Buffer => {
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // bit depth; colour type 0 is grey
  const rows = Buffer.alloc((width + 1) * height);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
}

/** A brand, and a folder outside it holding the images to add. */
function setUp(images: Record<string, string | Buffer>, brandFiles: Record<string, unknown> = {}) {
  const brand = tempProject({ 'tokens/a.json': TOKENS, ...brandFiles });
  const downloads = tempProject();
  const paths = Object.entries(images).map(([name, content]) => {
    const file = path.join(downloads, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
    return file;
  });
  return { brand, paths };
}

const listed = (root: string): string[] => (fs.existsSync(root) ? (fs.readdirSync(root, { recursive: true }) as string[]).sort() : []);
const json = (file: string): unknown => JSON.parse(fs.readFileSync(file, 'utf-8'));

const chrome = process.env.BLAZON_CHROME;
afterEach(() => {
  if (chrome === undefined) delete process.env.BLAZON_CHROME;
  else process.env.BLAZON_CHROME = chrome;
});

describe('blazon add', () => {
  it('copies images into a new category under hyphenated names, each with a sidecar that asks for review', () => {
    const { brand, paths } = setUp({ 'Acme Hero_Shot.SVG': SVG, 'team.png': png(8, 4) });
    const ran = blazon('add', ...paths, 'photography', '--dir', brand, '--json');

    expect(ran.status).toBe(0);
    expect(listed(path.join(brand, 'assets'))).toEqual([
      'photography',
      'photography/acme-hero-shot.json',
      'photography/acme-hero-shot.svg',
      'photography/team.json',
      'photography/team.png',
    ]);
    expect(fs.readFileSync(path.join(brand, 'assets/photography/acme-hero-shot.svg'), 'utf-8')).toBe(SVG);
    expect(json(path.join(brand, 'assets/photography/acme-hero-shot.json'))).toEqual({
      title: 'Acme hero shot',
      review: { status: 'needs-review', note: expect.any(String) },
    });
    expect(JSON.parse(ran.stdout)).toMatchObject({
      command: 'add',
      passed: true,
      added: [{ file: 'assets/photography/acme-hero-shot.svg', sidecar: 'assets/photography/acme-hero-shot.json', sidecarWritten: true }, { file: 'assets/photography/team.png' }],
    });
    const check = JSON.parse(blazon('check', brand, '--json').stdout);
    expect(check.findings.filter((f: { code: string }) => f.code.startsWith('asset-')).map((f: { code: string }) => f.code)).toEqual([]);
  }, 60_000);

  it('works in the current folder of --cwd, and keeps a sidecar that is there', () => {
    const sidecar = { title: 'Ours' };
    const { brand, paths } = setUp({ 'mark.svg': SVG }, { 'assets/logos/mark.json': sidecar });
    const ran = blazon('add', ...paths, 'logos', '--cwd', brand);

    expect(ran.status).toBe(0);
    expect(ran.stdout).toContain('assets/logos/mark.svg');
    expect(json(path.join(brand, 'assets/logos/mark.json'))).toEqual(sidecar);
  }, 60_000);

  it("puts the files in a category's own folder when it has a dir", () => {
    const { brand, paths } = setUp({ 'mark.svg': SVG }, { 'blazon.json': { assets: { partners: { dir: 'shared' } } }, 'shared/.keep': '' });
    expect(blazon('add', ...paths, 'partners', '--dir', brand).status).toBe(0);
    expect(listed(path.join(brand, 'shared'))).toEqual(['.keep', 'mark.json', 'mark.svg']);
    expect(listed(path.join(brand, 'assets'))).toEqual([]);
  }, 60_000);

  it.each([
    ['a file that is there', { 'one.svg': SVG, 'Taken.svg': SVG }, 'photos', 'file-exists'],
    ['two images with one name', { 'one.svg': SVG, 'a/same.svg': SVG, 'b/Same.svg': SVG }, 'photos', 'file-exists'],
    ['a file that is not an image', { 'one.svg': SVG, 'notes.txt': 'x' }, 'photos', 'invalid-option-value'],
    ['a category that is a path', { 'one.svg': SVG }, '../photos', 'invalid-option-value'],
  ])(
    'refuses %s with exit 2 and writes nothing',
    (_, images, category, code) => {
      const { brand, paths } = setUp(images, { 'assets/photos/taken.svg': SVG });
      const ran = blazon('add', ...paths, category, '--dir', brand, '--json');

      expect(ran.status).toBe(2);
      expect(JSON.parse(ran.stdout)).toMatchObject({ command: 'add', passed: false, error: { code } });
      expect(listed(path.join(brand, 'assets'))).toEqual(['photos', 'photos/taken.svg']);
    },
    60_000,
  );

  it('refuses an image that is not there, and a call with no category', () => {
    const { brand } = setUp({});
    expect(JSON.parse(blazon('add', '/nonexistent/acme.png', 'photos', '--dir', brand, '--json').stdout).error.code).toBe('no-file');
    const short = blazon('add', 'photos', '--dir', brand, '--json');
    expect(short.status).toBe(2);
    expect(JSON.parse(short.stdout).error.code).toBe('missing-argument');
  }, 60_000);

  it('copies an image that is too big unchanged when there is no Chrome, and says so', () => {
    const big = png(3000, 10);
    const { brand, paths } = setUp({ 'wide.png': big });
    process.env.BLAZON_CHROME = '/nonexistent/chrome';
    const ran = blazon('add', ...paths, 'photos', '--dir', brand, '--json');

    expect(ran.status).toBe(0);
    expect(fs.readFileSync(path.join(brand, 'assets/photos/wide.png')).equals(big)).toBe(true);
    expect(JSON.parse(ran.stdout).added[0].note).toContain('copied unchanged');
  }, 60_000);
});
