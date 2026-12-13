import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { finishOptions, materials, rigs } from './finishes.mjs';

test('legacy shots keep their pigment and classic lights', () => {
  for (const file of ['prism', 'genesis', 'monolith']) {
    const input = JSON.parse(fs.readFileSync(new URL('./' + file + '.json', import.meta.url)));
    assert.deepEqual(finishOptions(input), { material: 'brand', lighting: 'classic', polish: 0.72, intensity: 1 });
  }
});
test('all finishes are independent of rig and explicit zeros survive', () => {
  for (const material of materials) {
    for (const lighting of rigs) {
      const config = { material, lighting, polish: 0, intensity: 0 };
      assert.deepEqual(finishOptions(config), config);
    }
  }
});
test('each shipped look is valid and selects the corresponding surface', () => {
  for (const material of materials.slice(1)) {
    const input = JSON.parse(fs.readFileSync(new URL('./looks/' + material + '.json', import.meta.url)));
    assert.equal(finishOptions(input).material, material);
  }
});
test('reject invalid shader selectors and out-of-range controls', () => {
  for (const invalid of [
    { material: null },
    { material: 'mirror' },
    { lighting: 'constructor' },
    { lighting: 2 },
    { polish: -0.01 },
    { polish: 1.01 },
    { intensity: 2.1 },
    { intensity: NaN },
    { polish: '1' },
  ]) {
    assert.throws(() => finishOptions(invalid));
  }
});
