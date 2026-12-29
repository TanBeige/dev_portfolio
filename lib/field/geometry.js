import * as THREE from "three";

// Small mesh builder for flat-shaded geometry. One material per batch.
// A negative color is dyed in the army's livery by the vertex shader.
export function model() {
  const position = [],
    paint = [],
    index = [],
    normal = [];
  const e = new THREE.Vector3(),
    f = new THREE.Vector3();
  function face(a, b, c, d, color, joint = 0) {
    const start = position.length / 3;
    e.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    f.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    e.cross(f).normalize();
    const value = Math.abs(color);
    const tag = joint + (color < 0 ? 32 : 0);
    for (const point of d ? [a, b, c, d] : [a, b, c]) {
      position.push(...point);
      normal.push(e.x, e.y, e.z);
      paint.push((value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255, tag);
    }
    index.push(start, start + 1, start + 2);
    if (d) index.push(start, start + 2, start + 3);
  }
  function box(x, y, z, w, h, d, c, j, angle = 0) {
    const cs = Math.cos(angle),
      sn = Math.sin(angle);
    const p = (i, k, l) => [
      x + (i * w) / 2,
      y + (k * h * cs - l * d * sn) / 2,
      z + (l * d * cs + k * h * sn) / 2,
    ];
    const a = p(-1, -1, -1),
      b = p(1, -1, -1),
      v = p(1, -1, 1),
      u = p(-1, -1, 1);
    const A = p(-1, 1, -1),
      B = p(1, 1, -1),
      V = p(1, 1, 1),
      U = p(-1, 1, 1);
    face(a, A, B, b, c, j);
    face(v, V, U, u, c, j);
    face(a, u, U, A, c, j);
    face(v, b, B, V, c, j);
    face(A, U, V, B, c, j);
    face(a, b, v, u, c, j);
  }
  function taper(x, y, z, r, R, h, c, j = 0, n = 7, depth = 1) {
    const point = (i, radius, t) => [
      x + radius * Math.sin((i * 2 * Math.PI) / n),
      y + t,
      z + radius * depth * Math.cos((i * 2 * Math.PI) / n),
    ];
    for (let i = 0; i < n; i++) {
      const a = point(i, r, 0),
        b = point(i + 1, r, 0),
        u = point(i, R, h),
        v = point(i + 1, R, h);
      face(a, b, v, R ? u : null, c, j);
      if (R) face(u, v, [x, y + h, z], null, c, j);
    }
  }
  function disc(x, y, z, r, c, j, n = 10) {
    for (let i = 0; i < n; i++) {
      const at = (a) => [x + r * Math.cos((a * 2 * Math.PI) / n), y + r * Math.sin((a * 2 * Math.PI) / n), z];
      face([x, y, z], at(i + 1), at(i), null, c, j);
    }
  }
  // Join elliptical rings. Each row gives height, lateral and fore/aft
  // radii, then optional offsets and a color for the band below it.
  function loft(rows, color, joint = 0, n = 8, longitudinal = false) {
    let last;
    for (const [y, w, d, z = 0, x = 0, band = color] of rows) {
      const ring = Array.from({ length: n }, (_, i) => {
        const a = (i * 2 * Math.PI) / n;
        const u = x + w * Math.sin(a),
          v = z + d * Math.cos(a);
        return longitudinal ? [u, v, -y] : [u, y, v];
      });
      if (last) {
        for (let i = 0; i < n; i++) {
          const next = (i + 1) % n;
          face(last[i], last[next], ring[next], ring[i], band, joint);
        }
      }
      last = ring;
    }
  }
  function finish(instanced = false) {
    const geometry = instanced ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry();
    for (const [attribute, data, width] of [
      ["position", position, 3],
      ["normal", normal, 3],
      ["paint", paint, 4],
    ]) {
      geometry.setAttribute(attribute, new THREE.Float32BufferAttribute(data, width));
    }
    geometry.setIndex(index);
    return geometry;
  }
  return { face, box, taper, disc, loft, finish };
}
