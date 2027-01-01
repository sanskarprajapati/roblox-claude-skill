import test from "node:test";
import assert from "node:assert/strict";
import { blinking, hop, hopTime, restless, spring, wander } from "../src/lib/hop.ts";

const steps = Array.from({ length: 900 }, (_, i) => i / 300);
test("a hopper only travels while it is in the air", () => {
  for (let i = 1; i < steps.length; i++) {
    const a = hop(steps[i - 1], 5, 0.5), b = hop(steps[i], 5, 0.5);
    if (a.up === 0 && b.up === 0) assert.ok(Math.abs(b.far - a.far) < 0.02, `slides at ${steps[i]}`);
    assert.ok(b.far >= a.far - 1e-9);
  }
});
test("a hopper starts at zero and keeps its speed", () => {
  assert.equal(hop(0, 9, 0.5).far, 0);
  for (const seed of [1, 2, 50]) assert.ok(Math.abs(hop(10, seed, hopTime(seed)).far - 10) < 0.6);
});
test("movement has no jumps", () => {
  for (const f of [(t: number) => hop(t, 3, 0.5).tall, (t: number) => hop(t, 3, 0.5).up, (t: number) => hop(t, 3, 0.5).lean, (t: number) => restless(t, 3, 0.5).tall, (t: number) => wander(t, 3)])
    for (let i = 1; i < steps.length; i++) assert.ok(Math.abs(f(steps[i]) - f(steps[i - 1])) < 0.07, `${f} jumps at ${steps[i]}`);
});
test("blinks are short and rare", () => { const share = steps.filter((t) => blinking(t * 10, 4)).length / steps.length; assert.ok(share > 0.01 && share < 0.08, String(share)); });
test("a spring begins at 0 and ends at 1", () => { assert.equal(spring(-1), 0); assert.ok(Math.abs(spring(3) - 1) < 1e-3); });
