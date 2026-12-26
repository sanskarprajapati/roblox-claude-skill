// Pure timeline helpers (no DOM, no three.js): shot lookup, flash cuts, caption words. Tested in test/.
export type ShotRow = {
  n: number; t0: number; t1: number; f0: number; f1: number;
  words: [number, number]; text: string; see: string; cam: string; size: number | string; flash: boolean;
};
export type Word = { w: string; t0: number; t1: number };

/** white flash cut: the first frame blown white, fading over the next frames */
export const FLASH_CURVE = [1, 0.72, 0.45, 0.22, 0.08];
export const POP_CURVE = [0.3, 0.7, 1.0];

/** throws a readable error when a shot list cannot drive a render */
export const checkShots = (rows: ShotRow[]) => {
  if (rows.length === 0) throw new Error("episode/shots.json has no shots. Run tools/build_shotlist.py");
  rows.forEach((r, i) => {
    if (!(r.f1 > r.f0)) throw new Error(`Shot ${r.n}: f1 (${r.f1}) must be larger than f0 (${r.f0})`);
    const want = i === 0 ? 0 : rows[i - 1].f1;
    if (r.f0 !== want) throw new Error(`Shot ${r.n}: starts at frame ${r.f0}, expected ${want} (no gaps or overlaps allowed)`);
  });
  return rows;
};
export const totalFrames = (rows: ShotRow[]) => rows[rows.length - 1].f1;

/** index of the shot that owns a frame (clamped to the last shot) */
export const shotIndexAt = (rows: ShotRow[], frame: number) => {
  let i = 0;
  while (i + 1 < rows.length && rows[i + 1].f0 <= frame) i++;
  return i;
};
export const flashAt = (rows: ShotRow[], frame: number) => {
  const r = rows[shotIndexAt(rows, frame)];
  return r.flash ? (FLASH_CURVE[frame - r.f0] ?? 0) : 0;
};
/** index of the caption word on screen at time t, or -1. The word holds until the next one starts. */
export const wordIndexAt = (words: Word[], t: number, hold = 0.35) => {
  let i = -1;
  while (i + 1 < words.length && words[i + 1].t0 <= t + 0.01) i++;
  return i >= 0 && t <= words[i].t1 + hold ? i : -1;
};
/** strip punctuation; lowercase everything except the listed names (also with a possessive 's) */
export const cleanWord = (w: string, names: readonly string[]) => {
  const s = w.replace(/[.,?!";:…]/g, "");
  return names.includes(s.replace(/['’]s$/, "")) ? s : s.toLowerCase();
};
export const popScale = (ageFrames: number) => POP_CURVE[Math.min(POP_CURVE.length - 1, Math.max(0, ageFrames))];
