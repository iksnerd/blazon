import { Vector3, Triangle } from 'three';

// Sample by triangle area, so tessellating a curve more finely doesn't make it brighter.
export function points(group, count, seed) {
  let state = seed;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const faces = [];
  let total = 0;
  group.updateMatrixWorld(true);
  for (const mesh of group.children) {
    const position = mesh.geometry.attributes.position;
    for (let i = 0; i < position.count; i += 3) {
      const triangle = new Triangle(...[0, 1, 2].map((n) => new Vector3().fromBufferAttribute(position, i + n).applyMatrix4(mesh.matrixWorld)));
      const area = triangle.getArea();
      if (area > 0) {
        total += area;
        faces.push({ end: total, triangle });
      }
    }
  }
  if (!total) throw new Error('Empty surface');
  const data = Buffer.alloc(count * 12);
  const v = new Vector3();
  for (let i = 0; i < count; i++) {
    const target = random() * total;
    let low = 0,
      high = faces.length - 1;
    while (low < high) {
      const mid = (low + high) >>> 1;
      if (faces[mid].end <= target) low = mid + 1;
      else high = mid;
    }
    const { a, b, c } = faces[low].triangle;
    const u = Math.sqrt(random()),
      t = random();
    v.copy(a)
      .multiplyScalar(1 - u)
      .addScaledVector(b, u * (1 - t))
      .addScaledVector(c, u * t);
    v.toArray().forEach((value, k) => data.writeFloatLE(value, i * 12 + k * 4));
  }
  return data;
}
