// Shot helpers. A shot is `(c: C) => void`: place characters and props, then call c.move(eye, look, fov).
// Coordinates: y up, an adult is about 5 units tall, characters face +z at yaw 0 (toward the usual camera).
import * as THREE from "three";
import { Ctx } from "../lib/ctx";
import { moveFor, type V3 } from "../lib/moves";
import { A, ease } from "../lib/anim";
import { A2, A3 } from "../lib/poses";
import type { Avatar } from "../lib/avatar";
import { sign, type SignStyle } from "../lib/signs";
import type { ShotRow } from "../lib/timeline";
import type { World } from "../world/world";
import type { Light } from "../world/sky";
import type { AirKind } from "../world/air";
import { CROWD_SIZE } from "../config";

export class C extends Ctx<Light> {
  e0 = new THREE.Vector3(); l0 = new THREE.Vector3();
  airKinds: AirKind[] = ["dust", "sparkle"]; airK = 1;
  /** depth of field: focus point (default: the look target) and blur strength far away (px at 1080x1920) */
  focus: THREE.Vector3 | null = null; blur = 6;
  private queued: (() => void)[] = [];
  constructor(public world: World, public row: ShotRow, lt: number, dur: number, t: number) {
    super(world, lt, dur, t); this.lightKind = "day"; this.fogFar = 700; this.far = 3000; this.span = 40;
  }
  get fx() { return this.world.fx; }
  /** run after the camera is final (things that must face the lens) */
  after(f: () => void) { this.queued.push(f); }
  runAfter() { this.queued.splice(0).forEach((f) => f()); }
  /** the camera: eye and look are the middle framing, the shot list's cam/size move grows around it */
  move(eye: V3, look: V3, fov = 40) {
    const m = moveFor(this.row.cam, this.row.size, eye, look);
    this.cam(m.e0, m.e1, m.l0, m.l1, fov);
    this.e0.set(...m.e0); this.l0.set(...m.l0);
  }
  air(kinds: AirKind[], k = 1) { this.airKinds = kinds; this.airK = k; }
  dof(focus: V3 | null, blur = this.blur) { this.focus = focus ? new THREE.Vector3(...focus) : null; this.blur = blur; }
  /** place a character, pose it and set its face in one call */
  who(name: string, x: number, z: number, o: { yaw?: number; face?: string; pose?: (a: Avatar, t: number) => void; y?: number; size?: number } = {}) {
    const a = this.put(name, x, z, o.yaw ?? 0, o.y ?? 0);
    (o.pose ?? A.idle)(a, this.t + x * 0.37);
    a.face(o.face ?? "happy");
    if (o.size !== undefined) this.size(a, o.size);
    return a;
  }
  /** background people in rows facing the point (fx, fz) */
  crowd(n: number, x0: number, z0: number, x1: number, z1: number, o: { faceTo?: [number, number]; face?: string; pose?: (a: Avatar, t: number) => void; rows?: number } = {}) {
    const rows = o.rows ?? 2, out: Avatar[] = [];
    for (let i = 0; i < Math.min(n, CROWD_SIZE); i++) {
      const row = i % rows, u = n === 1 ? 0.5 : i / (n - 1);
      const x = x0 + (x1 - x0) * u + Math.sin(i * 7.3) * 0.8, z = z0 + (z1 - z0) * u - row * 4.5 + Math.cos(i * 5.1);
      const to = o.faceTo ?? [x, z + 10];
      out.push(this.who("x" + i, x, z, { yaw: this.yawTo(x, z, to[0], to[1]), face: o.face, pose: o.pose }));
    }
    return out;
  }
  /** a sign in the world; yaw 0 faces +z; post: standing on two wooden legs */
  sign(text: string, w: number, h: number, at: V3, style: SignStyle = {}, yaw = 0) {
    const g = this.world.make("sign:" + text + w + "x" + h, () => sign(text, w, h, style));
    g.position.set(...at); g.rotation.set(0, yaw, 0); return g;
  }
  /** top of a character's head in world units */
  headTop(a: Avatar) { return this.jointPos(a, "Head", [0, 1.25, 0]); }
}
export type Shot = (c: C) => void;
export const at = (p: THREE.Vector3): V3 => [p.x, p.y, p.z];
export { A, A2, A3, ease };
export type { V3, Avatar };
