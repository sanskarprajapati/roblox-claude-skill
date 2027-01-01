// Pure timeline helpers (no DOM, no three.js): shot lookup, flash cuts, caption words. Tested in test/.
export type ShotRow = {
  n: number; t0: number; t1: number; f0: number; f1: number;
  words: [number, number]; text: string; see: string; cam: string; size: number | string; flash: boolean;
  /** how this shot begins (missing = cut) */
  join?: Join;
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
    if (r.join && !JOINS.includes(r.join)) throw new Error(`Shot ${r.n}: unknown join "${r.join}". Use one of: ${JOINS.join(", ")}`);
  });
  return rows;
};
/** stops a render that would use an old shot list with new words */
export const checkText = (rows: ShotRow[], words: Word[]) => {
  rows.forEach((r) => {
    if (words.slice(...r.words).map((w) => w.w).join(" ") !== r.text) throw new Error(`Shot ${r.n} in episode/shots.json does not match episode/words.json. Run tools/build_shotlist.py again and read its message`);
  });
  if (rows[rows.length - 1].words[1] !== words.length) throw new Error("episode/shots.json does not cover every word of episode/words.json. Run tools/build_shotlist.py again");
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

// ---------- joins: how one shot turns into the next ----------
export const JOINS = ["cut", "melt", "whip"] as const;
export type Join = (typeof JOINS)[number];
/** frames a melt reaches to each side of the join: both shots play and dissolve while both cameras move */
export const MELT = 6;
/** frames a whip takes on each side, and how far the camera swings (radians) */
export const WHIP = 7, WHIP_TURN = 0.96;
const joinOf = (r?: ShotRow): Join => r?.join ?? "cut";
const reach = (j: Join) => (j === "melt" ? MELT : j === "whip" ? 1 : 0);
const smooth = (u: number) => { const x = Math.min(1, Math.max(0, u)); return x * x * (3 - 2 * x); };

/** which shots are on at this frame, and how strongly (weights add up to 1) */
export const playingAt = (rows: ShotRow[], frame: number): { i: number; weight: number }[] => {
  const i = shotIndexAt(rows, frame), before = reach(joinOf(rows[i])), after = rows[i + 1] ? reach(joinOf(rows[i + 1])) : 0;
  const mix = (a: number, half: number, b: number) => {
    const u = smooth((frame + 0.5 - (rows[b].f0 - half)) / (2 * half));
    return [{ i: a, weight: 1 - u }, { i: b, weight: u }].filter((x) => x.weight > 0.004);
  };
  if (i > 0 && before && frame < rows[i].f0 + before) return mix(i - 1, before, i);
  if (after && frame >= rows[i + 1].f0 - after) return mix(i, after, i + 1);
  return [{ i, weight: 1 }];
};
/** extra camera turn of a whip: the old shot swings away faster and faster, the new one swings in and settles */
export const whipTurn = (rows: ShotRow[], i: number, frame: number) => {
  const next = rows[i + 1]; let turn = 0;
  if (next && joinOf(next) === "whip") turn -= WHIP_TURN * Math.max(0, (frame - (next.f0 - WHIP)) / WHIP) ** 3;
  if (i > 0 && joinOf(rows[i]) === "whip") turn += WHIP_TURN * Math.max(0, 1 - (frame - rows[i].f0) / WHIP) ** 3;
  return turn;
};
/** camera progress 0..1 over the whole time the shot can be seen, so its camera is still moving inside a melt */
export const cameraProgress = (rows: ShotRow[], i: number, frame: number) => {
  const from = rows[i].f0 - reach(joinOf(rows[i])), to = rows[i].f1 + (rows[i + 1] ? reach(joinOf(rows[i + 1])) : 0);
  return Math.min(1, Math.max(0, (frame - from) / (to - from)));
};
/** how much a camera move may settle at its ends: joined shots keep flowing, hard cuts may ease */
export const flows = (rows: ShotRow[], i: number) => (i > 0 && joinOf(rows[i]) !== "cut") || (!!rows[i + 1] && joinOf(rows[i + 1]) !== "cut");
