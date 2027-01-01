// Shot helpers. A shot is `(c: C) => void`: place characters and props, then call c.move(eye, look, fov).
// Coordinates: y up, an adult is about 5 units tall, characters face +z at yaw 0 (toward the usual camera).
import * as THREE from "three";
import { Ctx } from "../lib/ctx";
import { moveFor, type V3 } from "../lib/moves";
import { A, ease } from "../lib/anim";
import { A2, A3 } from "../lib/poses";
import type { Avatar } from "../lib/avatar";
import { act, blend } from "../lib/mocap";
import { sign, type SignStyle } from "../lib/signs";
import type { ShotRow } from "../lib/timeline";
import { cueTime, drift, path, type Key } from "../lib/time";
import { WORDS } from "../data";
import type { World } from "../world/world";
import type { Light } from "../world/sky";
import type { Place } from "../world/places";
import type { RoomName } from "../world/rooms";
import type { AirKind } from "../world/air";
import { CROWD_SIZE } from "../config";

export class C extends Ctx<Light> {
  e0 = new THREE.Vector3(); l0 = new THREE.Vector3();
  airKinds: AirKind[] = ["dust", "sparkle"]; airK = 1;
  /** depth of field: focus point (default: the look target) and blur strength far away (px at 1080x1920) */
  focus: THREE.Vector3 | null = null; blur = 6;
  /** false: never hide houses and trees that stand between the camera and the subject */
  clearView = true;
  /** brightness of the whole picture, and glow around bright things */
  exposure = 1; bloom = 0.04;
  /** colour strength and contrast after tone mapping: 0 = natural, 0.14 = the bright look of our videos */
  punch = 0.14;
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
  /** seconds into this shot when a word is said: said("popped"), said("popped#2"), said("popped-6") = six frames earlier */
  said(cue: string) { return cueTime(cue, this.row, WORDS); }
  /** seconds since a word was said (negative before it). Start actions with this, never with a typed-in number. */
  since(cue: string) { return this.lt - this.said(cue); }
  /** one unbroken camera flight through several framings: [when, eye, look, fov]. `when` is a cue or seconds.
   *  The first and last framing are pinned to the start and end of the shot, so the camera never stops. */
  glide(framings: [when: string | number, eye: V3, look: V3, fov?: number][]) {
    if (framings.length < 2) throw new Error(`Shot ${this.row.n}: glide() needs at least two framings`);
    const last = framings.length - 1;
    const keys = framings.map(([when, eye, look, fov = 40], i): Key => [i === 0 ? 0 : i === last ? 1 : (typeof when === "number" ? when : this.said(when)) / this.dur, [...eye, ...look, fov]]);
    const [x, y, z, a, b, d, fov] = path(this.camK ?? this.k, keys);
    this.eye.set(x + drift(this.t, 1, 0.06), y + drift(this.t, 2, 0.05), z); this.look.set(a, b, d); this.fov = fov;
    this.e0.set(...framings[0][1]); this.l0.set(...framings[0][2]);
  }
  /** one camera flight that runs through several shots in the same place: [second of the video, eye, look, fov]. Give every
   *  one of those shots the same list, and the cuts between them cannot be seen. */
  fly(framings: [second: number, eye: V3, look: V3, fov?: number][]) {
    const [x, y, z, a, b, d, fov] = path(this.t, framings.map(([when, eye, look, v = 40]): Key => [when, [...eye, ...look, v]]));
    this.eye.set(x + drift(this.t, 1, 0.06), y + drift(this.t, 2, 0.05), z); this.look.set(a, b, d); this.fov = fov;
    this.e0.copy(this.eye); this.l0.copy(this.look);
  }
  /** film inside: "hall" (school corridor with lockers) or "home" (living room). Sizes are in world/rooms.ts */
  room(name: RoomName) { this.world.room(name); this.light("indoor"); this.air(["dust"], 0.5); }
  /** film in a real photographed place (src/places.ts). x, z: where the photograph was taken from; keep the camera near it */
  place(name: string, x = 0, z = 14, change: Partial<Place> = {}) { this.world.place(name, x, z, change); this.air(["dust"], 0.25); this.warm = 0.35; this.punch = 0.1; }
  warm = 1;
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
export { act, blend } from "../lib/mocap";
export { spring, wander } from "../lib/hop";
/** a pose with something on top: then(act("walk"), (a, t) => { a.j("Head").rotation.y += 0.4; }) */
export const then = (...poses: ((a: Avatar, t: number) => void)[]) => (a: Avatar, t: number) => poses.forEach((p) => p(a, t));
/** time that starts at a word: on(c.since("no"), act("shrug")) */
export const on = (since: number, pose: (a: Avatar, t: number) => void, before: (a: Avatar, t: number) => void = act("wait"), fade = 0.18) => (a: Avatar, t: number) => blend(before, (b) => pose(b, Math.max(0, since)), ease(since / fade))(a, t);
export type { V3, Avatar };
