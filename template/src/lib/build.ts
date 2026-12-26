// Small scene-building helpers shared by the world and the shots.
import * as THREE from "three";

export const std = (color: number, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o });
export const plane = (w: number, d: number, mat: THREE.Material, x: number, y: number, z: number) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; return m;
};
/** a library model wrapped so its bottom centre sits at the origin, scaled so `axis` measures `size` */
export const fit = (src: THREE.Object3D, size: number, axis: "x" | "y" | "z" | "max" = "y") => {
  const m = src.clone(true); const b = new THREE.Box3().setFromObject(m); const s = b.getSize(new THREE.Vector3());
  const k = size / (axis === "max" ? Math.max(s.x, s.y, s.z) : s[axis]);
  const c = b.getCenter(new THREE.Vector3());
  m.position.set(-c.x * k, -b.min.y * k, -c.z * k); m.scale.multiplyScalar(k);
  const g = new THREE.Group(); g.add(m); return g;
};
/** a vertical sky gradient texture, stops from top (0) to horizon (1) */
export const gradient = (stops: [number, string][]) => {
  const c = document.createElement("canvas"); c.width = 4; c.height = 512;
  const g = c.getContext("2d")!; const gr = g.createLinearGradient(0, 0, 0, 512);
  stops.forEach(([o, col]) => gr.addColorStop(o, col)); g.fillStyle = gr; g.fillRect(0, 0, 4, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};
/** remember a prop's rest transform, and put it back (every frame starts from the same state) */
export const saveT = (o: THREE.Object3D) => { o.userData.o = [o.position.clone(), o.rotation.clone(), o.scale.clone(), o.visible]; };
export const loadT = (o: THREE.Object3D) => { const s = o.userData.o; if (s) { o.position.copy(s[0]); o.rotation.copy(s[1]); o.scale.copy(s[2]); o.visible = s[3]; } };
/** deterministic 0..1 noise (never use Math.random in a render) */
export const rnd = (i: number) => { const x = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return x - Math.floor(x); };
