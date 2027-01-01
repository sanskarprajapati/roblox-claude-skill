// Word-timed action and smooth camera paths (pure, no DOM). Everything in a shot must be a function of time only, because
// one film frame is the average of several moments inside it.
import { FPS } from "./fps.ts";
import type { ShotRow, Word } from "./timeline.ts";

const clean = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
/** "popped", "popped#2" (second time it is said in this shot), "popped-6" (six frames before it) */
export const parseCue = (cue: string) => {
  const m = /^(.+?)(?:#(\d+))?([+-]\d+)?$/.exec(cue.trim());
  if (!m) throw new Error(`Cannot read the cue "${cue}"`);
  return { word: clean(m[1]), nth: Number(m[2] ?? 1), frames: Number(m[3] ?? 0) };
};
/** seconds into the shot at which a word is said */
export const cueTime = (cue: string, row: ShotRow, words: Word[]) => {
  const { word, nth, frames } = parseCue(cue);
  const hits = words.slice(row.words[0], row.words[1]).filter((w) => clean(w.w) === word);
  if (hits.length < nth) throw new Error(`Shot ${row.n} does not say "${word}"${nth > 1 ? ` ${nth} times` : ""}. It says: ${row.text}`);
  return hits[nth - 1].t0 - row.f0 / FPS + frames / FPS;
};
export type Key = [time: number, value: number[]];
/** one smooth curve through all keys with no stops in between (Catmull-Rom with real times) */
export const path = (t: number, keys: Key[]): number[] => {
  const n = keys.length;
  if (n === 0) throw new Error("path() needs at least one key");
  for (let i = 1; i < n; i++) if (!(keys[i][0] > keys[i - 1][0])) throw new Error(`Camera keys must be in time order (key ${i + 1} is not after key ${i})`);
  if (n === 1 || t <= keys[0][0]) return [...keys[0][1]];
  if (t >= keys[n - 1][0]) return [...keys[n - 1][1]];
  let i = 0; while (t > keys[i + 1][0]) i++;
  const [a, p] = keys[i], [b, q] = keys[i + 1], h = b - a, u = (t - a) / h, u2 = u * u, u3 = u2 * u;
  const slope = (j: number, c: number) => { const A = keys[Math.max(j - 1, 0)], B = keys[Math.min(j + 1, n - 1)]; return (B[1][c] - A[1][c]) / (B[0] - A[0]); };
  return p.map((x, c) => (2 * u3 - 3 * u2 + 1) * x + (u3 - 2 * u2 + u) * h * slope(i, c) + (3 * u2 - 2 * u3) * q[c] + (u3 - u2) * h * slope(i + 1, c));
};
/** slow wandering so a held camera is never frozen */
export const drift = (t: number, seed = 0, amp = 1) => amp * (Math.sin(t * 0.93 + seed * 1.7) * 0.6 + Math.sin(t * 2.19 + seed * 4.1) * 0.3 + Math.sin(t * 3.93 + seed * 2.3) * 0.1);
