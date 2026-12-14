import test from 'node:test';
import assert from 'node:assert/strict';
import { generateVariations, VARIATION_LABELS, _constraints } from './variations.mjs';

const base = { revision: 7, input: { kind: 'brand', path: 'dist/site/brand.json' }, presetId: 'genesis', overrides: {}, exportOptions: { uhd: false } };
const key = (v) => JSON.stringify(v.overrides);

test('ten distinct, deterministic shots', () => {
  const a = generateVariations(base, 11);
  assert.equal(a.length, 10);
  assert.equal(VARIATION_LABELS.length, 10);
  assert.equal(new Set(a.map(key)).size, 10);
  assert.deepEqual(a, generateVariations(base, 11));
  assert.notDeepEqual(a, generateVariations(base, 12));
});

test('keeps identity fields, never touches input or colors', () => {
  const copy = structuredClone(base);
  for (const v of generateVariations(base, 3)) {
    assert.equal(v.revision, 7);
    assert.equal(v.presetId, 'genesis');
    assert.deepEqual(v.input, base.input);
    assert.deepEqual(v.exportOptions, base.exportOptions);
    assert.ok(!('accent' in v.overrides) && !('background' in v.overrides));
    assert.ok(Object.isFrozen(v) && Object.isFrozen(v.overrides));
  }
  assert.deepEqual(base, copy);
});

test('explicit overrides win and stay sparse', () => {
  const shot = { ...base, overrides: { material: 'gold', accent: '#112233', angle: 10 } };
  const out = generateVariations(shot, 5);
  for (const v of out) {
    assert.equal(v.overrides.material, 'gold');
    assert.equal(v.overrides.accent, '#112233');
    assert.equal(v.overrides.angle, 10);
  }
  assert.equal(new Set(out.map(key)).size, 10);
});

test('all values satisfy finish constraints', () => {
  const { RANGE, MATERIALS, RIGS } = _constraints;
  for (let s = 0; s < 200; s++)
    for (const v of generateVariations(base, s)) {
      assert.ok(MATERIALS.includes(v.overrides.material));
      assert.ok(RIGS.includes(v.overrides.lighting));
      for (const [k, [lo, hi]] of Object.entries(RANGE)) assert.ok(v.overrides[k] >= lo && v.overrides[k] <= hi, k);
    }
});

test('rejects bad input', () => {
  assert.throws(() => generateVariations(null, 1), TypeError);
  assert.throws(() => generateVariations(base, -1), RangeError);
  assert.throws(() => generateVariations(base, 1.5), RangeError);
});
