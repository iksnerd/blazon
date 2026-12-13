import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { siteFiles } from '../../../../src/shipped/container/site.js';
import { Cannot } from '../../../../src/shipped/shared/plugin.js';
import { tempDir } from '../../../support/project';

// The built site as the container plugin copies it: byte for byte, in path order, and nothing that leads out of the site.

function site(): { root: string; site: string } {
  const root = tempDir('blazon-site-files-');
  const dir = path.join(root, 'site');
  fs.mkdirSync(path.join(dir, 'b'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), '<h1>Acme</h1>');
  fs.writeFileSync(path.join(dir, 'b/z.bin'), Buffer.from([0, 255, 1]));
  fs.writeFileSync(path.join(dir, 'a.txt'), 'a');
  return { root, site: dir };
}

describe('siteFiles', () => {
  it('lists every file with its bytes, sorted by path, with / between folders', () => {
    const { site: dir } = site();
    expect(siteFiles(dir)).toEqual([
      ['a.txt', Buffer.from('a')],
      ['b/z.bin', Buffer.from([0, 255, 1])],
      ['index.html', Buffer.from('<h1>Acme</h1>')],
    ]);
  });

  it('follows a link that stays inside the site', () => {
    const { site: dir } = site();
    fs.symlinkSync(path.join(dir, 'a.txt'), path.join(dir, 'copy.txt'));
    expect(siteFiles(dir).find(([name]) => name === 'copy.txt')?.[1].toString()).toBe('a');
  });

  it('refuses a link that leads out of the site', () => {
    const { root, site: dir } = site();
    fs.writeFileSync(path.join(root, 'secret'), 'x');
    fs.symlinkSync(path.join(root, 'secret'), path.join(dir, 'out.txt'));
    expect(() => siteFiles(dir)).toThrow(Cannot);
    expect(() => siteFiles(dir)).toThrow(/out\.txt.*leads out of the site/);
  });

  it('refuses a link that leads to nothing', () => {
    const { site: dir } = site();
    fs.symlinkSync(path.join(dir, 'missing'), path.join(dir, 'dead'));
    expect(() => siteFiles(dir)).toThrow(/dead.*leads to nothing/);
  });

  it('refuses a link back into a folder it is in, instead of copying forever', () => {
    const { site: dir } = site();
    fs.symlinkSync(dir, path.join(dir, 'b/loop'));
    expect(() => siteFiles(dir)).toThrow(/b\/loop.*leads back into a folder/);
  });

  it('leaves out the folders it is told to skip, and ignores a skip that does not exist', () => {
    const { root, site: dir } = site();
    fs.mkdirSync(path.join(dir, 'out'));
    fs.writeFileSync(path.join(dir, 'out/own.txt'), 'self');
    const names = siteFiles(dir, [path.join(dir, 'out'), path.join(root, 'nowhere')]).map(([name]) => name);
    expect(names).toEqual(['a.txt', 'b/z.bin', 'index.html']);
  });
});
