import fs from 'node:fs';
import path from 'node:path';
import { Cannot } from '../shared/plugin.js';

// The built site as a list of files, read byte for byte, for the copy in out_dir/site/. A link is followed only while it stays inside the
// site: a link that leads out of it is refused, so the image never carries a file the person did not build. Folders that are left out:
// `skip`, which is out_dir when blazon's config puts tokensOutDir inside the site, so the copy does not take itself in.

/** A file of the site: its path in the site with `/` between folders, and its bytes */
export type SiteFile = [name: string, data: Buffer];

const within = (root: string, file: string): boolean => file === root || file.startsWith(root + path.sep);

/** Every file of the site at `siteDir`, in path order, or Cannot when a link leads out of the site or an entry is not a file, folder or link. */
export function siteFiles(siteDir: string, skip: readonly string[] = []): SiteFile[] {
  const root = fs.realpathSync(siteDir);
  const skipped = skip.flatMap((dir) => {
    try {
      return [fs.realpathSync(dir)];
    } catch {
      return [];
    }
  });
  const files: SiteFile[] = [];

  // `chain` is the real folders walked to get here, so a link back to one of them is a loop and not an endless copy
  const walk = (dir: string, rel: string, chain: readonly string[]): void => {
    const names = fs.readdirSync(dir).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    for (const name of names) {
      const full = path.join(dir, name);
      const shown = rel === '' ? name : `${rel}/${name}`;
      let real = full;
      let stat = fs.lstatSync(full);
      if (stat.isSymbolicLink()) {
        try {
          real = fs.realpathSync(full);
        } catch {
          throw new Cannot(`site_dir has a link, ${shown}, that leads to nothing`);
        }
        if (!within(root, real)) throw new Cannot(`site_dir has a link, ${shown}, that leads out of the site; the copy follows no link out of it`);
        stat = fs.statSync(real);
      }
      if (stat.isDirectory()) {
        if (skipped.includes(real)) continue;
        if (chain.includes(real)) throw new Cannot(`site_dir has a link, ${shown}, that leads back into a folder it is in`);
        walk(real, shown, [...chain, real]);
      } else if (stat.isFile()) files.push([shown, fs.readFileSync(real)]);
      else throw new Cannot(`site_dir has ${shown}, which is not a file, a folder or a link`);
    }
  };
  walk(root, '', [root]);
  return files.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
}
