import { test } from "node:test";
import assert from "node:assert/strict";
import { niceTicks } from "../vizTicks.js";

test("chart ticks start at 0 and reach the max in clean steps", () => {
  assert.deepEqual(niceTicks(7), [0, 2, 4, 6, 8]);
  assert.deepEqual(niceTicks(10), [0, 2.5, 5, 7.5, 10]);
  assert.deepEqual(niceTicks(1234), [0, 500, 1000, 1500]);
  assert.deepEqual(niceTicks(1), [0, 0.25, 0.5, 0.75, 1]);
});

test("no data still gives a usable axis", () => {
  assert.deepEqual(niceTicks(0), [0, 1]);
  assert.deepEqual(niceTicks(NaN), [0, 1]);
  assert.deepEqual(niceTicks(-5), [0, 1]);
});

test("every tick set covers the max with 3 to 6 ticks", () => {
  for (const max of [1, 3, 9, 42, 99, 250, 999, 12345]) {
    const t = niceTicks(max);
    assert.equal(t[0], 0);
    assert.ok(t[t.length - 1] >= max, `top tick covers ${max}`);
    assert.ok(t.length >= 3 && t.length <= 6, `${max} -> ${t}`);
  }
});
