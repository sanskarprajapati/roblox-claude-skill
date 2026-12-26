// One word at a time, lowercase (names keep their capital), lime, Nunito Black, thick black outline and soft drop shadow,
// centred at CAPTION_Y of the height, 3-frame pop, no wrapping, no exit animation.
import React from "react";
import { CAPTION_COLOR, CAPTION_NAMES, CAPTION_Y, FPS, HEIGHT } from "./config";
import { cleanWord, popScale, wordIndexAt, type Word } from "./lib/timeline";

export const Captions: React.FC<{ t: number; words: Word[] }> = ({ t, words }) => {
  const i = wordIndexAt(words, t);
  if (i < 0) return null;
  const w = words[i];
  const scale = popScale(Math.floor((t - w.t0) * FPS + 1e-6));
  return (
    <div style={{ position: "absolute", top: HEIGHT * CAPTION_Y, left: 0, width: "100%", height: 0, display: "flex", justifyContent: "center", alignItems: "center" }}>
      <span style={{
        fontFamily: "Nunito", fontWeight: 900, fontSize: 64, lineHeight: 1, color: CAPTION_COLOR, whiteSpace: "nowrap",
        WebkitTextStroke: "11px #000", paintOrder: "stroke fill", filter: "drop-shadow(0 5px 4px rgba(0,0,0,0.55))",
        transform: `translateY(-50%) scale(${scale})`, display: "inline-block",
      }}>{cleanWord(w.w, CAPTION_NAMES)}</span>
    </div>
  );
};
