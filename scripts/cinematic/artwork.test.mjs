import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { artwork } from './artwork.mjs';

function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'blazon-brand-input-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const root = path.join(dir, 'site');
  fs.mkdirSync(root);
  for (const which of ['dark', 'light']) fs.writeFileSync(path.join(root, which + '.svg'), which);
  const file = path.join(root, 'brand.json');
  function write(name) {
    fs.writeFileSync(
      file,
      JSON.stringify({
        format: 'blazon-brand',
        version: 2,
        logo: { onDark: name, onLight: 'light.svg' },
        theme: { roles: { accent: '#abcdef', inverse: '#101020', background: '#ffffff' } },
      }),
    );
  }
  write('dark.svg');
  return { file, root, write, dir };
}
test('dark default selects onDark and inverse', (t) => {
  const { file } = fixture(t);
  assert.deepEqual(artwork(file, {}), { svg: 'dark', config: { accent: '#abcdef', background: '#101020' } });
});
test('light theme and explicit accent preserve reusable settings', (t) => {
  const { file } = fixture(t);
  const settings = Object.freeze({ theme: 'light', accent: '#987654', angle: 22 });
  assert.deepEqual(artwork(file, settings), { svg: 'light', config: { accent: '#987654', background: '#ffffff', angle: 22 } });
  assert.throws(() => artwork(file, { theme: 'invalid' }), /Theme/);
});
test('refuses remote, traversal and symlink escapes', (t) => {
  const { file, root, write, dir } = fixture(t);
  fs.writeFileSync(path.join(dir, 'outside.svg'), 'outside');
  fs.symlinkSync('../outside.svg', path.join(root, 'link.svg'));
  for (const name of ['https://example.com/a.svg', '../outside.svg', 'link.svg', 'logo.png']) {
    write(name);
    assert.throws(() => artwork(file, {}), /inside|relative/);
  }
});
test('plain SVG stays independent of brand defaults', (t) => {
  const { root } = fixture(t);
  assert.deepEqual(artwork(path.join(root, 'light.svg'), {}), { svg: 'light', config: {} });
});
