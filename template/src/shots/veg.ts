// Vegetables with faces that hop around on their own, forks and plates. Example: veg(c, "bob", "broccoli", [0, 0, 4], 3, { go: [0, 2] })
import * as THREE from "three";
import { C, type Avatar, type V3 } from "./h";
import { UNIT_HEIGHT, vegGeometry, vegMaterial, type Kind, type VegLook } from "./vegmesh";
import { rnd, std } from "../lib/build";
import { blinking, hop, hopTime, restless, wander } from "../lib/hop";

export type VegOpts = VegLook & { yaw?: number; /** travels this way by hopping (units a second) */ go?: [number, number]; /** 1 = hops on the spot all the time */ walk?: number; squash?: V3; tilt?: number; /** false: no looking around and no blinking */ alive?: boolean };
/** one vegetable, `size` units tall, feet at `p` when the shot begins */
export const veg = (c: C, key: string, kind: Kind, p: V3, size: number, o: VegOpts = {}) => {
  const { yaw = 0, walk = 0, go, squash = [1, 1, 1], tilt = 0, alive = true, ...look } = o, seed = [...key].reduce((s, ch) => s * 3 + ch.charCodeAt(0), 7) % 997;
  const shut = alive && look.mood !== "scream" && look.mood !== "joy" && blinking(c.t, seed), shape = shut ? { ...look, shut } : look;
  const g = c.world.make(`veg:${key}:${kind}${JSON.stringify(shape)}`, () => {
    const m = new THREE.Mesh(vegGeometry(kind, shape), vegMaterial); m.castShadow = m.receiveShadow = true; return m;
  });
  const every = hopTime(seed, size), h = go || walk ? hop(c.lt, seed, every) : alive ? restless(c.t, seed, every) : { far: 0, up: 0, tall: 1, lean: 0 }, k = go ? 1 : walk || 0.55;
  const tall = 1 + (h.tall - 1) * k, wide = 1 / Math.sqrt(tall), s = size / UNIT_HEIGHT[kind], look2 = alive ? wander(c.t, seed) : 0;
  g.position.set(p[0] + (go?.[0] ?? 0) * h.far, p[1] + h.up * 0.2 * size * k, p[2] + (go?.[1] ?? 0) * h.far);
  g.rotation.set(h.lean * 0.13 * k, yaw + look2 * (go ? 0.12 : 0.22), tilt + look2 * 0.05, "YXZ");
  g.scale.set(s * squash[0] * wide, s * squash[1] * tall, s * squash[2] * wide);
  return g;
};
export type Spot = { p: V3; size: number; yaw?: number };
/** many copies of one vegetable as a single instanced mesh; each one hops in its own time */
export const army = (c: C, key: string, kind: Kind, spots: Spot[], o: VegLook & { walk?: number; go?: [number, number] } = {}) => {
  const { walk = 0.6, go, ...look } = o;
  const g = c.world.make(`army:${key}`, () => {
    const im = new THREE.InstancedMesh(vegGeometry(kind, { detail: 4, ...look }), vegMaterial, spots.length);
    im.castShadow = im.receiveShadow = true; im.frustumCulled = false; return im;
  });
  const im = g.children[0] as THREE.InstancedMesh, d = new THREE.Object3D(); d.rotation.order = "YXZ";
  spots.forEach(({ p, size, yaw = 0 }, i) => {
    const seed = i * 1.9 + 3, h = go || rnd(i + 70) < walk ? hop(c.lt, seed, hopTime(seed, size)) : restless(c.t, seed, hopTime(seed, size)), s = size / UNIT_HEIGHT[kind], w = s / Math.sqrt(h.tall);
    d.position.set(p[0] + (go?.[0] ?? 0) * h.far, p[1] + h.up * 0.2 * size, p[2] + (go?.[1] ?? 0) * h.far);
    d.rotation.set(h.lean * 0.13, yaw + wander(c.t, seed) * 0.2, wander(c.t, seed + 1) * 0.05); d.scale.set(w, s * h.tall, w); d.updateMatrix(); im.setMatrixAt(i, d.matrix);
  });
  im.instanceMatrix.needsUpdate = true; return g;
};
const forkMesh = () => {
  const g = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ color: 0xe4e9f0, metalness: 0.55, roughness: 0.25 });
  const box = (w: number, h: number, x: number, y: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), mat); m.position.set(x, y, 0); m.castShadow = true; g.add(m); };
  box(0.2, 1.9, 0, 0.2); box(0.84, 0.26, 0, 1.25);
  for (let i = 0; i < 4; i++) box(0.12, 0.8, -0.36 + i * 0.24, 1.72);
  return g;
};
/** a fork in a character's hand, tines pointing out of the fist */
export const fork = (c: C, a: Avatar, key: string, s = 1, rot: V3 = [Math.PI, 0, 0]) => {
  const g = c.world.make("fork:" + key, forkMesh);
  a.j("Right Arm").add(g); g.position.set(0.5, -1.95, 0); g.rotation.set(...rot); g.scale.setScalar(s); return g;
};
export const plate = (c: C, key: string, p: V3, r = 1) => {
  const g = c.world.make("plate:" + key, () => {
    const m = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.6, 0], [1, 0.14], [1, 0.19], [0.62, 0.06], [0, 0.06]].map(([x, y]) => new THREE.Vector2(x, y)), 40), std(0xffffff, { roughness: 0.3, side: THREE.DoubleSide }));
    m.castShadow = m.receiveShadow = true; return m;
  });
  g.position.set(...p); g.scale.setScalar(r); return g;
};
