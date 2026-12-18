import { test } from "node:test";
import assert from "node:assert/strict";
import { advance, weights, ease, reveal, chapterMs } from "../src/introMotion";

test("The heading leads the description, example and final action", () => {
  for (const weight of [0, 0.12, 0.4, 0.55, 0.62, 0.73, 0.8, 0.91, 1]) {
    const a = reveal("title", weight),
      b = reveal("copy", weight),
      c = reveal("detail", weight),
      d = reveal("action", weight);
    assert.ok(1 >= a && a >= b && b >= c && c >= d && d >= 0);
  }
  assert.ok(reveal("title", 0.46) > 0 && reveal("copy", 0.46) === 0);
  assert.equal(reveal("action", 1), 1);
  assert.equal(ease(0.5), 0.5);
});
test("A chapter lasts the same time at high refresh rates or after a dropped frame", () => {
  const target = weights(1);
  for (const ms of [8, 16, 24, 48, 120, 360]) {
    let frame = weights(0);
    for (let time = 0; time < chapterMs / 2; time += ms)
      frame = advance(frame, target, ms);
    assert.ok(Math.abs(frame[1] - 0.5) < 1e-8);
    assert.equal(advance(frame, target, chapterMs / 2 + 1), target);
  }
});
test("Reversing a partly completed scroll follows the same path", () => {
  const start = weights(0);
  const mid = advance(start, weights(1), chapterMs / 2);
  assert.deepEqual(mid, weights(0.5));
  const back = advance(mid, start, chapterMs / 4);
  assert.deepEqual(back, weights(0.25));
  assert.equal(advance(back, start, chapterMs / 4), start);
});
test("Direct navigation skips the intermediate example and can be interrupted", () => {
  const first = weights(0),
    last = weights(2),
    middle = weights(1);
  const direct = advance(first, last, chapterMs / 2);
  assert.deepEqual(direct, [0.5, 0, 0.5]);
  assert.equal(advance(direct, middle, chapterMs), middle);
  assert.equal(advance(last, last, 0), last);
});
