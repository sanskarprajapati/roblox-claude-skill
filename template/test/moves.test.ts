import test from "node:test";
import assert from "node:assert/strict";
import { MOVES, moveFor, type V3 } from "../src/lib/moves.ts";

const eye: V3 = [0, 5, 20], look: V3 = [0, 5, 0];
const dist = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

test("push gets closer, pull gets farther", () => {
  const push = moveFor("push", 20, eye, look), pull = moveFor("pull", 20, eye, look);
  assert.ok(dist(push.e1, push.l1) < dist(push.e0, push.l0));
  assert.ok(dist(pull.e1, pull.l1) > dist(pull.e0, pull.l0));
});
test("pan and crane can be flipped, static holds still", () => {
  assert.ok(moveFor("pan", "left", eye, look).e1[0] < moveFor("pan", 10, eye, look).e1[0]);
  assert.ok(moveFor("crane", "down", eye, look).e1[1] < moveFor("crane", "up", eye, look).e1[1]);
  assert.deepEqual(moveFor("static", 0, eye, look).e0, moveFor("static", 0, eye, look).e1);
});
test("every named move works and does not change its inputs", () => {
  const copy = [...eye];
  for (const m of MOVES) assert.ok(Number.isFinite(moveFor(m, 12, eye, look).e0[0]));
  assert.deepEqual(eye, copy);
});
test("unknown moves are refused", () => assert.throws(() => moveFor("spin", 1, eye, look), /Unknown camera move/));
