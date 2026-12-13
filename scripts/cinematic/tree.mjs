import { build, checkElements, checkMesh, glb, pathsFrom } from './mesh-core.mjs';

// An SVG as a plain tree of elements, for a program that has a browser and no DOM library. `readTree` runs inside the page
// (it is passed to `page.evaluate`, so it uses nothing outside its own body); `treeParser` turns its answer back into the
// few DOM members three's SVGLoader and mesh-core read: nodeType, nodeName, localName, childNodes, the attribute getters
// and the inline style.

/** Runs in a page: the element tree of `text`, or `{ error }` when it is not XML. */
export function readTree(text) {
  // The page's own parser. The function is serialized into the page, so it can name nothing outside itself.
  const doc = new globalThis.DOMParser().parseFromString(text, 'image/svg+xml');
  if (doc.querySelector('parsererror')) return { error: 'Invalid SVG' };
  const read = (el) => {
    const attributes = {};
    for (const attribute of el.attributes) attributes[attribute.name] = attribute.value;
    const style = {};
    if (el.style) for (const name of el.style) style[name] = el.style.getPropertyValue(name);
    return { name: el.nodeName, local: el.localName, attributes, style, children: [...el.children].map(read) };
  };
  return { root: read(doc.documentElement) };
}

const MAX_ELEMENTS = 20000;

function element(source, budget) {
  if (!source || typeof source !== 'object' || typeof source.name !== 'string' || typeof source.local !== 'string' || !Array.isArray(source.children))
    throw new Error('Invalid SVG');
  if (--budget.left < 0) throw new Error('The SVG has more than ' + MAX_ELEMENTS + ' elements');
  const attributes = new Map(Object.entries(source.attributes ?? {}).filter(([, value]) => typeof value === 'string'));
  const declared = new Map(Object.entries(source.style ?? {}).filter(([, value]) => typeof value === 'string'));
  return {
    nodeType: 1,
    nodeName: source.name,
    localName: source.local,
    childNodes: source.children.map((child) => element(child, budget)),
    hasAttribute: (name) => attributes.has(name),
    getAttribute: (name) => attributes.get(name) ?? null,
    getAttributeNS: () => null,
    // A property that is not declared reads as '', as a CSSStyleDeclaration answers.
    style: new Proxy({}, { get: (_, name) => declared.get(name) ?? '' }),
  };
}

/** The root element of a tree `readTree` returned. Throws on `{ error }` and on a shape that is not a tree. */
export function treeRoot(tree) {
  if (typeof tree?.error === 'string') throw new Error(tree.error);
  return element(tree?.root, { left: MAX_ELEMENTS });
}

/** A DOMParser for SVGLoader that answers with `root` whatever text it is given. */
export function treeParser(root) {
  return class {
    parseFromString() {
      return { documentElement: root, querySelectorAll: () => [] };
    }
  };
}

/** What GLTFExporter needs to write a GLB under Node: its own Blob, and a FileReader over it. */
export const nodeDom = {
  Blob,
  FileReader: class {
    readAsArrayBuffer(blob) {
      void blob.arrayBuffer().then((buffer) => {
        this.result = buffer;
        this.onloadend?.();
      });
    }
  },
};

/** The mesher `shoot` takes, over a tree `readTree` returned for the same `svg`. It refuses what mesh.mjs refuses. */
export function treeMesher(tree) {
  const root = treeRoot(tree);
  return {
    extrude(svg, config = {}) {
      checkMesh(config);
      if (/<!DOCTYPE/i.test(svg)) throw new Error('Use plain SVG without a doctype');
      checkElements(root);
      return build(pathsFrom(svg, treeParser(root)), config);
    },
    binary: (group) => glb(group, nodeDom),
  };
}
