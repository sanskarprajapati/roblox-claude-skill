// A generic sunny town: grass, one street along x (centre z = 0), sidewalks, two rows of houses behind it (-z) and one
// across it (+z), trees, lamps, benches, mailboxes, puffy clouds. Cameras usually look toward -z.
import * as THREE from "three";
import { HOUSES, TREES, CLOUDS, type Kit } from "./kit";
import { prep } from "../lib/glb";
import { fit, plane, std, rnd } from "../lib/build";
import { smoothAcross } from "../lib/smooth";

export const STREET = { half: 8, walk: 5 };
const tiled = (t: THREE.Texture, rx: number, ry: number) => { const c = t.clone(); c.repeat.set(rx, ry); c.needsUpdate = true; return c; };
type Blocker = { o: THREE.Object3D; c: THREE.Vector3; r: number };

export class Town {
  root = new THREE.Group();
  private blockers: Blocker[] = [];
  constructor(private kit: Kit) {
    this.ground(); this.buildings(); this.streetThings(); this.clouds();
  }
  /** hide houses and trees that stand between the camera and what it looks at */
  clearView(eye: THREE.Vector3, look: THREE.Vector3) {
    const d = look.clone().sub(eye), L = d.length(); d.normalize();
    for (const b of this.blockers) {
      const t = Math.max(0, Math.min(L * 0.92, b.c.clone().sub(eye).dot(d)));
      b.o.visible = eye.clone().addScaledVector(d, t).distanceTo(b.c) > b.r;
    }
  }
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
    this.root.add(plane(6000, 6000, std(0x8fd85a, { map: grass }), 0, -0.06, 0));
    this.root.add(plane(W, H * 2, std(0x8d8f99, { map: tiled(asphalt, W / 16, 1) }), 0, 0, 0));
    for (const side of [-1, 1]) this.root.add(plane(W, K, std(0xe6ddd0, { map: tiled(concrete, W / K, 1) }), 0, 0.02, side * (H + K / 2)));
    const dash = std(0xfff3c4);
    for (let i = -30; i <= 30; i++) this.root.add(plane(5, 0.45, dash, i * 11, 0.03, 0));
  }
  private buildings() {
    const row = (z: number, yaw: number, height: number, step: number, off: number, seed: number) => {
      for (let i = -8; i <= 8; i++) {
        const name = HOUSES[Math.abs(i + seed) % HOUSES.length];
        this.place(this.model(name, height * (0.9 + rnd(i + seed * 9) * 0.25)), i * step + off, z - rnd(i + seed) * 3, yaw, true);
      }
    };
    row(-30, 0, 13, 19, 0, 1); row(-62, 0, 16, 23, 9, 3); row(40, Math.PI, 13, 19, 6, 2);
    for (let i = -24; i <= 24; i++) {
      this.place(this.model(TREES[Math.abs(i) % 3], 10 + rnd(i + 31) * 5), i * 9.5 + 4, -22 - rnd(i + 5) * 3, rnd(i) * 6, true);
      this.place(this.model(TREES[Math.abs(i + 1) % 3], 14 + rnd(i + 57) * 8), i * 14 + rnd(i) * 6, -92 - rnd(i + 2) * 30, rnd(i) * 6);
    }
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
      const t = fit(this.kit.m["polypizza/" + n], 1, "x"); const meshes: THREE.Mesh[] = [];
      t.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); }); smoothAcross(meshes); return t;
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
