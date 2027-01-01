// Shot number (from episode/shots.json) -> shot function. Add your own files here.
import type { Shot } from "./h";
import { DEMO } from "./demo";
import { resetLamp } from "./lamp";

const ALL: Record<number, Shot> = { ...DEMO };

/** shown for rows that have no function yet, so a draft still renders: a wide look down the street */
const placeholder: Shot = (c) => {
  c.sign(`SHOT ${c.row.n}\nnot built yet`, 12, 6, [0, 7, -8], { post: true });
  c.move([0, 8, 34], [0, 6, -8], 44);
};
/** every shot starts with the town visible and the lamp off */
export const shotFn = (n: number): Shot => (c) => { c.world.town.root.visible = true; resetLamp(c); (ALL[n] ?? placeholder)(c); };
