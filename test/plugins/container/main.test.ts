import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from '../../support/spawn';
import { tempDir } from '../../support/project';
import { NAME } from '../../../src/shipped/container/request.js';
import { ENTRY, TSX, brandOf, filesOf, makeSite, run } from './fixture';

// blazon.container run as blazon runs it: one build request on standard input, the folder read back from out_dir. The three text files
// are golden (golden/, read by a person before they were committed); UPDATE_GOLDEN=1 writes them again.

const GOLDEN = path.join(__dirname, 'golden');
const codes = (findings: { code: string }[]) => findings.map((f) => f.code);

describe('the entry', () => {
  it('prints its manifest: build role, no environment', () => {
    const ran = spawnSync(process.execPath, ['--import', TSX, ENTRY, '--blazon-manifest'], { encoding: 'utf-8', env: { PATH: '/usr/bin:/bin' } });
    expect(JSON.parse(ran.stdout)).toMatchObject({ v: 2, roles: ['build'], env: [] });
  });

  it('is skipped under blazon tokens: no site_dir is one needs-site finding and nothing written', () => {
    const ran = run({});
    expect(ran.status).toBe(0);
    expect(ran.findings).toMatchObject([{ code: `${NAME}/needs-site`, severity: 'info', path: 'site_dir' }]);
    expect(fs.readdirSync(ran.out)).toEqual([]);
  });
});

describe('the folder', () => {
  const site = makeSite();
  const ran = run({ site });
  const files = filesOf(ran.out);

  it('is a Dockerfile, a Caddyfile, a README.txt and site/, with no finding', () => {
    expect(ran.status).toBe(0);
    expect(ran.findings).toEqual([]);
    expect(Object.keys(files).filter((file) => !file.startsWith('site/'))).toEqual(['Caddyfile', 'Dockerfile', 'README.txt']);
  });

  it.each(['Dockerfile', 'Caddyfile', 'README.txt'])('writes %s as the golden file', (file) => {
    const golden = path.join(GOLDEN, file);
    if (process.env.UPDATE_GOLDEN) fs.writeFileSync(golden, files[file]!);
    expect(files[file]!.toString('utf-8')).toBe(fs.readFileSync(golden, 'utf-8'));
  });

  it('copies the site byte for byte, the binary favicon too', () => {
    const copied = Object.fromEntries(Object.entries(files).flatMap(([file, data]) => (file.startsWith('site/') ? [[file.slice(5), data]] : [])));
    expect(copied).toEqual(filesOf(site));
    expect(copied['favicons/favicon-tabs.png']!.equals(fs.readFileSync(path.join(site, 'favicons/favicon-tabs.png')))).toBe(true);
  });

  it('gives the same bytes for the same input', () => {
    expect(filesOf(run({ site }).out)).toEqual(files);
  });

  it('writes files everyone can read, whatever the umask', () => {
    const tight = run({ site, umask: '077' });
    expect(tight.status).toBe(0);
    for (const file of ['Dockerfile', 'site/index.html', 'site/favicons/favicon-tabs.png']) expect(fs.statSync(path.join(tight.out, file)).mode & 0o777).toBe(0o644);
    expect(fs.statSync(path.join(tight.out, 'site/favicons')).mode & 0o777).toBe(0o755);
  });

  it('names the image after the brand, and plain brand without a title', () => {
    expect(files['README.txt']!.toString()).toContain('docker build -t acme-brand .');
    const untitled = run({ site, brand: brandOf(null) });
    expect(fs.readFileSync(path.join(untitled.out, 'README.txt'), 'utf-8')).toContain('docker run -p 8080:8080 brand\n');
  });
});

describe('options', () => {
  const site = makeSite();

  it('takes {} and none', () => {
    expect(run({ site, options: {} }).findings).toEqual([]);
  });

  it('answers each option with option-invalid, naming it, and still writes the folder', () => {
    const ran = run({ site, options: { port: 9000, prefix: '/brand' } });
    expect(ran.status).toBe(0);
    expect(ran.findings).toEqual([
      { code: `${NAME}/option-invalid`, severity: 'error', path: 'options', message: `unknown option "port": ${NAME} takes no options` },
      { code: `${NAME}/option-invalid`, severity: 'error', path: 'options', message: `unknown option "prefix": ${NAME} takes no options` },
    ]);
    expect(fs.existsSync(path.join(ran.out, 'Dockerfile'))).toBe(true);
  });

  it('answers options that are not an object with one option-invalid', () => {
    const ran = run({ site, options: ['port'] });
    expect(codes(ran.findings)).toEqual([`${NAME}/option-invalid`]);
    expect(ran.findings[0]!.message).toBe(`options must be an object, and ${NAME} takes no options`);
  });
});

describe('links in the site', () => {
  it('follows a link that stays in the site, and copies what it leads to as a file', () => {
    const site = makeSite();
    fs.symlinkSync('logos/acme.svg', path.join(site, 'brand-assets/logo.svg'));
    const ran = run({ site });
    expect(ran.status).toBe(0);
    const copied = path.join(ran.out, 'site/brand-assets/logo.svg');
    expect(fs.lstatSync(copied).isFile()).toBe(true);
    expect(fs.readFileSync(copied)).toEqual(fs.readFileSync(path.join(site, 'brand-assets/logos/acme.svg')));
  });

  it('refuses a link that leads out of the site, and writes nothing', () => {
    const site = makeSite();
    const outside = tempDir('blazon-container-outside-');
    fs.writeFileSync(path.join(outside, 'secret.txt'), 'not for the image');
    fs.symlinkSync(path.join(outside, 'secret.txt'), path.join(site, 'secret.txt'));
    const ran = run({ site });
    expect(ran.status).toBe(2);
    expect(ran.stdout.split('\n')[0]).toBe('site_dir has a link, secret.txt, that leads out of the site; the copy follows no link out of it');
    expect(fs.readdirSync(ran.out)).toEqual([]);
  });

  it('refuses a folder link that leads out of the site', () => {
    const site = makeSite();
    fs.symlinkSync(tempDir('blazon-container-outside-'), path.join(site, 'more'));
    expect(run({ site }).status).toBe(2);
  });

  it('refuses a link that loops back into a folder it is in', () => {
    const site = makeSite();
    fs.symlinkSync('..', path.join(site, 'brand-assets/up'));
    const ran = run({ site });
    expect(ran.status).toBe(2);
    expect(ran.stdout).toMatch(/^site_dir has a link, brand-assets\/up, that leads back into a folder it is in/);
  });

  it('leaves out out_dir when it is inside the site', () => {
    const site = makeSite();
    const out = path.join(site, 'tokens/blazon.container');
    fs.mkdirSync(out, { recursive: true });
    fs.writeFileSync(path.join(site, 'tokens/theme.css'), ':root {}\n');
    const ran = run({ site, out });
    expect(ran.status).toBe(0);
    expect(fs.existsSync(path.join(out, 'site/tokens/theme.css'))).toBe(true);
    expect(fs.existsSync(path.join(out, 'site/tokens/blazon.container'))).toBe(false);
  });
});
