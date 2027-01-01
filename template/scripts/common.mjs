// Shared by the scripts: paths, the shot list, running a command, reading options.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const TOOLS = path.resolve(ROOT, "..", "tools");
export const PYTHON = process.platform === "win32" ? "python" : "python3";
export const readShots = () => JSON.parse(readFileSync(path.join(ROOT, "episode", "shots.json"), "utf8"));

export const run = (cmd, args) => {
  const r = spawnSync(cmd, args, { stdio: "inherit", cwd: ROOT });
  if (r.error) throw new Error(`Could not run ${cmd}: ${r.error.message}`);
  return r.status ?? 1;
};

/** reads --name number options; what is left over comes back in `rest` */
export const options = (defaults, args = process.argv.slice(2)) => {
  const out = { ...defaults, rest: [] };
  for (let i = 0; i < args.length; i++) {
    const name = args[i].startsWith("--") ? args[i].slice(2) : null;
    if (!name) { out.rest.push(args[i]); continue; }
    if (!(name in defaults)) throw new Error(`Unknown option --${name}. Options: ${Object.keys(defaults).map((k) => "--" + k).join(", ")}`);
    out[name] = Number(args[++i]);
    if (!(out[name] > 0)) throw new Error(`--${name} needs a number above 0`);
  }
  return out;
};
