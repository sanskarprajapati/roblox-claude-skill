// usage: npm run stills [-- [--scale 0.5] [--passes 8] [frame ...]]   default: the middle frame of every shot -> out/stills/
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { ROOT, options, readShots } from "./common.mjs";
import { openStage } from "./stage.mjs";

const { scale, passes, rest } = options({ scale: 0.5, passes: 8 });
const picked = rest.map(Number);
if (picked.some((f) => !Number.isInteger(f) || f < 0)) throw new Error("frames must be whole numbers");
const frames = picked.length ? picked : readShots().map((s) => Math.floor((s.f0 + s.f1) / 2));

const out = path.join(ROOT, "out", "stills");
if (!picked.length) rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const stage = await openStage({ scale });
try {
  if (frames.some((f) => f >= stage.total)) throw new Error(`the film has ${stage.total} frames`);
  for (const frame of frames) {
    const data = await stage.ask(([f, n]) => window.stage.still(f, n), [frame, passes]);
    writeFileSync(path.join(out, `f${String(frame).padStart(5, "0")}.jpg`), Buffer.from(data.split(",")[1], "base64"));
    process.stdout.write(".");
  }
} finally { await stage.close(); }
console.log(`\n${frames.length} stills -> out/stills/`);
