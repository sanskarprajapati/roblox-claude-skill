// More poses: kneel, dance, fight, fly, carry. Same rules as anim.ts: pure in (avatar, time), call after avatar.rest().
import { A, ease } from "./anim.ts";
import type { Avatar } from "./avatar";

/** extra poses */
export const A2 = {
  kneel(a: Avatar, t: number) {
    a.j("Left Leg").rotation.x = -1.5; a.j("Right Leg").rotation.x = -1.5;
    a.body.position.y = -1.35; a.body.position.z = 0.1;
    a.j("Left Arm").rotation.set(0.4, 0, -0.05); a.j("Right Arm").rotation.set(0.4, 0, 0.05);
    a.j("Head").rotation.set(-(0.05 + Math.sin(t * 1.1) * 0.04), Math.sin(t * 0.8) * 0.08, 0);
  },
  /** kneeling at the table, right hand reaching forward/down onto it */
  tinker(a: Avatar, t: number, reach = 1.2) {
    A2.kneel(a, t);
    a.j("Right Arm").rotation.set(reach + Math.sin(t * 6) * 0.05, 0, 0.1);
    a.j("Head").rotation.set(-0.12, 0, 0);
    a.body.rotation.x = 0.12;
  },
  lean(a: Avatar, t: number, amt = 0.9) {
    a.body.rotation.x = amt; a.j("Head").rotation.set(-0.35 - Math.sin(t * 1.3) * 0.05, Math.sin(t * 0.9) * 0.1, 0);
    a.j("Left Arm").rotation.set(1.0, 0, -0.1); a.j("Right Arm").rotation.set(1.0, 0, 0.1);
  },
  dance(a: Avatar, t: number) {
    const s = Math.sin(t * 9);
    a.j("Left Arm").rotation.set(0.2, 0, -2.4 - s * 0.4); a.j("Right Arm").rotation.set(0.2, 0, 2.4 - s * 0.4);
    a.j("Left Leg").rotation.x = s * 0.5; a.j("Right Leg").rotation.x = -s * 0.5;
    a.body.position.y = Math.abs(s) * 0.4; a.body.rotation.z = s * 0.2;
  },
  slide(a: Avatar, t: number) {
    a.body.rotation.z = -0.5; a.j("Left Arm").rotation.set(0, 0, -2.6); a.j("Right Arm").rotation.set(0, 0, 2.6);
    a.j("Left Leg").rotation.x = 0.4; a.j("Right Leg").rotation.x = -0.3; a.body.position.x = Math.sin(t * 20) * 0.05;
  },
  lookUp(a: Avatar, t: number) { A.idle(a, t); a.j("Head").rotation.set(0.6, 0, 0); a.body.rotation.x = -0.12; },
  turn(a: Avatar, t: number) { A.idle(a, t); a.j("Head").rotation.set(-0.05, 0, 0); },
};

/** action poses: soldiers, fights, giants */
export const A3 = {
  /** two blades held low and forward, ready stance */
  swordReady(a: Avatar, t: number) {
    A.idle(a, t);
    a.j("Left Arm").rotation.set(0.9, 0, -0.35); a.j("Right Arm").rotation.set(0.9, 0, 0.35);
    a.j("Left Leg").rotation.x = 0.25; a.j("Right Leg").rotation.x = -0.25; a.body.position.y = -0.15;
  },
  /** flying on wires: arms swept back holding blades, legs tucked, body tilted forward */
  fly(a: Avatar, t: number) {
    a.body.rotation.x = 0.55 + Math.sin(t * 3) * 0.05;
    a.j("Left Arm").rotation.set(-0.9, 0, -0.5); a.j("Right Arm").rotation.set(-0.9, 0, 0.5);
    a.j("Left Leg").rotation.x = 0.9; a.j("Right Leg").rotation.x = 0.4;
    a.j("Head").rotation.set(0.35, 0, 0);
  },
  /** a punch thrown with the right arm at time `at` */
  punch(a: Avatar, t: number, at = 0.2) {
    const wind = ease(t / at), hit = ease((t - at) / 0.1), back = ease((t - at - 0.35) / 0.3);
    const r = -0.6 * wind * (1 - hit) + 1.6 * hit * (1 - back * 0.6);
    a.j("Right Arm").rotation.set(r, 0, 0.1); a.j("Left Arm").rotation.set(1.2, 0, -0.3);
    a.body.rotation.y = -0.35 * wind * (1 - hit) + 0.3 * hit;
    a.j("Left Leg").rotation.x = 0.3; a.j("Right Leg").rotation.x = -0.3;
  },
  /** a big forward kick with the right leg peaking at `at` */
  kick(a: Avatar, t: number, at = 0.4) {
    const up = ease(t / at), down = ease((t - at - 0.2) / 0.4);
    a.j("Right Leg").rotation.x = 1.7 * up * (1 - down * 0.8);
    a.j("Left Arm").rotation.set(0.6 * up, 0, -0.6); a.j("Right Arm").rotation.set(-0.5 * up, 0, 0.5);
    a.body.rotation.x = -0.25 * up * (1 - down);
  },
  /** both hands up gripping something above (the top of a wall), head peeking */
  grabTop(a: Avatar, t: number, up = 2.9) {
    a.j("Left Arm").rotation.set(up, 0, -0.15); a.j("Right Arm").rotation.set(up, 0, 0.15);
    a.j("Head").rotation.set(-0.15 - Math.sin(t * 0.8) * 0.03, Math.sin(t * 0.6) * 0.1, 0);
  },
  /** a heavy thing held over the head with both arms, plodding walk */
  carryOverhead(a: Avatar, t: number, walk = 1) {
    const s = Math.sin(t * 2 * Math.PI * 0.8) * 0.45 * walk;
    a.j("Left Leg").rotation.x = -s; a.j("Right Leg").rotation.x = s;
    a.j("Left Arm").rotation.set(3.0, 0, -0.25); a.j("Right Arm").rotation.set(3.0, 0, 0.25);
    a.body.position.y = -Math.abs(Math.cos(t * 2 * Math.PI * 0.8)) * 0.25 * walk; a.body.rotation.z = s * 0.1;
  },
  /** giant stomp-walk: slow, heavy, arms swinging wide */
  stomp(a: Avatar, t: number) {
    const s = Math.sin(t * 2 * Math.PI * 0.55) * 0.55;
    a.j("Left Arm").rotation.set(s, 0, -0.25); a.j("Right Arm").rotation.set(-s, 0, 0.25);
    a.j("Left Leg").rotation.x = -s; a.j("Right Leg").rotation.x = s;
    a.body.position.y = Math.abs(Math.cos(t * 2 * Math.PI * 0.55)) * 0.3; a.body.rotation.z = s * 0.08;
  },
  /** one arm reaching down/forward (a giant reaching for someone) */
  reachDown(a: Avatar, t: number, u = 1) {
    A.idle(a, t); a.body.rotation.x = 0.45 * u;
    a.j("Right Arm").rotation.set(1.0 + 0.5 * u, 0, 0.15); a.j("Head").rotation.set(-0.4 * u, 0, 0);
  },
  /** frozen in fear: arms stiff by the sides, trembling */
  freeze(a: Avatar, t: number) {
    a.j("Left Arm").rotation.set(0.15, 0, -0.08); a.j("Right Arm").rotation.set(0.7, 0, 0.1);
    a.body.position.x = Math.sin(t * 60) * 0.03; a.j("Head").rotation.set(0.25, 0, 0);
  },
  /** lying face-down pinned under something, one arm reaching out */
  pinned(a: Avatar, t: number) {
    a.body.rotation.x = Math.PI / 2; a.body.position.y = 0.55; a.body.position.z = 2.6;
    a.j("Right Arm").rotation.set(3.0, 0, 0.2 + Math.sin(t * 3) * 0.1); a.j("Left Arm").rotation.set(2.6, 0, -0.3);
    a.j("Head").rotation.set(0.8, 0, 0);
  },
  /** roar: head back, arms out */
  roar(a: Avatar, t: number) {
    a.j("Left Arm").rotation.set(0.4, 0, -1.2); a.j("Right Arm").rotation.set(0.4, 0, 1.2);
    a.j("Head").rotation.set(0.45 + Math.sin(t * 30) * 0.03, 0, 0); a.body.rotation.x = -0.12; a.body.position.x = Math.sin(t * 40) * 0.04;
  },
  /** carried under someone's arm (kid being rescued) */
  carried(a: Avatar, t: number) {
    a.body.rotation.x = Math.PI / 2 - 0.2; a.j("Left Arm").rotation.set(0.8 + Math.sin(t * 12) * 0.3, 0, 0); a.j("Right Arm").rotation.set(0.8 - Math.sin(t * 12) * 0.3, 0, 0);
    a.j("Left Leg").rotation.x = Math.sin(t * 12) * 0.4; a.j("Right Leg").rotation.x = -Math.sin(t * 12) * 0.4; a.j("Head").rotation.set(-0.6, 0, 0);
  },
  /** salute (soldier) */
  salute(a: Avatar, t: number) { A.idle(a, t); a.j("Right Arm").rotation.set(2.2, -0.6, 1.0); a.j("Left Arm").rotation.set(0.9, 0, -0.9); },
  /** sitting on a roof ridge / ledge, legs dangling, looking up */
  perch(a: Avatar, t: number, look = 0.35) { A.sit(a, t); a.j("Left Leg").rotation.x = 1.2; a.j("Right Leg").rotation.x = 1.3; a.j("Head").rotation.set(look, Math.sin(t * 0.5) * 0.05, 0); a.j("Left Arm").rotation.set(0.2, 0, -0.2); a.j("Right Arm").rotation.set(0.2, 0, 0.2); },
};
