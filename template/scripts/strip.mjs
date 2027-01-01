// usage: npm run strip -- 120 200 [--step 5]   many frames in a row as one image: out/strip.jpg. Use it to check movement and joins.
import path from "node:path";
import { rmSync } from "node:fs";
import { ROOT, TOOLS, PYTHON, options, run } from "./common.mjs";

const { step, scale, passes, rest } = options({ step: 5, scale: 0.25, passes: 8 });
const [from, to] = rest.map(Number);
if (!(to > from && from >= 0 && Number.isInteger(step))) throw new Error("usage: npm run strip -- <first frame> <last frame> [--step 5]");
const frames = []; for (let f = from; f < to; f += step) frames.push(String(f));
rmSync(path.join(ROOT, "out", "stills"), { recursive: true, force: true });
const code = run(process.execPath, [path.join(ROOT, "scripts", "stills.mjs"), "--scale", String(scale), "--passes", String(passes), ...frames]);
if (code !== 0) process.exit(code);
process.exit(run(PYTHON, [path.join(TOOLS, "contact_sheet.py"), path.join("out", "stills"), "-o", path.join("out", "strip.jpg")]));
