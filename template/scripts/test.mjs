// TypeScript helper tests (node's test runner), then the python tool tests (pytest).
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import path from "node:path";
import { ROOT, TOOLS, PYTHON, run } from "./common.mjs";

const files = readdirSync(path.join(ROOT, "test")).filter((f) => f.endsWith(".test.ts")).map((f) => path.join("test", f));
const ts = run(process.execPath, ["--experimental-strip-types", "--no-warnings", "--test", ...files]);

const tests = path.join(TOOLS, "tests");
const works = (cmd, args) => spawnSync(cmd, args, { stdio: "ignore" }).status === 0;
let py = 1;
if (works(PYTHON, ["-c", "import pytest"])) py = run(PYTHON, ["-m", "pytest", "-q", "-p", "no:cacheprovider", tests]);
else if (works("uv", ["--version"])) py = run("uv", ["run", "-q", "--no-project", "--with", "pytest", "python", "-m", "pytest", "-q", "-p", "no:cacheprovider", tests]);
else console.error(`pytest is not installed. Run "${PYTHON} -m pip install pytest" (or install uv), then "npm test" again.`);
process.exit(ts || py);
