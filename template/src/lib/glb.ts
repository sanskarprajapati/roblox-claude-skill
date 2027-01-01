// Load library models and textures. Paths are relative to assets/ and served at staticFile(`lib/...`)
// (scripts/setup.mjs links public/lib -> ../../assets). Models are cached, so ask for the same one as often as you like.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "./asset";

export let LIB_ROOT = "lib";
export const setLibRoot = (p: string) => { LIB_ROOT = p; };
const gl = new GLTFLoader();
const cache = new Map<string, Promise<THREE.Group>>();

/** "real/dining_table" -> assets/real/dining_table (tools/fetch_models.py), "props/sword" -> assets/glb/props/sword.glb ; "kenney-castle/tower-square" -> a Kenney kit piece */
export const loadGlb = (rel: string) => {
  if (!cache.has(rel)) cache.set(rel, gl.loadAsync(staticFile(rel.startsWith("real/") ? `${LIB_ROOT}/${rel}/${rel.slice(5)}.gltf` : `${LIB_ROOT}/glb/${rel}.glb`)).then((g) => { prep(g.scene); g.scene.name = rel; return g.scene; }));
  return cache.get(rel)!;
};
export const loadGlbs = async (rels: string[]) => {
  const out: Record<string, THREE.Group> = {};
  await Promise.all(rels.map(async (r) => { out[r] = await loadGlb(r); }));
  return out;
};
const tl = new THREE.TextureLoader();
/** a texture from assets/ (e.g. "textures/grass_col.jpg"), sRGB, repeating */
export const loadTex = async (rel: string, repeat = 1) => {
  const t = await tl.loadAsync(staticFile(`${LIB_ROOT}/${rel}`));
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = 8;
  return t;
};
/** face decals from assets/faces (flipY false, as the avatar head UVs expect) */
export const loadFaces = async (names: string[]) => {
  const faces: Record<string, THREE.Texture> = {};
  await Promise.all(names.map(async (f) => { const t = await tl.loadAsync(staticFile(`${LIB_ROOT}/faces/${f}.png`)); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; faces[f] = t; }));
  return faces;
};
/** shadows on, except for flat ground-ish meshes whose names match noCast */
export const prep = (g: THREE.Object3D, noCast = /grass|road|ground|floor|water|sand|walk/i) => g.traverse((o) => {
  const m = o as THREE.Mesh; if (!m.isMesh) return;
  m.receiveShadow = true; m.castShadow = !noCast.test(m.name);
});
/** meshes named "xx_*" become one movable group "xx", pivot at the bottom centre of their bounds (forma sets) */
export const groupByPrefix = (set: THREE.Object3D) => {
  const by: Record<string, THREE.Mesh[]> = {};
  set.traverse((o) => { const m = o as THREE.Mesh; const p = /^([a-z0-9]+)_/.exec(m.name); if (m.isMesh && p) (by[p[1]] ??= []).push(m); });
  for (const [k, ms] of Object.entries(by)) {
    const box = new THREE.Box3(); ms.forEach((m) => box.expandByObject(m));
    const c = box.getCenter(new THREE.Vector3()); c.y = box.min.y;
    const g = new THREE.Group(); g.name = k; g.position.copy(c); set.add(g);
    ms.forEach((m) => { m.removeFromParent(); m.position.sub(c); g.add(m); });
  }
};
/** many copies of one model as InstancedMeshes (one per sub-mesh): walls, rows of houses, crowds of trees.
 *  mats: world matrices of each copy. Returns a group you can add anywhere. */
export const instanced = (proto: THREE.Object3D, mats: THREE.Matrix4[]) => {
  const g = new THREE.Group(); proto.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(proto.matrixWorld).invert();
  proto.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh) return;
    const local = new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld);
    const im = new THREE.InstancedMesh(m.geometry, m.material, mats.length);
    mats.forEach((M, i) => im.setMatrixAt(i, new THREE.Matrix4().multiplyMatrices(M, local)));
    im.castShadow = m.castShadow; im.receiveShadow = true; im.frustumCulled = false; g.add(im);
  });
  return g;
};
/** matrix helper: position, yaw (radians), uniform or xyz scale */
export const M4 = (x: number, y: number, z: number, yaw = 0, s: number | [number, number, number] = 1) => {
  const sc = typeof s === "number" ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s);
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)), sc);
};
