// How small creatures move: they crouch, jump, stretch in the air and squash when they land. They travel only while in
// the air, so their feet never slide, and no two of them keep the same time. Pure numbers, tested in test/.
import { rnd } from "./rand.ts";

export type Hop = { /** units travelled since t = 0, for a speed of 1 */ far: number; /** height, 0..1 */ up: number; /** stretch: 1 = rest */ tall: number; /** -1..1, leaning into the jump */ lean: number };
const cycle = (t: number, seed: number, every: number) => { const n = t / every + rnd(seed) * 7; return [Math.floor(n), n - Math.floor(n)]; };
const DOWN = 0.24, LAND = 0.78, TUCK = 1 - 0.2 * Math.sin(Math.PI * 0.8);
const soft = (x: number) => x * x * (3 - 2 * x);
const travel = (i: number, u: number) => i + Math.min(1, Math.max(0, (u - DOWN) / (LAND - DOWN)));
export const hopTime = (seed: number, size = 3) => (0.4 + 0.03 * size) * (0.9 + rnd(seed + 3) * 0.25);
export const hop = (t: number, seed: number, every: number): Hop => {
  const [i, u] = cycle(t, seed, every), [i0, u0] = cycle(0, seed, every), far = (travel(i, u) - travel(i0, u0)) * every;
  if (u < DOWN) return { far, up: 0, tall: 1 - 0.2 * Math.sin((u / DOWN) * Math.PI * 0.8), lean: (0.5 * u) / DOWN };
  if (u < LAND) { const a = (u - DOWN) / (LAND - DOWN), big = 0.8 + 0.35 * rnd(i * 7 + seed); return { far, up: 4 * a * (1 - a) * big, tall: a < 0.3 ? TUCK + (1.13 - TUCK) * soft(a / 0.3) : 1 + 0.13 * (1 - soft((a - 0.3) / 0.7)), lean: 0.5 - a }; }
  const a = (u - LAND) / (1 - LAND); return { far, up: 0, tall: 1 - 0.2 * Math.sin(a * Math.PI) * (1 - 0.4 * a), lean: -0.5 * (1 - a) };
};
/** slow wandering, never twice the same: for looking around and shifting weight. About -1..1 */
export const wander = (t: number, seed: number) => {
  const at = (k: number) => rnd(k * 1.37 + seed * 11.1) * 2 - 1, n = t * 1.1 + rnd(seed) * 9, i = Math.floor(n), u = Math.min(1, (n - i) * 3);
  return at(i) + (at(i + 1) - at(i)) * u * u * (3 - 2 * u);   // turns quickly, then holds: that is how eyes and heads move
};
/** true for a few frames every two to four seconds */
export const blinking = (t: number, seed: number) => { const p = 2 + rnd(seed + 8) * 2, u = (t + rnd(seed + 2) * p) % p; return u < 0.1; };
/** a rest that is broken by a little hop now and then */
export const restless = (t: number, seed: number, every: number): Hop => {
  const p = 1.6 + rnd(seed + 5) * 1.8, u = (t + rnd(seed + 6) * p) % p, still = { far: 0, up: 0, tall: 1 + 0.018 * Math.sin(t * 2.6 + seed), lean: 0 };
  if (u > every) return still;
  const [, u0] = cycle(0, seed, every); return { ...hop(u - u0 * every, seed, every), far: 0 };
};
/** springs past its goal and settles: 0 before t = 0, then 1. For things that pop up or stop */
export const spring = (t: number, speed = 9, damp = 5) => (t <= 0 ? 0 : 1 - Math.exp(-damp * t) * Math.cos(speed * t));
