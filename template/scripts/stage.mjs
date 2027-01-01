// The film studio: bundles src/, serves it on this computer only, opens it in Chrome without a window, and films it.
import { build } from "esbuild";
import { chromium } from "playwright-core";
import { createServer } from "node:http";
import { createReadStream, createWriteStream, existsSync, mkdirSync, statSync } from "node:fs";
import path from "node:path";
import { ROOT } from "./common.mjs";

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".glb": "model/gltf-binary", ".wav": "audio/wav", ".ttf": "font/ttf" };
const PAGE = '<!doctype html><link rel="icon" href="data:,"><title>Stage</title><body style="margin:0;background:#111"><canvas style="height:100vh;display:block;margin:auto"></canvas><script type="module" src="/stage.js"></script>';
const inside = (dir, file) => file.startsWith(path.join(ROOT, dir) + path.sep);

export const bundle = async () => {
  if (!existsSync(path.join(ROOT, "public", "lib"))) throw new Error('public/lib is missing. Run "npm run setup" first.');
  const r = await build({ entryPoints: [path.join(ROOT, "src", "stage", "main.ts")], bundle: true, format: "esm", target: "es2022", write: false, logLevel: "error" });
  return r.outputFiles[0].text;
};

/** only public/ can be read, and only public/light and out/ can be written */
export const serve = async (code) => {
  const answer = (q, s) => {
    const url = new URL(q.url, "http://localhost");
    if (q.method === "POST") {
      const file = path.join(ROOT, path.normalize(url.searchParams.get("to") ?? ""));
      if (!inside("out", file) && !inside("public/light", file)) { s.writeHead(403); s.end(); return; }
      mkdirSync(path.dirname(file), { recursive: true });
      q.pipe(createWriteStream(file)).on("finish", () => s.end()).on("error", () => { s.writeHead(500); s.end(); }); return;
    }
    if (url.pathname === "/") { s.writeHead(200, { "content-type": TYPES[".html"] }); s.end(PAGE); return; }
    if (url.pathname === "/stage.js") { s.writeHead(200, { "content-type": TYPES[".js"] }); s.end(code); return; }
    const file = path.join(ROOT, path.normalize(decodeURIComponent(url.pathname)));
    const stat = inside("public", file) && existsSync(file) ? statSync(file) : null;
    if (!stat?.isFile()) { s.writeHead(404); s.end(); return; }
    // a player asks for "bytes=from-to" when it jumps to another time
    const range = /^bytes=(\d+)-(\d*)$/.exec(q.headers.range ?? ""), start = range ? Number(range[1]) : 0, end = range?.[2] ? Math.min(Number(range[2]), stat.size - 1) : stat.size - 1;
    if (range && start > end) { s.writeHead(416, { "content-range": `bytes */${stat.size}` }); s.end(); return; }
    s.writeHead(range ? 206 : 200, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream", "content-length": end - start + 1, "cache-control": "no-store", "accept-ranges": "bytes",
      ...(range ? { "content-range": `bytes ${start}-${end}/${stat.size}` } : {}) });
    if (stat.size === 0) { s.end(); return; }
    createReadStream(file, { start, end }).pipe(s);
  };
  const server = createServer((q, s) => {
    try { answer(q, s); } catch (e) { console.error(`Bad request ${q.url}: ${e.message}`); if (!s.headersSent) s.writeHead(400); s.end(); }
  });
  await new Promise((ok, no) => server.once("error", no).listen(0, "127.0.0.1", ok));
  return { url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() };
};

/** opens the stage; call close() when done */
export const openStage = async ({ scale = 1 } = {}) => {
  const server = await serve(await bundle());
  const own = process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" };
  const browser = await chromium.launch({ headless: true, ...own, args: [...(process.platform === "darwin" ? ["--use-angle=metal"] : []), "--enable-gpu", "--ignore-gpu-blocklist"] })
    .catch((e) => { server.close(); throw new Error(`Could not start Google Chrome (install it, or set CHROME to its path): ${e.message.split("\n")[0]}`); });
  // tidying up after Chrome sometimes never ends: wait three seconds, then let the script finish and leave
  const close = async () => {
    let timer; const late = new Promise((ok) => { timer = setTimeout(ok, 3000); });
    await Promise.race([browser.close(), late]); clearTimeout(timer); server.close();
    setTimeout(() => process.exit(), 500).unref();
  };
  try {
    const page = await browser.newPage();
    const dead = new Promise((_, no) => page.on("pageerror", (e) => no(e))); dead.catch(() => {});
    page.on("console", (m) => { if (["error", "warning", "info"].includes(m.type()) && !/GPU stall|404/.test(m.text())) console.log(m.text().slice(0, 1500)); });
    const ask = (fn, args) => Promise.race([dead, page.evaluate(fn, args)]);
    await page.goto(`${server.url}?scale=${scale}`);
    await Promise.race([dead, page.waitForFunction("window.ready", null, { timeout: 300000 })]);
    return { ask, close, total: await ask(() => window.stage.total) };
  } catch (e) { await close(); throw e; }
};
