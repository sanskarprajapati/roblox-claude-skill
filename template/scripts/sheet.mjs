// One image with the middle frame of every shot: out/sheet.jpg. Look at it before you render.
import path from "node:path";
import { ROOT, TOOLS, PYTHON, run } from "./common.mjs";

const code = run(process.execPath, [path.join(ROOT, "scripts", "stills.mjs"), "--scale", "0.35", "--passes", "6"]);
if (code !== 0) process.exit(code);
process.exit(run(PYTHON, [path.join(TOOLS, "contact_sheet.py"), path.join("out", "stills"), "-o", path.join("out", "sheet.jpg")]));
