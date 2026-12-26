// Settings you are likely to change for your own short.
export const FPS = 30;
export const WIDTH = 1080;
export const HEIGHT = 1920;

/** caption look: one lowercase word at a time, centred at CAPTION_Y of the height */
export const CAPTION_COLOR = "#E0FC2E";
export const CAPTION_Y = 0.67;
/** words that keep their capital letter in captions (character names) */
export const CAPTION_NAMES = ["Leo", "Mia"];

/** cast alias (used in shots) -> avatar folder name in assets/avatars */
export const CAST_AVATARS: Record<string, string> = {
  leo: "leo", mia: "mia", grandma: "grandma", mayor: "mayor", dad: "dad", mom: "mom", teacher: "teacher", baker: "baker",
};
/** background people: x0, x1, ... cycle through these avatars */
export const CROWD_AVATARS = ["dad", "mom", "teacher", "baker", "leo", "mia"];
export const CROWD_SIZE = 18;
