import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { checkShots, cleanWord, flashAt, popScale, shotIndexAt, totalFrames, wordIndexAt, type ShotRow } from "../src/lib/timeline.ts";

const row = (n: number, f0: number, f1: number, flash = false): ShotRow =>
  ({ n, f0, f1, t0: f0 / 30, t1: f1 / 30, words: [0, 1], text: "", see: "", cam: "push", size: 10, flash });
const rows = [row(1, 0, 40), row(2, 40, 90, true)];

test("shot lookup is by frame and clamps at the end", () => {
  assert.equal(shotIndexAt(rows, 0), 0);
  assert.equal(shotIndexAt(rows, 39), 0);
  assert.equal(shotIndexAt(rows, 40), 1);
  assert.equal(shotIndexAt(rows, 500), 1);
  assert.equal(totalFrames(rows), 90);
});
test("flash cuts start white and fade out", () => {
  assert.equal(flashAt(rows, 0), 0);
  assert.equal(flashAt(rows, 40), 1);
  assert.ok(flashAt(rows, 42) < 1);
  assert.equal(flashAt(rows, 60), 0);
});
test("bad shot lists are refused with a clear message", () => {
  assert.throws(() => checkShots([]), /no shots/);
  assert.throws(() => checkShots([row(1, 0, 40), row(2, 45, 90)]), /expected 40/);
  assert.throws(() => checkShots([row(1, 0, 0)]), /must be larger/);
});
test("caption words hold until the next word, then leave", () => {
  const words = [{ w: "In", t0: 0, t1: 0.2 }, { w: "this", t0: 0.3, t1: 0.5 }];
  assert.equal(wordIndexAt(words, 0.1), 0);
  assert.equal(wordIndexAt(words, 0.35), 1);
  assert.equal(wordIndexAt(words, 2), -1);
  assert.equal(wordIndexAt([], 0), -1);
});
test("captions are lowercase except names", () => {
  assert.equal(cleanWord("Town,", ["Leo"]), "town");
  assert.equal(cleanWord("Leo's", ["Leo"]), "Leo's");
  assert.equal(cleanWord("Leo.", ["Leo"]), "Leo");
});
test("the pop is three frames", () => {
  assert.deepEqual([0, 1, 2, 9].map(popScale), [0.3, 0.7, 1, 1]);
});
test("the shipped episode is consistent", () => {
  const read = (f: string) => JSON.parse(readFileSync(new URL(`../episode/${f}`, import.meta.url), "utf8"));
  const shots = checkShots(read("shots.json"));
  assert.equal(shots.at(-1)!.words[1], read("words.json").length);
});
