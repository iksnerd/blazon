import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';
import { extrude, binary } from './mesh.mjs';
import { readTree, treeMesher, treeRoot } from './tree.mjs';

// The shipped plugin has no jsdom: Chrome runs readTree and Node rebuilds the elements. Here jsdom plays the browser, so the
// test compares the two routes to a mesh on the same parser.
const { window } = new JSDOM();
function tree(svg) {
  globalThis.DOMParser = window.DOMParser;
  try {
    return JSON.parse(JSON.stringify(readTree(svg))); // as it crosses from the page
  } finally {
    delete globalThis.DOMParser;
  }
}
const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${body}</svg>`;

test('the tree route gives the same GLB bytes as the jsdom route', async () => {
  const sources = [
    fs.readFileSync(new URL('../../examples/blazon/assets/logos/blazon-bone.svg', import.meta.url), 'utf8'),
    svg('<g transform="translate(4 2) scale(2)"><path fill="#ff5a1f" fill-rule="evenodd" d="M10 10H90V90H10Z M30 30H70V70H30Z"/><circle cx="50" cy="50" r="8" fill="#fff"/></g>'),
    svg('<path fill="none" stroke="#ffffff" stroke-width="2" stroke-linejoin="round" d="M0 5H10 M5 0V10"/><rect x="20" y="20" width="10" height="6" fill="#abc"/>'),
  ];
  for (const source of sources) {
    const config = { depth: 6, bevel: 0.3 };
    const mesher = treeMesher(tree(source));
    const viaTree = await mesher.binary(mesher.extrude(source, config));
    const viaJsdom = await binary(extrude(source, config));
    assert.equal(viaTree.toString('ascii', 0, 4), 'glTF');
    assert.ok(viaTree.equals(viaJsdom));
  }
});

test('the tree route refuses what the jsdom route refuses, with the same reason', () => {
  for (const bad of [
    svg('<text>Acme</text>'),
    svg('<path stroke="#fff" d="M0 0H1"/>'),
    svg('<rect width="4" height="4" fill="url(#g)"/>'),
    '<html xmlns="http://www.w3.org/1999/xhtml"/>',
  ]) {
    let expected;
    try {
      extrude(bad, {});
    } catch (error) {
      expected = error.message;
    }
    assert.ok(expected, 'the jsdom route accepts ' + bad);
    assert.throws(() => treeMesher(tree(bad)).extrude(bad, {}), { message: expected });
  }
  assert.throws(() => treeMesher(tree('<!DOCTYPE svg>' + svg('<rect width="4" height="4"/>'))).extrude('<!DOCTYPE svg>' + svg('<rect width="4" height="4"/>'), {}), /doctype/);
});

test('a page answer that is not a tree is refused', () => {
  assert.throws(() => treeRoot({ error: 'Invalid SVG' }), /Invalid SVG/);
  for (const bad of [undefined, null, {}, { root: 'svg' }, { root: { name: 'svg', local: 'svg' } }, { root: { name: 'svg', local: 'svg', children: [7] } }])
    assert.throws(() => treeRoot(bad), /Invalid SVG/);
  const wide = { name: 'svg', local: 'svg', children: Array.from({ length: 20001 }, () => ({ name: 'g', local: 'g', children: [] })) };
  assert.throws(() => treeRoot({ root: wide }), /more than 20000 elements/);
});

test('an inline style reads as a CSSStyleDeclaration does: the declared value, else an empty string', () => {
  const root = treeRoot({ root: { name: 'svg', local: 'svg', attributes: { width: '4' }, style: { fill: 'red' }, children: [] } });
  assert.equal(root.style.fill, 'red');
  assert.equal(root.style.stroke, '');
  assert.equal(root.getAttribute('width'), '4');
  assert.equal(root.getAttribute('height'), null);
  assert.equal(root.hasAttribute('height'), false);
});
