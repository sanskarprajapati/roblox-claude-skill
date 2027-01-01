// Per-shot helper. A shot's run(c) places actors/props and sets the camera through this object.
// Works with any "stage" (world) that exposes cast avatars, a prop getter and the avatars' base heights.
import * as THREE from "three";
import type { Avatar, Joint } from "./avatar";
import { ease } from "./anim.ts";

export type V3 = [number, number, number];
export interface Stage {
  cast: Record<string, Avatar>;
  /** a prop group by name; "name#2" should give an extra copy */
  p(name: string): THREE.Group;
  baseHeight(who: string): number;
}
export class Ctx<L extends string = string> {
  eye = new THREE.Vector3(); look = new THREE.Vector3(); fov = 40; roll = 0;
  near = 0.2; far = 900; fogFar = 320; span = 28; shake = 0;
  lightKind: L | undefined; lightAt = new THREE.Vector3();
  /** lt: seconds into the shot, dur: shot length, t: seconds into the video, ox: x offset of the set */
  constructor(public w: Stage, public lt: number, public dur: number, public t: number, public ox = 0) { this.lightAt.set(ox, 0, 0); }
  /** 0..1 progress through the shot */
  get k() { return Math.min(1, this.lt / this.dur); }
  /** camera progress: covers the joins too, and keeps flowing through them */
  camK: number | undefined; flow = false;
  camU(curve = ease) { const k = this.camK ?? this.k; return this.flow ? curve(k) * 0.35 + k * 0.65 : curve(k); }
  v(x: number, y: number, z: number) { return new THREE.Vector3(this.ox + x, y, z); }
  put(who: string, x: number, z: number, yaw: number, y = 0) {
    const a = this.w.cast[who];
    if (!a) throw new Error(`Unknown character "${who}". Add it to CAST_AVATARS in src/config.ts`);
    a.root.visible = true; a.root.position.set(this.ox + x, y, z); a.root.rotation.y = yaw; return a;
  }
  /** scale an avatar to s times its normal height */
  size(a: Avatar, s: number) { a.root.scale.setScalar(this.w.baseHeight(a.root.userData.avatar ?? a.name) * s); return a; }
  /** shift a posed avatar so its head centre lands on (x,y,z) (set-local) */
  headAt(a: Avatar, x: number, y: number, z: number) {
    a.root.updateMatrixWorld(true);
    const h = a.j("Head").localToWorld(new THREE.Vector3(0, 0.5, 0));
    a.root.position.add(new THREE.Vector3(this.ox + x, y, z).sub(h)); return a;
  }
  /** shift a posed avatar so its right (or left) hand lands on (x,y,z) */
  handAt(a: Avatar, x: number, y: number, z: number, joint: Joint = "Right Arm") {
    a.root.updateMatrixWorld(true);
    const h = a.j(joint).localToWorld(new THREE.Vector3(joint === "Left Arm" ? -0.5 : 0.5, -1.9, 0));
    a.root.position.add(new THREE.Vector3(this.ox + x, y, z).sub(h)); return a;
  }
  /** world position of a joint-local point (default: the hand of an arm) */
  jointPos(a: Avatar, joint: Joint, local: V3 = [joint === "Left Arm" ? -0.5 : 0.5, -1.9, 0]) {
    a.root.updateMatrixWorld(true); return a.j(joint).localToWorld(new THREE.Vector3(...local));
  }
  /** yaw that makes something at (x,z) face (tx,tz) */
  yawTo(x: number, z: number, tx: number, tz: number) { return Math.atan2(tx - x, tz - z); }
  /** camera move: eye e0->e1, target l0->l1 over the shot with `curve` easing */
  cam(e0: V3, e1: V3, l0: V3, l1: V3 = l0, fov = 40, curve = ease) {
    const u = this.camU(curve);
    this.eye.set(...e0).lerp(new THREE.Vector3(...e1), u).add(new THREE.Vector3(this.ox, 0, 0));
    this.look.set(...l0).lerp(new THREE.Vector3(...l1), u).add(new THREE.Vector3(this.ox, 0, 0));
    this.fov = fov;
  }
  /** orbit around centre: angle a0->a1 (radians, 0 = +z), radius r0->r1, eye height h0->h1 */
  orbit(c: V3, a0: number, a1: number, r0: number, r1: number, h0: number, h1: number, fov = 40, lookY = c[1]) {
    const u = this.camU(), a = a0 + (a1 - a0) * u, r = r0 + (r1 - r0) * u, h = h0 + (h1 - h0) * u;
    this.eye.set(this.ox + c[0] + Math.sin(a) * r, h, c[2] + Math.cos(a) * r); this.look.set(this.ox + c[0], lookY, c[2]); this.fov = fov;
  }
  light(kind: L, x = 0, z = 0, y = 0) { this.lightKind = kind; this.lightAt.set(this.ox + x, y, z); }
  prop(name: string, x: number, y: number, z: number, ry = 0, s = 1) {
    const g = this.w.p(name); g.visible = true; g.position.set(this.ox + x, y, z); g.rotation.set(0, ry, 0); g.scale.setScalar(s); return g;
  }
  /** put a prop in an avatar's hand (the hand is ~1.75 below the shoulder pivot) */
  hold(a: Avatar, name: string, joint: Joint = "Right Arm", rot: V3 = [0, 0, 0], s = 1, off: V3 = [joint === "Left Arm" ? -0.5 : 0.5, -1.75, 0]) {
    const g = this.w.p(name); g.visible = true;
    a.j(joint).add(g); g.position.set(...off); g.rotation.set(...rot); g.scale.setScalar(s / (a.root.scale.x || 1));
    return g;
  }
  /** attach a prop to any joint at a local offset (harness on the torso, helmet on the head) */
  attach(a: Avatar, name: string, joint: Joint, off: V3, rot: V3 = [0, 0, 0], s = 1) { return this.hold(a, name, joint, rot, s, off); }
  /** camera shake amount for this frame (world units); the renderer jitters the eye by it */
  quake(amount: number) { this.shake = Math.max(this.shake, amount); }
}
