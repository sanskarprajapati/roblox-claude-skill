// Settings you are likely to change for your own short.
export { FPS } from "./lib/fps";
export const WIDTH = 1080;
export const HEIGHT = 1920;

/** caption look: one lowercase word at a time, centred at CAPTION_Y of the height */
export const CAPTION_COLOR = "#E0FC2E";
export const CAPTION_Y = 0.67;
/** words that keep their capital letter in captions (character names) */
export const CAPTION_NAMES = ["Leo", "Mia"];

/** cast alias (used in shots) -> avatar folder in assets/avatars. "kai|leo" = the full cast's kai, or the plain
 *  starter leo when the full cast was not downloaded (characters/fetch_cast.sh) */
export const CAST_AVATARS: Record<string, string> = {
  leo: "kai|leo", mia: "mia", grandma: "grandma", mayor: "mayor", dad: "dad", mom: "mom", teacher: "teacher", baker: "pizza_guy|baker",
};
/** background people: x0, x1, ... cycle through these avatars */
export const CROWD_AVATARS = ["red|dad", "nora|mom", "ben|teacher", "ivy|mia", "milo|leo", "zoe|mom", "jax|dad", "tess|mia", "remy|baker", "skye|mom"];
export const CROWD_SIZE = 20;
