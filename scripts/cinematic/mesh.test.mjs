import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3, Box3 } from 'three';
import { extrude, binary } from './mesh.mjs';

function measure(group) {
  let volume = 0,
    area = 0,
    holes = 0;
  for (const mesh of group.children) {
    holes += mesh.userData.holes;
    const vertices = mesh.geometry.attributes.position;
    for (let i = 0; i < vertices.count; i += 3) {
      const [a, b, c] = [0, 1, 2].map((j) => new Vector3().fromBufferAttribute(vertices, i + j));
      volume += a.dot(new Vector3().crossVectors(b, c)) / 6;
      area += b.sub(a).cross(c.sub(a)).length() / 2;
    }
  }
  return { volume, area, holes };
}

const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
const flat = (body) => extrude(svg(body), { depth: 2, bevel: 0 });
const ring = 'M10 10H90V90H10Z M30 30H70V70H30Z';
for (const [title, body, area, holes] of [
  ['even-odd', `<path fill-rule="evenodd" d="${ring}"/>`, 4800, 1],
  ['nonzero solid', `<path fill-rule="nonzero" d="${ring}"/>`, 6400, 0],
  ['two islands', '<path d="M10 10H40V40H10Z M60 60H90V90H60Z"/>', 1800, 0],
  ['nested transforms', '<g transform="scale(2)"><g transform="rotate(90 25 25)"><path d="M10 10H30V30H10Z"/></g></g>', 1600, 0],
]) {
  test(title, () => {
    const result = measure(flat(body));
    assert.equal(result.holes, holes);
    assert.ok(Math.abs(result.volume - 2 * area) < 1e-4);
  });
}
test('opposite winding gives both inner and outer walls', () => {
  const result = measure(flat('<path d="M0 0H10V6H0Z M3 2V4H7V2Z"/>'));
  assert.equal(result.holes, 1);
  assert.equal(result.area, 192);
  assert.ok(Math.abs(result.volume - 104) < 1e-5);
});
test('inset bevel preserves bounds and export keeps PBR settings', async () => {
  const group = extrude(svg('<rect width="10" height="6" fill="#ff6600"/>'), { depth: 2, bevel: 0.25, roughness: 0.32, metalness: 0.8 });
  const size = new Box3().setFromObject(group).getSize(new Vector3());
  assert.deepEqual(size.toArray(), [10, 6, 2]);
  const bytes = await binary(group);
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF');
  const doc = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
  assert.equal(doc.materials[0].pbrMetallicRoughness.roughnessFactor, 0.32);
  assert.equal(doc.materials[0].pbrMetallicRoughness.metallicFactor, 0.8);
});
test('rejects unusable sources and impossible bevel', () => {
  for (const bad of ['', '<text/>', '<path stroke="#fff" d="M0 0H1"/>']) assert.throws(() => flat(bad));
  assert.throws(() => extrude(svg('<rect width="10" height="10"/>'), { depth: 2, bevel: 1 }));
});
test('overlapping strokes form a single solid', () => {
  const group = flat('<path fill="none" stroke="#fff" stroke-width="2" d="M0 5H10 M5 0V10"/>');
  assert.equal(group.children.length, 1);
  assert.ok(Math.abs(measure(group).volume - 72) < 1e-5);
});

import { points } from './points.mjs';
test('particle seeds repeat and targets stay outside the hole', () => {
  const group = flat('<path fill-rule="evenodd" d="M0 0H10V6H0Z M3 2H7V4H3Z"/>');
  const data = points(group, 1000, 42);
  assert.equal(data.length, 12000);
  assert.deepEqual(data, points(group, 1000, 42));
  assert.notDeepEqual(data, points(group, 1000, 43));
  for (let i = 0; i < data.length; i += 12) {
    const x = Math.abs(data.readFloatLE(i)),
      y = Math.abs(data.readFloatLE(i + 4)),
      z = Math.abs(data.readFloatLE(i + 8));
    assert.ok(x <= 5 && y <= 3 && z <= 1 && (x >= 2 || y >= 1));
    assert.ok(z === 1 || x === 5 || y === 3 || x === 2 || y === 1);
  }
});
test('a later fold owns its entire face with no coincident cap underneath', () => {
  const group = flat('<path fill="#fff" d="M0 0H28L40 12V40H0Z"/><path fill="#ff5a1f" d="M28 0V12H40Z"/>');
  assert.equal(group.children.length, 2);
  assert.ok(Math.abs(measure(group).volume - 2 * (1600 - 72)) < 1e-5);
  assert.ok(Math.abs(measure({ children: [group.children[1]] }).volume - 144) < 1e-5);
});
