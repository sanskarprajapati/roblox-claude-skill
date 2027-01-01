// usage: npm run render [-- --scale 0.5 --passes 6]   -> out/episode.mp4 (silent when public/audio/master.wav does not exist)
// Films in parts and keeps finished ones, so an interrupted render goes on where it stopped.
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { ROOT, options, run } from "./common.mjs";
import { bundle, openStage } from "./stage.mjs";
import { fingerprint } from "./fingerprint.mjs";

const PART = 240;   // frames
const { scale, passes } = options({ scale: 1, passes: 12 });
const started = Date.now(), dir = path.join(ROOT, "out", "parts"), output = path.join("out", "episode.mp4");
const key = fingerprint(["avatars", "faces", "fonts", "glb", "motion", "places", "real", "textures"].map((d) => path.join(ROOT, "public", "lib", d)), await bundle(), scale, passes);
mkdirSync(dir, { recursive: true });
for (const old of readdirSync(dir)) if (!old.startsWith(key)) rmSync(path.join(dir, old));

const stage = await openStage({ scale }), parts = [];
try {
  for (let from = 0; from < stage.total; from += PART) {
    const to = Math.min(stage.total, from + PART), name = `${key}_${String(from).padStart(6, "0")}.h264`; parts.push(name);
    if (!existsSync(path.join(dir, `${name}.done`))) {
      await stage.ask(([a, b, n, file]) => window.stage.film(a, b, n, file), [from, to, passes, `out/parts/${name}`]);
      writeFileSync(path.join(dir, `${name}.done`), "");
    }
    console.log(`filmed ${Math.round(100 * to / stage.total)}%`);
  }
} finally { await stage.close(); }

const sound = existsSync(path.join(ROOT, "public", "audio", "master.wav"));
writeFileSync(path.join(dir, `${key}.txt`), parts.map((p) => `file '${p}'`).join("\n"));
const code = run("ffmpeg", ["-y", "-v", "error", "-r", "30", "-f", "concat", "-i", path.join("out", "parts", `${key}.txt`), ...(sound ? ["-i", path.join("public", "audio", "master.wav"), "-c:a", "aac", "-b:a", "192k", "-t", String(stage.total / 30)] : []),
  "-c:v", "copy", "-movflags", "+faststart", output]);
if (code !== 0) process.exit(code);
console.log(`${sound ? "with" : "without"} sound -> ${output} (${Math.round((Date.now() - started) / 1000)} s)`);
