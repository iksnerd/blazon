import fs from 'node:fs';
import path from 'node:path';

// The editor owns a fresh output directory. Publish all files together by
// switching one relative symlink, including on repeated saves after an import.
export function createWriter(out) {
  const local = (name) => path.join(out, name);
  const links = new Set();
  return function writeShot({ shot, settings, resolved, hdr }) {
    const dir = fs.mkdtempSync(local('.shot-'));
    const write = (name, data) => fs.writeFileSync(path.join(dir, name), data, { flag: 'wx', flush: true });
    const names = ['logo.svg', 'logo.glb', 'settings.json', 'resolved.json'];
    if (hdr) {
      const name = path.basename(hdr);
      names.push(name);
      fs.copyFileSync(hdr, path.join(dir, name), fs.constants.COPYFILE_FICLONE | fs.constants.COPYFILE_EXCL);
      for (const config of [settings, resolved]) config.studio = { ...config.studio, hdr: './' + name };
    }
    write('logo.svg', shot.svg);
    write('logo.glb', shot.data);
    write('settings.json', JSON.stringify(settings, null, 2) + '\n');
    write('resolved.json', JSON.stringify(resolved, null, 2) + '\n');
    for (const name of names) {
      if (links.has(name)) continue;
      fs.symlinkSync('Saved/' + name, local(name));
      links.add(name);
    }
    const next = dir + '.link';
    fs.symlinkSync(path.basename(dir), next);
    fs.renameSync(next, local('Saved'));
  };
}
