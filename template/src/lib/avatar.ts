// R6-style blocky avatar loader. An avatar is a folder with avatar.json + body.png + accessory textures.
// Looked up by name in assets/avatars/fetched first (the full cast, filled by characters/fetch_cast.sh), then in
// assets/avatars/starter (the plain cast in this repo).
import * as THREE from "three";
import { staticFile } from "./asset";

type Part = { center: number[]; pivot: number[]; parent: string | null; texture: string; verts: number[][]; normals: number[][]; uvs: number[][]; faces: number[][]; color?: number[] };
type Acc = { id: number; name: string; part: string; texture: string | null; tint: number[]; verts: number[][]; normals: number[][]; uvs: number[][]; faces: number[][] };
export type AvatarData = { name: string; height: number; parts: Record<string, Part>; accessories: Acc[]; tex: Record<string, THREE.Texture> };

export const AVATAR_ROOTS = ["lib/avatars/fetched", "lib/avatars/starter"];
const texLoader = new THREE.TextureLoader();
const loadTex = async (p: string) => {
  const t = await texLoader.loadAsync(staticFile(p));
  t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8;
  return t;
};

/** the folder that holds the avatar plus its parsed avatar.json; "kai|leo" takes the first one that is there */
const findAvatar = async (choices: string) => {
  for (const name of choices.split("|")) for (const root of AVATAR_ROOTS) {
    const res = await fetch(staticFile(`${root}/${name}/avatar.json`)).catch(() => null);
    if (!res?.ok) continue;
    const text = await res.text();
    try { return { dir: `${root}/${name}`, data: JSON.parse(text) }; }
    catch { throw new Error(`Avatar "${name}": ${root}/${name}/avatar.json is not valid JSON`); }
  }
  throw new Error(`Avatar "${choices}" not found in assets/avatars/starter or assets/avatars/fetched. ` +
    `Run "bash characters/fetch_cast.sh --accept-terms" to fetch more avatars, or use a starter name. Also check that "npm run setup" linked public/lib.`);
};

export const loadAvatar = async (name: string): Promise<AvatarData> => {
  const { dir, data: d } = await findAvatar(name);
  const files = new Set<string>(["body.png"]);
  for (const a of d.accessories as Acc[]) if (a.texture) files.add(a.texture);
  const tex: Record<string, THREE.Texture> = {};
  await Promise.all([...files].map(async (f) => { tex[f] = await loadTex(`${dir}/${f}`); }));
  return { ...d, tex };
};

const geo = (m: { verts: number[][]; normals: number[][]; uvs: number[][]; faces: number[][] }) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(m.verts.flat(), 3));
  if (m.normals?.length === m.verts.length) g.setAttribute("normal", new THREE.Float32BufferAttribute(m.normals.flat(), 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(m.uvs.flat(), 2));
  g.setIndex(m.faces.flat());
  if (!g.getAttribute("normal")) g.computeVertexNormals();
  return g;
};

export type Joint = "Torso" | "Head" | "Left Arm" | "Right Arm" | "Left Leg" | "Right Leg";

export class Avatar {
  root = new THREE.Group();   // at the feet; +Z is the way the character faces
  body = new THREE.Group();   // bounce / lean
  joints = {} as Record<Joint, THREE.Group>;
  faceMat: THREE.MeshBasicMaterial;
  accessories: THREE.Mesh[] = [];
  name: string;
  constructor(d: AvatarData, private faces: Record<string, THREE.Texture>) {
    this.name = d.name;
    const flip = new THREE.Group(); flip.rotation.y = Math.PI;   // the file faces -Z
    this.root.add(this.body); this.body.add(flip);
    const bodyMat = new THREE.MeshStandardMaterial({ map: d.tex["body.png"], roughness: 0.7 });
    const order = Object.keys(d.parts).sort((a, b) => (d.parts[a].parent === null ? -1 : 0) - (d.parts[b].parent === null ? -1 : 0));
    const meshes: Record<string, THREE.Mesh> = {};
    for (const pn of order) {
      const p = d.parts[pn];
      const j = new THREE.Group();
      const isHead = pn === "Head";
      const mat = isHead ? new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(...(p.color as [number, number, number]), THREE.SRGBColorSpace), roughness: 0.6 }) : bodyMat;
      const m = new THREE.Mesh(geo(p), mat);
      m.castShadow = true; m.receiveShadow = true;
      if (p.parent === null) { j.position.set(p.center[0], p.center[1] + 3, p.center[2]); flip.add(j); }
      else {
        j.position.set(p.pivot[0], p.pivot[1], p.pivot[2]);
        meshes[p.parent].parent!.add(j);
        m.position.set(p.center[0] - p.pivot[0], p.center[1] - p.pivot[1], p.center[2] - p.pivot[2]);
      }
      if (pn.endsWith("Leg")) { m.scale.y = 1.09; m.position.y += 0.09; }   // reaches a little into the chest, so a bend shows no gap
      j.add(m); meshes[pn] = m; this.joints[pn as Joint] = j;
      if (isHead) {
        this.faceMat = new THREE.MeshBasicMaterial({ map: faces.neutral, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
        const f = new THREE.Mesh(m.geometry, this.faceMat);
        f.scale.setScalar(1.002); m.add(f);
      }
    }
    this.faceMat ??= new THREE.MeshBasicMaterial();
    for (const a of d.accessories) {
      const mat = new THREE.MeshStandardMaterial({ map: a.texture ? d.tex[a.texture] : null, color: new THREE.Color(...(a.tint as [number, number, number])), roughness: 0.65, side: THREE.DoubleSide, alphaTest: 0.3 });
      const m = new THREE.Mesh(geo(a), mat);
      m.castShadow = true;
      meshes[a.part].add(m); this.accessories.push(m);
    }
    this.root.scale.setScalar(d.height ?? 1);
  }
  /** the mesh of one body part (first child of its joint) */
  part(n: Joint) { return this.joints[n].children.find((c) => (c as THREE.Mesh).isMesh) as THREE.Mesh; }
  /** re-skin body parts with one material (giants, statues, ghosts); `restoreSkin()` undoes it */
  skin(mat: THREE.Material, parts: Joint[] = ["Torso", "Left Arm", "Right Arm", "Left Leg", "Right Leg"]) {
    for (const p of parts) { const m = this.part(p); m.userData.mat0 ??= m.material; m.material = mat; }
  }
  restoreSkin() { for (const p of Object.keys(this.joints) as Joint[]) { const m = this.part(p); if (m.userData.mat0) m.material = m.userData.mat0; } }
  face(name: string) { this.faceMat.map = this.faces[name] ?? this.faces.happy; }
  j(n: Joint) { return this.joints[n]; }
  rest() {
    for (const g of Object.values(this.joints)) g.rotation.set(0, 0, 0);
    this.body.position.set(0, 0, 0); this.body.rotation.set(0, 0, 0);
    this.accessories.forEach((a) => { a.position.set(0, 0, 0); a.rotation.set(0, 0, 0); a.visible = true; });
  }
}
