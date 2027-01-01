// A sunny town with room to breathe. One street along x (centre z = 0) and, looking toward -z, three backdrops:
//   x -35..35    the red school behind its yard
//   x 45..125    open lawn with a big green hill behind it, mostly sky
//   x -45..-125  a few houses, far apart
// Houses also stand across the street (+z). Everything is low or far away, so a camera near the ground sees mostly sky.
import * as THREE from "three";
import { HOUSES, TREES, CLOUDS, type Kit } from "./kit";
import type { Light } from "./sky";
import { prep } from "../lib/glb";
import { fit, plane, std, rnd } from "../lib/build";

export const STREET = { half: 8, walk: 5 };
/** the school: middle of the building, and how far the yard reaches to each side */
export const SCHOOL = { x: 0, z: -54, yard: 34 };
const HILLS: [x: number, z: number, width: number, height: number, depth: number][] = [[85, -165, 105, 27, 60], [-60, -230, 170, 22, 70], [230, -200, 130, 34, 80], [-250, -170, 120, 30, 70], [40, 260, 260, 26, 90]];
const tiled = (t: THREE.Texture, rx: number, ry: number) => { const c = t.clone(); c.repeat.set(rx, ry); c.needsUpdate = true; return c; };
type Blocker = { o: THREE.Object3D; c: THREE.Vector3; r: number };

/** clouds are plain white by day and take the colour of the sky later on */
const CLOUD_TINT: Partial<Record<Light, number>> = { morning: 0xffe3d0, evening: 0x9a76b0, night: 0x47609e };

export class Town {
  private cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
  root = new THREE.Group();
  private blockers: Blocker[] = [];
  constructor(private kit: Kit) {
    this.ground(); this.school(); this.buildings(); this.streetThings(); this.clouds();
  }
  /** houses and trees that stand between the camera and what it looks at, for any of these views */
  inTheWay(views: { eye: THREE.Vector3; look: THREE.Vector3 }[]) {
    return new Set(this.blockers.filter((b) => views.some(({ eye, look }) => {
      const d = look.clone().sub(eye), L = d.length(); d.normalize();
      const t = Math.max(0, Math.min(L * 0.92, b.c.clone().sub(eye).dot(d)));
      return eye.clone().addScaledVector(d, t).distanceTo(b.c) <= b.r;
    })));
  }
  /** the same things stay hidden for a whole shot, so nothing pops while the camera glides */
  hide(set: Set<unknown>) { for (const b of this.blockers) b.o.visible = !set.has(b); }
  tintClouds(kind: Light) { this.cloudMat.color.set(CLOUD_TINT[kind] ?? 0xffffff); }
  private model(name: string, size: number, axis: "x" | "y" | "max" = "y") {
    const g = fit(this.kit.m["polypizza/" + name], size, axis); prep(g); return g;
  }
  private place(o: THREE.Object3D, x: number, z: number, yaw = 0, blocks = false) {
    o.position.set(x, 0, z); o.rotation.y = yaw; this.root.add(o);
    if (!blocks) return o;
    const s = new THREE.Box3().setFromObject(o).getBoundingSphere(new THREE.Sphere());
    this.blockers.push({ o, c: s.center.clone(), r: s.radius * 0.7 });
    return o;
  }
  private ground() {
    const { grass, asphalt, concrete } = this.kit.tex, W = 700, H = STREET.half, K = STREET.walk;
    this.root.add(plane(6000, 6000, std(0x9fe060, { map: grass }), 0, -0.06, 0));
    this.root.add(plane(W, H * 2, std(0xc3c6cf, { map: tiled(asphalt, W / 16, 1) }), 0, 0, 0));
    for (const side of [-1, 1]) this.root.add(plane(W, K, std(0xf0e8dc, { map: tiled(concrete, W / K, 1) }), 0, 0.02, side * (H + K / 2)));
    const dash = std(0xfff3c4);
    for (let i = -30; i <= 30; i++) this.root.add(plane(5, 0.45, dash, i * 11, 0.03, 0));
  }
  private school() {
    const { x, z, yard } = SCHOOL, front = -(STREET.half + STREET.walk);
    const s = this.model("schoolhouse_red", 21); s.children[0].rotation.y -= Math.PI / 2;
    const box = new THREE.Box3().setFromObject(s), mid = box.getCenter(new THREE.Vector3());
    s.children[0].position.x -= mid.x; s.children[0].position.z -= mid.z; s.scale.set(1.35, 1, 1.1);
    this.place(s, x, z, 0, true);
    this.root.add(plane(yard * 2, front - z, std(0xefe4d2, { map: tiled(this.kit.tex.concrete, 12, 6) }), x, 0.01, (front + z) / 2));
    for (const side of [-1, 1]) for (let k = 0; k < 3; k++) this.place(this.model("picket_fence", 9, "x"), x + side * yard, front - 6 - k * 9, Math.PI / 2, true);
    for (let i = -3; i <= 3; i++) if (i) this.place(this.model("bush", 2.8), x + i * 7, z + 17, i);
  }
  private buildings() {
    const house = (i: number, x: number, z: number, yaw: number) => this.place(this.model(HOUSES[i % HOUSES.length], 24, "x"), x, z, yaw, true);
    [-60, -98, -140, -182, 142, 184].forEach((x, i) => house(i, x, -46 - rnd(i) * 8, 0));
    [-150, -105, -58, -14, 34, 80, 124, 170].forEach((x, i) => house(i + 2, x, 52 + rnd(i + 9) * 6, Math.PI));
    const tree = (i: number, x: number, z: number) => this.place(this.model(TREES[i % 3], 14 + rnd(i + 31) * 7), x, z, rnd(i) * 6, true);
    [[-42, -34], [-79, -50], [-119, -42], [-161, -52], [41, -44], [66, -60], [118, -50], [163, -44], [-30, -84], [26, -88], [-80, -96], [100, -86], [-128, -90], [150, -95]].forEach(([x, z], i) => tree(i, x, z));
    [[-128, 46], [-82, 50], [-36, 46], [10, 52], [57, 48], [102, 54], [147, 46]].forEach(([x, z], i) => tree(i + 20, x, z));
    for (const [x, z, w, h, d] of HILLS) {
      const hill = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 24, 0, Math.PI * 2, 0, Math.PI / 2), std(0x93da5c, { map: tiled(this.kit.tex.grass, w / 12, 6), roughness: 1 }));
      hill.scale.set(w, h, d); hill.position.set(x, -0.3, z); hill.receiveShadow = true; this.root.add(hill);
    }
    // a few trees on the hill behind the lawn show how big it is
    [[62, 20.5], [70, 24], [112, 23.5]].forEach(([x, y], i) => { const t = this.model(TREES[i], 15); t.position.set(x, y, -150); this.root.add(t); });
  }
  private streetThings() {
    const z = -(STREET.half + STREET.walk - 1.2);
    for (let i = -6; i <= 6; i++) {
      this.place(this.model("streetlight", 11), i * 26 + 7, z, 0, true);
      this.place(this.model("bush", 2.6), i * 17 - 5, z - 4);
      if (i % 2 === 0) this.place(this.model("mailbox", 3.2), i * 21 + 15, z, 0, true);
      else this.place(this.model("bench_yellow", 6, "x"), i * 21 + 2, z + 0.4, 0, true);
    }
  }
  private clouds() {
    const smooth = CLOUDS.map((n) => {
      const t = fit(this.kit.m["polypizza/" + n], 1, "x"); t.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.material = this.cloudMat; }); return t;
    });
    for (let i = 0; i < 26; i++) {
      const c = smooth[i % 2].clone(true); c.scale.setScalar(26 + rnd(i + 3) * 30);
      const a = (i / 26) * Math.PI * 2;
      c.position.set(Math.sin(a) * (230 + rnd(i) * 140), 55 + rnd(i + 1) * 110, Math.cos(a) * (230 + rnd(i + 2) * 140));
      c.rotation.y = a;
      c.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; } });
      this.root.add(c);
    }
  }
}
