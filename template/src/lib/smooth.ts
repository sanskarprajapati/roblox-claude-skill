// Smooth shading for low-poly downloaded models: normals averaged over every vertex that shares a position, across
// several meshes at once (so colour bands split into separate meshes still shade as one smooth surface).
import * as THREE from "three";

const key = (x: number, y: number, z: number) => `${Math.round(x * 1e3)},${Math.round(y * 1e3)},${Math.round(z * 1e3)}`;

/** meshes must share one transform (sub-meshes of one model node); their geometries are cloned, never mutated */
export const smoothAcross = (meshes: THREE.Mesh[]) => {
  const geos = meshes.map((m) => { const g = m.geometry.clone(); m.geometry = g; return g; });
  const acc = new Map<string, THREE.Vector3>();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  const tris = (g: THREE.BufferGeometry, fn: (i: number, j: number, k: number) => void) => {
    const idx = g.index; const cnt = idx ? idx.count : g.attributes.position.count;
    for (let t = 0; t < cnt; t += 3) fn(idx ? idx.getX(t) : t, idx ? idx.getX(t + 1) : t + 1, idx ? idx.getX(t + 2) : t + 2);
  };
  for (const g of geos) {
    const p = g.attributes.position as THREE.BufferAttribute;
    tris(g, (i, j, k) => {
      a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, j); c.fromBufferAttribute(p, k);
      n.subVectors(c, b).cross(a.clone().sub(b));                   // area-weighted face normal
      for (const v of [i, j, k]) { const kk = key(p.getX(v), p.getY(v), p.getZ(v)); (acc.get(kk) ?? acc.set(kk, new THREE.Vector3()).get(kk)!).add(n); }
    });
  }
  for (const g of geos) {
    const p = g.attributes.position as THREE.BufferAttribute;
    const out = new Float32Array(p.count * 3);
    for (let v = 0; v < p.count; v++) {
      const s = acc.get(key(p.getX(v), p.getY(v), p.getZ(v)));
      const nn = s && s.lengthSq() > 0 ? s.clone().normalize() : new THREE.Vector3(0, 1, 0);
      out.set([nn.x, nn.y, nn.z], v * 3);
    }
    g.setAttribute("normal", new THREE.BufferAttribute(out, 3));
  }
};
