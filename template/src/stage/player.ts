// A small preview player: drag the slider, or press play to hear the sound and see one fast pass per frame.
import { FPS } from "../config";
import { staticFile } from "../lib/asset";

export const player = (draw: (frame: number, passes: number) => void, total: number) => {
  const bar = document.createElement("div"); bar.style.cssText = "position:fixed;left:0;right:0;bottom:0;padding:10px;display:flex;gap:10px;background:#0009;color:#fff;font:14px system-ui";
  const button = document.createElement("button"), range = document.createElement("input"), label = document.createElement("span"), audio = new Audio(staticFile("audio/master.wav"));
  button.textContent = "play"; Object.assign(range, { type: "range", min: "0", max: String(total - 1), value: "0" }); range.style.flex = "1";
  bar.append(button, range, label); document.body.append(bar);
  let started = 0, from = 0, playing = false;
  const show = (f: number, n: number) => { label.textContent = `frame ${f}  ${(f / FPS).toFixed(2)} s`; draw(f, n); };
  const tick = () => {
    if (!playing) return;
    const f = from + Math.floor((performance.now() - started) / 1000 * FPS); if (f >= total) { stop(); return; }
    range.value = String(f); show(f, 1); requestAnimationFrame(tick);
  };
  const stop = () => { playing = false; audio.pause(); button.textContent = "play"; show(Number(range.value), 8); };
  button.onclick = () => {
    if (playing) { stop(); return; }
    playing = true; button.textContent = "stop"; from = Number(range.value); started = performance.now(); audio.currentTime = from / FPS;
    audio.play().catch(() => console.info("no sound yet: public/audio/master.wav is missing")); tick();
  };
  range.oninput = () => { if (playing) stop(); show(Number(range.value), 2); }; range.onchange = () => show(Number(range.value), 12);
  show(0, 12);
};
