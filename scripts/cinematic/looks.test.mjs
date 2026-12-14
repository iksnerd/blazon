import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { LOOKS, LOOK_NAMES, lookOf, lookSettings } from './looks.mjs';
import { planShot, RESOLUTIONS } from './prepare-core.mjs';
import { FINISHES } from './variations.mjs';
import { materials } from './finishes.mjs';
import { colorEdits, recipe } from './session.mjs';

const read = (name) => JSON.parse(fs.readFileSync(new URL('./' + name + '.json', import.meta.url), 'utf8'));

test('the looks are the preset files without their colors, and each is a valid shot', () => {
  assert.deepEqual(LOOK_NAMES, ['turntable', 'genesis', 'prism', 'monolith']);
  for (const name of ['genesis', 'prism', 'monolith']) {
    const { accent, background, ...rest } = read(name);
    assert.ok(accent && background);
    assert.deepEqual(LOOKS[name], rest);
    assert.equal(lookOf(planShot(LOOKS[name]).stage), name);
  }
  assert.equal(lookOf(planShot({}).stage), 'turntable');
});

test('a switch replaces the shot and keeps the palette, theme, seed, environment, rate and size', () => {
  const base = { ...read('genesis'), theme: 'light', studio: { enabled: false, floorY: -2 }, material: 'chrome', seed: 7 };
  const next = lookSettings(base, 'monolith', { fps: 30, resolution: '1080p', studio: { enabled: true }, angle: 3 });
  assert.deepEqual(next, {
    accent: '#ff702b',
    background: '#080b13',
    theme: 'light',
    seed: 7,
    studio: { enabled: true, floorY: -2 },
    ...LOOKS.monolith,
    fps: 30,
    resolution: '1080p',
  });
  assert.equal(next.particles, undefined);
  assert.equal(next.material, undefined);
  assert.deepEqual(base.studio, { enabled: false, floorY: -2 });
});

test('a brand palette stays inherited unless the editor changed a color', () => {
  assert.deepEqual(lookSettings({ theme: 'dark' }, 'prism', { fps: 60 }), { theme: 'dark', ...LOOKS.prism, fps: 60 });
  assert.equal(lookSettings({}, 'turntable', { accent: '#123456' }).accent, '#123456');
  assert.throws(() => lookSettings({}, 'eclipse'), /Choose turntable, genesis, prism, monolith/);
  assert.throws(() => lookSettings({}, 'constructor'));
});

test('only a changed color enters a saved recipe, and the newer effect fields are saved when the editor sends them', () => {
  const opened = { accent: '#AABBCC', background: '#101010' };
  assert.deepEqual(colorEdits(opened, { accent: '#aabbcc', background: '#202020' }), { background: '#202020' });
  assert.deepEqual(colorEdits(undefined, { accent: '#000000' }), {});
  const edited = { fps: 30, angle: 1, dolly: 0, keyEnergy: 1, rimEnergy: 1, material: 'brand', lighting: 'classic', polish: 0.5, intensity: 1 };
  assert.deepEqual(recipe({ depth: 5 }, edited, opened), { depth: 5, ...edited });
  assert.deepEqual(recipe({}, { ...edited, mist: 0.4, iridescence: 0, accent: '#000000', background: '#101010' }, opened), {
    ...edited,
    mist: 0.4,
    iridescence: 0,
    accent: '#000000',
  });
});

test('1080p is a resolution between 720p and UHD, and an unknown one is refused', () => {
  assert.deepEqual(RESOLUTIONS, { '720p': [1280, 720], '1080p': [1920, 1080], uhd: [3840, 2160] });
  assert.equal(planShot({ resolution: '1080p' }).resolution, '1080p');
  assert.throws(() => planShot({ resolution: '1440p' }), /720p, 1080p or uhd/);
});

test('every finish has one recipe that is a valid shot', () => {
  assert.deepEqual(Object.keys(FINISHES).sort(), [...materials].sort());
  for (const [material, { label, ...values }] of Object.entries(FINISHES)) {
    assert.equal(typeof label, 'string');
    assert.equal(planShot(values).finish.material, material);
  }
});

test('light controls carry between looks and reject values beyond the editor ranges', () => {
  const light = { lightYaw: -36, lightPitch: 18, softboxWidth: 1.75 };
  const studio = { enabled: true, exposure: 0, shadow: 0, reflection: 0.4, focus: 0.35, floorY: -2.2, yaw: 15, drift: 0 };
  const edited = { ...light, studio: { ...studio, hdr: 'studio.hdr', unrelated: true } };
  const base = { studio: { hdr: '/original/stage.hdr' } };
  for (const result of [recipe(base, edited), lookSettings(base, 'prism', edited)]) {
    assert.deepEqual(result.studio, { ...studio, hdr: base.studio.hdr });
    for (const [field, value] of Object.entries(light)) assert.equal(result[field], value);
  }
  assert.equal(planShot({}).stage.softboxWidth, 1);
  assert.equal(planShot(light).stage.lightYaw, -36);
  for (const bad of [{ lightYaw: 91 }, { lightPitch: -61 }, { softboxWidth: 0 }, { softboxWidth: 4.01 }]) assert.throws(() => planShot(bad), /Invalid/);
});
