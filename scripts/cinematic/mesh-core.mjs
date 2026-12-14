import clip from 'clipper-lib';
import { ShapePath, Box3, ExtrudeGeometry, Group, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

// The part of the mesh builder that needs no DOM of its own. mesh.mjs gives it jsdom (the Studio and its CLI); the shipped
// plugin gives it the element tree Chrome parsed (tree.mjs), so jsdom is not in the plugin's program. Both run this code on
// the same elements and attributes, so both give the same solid.

export const ELEMENTS = ['svg', 'g', 'path', 'rect', 'circle', 'ellipse', 'polygon', 'title', 'desc'];

/** Throws unless `root` is an `svg` element that holds only the elements the extruder reads. */
export function checkElements(root) {
  if (root?.localName !== 'svg') throw new Error('Invalid SVG');
  const pending = [root];
  while (pending.length) {
    const el = pending.pop();
    if (!ELEMENTS.includes(el.localName)) throw new Error('Expand ' + el.localName + ' into filled paths first');
    for (const child of el.childNodes) if (child.nodeType === 1) pending.push(child);
  }
}

// SVGLoader expects a browser DOM. Keep its temporary binding local to synchronous parsing.
export function pathsFrom(svg, Parser) {
  const saved = globalThis.DOMParser;
  try {
    globalThis.DOMParser = Parser;
    return new SVGLoader().parse(svg).paths;
  } finally {
    if (saved === undefined) delete globalThis.DOMParser;
    else globalThis.DOMParser = saved;
  }
}

// Offset all subpaths together so crossing strokes become one solid.
function outline(path) {
  const { style } = path.userData;
  const units = 10000;
  const join = { round: clip.JoinType.jtRound, bevel: clip.JoinType.jtSquare, miter: clip.JoinType.jtMiter }[style.strokeLineJoin];
  const cap = { round: clip.EndType.etOpenRound, square: clip.EndType.etOpenSquare, butt: clip.EndType.etOpenButt }[style.strokeLineCap];
  const offset = new clip.ClipperOffset(style.strokeMiterLimit, units * 0.01);
  for (const line of path.subPaths) {
    const points = line.getPoints(24).map((p) => ({ X: Math.round(p.x * units), Y: Math.round(p.y * units) }));
    offset.AddPath(points, join, line.autoClose ? clip.EndType.etClosedLine : cap);
  }
  const result = [];
  offset.Execute(result, (style.strokeWidth * units) / 2);
  return shapesFromPaths(result, units);
}

function shapesFromPaths(result, units) {
  const contours = new ShapePath();
  for (const [first, ...rest] of result) {
    contours.moveTo(first.X / units, first.Y / units);
    for (const p of rest) contours.lineTo(p.X / units, p.Y / units);
    contours.currentPath.closePath();
  }
  return contours.toShapes();
}

// SVG paints opaque paths back to front. Remove covered regions before building
// either cap, otherwise two materials compete for the same depth on every frame.
function visibleShapes(layers) {
  const units = 10000;
  const above = [];
  for (const layer of layers.slice().reverse()) {
    const paths = [];
    for (const shape of layer.shapes) {
      const { shape: outer, holes } = shape.extractPoints(12);
      for (const [index, ring] of [outer, ...holes].entries()) {
        const points = ring.map(({ x, y }) => ({ X: Math.round(x * units), Y: Math.round(y * units) }));
        if (clip.Clipper.Orientation(points) !== (index === 0)) points.reverse();
        paths.push(points);
      }
    }
    if (above.length && paths.length) {
      const c = new clip.Clipper();
      c.StrictlySimple = true;
      c.AddPaths(paths, clip.PolyType.ptSubject, true);
      c.AddPaths(above, clip.PolyType.ptClip, true);
      const visible = [];
      const winding = clip.PolyFillType.pftNonZero;
      if (!c.Execute(clip.ClipType.ctDifference, visible, winding, winding)) throw new Error('Cannot resolve overlapping paths');
      layer.shapes = visible.length ? shapesFromPaths(visible, units) : [];
    }
    above.push(...paths);
  }
  return layers;
}

/** What a shot's depth and bevel are when its settings leave them out. */
export const MESH_DEFAULTS = Object.freeze({ depth: 5, bevel: 0.18 });

/** Throws when the mesh settings cannot give a solid. Runs before the artwork is parsed. */
export function checkMesh({ depth = MESH_DEFAULTS.depth, bevel = MESH_DEFAULTS.bevel, metalness = 0.72, roughness = 0.25 } = {}) {
  for (const [key, value] of Object.entries({ depth, bevel, metalness, roughness })) {
    if (!Number.isFinite(value) || value < 0) throw new Error('Invalid ' + key);
  }
  if (depth <= 2 * bevel || metalness > 1 || roughness > 1) throw new Error('Depth must exceed twice the bevel and material values must be in [0,1]');
}

/** The centered, extruded group for the paths SVGLoader read. */
export function build(paths, { depth = MESH_DEFAULTS.depth, bevel = MESH_DEFAULTS.bevel, metalness = 0.72, roughness = 0.25 } = {}) {
  checkMesh({ depth, bevel, metalness, roughness });
  const group = new Group();
  const layers = [];
  for (const path of paths) {
    const { style } = path.userData;
    const stroke = style.stroke && style.stroke !== 'none' && style.strokeWidth > 0;
    if (style.visibility === 'hidden' || Number(style.opacity) === 0) continue;
    if (stroke && style.fill !== 'none') throw new Error('Separate fill and stroke before extrusion');
    const color = stroke ? style.stroke : style.fill;
    const opacity = Number(stroke ? style.strokeOpacity : style.fillOpacity);
    if (color === 'none' || opacity === 0) continue;
    if (!/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(color) || opacity !== 1 || Number(style.opacity ?? 1) !== 1) throw new Error('Use opaque hex fills');
    const material = new MeshStandardMaterial({ color, metalness, roughness });
    layers.push({ material, shapes: stroke ? outline(path) : path.toShapes() });
  }
  for (const { material, shapes } of visibleShapes(layers)) {
    for (const shape of shapes) {
      const geo = new ExtrudeGeometry(shape, {
        depth: depth - 2 * bevel,
        bevelEnabled: bevel > 0,
        bevelSegments: 3,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelOffset: -bevel,
        curveSegments: 12,
      });
      // Rotate instead of reflecting Y so outward normals and triangle winding agree.
      geo.translate(0, 0, bevel - depth / 2);
      geo.rotateX(Math.PI);
      if (!geo.attributes.position.count || !geo.attributes.position.array.every(Number.isFinite) || !geo.attributes.normal.array.every(Number.isFinite))
        throw new Error('Invalid contour');
      const mesh = new Mesh(geo, material);
      mesh.userData.holes = shape.holes.length;
      group.add(mesh);
    }
  }
  if (!group.children.length) throw new Error('No filled geometry');
  const center = new Box3().setFromObject(group).getCenter(new Vector3());
  for (const mesh of group.children) mesh.geometry.translate(-center.x, -center.y, -center.z);
  return group;
}

// GLTFExporter needs a matching Blob and FileReader for the time of the export.
export async function glb(group, dom) {
  const saved = { Blob: globalThis.Blob, FileReader: globalThis.FileReader };
  try {
    globalThis.Blob = dom.Blob;
    globalThis.FileReader = dom.FileReader;
    return Buffer.from(await new GLTFExporter().parseAsync(group, { binary: true }));
  } finally {
    globalThis.Blob = saved.Blob;
    if (saved.FileReader === undefined) delete globalThis.FileReader;
    else globalThis.FileReader = saved.FileReader;
  }
}
