// Props made for the demo story (balloons, a cookie). Replace or delete when you write your own story.
import * as THREE from "three";
import { C, type V3, type Avatar } from "./h";

const balloonMesh = (color: number) => {
  const g = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({ color, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.1 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), mat); body.scale.set(1, 1.22, 1); body.castShadow = true;
  const knot = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.24, 12), mat); knot.position.y = -1.3;
  g.add(body, knot); return g;
};
const stringMesh = () => {
  const geo = new THREE.CylinderGeometry(1, 1, 1, 5); geo.translate(0, 0.5, 0);
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x4a4a4a }));
};
/** a balloon of radius r centred at `p`, bobbing, with an optional string down to `from` */
export const balloon = (c: C, key: string, color: number, p: V3, r: number, from?: V3) => {
  const b = c.world.make("balloon:" + key, () => balloonMesh(color));
  const bob = Math.sin(c.t * 2.2 + p[0]) * r * 0.08;
  b.position.set(p[0], p[1] + bob, p[2]); b.scale.setScalar(Math.max(0.001, r)); b.rotation.z = Math.sin(c.t * 1.6 + p[0]) * 0.06;
  if (!from || r <= 0.05) return b;
  const s = c.world.make("string:" + key, stringMesh);
  const a = new THREE.Vector3(...from), end = b.position.clone().add(new THREE.Vector3(0, -1.35 * r, 0)), d = end.clone().sub(a);
  s.position.copy(a); s.scale.set(0.03, d.length(), 0.03); s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return b;
};
const COLORS = [0xff3b47, 0x2f8cff, 0xffc61a, 0x3fc46a, 0xff66c4, 0x9b5cff];
/** n balloons tied to a character's head */
export const balloonsOn = (c: C, a: Avatar, key: string, n: number, r: number, lift = 3, grow = 1) => {
  const h = c.headTop(a);
  for (let i = 0; i < n; i++) {
    const dx = (i - (n - 1) / 2) * r * 2.1, up = lift + (i % 2) * r * 1.3;
    balloon(c, key + i, COLORS[(i + key.length) % COLORS.length], [h.x + dx, h.y + up * grow, h.z - 0.2], r * grow, [h.x, h.y - 0.2, h.z]);
  }
};
const cookieMesh = () => {
  const g = new THREE.Group();
  const dough = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.3, 28), new THREE.MeshStandardMaterial({ color: 0xd39a4e, roughness: 0.9 }));
  const chip = new THREE.MeshStandardMaterial({ color: 0x4a2814, roughness: 0.6 });
  g.add(dough);
  [[0.4, 0.3], [-0.45, 0.15], [0.05, -0.45], [-0.15, 0.55], [0.55, -0.3], [-0.5, -0.4]].forEach(([x, z]) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), chip); m.position.set(x, 0.16, z); g.add(m);
  });
  dough.castShadow = true; return g;
};
/** a cookie held in front of a character, its flat face toward the camera */
export const cookie = (c: C, key: string, p: V3, size: number) => {
  const g = c.world.make("cookie:" + key, cookieMesh);
  g.position.set(...p); g.rotation.set(Math.PI / 2 - 0.25, 0, 0.2); g.scale.setScalar(size); return g;
};
/** metres to units: real props come in real sizes */
export const METRE = 1 / 0.35;
export const real = (c: C, name: string, p: V3, yaw = 0, s = 1, key = name) => model(c, "real/" + name, p, yaw, METRE * s, key);

/** a library model placed in the shot, at its own scale times s */
export const model = (c: C, name: string, p: V3, yaw = 0, s = 1, key = name) => {
  const g = c.world.make("model:" + key, () => {
    const src = c.world.kit.m[name]; if (!src) throw new Error(`Model ${name} is not in MODELS (src/world/kit.ts)`);
    return src.clone(true);
  });
  g.position.set(...p); g.rotation.set(0, yaw, 0); g.scale.setScalar(s); return g;
};
