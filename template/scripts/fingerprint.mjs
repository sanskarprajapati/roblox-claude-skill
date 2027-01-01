// A short name for the state of some folders: it changes when a file is added, removed or edited.
import { createHash } from "node:crypto";
import { readdirSync, statSync } from "node:fs";
import path from "node:path";

const walk = (dir) => readdirSync(dir).filter((n) => !n.startsWith(".")).sort().flatMap((n) => {
  const file = path.join(dir, n), s = statSync(file, { throwIfNoEntry: false });   // follows links
  return !s ? [] : s.isDirectory() ? walk(file) : [`${file} ${s.size} ${Math.round(s.mtimeMs)}`];
});
export const fingerprint = (dirs, ...more) => {
  const h = createHash("sha1"); more.forEach((m) => h.update(String(m)));
  for (const d of dirs) if (statSync(d, { throwIfNoEntry: false })?.isDirectory()) h.update(walk(d).join("\n"));
  return h.digest("hex").slice(0, 10);
};
