// Recorded human motion on blocky bodies. act("wave") gives a pose function like the ones in anim.ts.
// Clips come from the CMU motion library (see assets/motion), made into six body parts by tools/motion_from_bvh.py.
import * as THREE from "three";
import { staticFile } from "./asset";
import type { Avatar, Joint } from "./avatar";

type Clip = { n: number; loop: [number, number] | null; speed: number; data: number[] };
const ROW = 27, FPS = 30, BLEND = 8;
const PARTS: Joint[] = ["Head", "Left Arm", "Right Arm", "Left Leg", "Right Leg"];
let clips: Record<string, Clip> = {};
export const loadMotion = async () => {
  const res = await fetch(staticFile("lib/motion/motion.json")); if (!res.ok) throw new Error("assets/motion/motion.json is missing");
  clips = (await res.json()).clips;
};
export type ActOptions = {
  /** seconds into the recording at which the shot starts */
  from?: number; rate?: number;
  /** walks only: how fast the character really moves (units a second), so the feet do not slide */
  speed?: number;
  /** sitting: legs and seat stay, only chest, head and arms act */
  seat?: number;
  /** 0..1: how much of the lean and twist of the chest is kept (default: 0.4 when waiting or sitting, 1 in action) */
  chest?: number;
  /** how big the acting is: 1 as recorded, 1.3 for cartoons */
  big?: number;
};
const clipOf = (name: string) => { const c = clips[name]; if (!c) throw new Error(`Unknown motion "${name}". There are: ${Object.keys(clips).join(", ")}`); return c; };

const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), none = new THREE.Quaternion();
/** one body part at a fractional frame */
const turn = (c: Clip, f: number, col: number, out: THREE.Quaternion) => {
  const i = Math.max(0, Math.min(c.n - 1, Math.floor(f))), j = Math.min(c.n - 1, i + 1);
  out.fromArray(c.data, i * ROW + col); return out.slerp(qb.fromArray(c.data, j * ROW + col), Math.max(0, f - i));
};
const spot = (c: Clip, f: number, k: number) => { const i = Math.max(0, Math.min(c.n - 1, Math.floor(f))), j = Math.min(c.n - 1, i + 1); return THREE.MathUtils.lerp(c.data[i * ROW + k], c.data[j * ROW + k], Math.max(0, f - i)); };

/** which frames to mix at time t: loops dissolve their last frames into the ones before the start */
const when = (c: Clip, t: number): [number, number, number] => {
  const f = t * FPS;
  if (!c.loop) { const last = c.n - 1, u = Math.max(0, f) % (2 * last); return [u > last ? 2 * last - u : u, 0, 0]; }   // there and back
  const [a, b] = c.loop, p = b - a, u = a + (((f % p) + p) % p), w = Math.max(0, (u - (b - BLEND)) / BLEND);
  return [u, u - p, w * w * (3 - 2 * w)];
};
const grow = (q: THREE.Quaternion, k: number) => (k === 1 ? q : q.w < 0 ? none.clone().slerp(q.set(-q.x, -q.y, -q.z, -q.w), k).clone() : none.clone().slerp(q, k));

export const act = (name: string, o: ActOptions = {}) => (a: Avatar, t: number) => {
  const c = clipOf(name), rate = (o.rate ?? 1) * (o.speed && c.speed ? THREE.MathUtils.clamp(o.speed / c.speed, 0.6, 2.2) : 1);
  const [f, g, w] = when(c, (o.from ?? 0) + t * rate), big = o.big ?? 1;
  const q = (col: number) => { turn(c, f, col, qa); if (w > 0) qa.slerp(turn(c, g, col, new THREE.Quaternion()), w); return grow(qa.clone(), big); };
  const p = (k: number) => (w > 0 ? THREE.MathUtils.lerp(spot(c, f, k), spot(c, g, k), w) : spot(c, f, k));
  const keep = o.chest ?? (o.seat !== undefined ? 0.3 : name.startsWith("wait") || name === "idle" ? 0.4 : 1), chest = grow(q(3), keep), hip = new THREE.Vector3(0, 2, 0).applyQuaternion(chest);
  a.body.quaternion.copy(chest); a.body.position.set(p(0) - hip.x, p(1) - hip.y, p(2) - hip.z);
  // joints live in a frame that is turned half round (the files face backwards)
  PARTS.forEach((part, i) => { const r = i > 2 ? grow(q(7 + i * 4), keep) : q(7 + i * 4); a.j(part).quaternion.set(-r.x, r.y, -r.z, r.w); });
  if (o.seat !== undefined) {
    a.body.position.set(-hip.x, o.seat + 0.5 - hip.y, -hip.z);
    const back = chest.clone().invert(); for (const [leg, out] of [["Left Leg", 0.08], ["Right Leg", -0.08]] as const) {
      const r = back.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.5, out, 0))); a.j(leg).quaternion.set(-r.x, r.y, -r.z, r.w);
    }
  }
};
/** length of a clip in seconds */
export const actLength = (name: string) => clipOf(name).n / FPS;
/** part way from one act to another: blend(act("wait"), act("surprised"), k) */
export const blend = (A: (a: Avatar, t: number) => void, B: (a: Avatar, t: number) => void, k: number) => (a: Avatar, t: number) => {
  if (k <= 0) { A(a, t); return; }
  if (k >= 1) { B(a, t); return; }
  A(a, t); const was = [a.body.quaternion.clone(), ...PARTS.map((p) => a.j(p).quaternion.clone())], at = a.body.position.clone();
  B(a, t); a.body.quaternion.copy(was[0].slerp(a.body.quaternion, k)); a.body.position.lerpVectors(at, a.body.position, k);
  PARTS.forEach((p, i) => a.j(p).quaternion.copy(was[i + 1].slerp(a.j(p).quaternion, k)));
};
