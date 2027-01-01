import test from "node:test";
import assert from "node:assert/strict";
import { cueTime, parseCue, path, type Key } from "../src/lib/time.ts";
import { cameraProgress, checkShots, checkText, MELT, playingAt, WHIP, whipTurn, type Join, type ShotRow } from "../src/lib/timeline.ts";

const row = (n: number, f0: number, f1: number, join?: Join): ShotRow =>
  ({ n, f0, f1, t0: f0 / 30, t1: f1 / 30, words: [0, 3], text: "it popped popped", see: "", cam: "glide", size: 10, flash: false, join });
const words = [{ w: "It", t0: 0, t1: 0.2 }, { w: "popped,", t0: 1, t1: 1.2 }, { w: "popped.", t0: 2, t1: 2.3 }];

test("cues find a word, its repeats and frames before or after", () => {
  assert.deepEqual(parseCue("won't#2-6"), { word: "wont", nth: 2, frames: -6 });
  assert.equal(cueTime("popped", row(1, 0, 90), words), 1);
  assert.equal(cueTime("popped#2", row(1, 30, 90), words), 1);
  assert.equal(cueTime("popped-6", row(1, 0, 90), words), 0.8);
  assert.throws(() => cueTime("banana", row(1, 0, 90), words), /does not say "banana"/);
});
test("a camera path goes through every key without stopping there", () => {
  const keys: Key[] = [[0, [0]], [1, [10]], [2, [20]]];
  assert.equal(path(1, keys)[0], 10);
  assert.ok(path(1.05, keys)[0] - path(0.95, keys)[0] > 0.9);
  assert.equal(path(-1, keys)[0], 0); assert.equal(path(9, keys)[0], 20);
  assert.throws(() => path(0, [[1, [0]], [1, [2]]]), /time order/);
});
test("weights always add up to one, and a cut never mixes", () => {
  for (const join of ["cut", "melt", "whip"] as const) {
    const rows = [row(1, 0, 60), row(2, 60, 120, join)];
    for (let f = 0; f < 120; f += 0.25) assert.ok(Math.abs(playingAt(rows, f).reduce((s, x) => s + x.weight, 0) - 1) < 0.01);
    assert.equal(playingAt(rows, 60).length, join === "cut" ? 1 : 2);
  }
  assert.equal(playingAt([row(1, 0, 60), row(2, 60, 120, "melt")], 60 - MELT - 1).length, 1);
});
test("a whip swings out one way and comes in from the other, then is still", () => {
  const rows = [row(1, 0, 60), row(2, 60, 120, "whip")];
  assert.ok(whipTurn(rows, 0, 59) < -0.3); assert.ok(whipTurn(rows, 1, 61) > 0.3);
  assert.equal(Math.abs(whipTurn(rows, 0, 60 - WHIP)), 0); assert.equal(Math.abs(whipTurn(rows, 1, 60 + WHIP)), 0);
});
test("the camera is still moving inside a melt", () => {
  const rows = [row(1, 0, 60), row(2, 60, 120, "melt")];
  assert.ok(cameraProgress(rows, 0, 60) < 1); assert.ok(cameraProgress(rows, 1, 60) > 0);
  assert.equal(cameraProgress(rows, 1, 120), 1);
});
test("old shot lists and unknown joins are refused", () => {
  assert.throws(() => checkShots([row(1, 0, 40), row(2, 40, 90, "spin" as Join)]), /unknown join/);
  const ok = { ...row(1, 0, 90), text: "It popped, popped." };
  assert.equal(checkText([ok], words).length, 1);
  assert.throws(() => checkText([{ ...ok, text: "old words" }], words), /does not match/);
  assert.throws(() => checkText([{ ...ok, words: [0, 2], text: "It popped," }], words), /does not cover/);
});
