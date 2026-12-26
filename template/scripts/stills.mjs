// usage: npm run stills [-- [--scale 0.5] [frame ...]]   default: the middle frame of every shot -> out/stills/
import { renderStill } from "@remotion/renderer";
import { mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { ROOT, openProject, readShots } from "./common.mjs";

const args = process.argv.slice(2);
const i = args.indexOf("--scale");
const scale = i >= 0 ? Number(args.splice(i, 2)[1]) : 0.5;
if (!(scale > 0 && scale <= 2)) throw new Error("--scale must be between 0 and 2");
const picked = args.map(Number);
if (picked.some((f) => !Number.isInteger(f) || f < 0)) throw new Error("frames must be whole numbers");
const frames = picked.length ? picked : readShots().map((s) => Math.floor((s.f0 + s.f1) / 2));

const out = path.join(ROOT, "out", "stills");
if (!picked.length) rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const p = await openProject();
try {
  for (const frame of frames) {
    await renderStill({
      serveUrl: p.serveUrl, composition: p.composition, frame, scale, imageFormat: "jpeg", puppeteerInstance: p.browser,
      chromiumOptions: p.chromiumOptions, output: path.join(out, `f${String(frame).padStart(5, "0")}.jpg`),
    });
    process.stdout.write(".");
  }
} finally {
  await p.close();
}
console.log(`\n${frames.length} stills -> out/stills/`);
