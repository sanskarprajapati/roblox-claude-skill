// One word at a time, lowercase (names keep their capital), lime, Nunito Black, thick black outline and soft drop shadow,
// centred at CAPTION_Y of the height, 3-frame pop, no exit animation.
import { CAPTION_COLOR, CAPTION_NAMES, CAPTION_Y, FPS } from "../config";
import { cleanWord, popScale, wordIndexAt, type Word } from "../lib/timeline";

export const drawCaption = (g: CanvasRenderingContext2D, W: number, H: number, t: number, words: Word[]) => {
  const i = wordIndexAt(words, t); if (i < 0) return;
  const w = words[i], k = W / 1080, pop = popScale(Math.floor((t - w.t0) * FPS + 1e-6)), text = cleanWord(w.w, CAPTION_NAMES);
  g.save();
  g.translate(W / 2, H * CAPTION_Y); g.scale(pop * k, pop * k);
  g.font = "900 64px Nunito"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = 11;
  g.shadowColor = "rgba(0,0,0,.55)"; g.shadowBlur = 8 * k; g.shadowOffsetY = 5 * k; g.strokeStyle = "#000"; g.strokeText(text, 0, 0);
  g.shadowColor = "transparent"; g.fillStyle = CAPTION_COLOR; g.fillText(text, 0, 0);
  g.restore();
};
