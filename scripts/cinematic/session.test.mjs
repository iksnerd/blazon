import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { setTimeout as wait } from 'node:timers/promises';
import { prepare, writeAssets } from './prepare.mjs';
import { session } from './session.mjs';

function fixture(t) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'blazon-test-'));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  const input = path.join(cwd, 'first.svg');
  const out = path.join(cwd, 'out');
  fs.mkdirSync(out);
  fs.writeFileSync(input, '<svg xmlns="http://www.w3.org/2000/svg"><path fill="#fff" d="M0 0H120V40H0Z"/></svg>');
  return { cwd, input, out };
}

test('Studio defaults to 60 fps, accepts 30 and rejects invalid settings', async (t) => {
  const { input } = fixture(t);
  assert.equal((await prepare(input, {})).settings.fps, 60);
  assert.equal((await prepare(input, { fps: 30 })).settings.fps, 30);
  for (const bad of [{ fps: 0 }, { fps: 120 }, { studio: { hdr: input } }, { studio: { exposure: -1 } }, { studio: { focus: 3 } }, { studio: { floor: 'yes' } }]) {
    await assert.rejects(prepare(input, bad));
  }
});

test('queued cancellation and rejected imports leave a usable Studio, saved SVG and brand palette are frozen', async (t) => {
  const { cwd, input, out } = fixture(t);
  const shot = await prepare(input, {}, true);
  writeAssets(cwd, shot);
  const studio = session({ cwd, out, input, shot, settings: {} });
  const read = (name) => JSON.parse(fs.readFileSync(path.join(cwd, name), 'utf8'));
  async function send(request) {
    const response = path.join(cwd, 'response.json');
    fs.writeFileSync(path.join(cwd, 'request.json'), JSON.stringify(request));
    for (let i = 0; i < 200 && !fs.existsSync(response); i++) await wait(10);
    const result = read('response.json');
    fs.unlinkSync(response);
    return result;
  }
  try {
    const edited = read('settings.json');
    assert.equal((await send({ action: 'cancel' })).type, 'cancelled');
    const file = path.join(cwd, 'brand.json');
    fs.writeFileSync(file, '{}');
    assert.equal((await send({ action: 'import', path: file, edited })).type, 'error');
    assert.equal(read('settings.json').source, 'first.svg');
    fs.writeFileSync(file, JSON.stringify({ format: 'blazon-brand', version: 2, logo: { onDark: 'first.svg' }, theme: { roles: { accent: '#abcdef', inverse: '#101010' } } }));
    assert.equal((await send({ action: 'import', path: file, edited })).type, 'loaded');
    const next = read('settings.json');
    assert.equal(next.accent, '#abcdef');
    fs.writeFileSync(input, 'replaced');
    studio.save({ ...next, fps: 30 });
    assert.equal(fs.readFileSync(path.join(out, 'logo.svg'), 'utf8'), shot.svg);
    assert.equal(read('out/resolved.json').fps, 30);
    assert.equal(read('out/resolved.json').accent, '#abcdef');
    assert.equal(read('out/settings.json').accent, undefined);
  } finally {
    await studio.close();
  }
});

test('save acknowledges a complete portable bundle, retains UHD on import and preserves the previous save on failure', async (t) => {
  const { cwd, input, out } = fixture(t);
  const hdr = path.join(cwd, 'original.hdr');
  fs.writeFileSync(hdr, 'panorama');
  const settings = { studio: { enabled: true, hdr } };
  const shot = await prepare(input, settings, true);
  writeAssets(cwd, shot);
  const studio = session({ cwd, out, input, shot, settings });
  t.after(() => studio.close());
  fs.unlinkSync(hdr);
  const read = (name) => JSON.parse(fs.readFileSync(path.join(cwd, name), 'utf8'));
  async function exchange(name, payload, reply) {
    const from = path.join(cwd, name),
      to = path.join(cwd, reply);
    fs.writeFileSync(from + '.tmp', JSON.stringify(payload));
    fs.renameSync(from + '.tmp', from);
    for (let i = 0; i < 200 && !fs.existsSync(to); i++) await wait(10);
    const result = read(reply);
    fs.unlinkSync(to);
    return result;
  }
  const edited = { ...read('settings.json'), resolution: 'uhd' };
  assert.equal((await exchange('request.json', { action: 'import', path: input, edited }, 'response.json')).type, 'loaded');
  const next = read('settings.json');
  assert.equal(next.resolution, 'uhd');
  const persist = (id, angle) => exchange('edited.json', { ...next, saveId: id, angle }, 'saved.json');
  assert.deepEqual(await persist(1, 21), { id: 1, ok: true });
  assert.equal(read('out/resolved.json').resolution, 'uhd');
  assert.equal(read('out/settings.json').studio.hdr, './studio.hdr');
  assert.equal(fs.readFileSync(path.join(out, 'studio.hdr'), 'utf8'), 'panorama');
  assert.equal((await persist(2, 32)).ok, true);
  fs.unlinkSync(path.join(cwd, 'studio.hdr'));
  assert.equal((await persist(3, 43)).ok, false);
  assert.equal(read('out/resolved.json').angle, 32);
  assert.equal(fs.readFileSync(path.join(out, 'studio.hdr'), 'utf8'), 'panorama');
});

test('a look switch prepares the artwork in hand again, keeps the palette and a save carries the look', async (t) => {
  const { cwd, input, out } = fixture(t);
  const settings = { accent: '#112233', background: '#000000', material: 'chrome' };
  const shot = await prepare(input, settings, true);
  writeAssets(cwd, shot);
  const studio = session({ cwd, out, input, shot, settings });
  t.after(() => studio.close());
  const read = (name) => JSON.parse(fs.readFileSync(path.join(cwd, name), 'utf8'));
  async function send(request) {
    const response = path.join(cwd, 'response.json');
    fs.writeFileSync(path.join(cwd, 'request.json'), JSON.stringify(request));
    for (let i = 0; i < 400 && !fs.existsSync(response); i++) await wait(10);
    const result = read('response.json');
    fs.unlinkSync(response);
    return result;
  }
  const opened = read('settings.json');
  assert.equal(opened.look, 'turntable');
  assert.deepEqual(opened.lookNames, ['turntable', 'genesis', 'prism', 'monolith']);
  fs.writeFileSync(input, 'replaced on disk');
  assert.equal((await send({ action: 'look', name: 'genesis', edited: { ...opened, fps: 30, resolution: '1080p' } })).type, 'loaded');
  const next = read('settings.json');
  assert.deepEqual([next.look, next.title, next.particles, next.revision, next.folder, next.source], ['genesis', 'Genesis', 50000, 1, 'res://asset-1/', 'first.svg']);
  assert.deepEqual([next.accent, next.background, next.material, next.fps, next.resolution], ['#112233', '#000000', 'brand', 30, '1080p']);
  assert.equal(fs.statSync(path.join(cwd, 'asset-1', 'points.bin')).size, 50000 * 12);
  assert.equal(fs.readFileSync(path.join(cwd, 'asset-1', 'logo.glb')).toString('ascii', 0, 4), 'glTF');
  const refused = await send({ action: 'look', name: 'eclipse', edited: next });
  assert.equal(refused.type, 'error');
  assert.match(refused.message, /Choose turntable, genesis, prism, monolith/);
  assert.equal(read('settings.json').revision, 1);
  studio.save({ ...next, mist: 0.3, background: '#0a0a0a' });
  const saved = read('out/settings.json');
  assert.deepEqual([saved.particles, saved.mist, saved.depth, saved.accent, saved.background, saved.resolution], [50000, 0.3, 5, '#112233', '#0a0a0a', '1080p']);
  assert.equal(fs.readFileSync(path.join(out, 'logo.svg'), 'utf8'), shot.svg);
});
