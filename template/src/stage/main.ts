// The page Chrome opens: builds the stage, then scripts/stage.mjs asks it for stills or film. ?play=1 shows a preview player.
import * as THREE from "three";
import { loadKit } from "../world/kit";
import { ROWS, WORDS } from "../data";
import { FPS, HEIGHT, WIDTH } from "../config";
import { flashAt, totalFrames } from "../lib/timeline";
import { Stage } from "./play";
import { drawCaption } from "./captions";
import { player } from "./player";

const query = new URLSearchParams(location.search), scale = Number(query.get("scale") ?? 1);
const even = (x: number) => 2 * Math.round(x * scale / 2), W = even(WIDTH), H = even(HEIGHT);
const glCanvas = document.createElement("canvas"), view = document.querySelector("canvas")!; view.width = W; view.height = H;
const R = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: false, preserveDrawingBuffer: true, powerPreference: "high-performance" });
R.setSize(W, H, false);
const gl = R.getContext() as WebGL2RenderingContext, g = view.getContext("2d")!;
for (const e of ["EXT_color_buffer_float", "EXT_float_blend", "OES_texture_float_linear"]) if (!gl.getExtension(e)) throw new Error(`This computer's graphics cannot do ${e}, which the stage needs`);

const stage = new Stage(R, await loadKit(), W, H);
await stage.light();

const draw = (frame: number, passes: number) => {
  stage.shoot(frame, passes); g.drawImage(glCanvas, 0, 0);
  const flash = flashAt(ROWS, Math.floor(frame)); if (flash > 0) { g.fillStyle = `rgba(255,255,255,${flash})`; g.fillRect(0, 0, W, H); }
  drawCaption(g, W, H, frame / FPS, WORDS);
};
const still = async (frame: number, passes: number) => { await stage.ready(frame); draw(frame, passes); return view.toDataURL("image/jpeg", 0.93); };
/** films frames from..to straight into H.264 and hands the bytes to the script */
const film = async (from: number, to: number, passes: number, file: string) => {
  const chunks: Uint8Array[] = []; let bad: Error | null = null;
  const enc = new VideoEncoder({ output: (c) => { const b = new Uint8Array(c.byteLength); c.copyTo(b); chunks.push(b); }, error: (e) => { bad = e; } });
  const wish: VideoEncoderConfig = { codec: "avc1.640033", width: W, height: H, bitrate: 11 * W * H, framerate: FPS, hardwareAcceleration: "prefer-hardware", avc: { format: "annexb" }, latencyMode: "quality" };
  const hard = (await VideoEncoder.isConfigSupported(wish)).supported; enc.configure(hard ? wish : { ...wish, hardwareAcceleration: "no-preference" });
  const t = performance.now();
  for (let i = from; i < to; i++) {
    await stage.ready(i); draw(i, passes);
    const f = new VideoFrame(view, { timestamp: (i - from) * 1e6 / FPS, duration: 1e6 / FPS }); enc.encode(f, { keyFrame: (i - from) % 60 === 0 }); f.close();
    do await new Promise((r) => setTimeout(r, 0)); while (enc.encodeQueueSize > 3);
    if (bad) throw bad;
  }
  await enc.flush(); enc.close();
  const res = await fetch(`/save?to=${encodeURIComponent(file)}`, { method: "POST", body: new Blob(chunks as BlobPart[]) });
  if (!res.ok) throw new Error(`Could not save ${file}`);
  return (performance.now() - t) / 1000;
};
Object.assign(window, { stage: { still, film, info: () => stage.info(), total: totalFrames(ROWS) } });
if (query.get("play")) player((f, n) => { void stage.ready(f).then(() => draw(f, n)); }, totalFrames(ROWS));
Object.assign(window, { ready: true });
