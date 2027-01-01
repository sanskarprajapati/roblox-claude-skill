// Indoor sets. `c.room("hall")` or `c.room("home")` shows one instead of the town for a whole shot.
// Both are built around x 0, z 0, open toward +z, so the same coordinates work as on the street.
import * as THREE from "three";
import type { Kit } from "./kit";
import { prep } from "../lib/glb";
import { fit, plane, std } from "../lib/build";

/** hall: lockers left and right, runs from z 24 to z -96. home: back wall at z -12, walls at x -18 and 18 */
export const ROOMS = { hall: { w: 17, front: 24, back: -96, h: 13 }, home: { w: 36, front: 24, back: -12, h: 15 } } as const;
export type RoomName = keyof typeof ROOMS;
export const ROOM_MODELS = ["lockers_row", "armchair_red", "couch_brown", "tv_retro", "rug_round", "plant_monstera", "shelf_tall"];

/** boards or tiles drawn on a canvas, so no extra texture files are needed */
const stripes = (base: string, line: string, n: number, rx: number, ry: number) => {
  const cv = document.createElement("canvas"); cv.width = cv.height = 512;
  const g = cv.getContext("2d")!; g.fillStyle = base; g.fillRect(0, 0, 512, 512); g.fillStyle = line;
  for (let i = 0; i < n; i++) g.fillRect((i * 512) / n, 0, 4, 512);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
};
const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, mat: THREE.Material) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.receiveShadow = true; return m;   // walls cast nothing, or the room would be dark
};

export class Rooms {
  root = new THREE.Group();
  private rooms: Record<RoomName, THREE.Group>;
  constructor(private kit: Kit) {
    this.rooms = { hall: this.hall(), home: this.home() };
    this.root.add(...Object.values(this.rooms)); this.show(null);
  }
  show(name: RoomName | null) { for (const [k, g] of Object.entries(this.rooms)) g.visible = k === name; }
  private model(name: string, size: number, axis: "x" | "y" | "max", x: number, z: number, yaw = 0, y = 0) {
    const g = fit(this.kit.m["polypizza/" + name], size, axis); prep(g); g.position.set(x, y, z); g.rotation.y = yaw; return g;
  }
  private shell(name: RoomName, floor: THREE.Material, wall: THREE.Material, ceiling: THREE.Material) {
    const { w, front, back, h } = ROOMS[name], g = new THREE.Group(), x = w / 2;
    g.add(plane(w, front - back, floor, 0, 0, (front + back) / 2));
    g.add(box(-x, 0, back - 0.5, x, h, back, wall), box(-x - 0.5, 0, back, -x, h, front, wall), box(x, 0, back, x + 0.5, h, front, wall), box(-x, h, back, x, h + 0.5, front, ceiling));
    const skirt = std(0xffffff);
    g.add(box(-x, 0, back, x, 0.7, back + 0.15, skirt), box(-x, 0, back, -x + 0.15, 0.7, front, skirt), box(x - 0.15, 0, back, x, 0.7, front, skirt));
    return g;
  }
  private hall() {
    const { w, front, back, h } = ROOMS.hall;
    const g = this.shell("hall", std(0xffffff, { map: stripes("#f4ead8", "#dccfb8", 2, 3, 20), roughness: 0.35 }), std(0xfff3dc), std(0xfffaf0, { emissive: 0xfff3e0, emissiveIntensity: 0.45 }));
    const glow = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (let z = front - 12; z > back; z -= 14) g.add(box(-2.4, h - 0.12, z - 1.6, 2.4, h, z + 1.6, glow));
    const row = this.model("lockers_row", 8.4, "y", 0, 0), size = new THREE.Box3().setFromObject(row).getSize(new THREE.Vector3());
    const step = Math.max(size.x, size.z), turn = size.x >= size.z ? Math.PI / 2 : 0, deep = Math.min(size.x, size.z) / 2;
    for (const side of [-1, 1]) for (let z = front - 10; z > back + step; z -= step) {
      const r = row.clone(true); r.position.set(side * (w / 2 - deep), 0, z); r.rotation.y = side * turn; g.add(r);
    }
    return g;
  }
  private home() {
    const { back } = ROOMS.home;
    const g = this.shell("home", std(0xffffff, { map: stripes("#c98d55", "#a86f3c", 6, 4, 2), roughness: 0.6 }), std(0xffffff, { map: stripes("#fbeaca", "#f3dcb2", 8, 5, 1) }), std(0xfffaf0, { emissive: 0xfff3e0, emissiveIntensity: 0.45 }));
    g.add(this.model("rug_round", 17, "x", 0, 2, 0, 0.02), this.model("couch_brown", 12, "x", -8, back + 4), this.model("armchair_red", 7, "y", 6, back + 6, -0.25));
    g.add(this.model("plant_monstera", 7, "y", -15.5, back + 3), this.model("shelf_tall", 11, "y", 15, back + 2));
    // a window: sky, a strip of lawn and a white frame
    const [x, y, w, h, z] = [-2, 8.8, 7, 6.4, back + 0.05], sky = new THREE.MeshBasicMaterial({ color: 0x6cc0ff }), lawn = new THREE.MeshBasicMaterial({ color: 0x74c94a }), frame = std(0xffffff);
    g.add(box(x - w / 2, y - h / 2, z, x + w / 2, y + h / 2, z + 0.05, sky), box(x - w / 2, y - h / 2, z + 0.05, x + w / 2, y - h / 5, z + 0.1, lawn));
    for (const k of [-1, 0, 1]) g.add(box(x + (k * w) / 2 - 0.2, y - h / 2 - 0.2, z, x + (k * w) / 2 + 0.2, y + h / 2 + 0.2, z + 0.4, frame), box(x - w / 2 - 0.2, y + (k * h) / 2 - 0.2, z, x + w / 2 + 0.2, y + (k * h) / 2 + 0.2, z + 0.4, frame));
    return g;
  }
}
