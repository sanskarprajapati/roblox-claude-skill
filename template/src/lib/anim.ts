// Pose library for R6 avatars (basic poses; more in poses.ts). Every function is pure in (avatar, time): call after avatar.rest().
// Joint rotations are in avatar joint space: +x on an arm/leg swings it forward; +z on the right arm raises it outward.
import { Avatar } from "./avatar";

const S = Math.sin, C = Math.cos, PI = Math.PI;
const cl = (x: number) => Math.max(0, Math.min(1, x));
export const ease = (x: number) => { const t = cl(x); return t * t * (3 - 2 * t); };

const arms = (a: Avatar, lx: number, rx: number, lz = 0, rz = 0) => {
  a.j("Left Arm").rotation.set(lx, 0, lz); a.j("Right Arm").rotation.set(rx, 0, rz);
};
const legs = (a: Avatar, lx: number, rx: number) => { a.j("Left Leg").rotation.x = lx; a.j("Right Leg").rotation.x = rx; };
// positive x = nod forward (joint-space +x tips the head back)
const head = (a: Avatar, x: number, y = 0, z = 0) => a.j("Head").rotation.set(-x, y, z);

export const A = {
  idle(a: Avatar, t: number) {
    a.body.position.y = S(t * 2.4) * 0.05;
    arms(a, S(t * 1.2) * 0.04, -S(t * 1.2) * 0.04, -0.06, 0.06);
    head(a, S(t * 1.1) * 0.04, S(t * 0.7) * 0.08);
  },
  walk(a: Avatar, t: number, amt = 1) {
    const s = S(t * 2 * PI * 1.6) * 0.75 * amt;
    arms(a, s, -s); legs(a, -s, s);
    a.body.position.y = Math.abs(C(t * 2 * PI * 1.6)) * 0.2 * amt;
  },
  run(a: Avatar, t: number) {
    const s = S(t * 2 * PI * 2.6) * 1.1;
    arms(a, s, -s, -0.1, 0.1); legs(a, -s, s);
    a.body.position.y = Math.abs(C(t * 2 * PI * 2.6)) * 0.45;
    a.body.rotation.x = 0.18;
  },
  talk(a: Avatar, t: number) {
    A.idle(a, t);
    a.j("Right Arm").rotation.set(0.6 + S(t * 6) * 0.25, 0, 0.25);
    head(a, S(t * 7) * 0.08, S(t * 2) * 0.1);
  },
  /** sneeze: wind-up before `at`, snap at `at` (seconds) */
  sneeze(a: Avatar, t: number, at: number) {
    const w = ease((t - (at - 0.45)) / 0.4), snap = ease((t - at) / 0.08), rec = ease((t - at - 0.25) / 0.5);
    const back = w * (1 - snap), fwd = snap * (1 - rec * 0.8);
    head(a, -0.5 * back + 0.45 * fwd);
    a.body.rotation.x = -0.15 * back + 0.3 * fwd;
    arms(a, 0.5 * back + 0.2 * fwd, 0.5 * back + 0.2 * fwd, -0.3 * back, 0.3 * back);
    if (t > at) a.body.position.z = -0.2 * fwd;
  },
  point(a: Avatar, t: number) {
    A.idle(a, t);
    const u = ease(t / 0.2);
    a.j("Right Arm").rotation.set(1.55 * u + S(t * 14) * 0.1 * u, 0, 0.05);
    a.j("Left Arm").rotation.set(0.2, 0, -0.5 * u);
    a.body.rotation.x = 0.06 * S(t * 14) * u;
  },
  lookHands(a: Avatar, t: number) {
    const u = ease(t / 0.3);
    arms(a, 1.3 * u, 1.3 * u, 0.25 * u, -0.25 * u);
    head(a, 0.4 * u, S(t * 5) * 0.15 * u);
    a.body.position.y = S(t * 20) * 0.03;
  },
  cry(a: Avatar, t: number) {
    arms(a, 2.5, 2.5, 0.45, -0.45);
    head(a, 0.25 + S(t * 16) * 0.06);
    a.body.position.y = Math.abs(S(t * 8)) * 0.1;
  },
  laugh(a: Avatar, t: number) {
    arms(a, 0.9, 0.9, 0.55, -0.55);
    a.body.rotation.x = -0.18 + S(t * 14) * 0.08;
    head(a, -0.3 + S(t * 14) * 0.1);
    a.body.position.y = Math.abs(S(t * 14)) * 0.12;
  },
  sit(a: Avatar, t: number) {
    legs(a, 1.57, 1.57);
    a.body.position.y = -1.95; a.body.position.z = -0.15;
    arms(a, 0.3, 0.3);
    head(a, S(t * 1.1) * 0.04, S(t * 0.8) * 0.1);
  },
  eat(a: Avatar, t: number) {
    A.sit(a, t);
    const c = (S(t * 7) + 1) / 2;
    a.j("Right Arm").rotation.set(0.9 + c * 1.2, 0, 0.35);
    head(a, -0.1 + c * 0.15);
  },
  lounge(a: Avatar, t: number) {
    A.sit(a, t);
    arms(a, 2.8, 2.8, 0.6, -0.6);       // hands behind the head
    a.body.rotation.x = -0.22;
    legs(a, 1.35, 1.6);
  },
  drive(a: Avatar, t: number) { A.sit(a, t); arms(a, 1.35 + S(t * 3) * 0.05, 1.35 - S(t * 3) * 0.05, 0.15, -0.15); },
  flap(a: Avatar, t: number) {
    const f = S(t * 22) * 0.6;
    arms(a, 0, 0, -1.2 - f, 1.2 + f);
    a.body.position.y = -0.5 + Math.abs(S(t * 11)) * 0.6;
    head(a, 0.3 * Math.abs(S(t * 6)), 0, 0);
    legs(a, 0.5, 0.5); a.body.rotation.x = 0.3;
  },
  scan(a: Avatar, t: number) {
    A.idle(a, t);
    const s = S(t * 5);
    a.j("Right Arm").rotation.set(1.3, s * 0.6, 0.2 + s * 0.3);
    a.j("Left Arm").rotation.set(2.5, 0, 0.45);  // wiping tears
    head(a, 0.25, -s * 0.2);
  },
  jumpOver(a: Avatar, t: number, dur: number) {
    const u = Math.min(1, t / dur);
    a.body.position.y = S(u * PI) * 4.2;
    arms(a, 2.8, 2.8, 0.4, -0.4); legs(a, -0.6 + u, 0.8 - u);
  },
  throwIt(a: Avatar, t: number) {
    const back = ease(t / 0.25), fwd = ease((t - 0.25) / 0.12);
    a.j("Right Arm").rotation.set(-1.2 * back * (1 - fwd) + 2.0 * fwd, 0, 0.2);
    a.body.rotation.x = -0.15 * back * (1 - fwd) + 0.2 * fwd;
    legs(a, -0.3 * fwd, 0.3 * fwd);
  },
  hug(a: Avatar, t: number) {
    arms(a, 1.5, 1.5, -0.35, 0.35);
    a.body.position.y = Math.abs(S(t * 8)) * 0.15;
    a.body.rotation.z = S(t * 5) * 0.08;
  },
  fistPump(a: Avatar, t: number) {
    const s = Math.abs(S(t * 9));
    a.j("Right Arm").rotation.set(2.6 + s * 0.5, 0, 0.3);
    a.j("Left Arm").rotation.set(2.6 + s * 0.5, 0, -0.3);
    a.body.position.y = s * 0.5;
  },
  scream(a: Avatar, t: number) {
    arms(a, 2.9, 2.9, 0.5, -0.5);
    a.body.position.x = S(t * 50) * 0.08;
    head(a, -0.25);
  },
  bang(a: Avatar, t: number) {
    const s = Math.abs(S(t * 12));
    arms(a, 2.0 + s * 0.6, 2.0 + Math.abs(C(t * 12)) * 0.6, 0.1, -0.1);
    a.body.rotation.x = 0.1;
  },
  tiptoe(a: Avatar, t: number) {
    const s = S(t * 2 * PI * 1.2) * 0.4;
    legs(a, -s, s);
    a.body.rotation.x = 0.25; a.body.position.y = 0.25;
    arms(a, 1.0, 1.0, 0.2, -0.2);
  },
  raiseHand(a: Avatar, t: number) { A.sit(a, t); a.j("Right Arm").rotation.set(3.0, 0, 0.1 + S(t * 8) * 0.15); },
  wave(a: Avatar, t: number) { A.idle(a, t); a.j("Right Arm").rotation.set(0.1, 0, 2.6 + S(t * 10) * 0.35); },
  dizzy(a: Avatar, t: number) { A.idle(a, t); head(a, S(t * 6) * 0.2, 0, C(t * 6) * 0.2); a.body.rotation.z = S(t * 6) * 0.1; },
  reach(a: Avatar, t: number) { const u = ease(t / 0.3); arms(a, 1.6 * u, 2.2 * u, 0, 0); a.body.rotation.x = 0.2 * u; },
  climb(a: Avatar, t: number) { const s = S(t * 14); arms(a, 2.8 + s * 0.3, 2.8 - s * 0.3); legs(a, 0.8 + s * 0.5, 0.8 - s * 0.5); },
  shock(a: Avatar, t: number) { const u = ease(t / 0.15); arms(a, 0.5 * u, 0.5 * u, -0.8 * u, 0.8 * u); a.body.position.y = S(Math.min(t * 9, PI)) * 0.4; },
  /** shaking a sieve held out in front with both hands */
  sift(a: Avatar, t: number, sp = 1) {
    const s = S(t * 14 * sp) * 0.12;
    arms(a, 1.25 + s, 1.25 - s, 0.35, -0.35);
    a.body.position.y = Math.abs(S(t * 7 * sp)) * 0.05; head(a, 0.35);
  },
  dig(a: Avatar, t: number) {
    const c = (S(t * 6) + 1) / 2;
    arms(a, 0.6 + c * 1.0, 0.6 + c * 1.0, 0.2, -0.2);
    a.body.rotation.x = 0.35 - c * 0.3; head(a, 0.2);
  },
  carry(a: Avatar, t: number) { A.walk(a, t, 0.9); a.j("Right Arm").rotation.set(0.15, 0, 0.12); },
  hold(a: Avatar, t: number, up = 1.4) { A.idle(a, t); arms(a, up, up, 0.3, -0.3); },
  holdUp(a: Avatar, t: number) { A.idle(a, t); a.j("Right Arm").rotation.set(2.9 + S(t * 8) * 0.08, 0, 0.1); },
  lie(a: Avatar, t: number) { a.body.rotation.x = -PI / 2; a.body.position.y = 0.7; a.body.position.z = -2.6; arms(a, 0.1, 0.1); a.body.position.x = S(t * 1.5) * 0.02; },
  shrug(a: Avatar, t: number) { A.idle(a, t); const u = ease(t / 0.25); arms(a, 0.5 * u, 0.5 * u, -0.9 * u, 0.9 * u); head(a, 0, 0, 0.2 * u); },
  crossArms(a: Avatar, t: number) { A.idle(a, t); arms(a, 1.4, 1.4, 0.9, -0.9); head(a, -0.12); },
  pull(a: Avatar, t: number) { const c = (S(t * 5) + 1) / 2; arms(a, 2.7 + c * 0.3, 2.7 + c * 0.3, 0.05, -0.05); a.body.position.y = -c * 0.4; },
  yell(a: Avatar, t: number) { A.idle(a, t); arms(a, 0.4, 0.4, -0.6, 0.6); a.body.rotation.x = 0.12 + S(t * 20) * 0.03; head(a, -0.15); },
};

