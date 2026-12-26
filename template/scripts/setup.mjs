// Links public/lib to the shared asset library (../assets). Symlink (junction on Windows), copy if linking is not allowed.
import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, rmSync, symlinkSync, unlinkSync } from "node:fs";
import path from "node:path";
import { ROOT } from "./common.mjs";

const assets = path.resolve(ROOT, process.env.ASSETS_DIR ?? path.join("..", "assets"));
const link = path.join(ROOT, "public", "lib");

const removeOld = () => {
  let stat;
  try { stat = lstatSync(link); } catch { return; }
  if (stat.isSymbolicLink()) unlinkSync(link);
  else rmSync(link, { recursive: true, force: true });
};

if (!existsSync(assets)) {
  console.error(`Asset library not found: ${assets}\nKeep the template/ folder next to assets/ (clone the whole repository).`);
  process.exit(1);
}
mkdirSync(path.join(ROOT, "public", "audio"), { recursive: true });
removeOld();
try {
  const target = process.platform === "win32" ? assets : path.relative(path.dirname(link), assets);
  symlinkSync(target, link, "junction");
  console.log(`linked public/lib -> ${target}`);
} catch (e) {
  console.warn(`could not link (${e.message}); copying the library instead`);
  cpSync(assets, link, { recursive: true });
  console.log("copied assets to public/lib (run setup again after adding assets)");
}

const starter = path.join(assets, "avatars", "starter");
if (!existsSync(starter) || readdirSync(starter).length === 0) {
  console.warn("WARNING: assets/avatars/starter is empty, so renders will fail. See characters/ (fetch_cast.sh).");
}
