// usage: npm run render [-- --crf 24] -> out/episode.mp4 (silent when public/audio/master.wav does not exist)
import { renderMedia } from "@remotion/renderer";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { ROOT, openProject } from "./common.mjs";

const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf(name); return i >= 0 ? Number(args[i + 1]) : fallback; };
const crf = opt("--crf", 23), concurrency = opt("--concurrency", 2);
if (!Number.isFinite(crf) || !Number.isInteger(concurrency) || concurrency < 1) throw new Error("--crf and --concurrency must be numbers");
const sound = existsSync(path.join(ROOT, "public", "audio", "master.wav"));
const output = path.join(ROOT, "out", "episode.mp4");
mkdirSync(path.dirname(output), { recursive: true });

const started = Date.now();
const p = await openProject();
try {
  let last = -10;
  await renderMedia({
    serveUrl: p.serveUrl, composition: p.composition, codec: "h264", crf, concurrency, muted: !sound, outputLocation: output,
    imageFormat: "jpeg", jpegQuality: 92, pixelFormat: "yuv420p", puppeteerInstance: p.browser, chromiumOptions: p.chromiumOptions,
    onProgress: ({ progress }) => { const pct = Math.floor(progress * 100); if (pct >= last + 10) { last = pct; console.log(`render ${pct}%`); } },
  });
} finally {
  await p.close();
}
console.log(`${sound ? "with" : "without"} sound -> out/episode.mp4 (${Math.round((Date.now() - started) / 1000)} s)`);
