import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
// @ts-expect-error plain JavaScript
import { fingerprint } from "../scripts/fingerprint.mjs";
// @ts-expect-error plain JavaScript
import { serve } from "../scripts/stage.mjs";

test("a new or edited asset changes the render key, so old film parts are not reused", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "key-"));
  try {
    const empty = fingerprint([dir], "code"); assert.equal(fingerprint([dir], "code"), empty);
    assert.notEqual(fingerprint([dir], "other code"), empty);
    mkdirSync(path.join(dir, "kai")); writeFileSync(path.join(dir, "kai", "avatar.json"), "{}");
    const one = fingerprint([dir], "code"); assert.notEqual(one, empty);
    writeFileSync(path.join(dir, "kai", "avatar.json"), "{ }"); assert.notEqual(fingerprint([dir], "code"), one);
  } finally { rmSync(dir, { recursive: true }); }
});
test("the local server refuses bad addresses and keeps running", async () => {
  const s = await serve("code");
  try {
    assert.equal((await fetch(s.url + "%")).status, 400);
    assert.equal((await fetch(s.url + "package.json")).status, 404);
    assert.equal((await fetch(s.url + "save?to=src/x.ts", { method: "POST", body: "x" })).status, 403);
    assert.equal(await (await fetch(s.url + "stage.js")).text(), "code");
  } finally { s.close(); }
});
test("part of a file can be asked for, which sound needs to jump to a time", async () => {
  const s = await serve("code");
  try {
    const url = s.url + "public/lib/fonts/Nunito-var.ttf", all = Buffer.from(await (await fetch(url)).arrayBuffer());
    const part = await fetch(url, { headers: { range: "bytes=10-19" } });
    assert.equal(part.status, 206); assert.equal(part.headers.get("content-range"), `bytes 10-19/${all.length}`);
    assert.deepEqual(Buffer.from(await part.arrayBuffer()), all.subarray(10, 20));
    assert.equal((await fetch(url, { headers: { range: `bytes=${all.length}-` } })).status, 416);
  } finally { s.close(); }
});
