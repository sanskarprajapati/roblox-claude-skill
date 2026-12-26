// Shared by the scripts: paths, the shot list, running a command, one bundle + one browser for stills and renders.
import { spawnSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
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

/** bundle the project and open one browser; call close() when done */
export const openProject = async (inputProps = {}) => {
  if (!existsSync(path.join(ROOT, "public", "lib"))) throw new Error('public/lib is missing. Run "npm run setup" first.');
  const { bundle } = await import("@remotion/bundler");
  const { openBrowser, selectComposition } = await import("@remotion/renderer");
  const serveUrl = await bundle({ entryPoint: path.join(ROOT, "src", "index.ts"), publicDir: path.join(ROOT, "public") });
  const chromiumOptions = { gl: "angle" };
  const browser = await openBrowser("chrome", { chromiumOptions });
  const composition = await selectComposition({ serveUrl, id: "Episode", inputProps, puppeteerInstance: browser });
  return { serveUrl, browser, composition, chromiumOptions, inputProps, close: () => browser.close({ silent: true }) };
};
