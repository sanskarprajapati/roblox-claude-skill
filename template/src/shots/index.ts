// Shot number (from episode/shots.json) -> shot function. Add your own files here.
import type { Shot } from "./h";
import { SHOTS_1 } from "./demo1";
import { SHOTS_2 } from "./demo2";

const ALL: Record<number, Shot> = { ...SHOTS_1, ...SHOTS_2 };

/** shown for rows that have no function yet, so a draft still renders: a wide look down the street */
const placeholder: Shot = (c) => {
  c.sign(`SHOT ${c.row.n}\nnot built yet`, 12, 6, [0, 7, -8], { post: true });
  c.move([0, 8, 34], [0, 6, -8], 44);
};
export const shotFn = (n: number): Shot => ALL[n] ?? placeholder;
