import clip from 'clipper-lib';
import { Shape, Path, Box2, Vector2, ShapePath, Box3, ExtrudeGeometry, Group, Mesh, MeshStandardMaterial, Vector3 } from 'three';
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

// Use one scale for the outer contour and its holes. Evaluate actual points on
// the curve so rotated ellipses, wrapped arcs and cubic inflections work alike.
function tolerance(path) {
  const size = new Box2().setFromPoints(path.getPoints(8)).getSize(new Vector2());
  return Math.max(size.x, size.y) / 8192;
}

function sample(path, error) {
  const points = [];
  for (const curve of path.curves) {
    const start = curve.getPoint(0);
    if (!points.length || !points.at(-1).equals(start)) points.push(start);
    const end = curve.getPoint(1);
    if (curve.isLineCurve) {
      points.push(end);
      continue;
    }
    // A midpoint alone misses S-curves. Bound the work to 256 chords per curve.
    function split(t, span, a, b, depth) {
      const mid = curve.getPoint(t + span / 2);
      const deviates = (f, point) => a.clone().lerp(b, f).distanceToSquared(point) > error * error;
      if (depth < 8 && (deviates(0.5, mid) || deviates(0.25, curve.getPoint(t + span / 4)) || deviates(0.75, curve.getPoint(t + 0.75 * span)))) {
        split(t, span / 2, a, mid, depth + 1);
        split(t + span / 2, span / 2, mid, b, depth + 1);
      } else points.push(b);
    }
    split(0, 1, start, end, 0);
  }
  return points;
}

function flatten(shape) {
  const error = tolerance(shape);
  const polygon = new Shape(sample(shape, error));
  polygon.holes = shape.holes.map((hole) => new Path(sample(hole, error)));
  return polygon;
}

// Offset all subpaths together so crossing strokes become one solid.
function outline(path) {
  const { style } = path.userData;
  const units = 10000;
  const join = { round: clip.JoinType.jtRound, bevel: clip.JoinType.jtSquare, miter: clip.JoinType.jtMiter }[style.strokeLineJoin];
  const cap = { round: clip.EndType.etOpenRound, square: clip.EndType.etOpenSquare, butt: clip.EndType.etOpenButt }[style.strokeLineCap];
  const offset = new clip.ClipperOffset(style.strokeMiterLimit, units * 0.01);
  for (const line of path.subPaths) {
    const points = sample(line, tolerance(line)).map((p) => ({ X: Math.round(p.x * units), Y: Math.round(p.y * units) }));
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
      const { shape: outer, holes } = shape.extractPoints();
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
// ExtrudeGeometry duplicates each triangle corner. Share lighting across gentle bends
// within one solid, leaving the cap triangles and sharp changes in direction alone.
function smoothSides({ attributes: { position, normal }, groups }) {
  const corners = new Map();
  const threshold = Math.cos(Math.PI / 6);
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3();
  for (const { start, count, materialIndex } of groups) {
    if (materialIndex !== 1) continue;
    for (let i = start; i < start + count; i += 3) {
      const face = new Vector3().fromBufferAttribute(normal, i);
      if (!face.lengthSq()) continue;
      for (let j = 0; j < 3; j++) {
        const index = i + j;
        a.fromBufferAttribute(position, index);
        b.fromBufferAttribute(position, i + ((j + 1) % 3)).sub(a);
        c.fromBufferAttribute(position, i + ((j + 2) % 3)).sub(a);
        // Corner angles give both halves of a split quad the same combined influence.
        const key = [a.x, a.y, a.z].join(',');
        if (!corners.has(key)) corners.set(key, []);
        corners.get(key).push({ index, face, weight: b.angleTo(c) });
      }
    }
  }
  for (const shared of corners.values()) {
    for (const { index, face } of shared) {
      a.set(0, 0, 0);
      for (const other of shared) {
        if (face.dot(other.face) > threshold) a.addScaledVector(other.face, other.weight);
      }
      if (a.lengthSq()) {
        a.normalize();
        normal.setXYZ(index, a.x, a.y, a.z);
      }
    }
  }
}

// ExtrudeGeometry emits one strip of quads per outline edge, from the
// inset cap to the wall and back. A reversed cap edge means the bevel folded.
function folded(geo, segments) {
  const wall = geo.groups.find((group) => group.materialIndex === 1);
  if (!wall || !geo.groups[0].count) return true;
  const p = geo.attributes.position;
  const edge = (i) => new Vector2(p.getX(i + 1) - p.getX(i), p.getY(i + 1) - p.getY(i));
  for (let i = wall.start; i < wall.start + wall.count; i += 6 * (2 * segments + 1)) {
    if (edge(i).dot(edge(i + 6 * segments)) <= 0) return true;
  }
  return false;
}

function extrudeShape(shape, depth, bevel) {
  const bevelSegments = 6;
  for (let attempt = 0; ; attempt++) {
    const inset = attempt < 4 ? bevel / 2 ** attempt : 0;
    const geo = new ExtrudeGeometry(shape, {
      depth: depth - 2 * inset,
      bevelEnabled: inset > 0,
      bevelSegments,
      bevelThickness: inset,
      bevelSize: inset,
      bevelOffset: -inset,
    });
    if (!inset || !folded(geo, bevelSegments)) return { geo, inset };
    geo.dispose();
  }
}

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
    layers.push({ material, shapes: stroke ? outline(path) : path.toShapes().map(flatten) });
  }
  for (const { material, shapes } of visibleShapes(layers)) {
    for (const shape of shapes) {
      const { geo, inset } = extrudeShape(shape, depth, bevel);
      smoothSides(geo);
      // Rotate instead of reflecting Y so outward normals and triangle winding agree.
      geo.translate(0, 0, inset - depth / 2);
      geo.rotateX(Math.PI);
      if (!geo.attributes.position.count || !geo.attributes.position.array.every(Number.isFinite) || !geo.attributes.normal.array.every(Number.isFinite))
        throw new Error('Invalid contour');
      const mesh = new Mesh(geo, material);
      mesh.userData.bevel = inset;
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
