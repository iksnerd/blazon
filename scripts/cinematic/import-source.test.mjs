import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createImportSource } from './import-source.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'import-'));
const svg = path.join(dir, 'a.svg');
const bad = path.join(dir, 'b.svg');
fs.writeFileSync(svg, '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0h10v10z"/></svg>');
fs.writeFileSync(bad, 'nope');
const gate = () => {
  let go;
  const p = new Promise((r) => (go = r));
  return { p, go };
};

test('rejects bad extension and non-SVG content', async () => {
  const s = createImportSource({ prepare: async () => 'x' });
  assert.equal((await s.stage({ revision: 1, path: path.join(dir, 'a.txt') })).status, 'failed');
  assert.equal((await s.stage({ revision: 2, path: bad })).status, 'failed');
});

test('stages a candidate with a frozen shot', async () => {
  let seen;
  const s = createImportSource({ prepare: async (shot) => ((seen = shot), 'cand') });
  const r = await s.stage({ revision: 1, path: svg, presetId: 'genesis' });
  assert.equal(r.status, 'staged');
  assert.ok(Object.isFrozen(seen) && seen.presetId === 'genesis');
});

test('discards a stale result and keeps the newer one', async () => {
  const g = gate();
  const s = createImportSource({ prepare: async (shot) => (shot.revision === 1 ? (await g.p, 'old') : 'new') });
  const first = s.stage({ revision: 1, path: svg });
  assert.equal((await s.stage({ revision: 2, path: svg })).status, 'staged');
  g.go();
  assert.equal((await first).status, 'stale');
  assert.equal(s.preview.candidate, 'new');
});

test('failure preserves the previous preview', async () => {
  let fail = false;
  const s = createImportSource({
    prepare: async () => {
      if (fail) throw new Error('boom');
      return 'good';
    },
  });
  await s.stage({ revision: 1, path: svg });
  fail = true;
  const r = await s.stage({ revision: 2, path: svg });
  assert.equal(r.status, 'failed');
  assert.equal(r.preview.candidate, 'good');
  assert.equal(s.preview.revision, 1);
});
