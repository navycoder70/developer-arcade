import test from "node:test";
import assert from "node:assert/strict";
import { jobs, pack, goals, select, best, errors } from "./web/logic.js";
test("all three levels fit", () => {
  jobs.forEach((seq) =>
    assert(
      Array.from({ length: 729 }, (_, i) =>
        i.toString(3).padStart(6, "0").split("").map(Number),
      ).some((m) => Math.max(...pack(seq, m)) === 6),
    ),
  );
});
test("filters", () =>
  assert.deepEqual(
    goals.map((x) => select(...x).filter(Boolean).length),
    [2, 3, 3],
  ));
test("optimal losses", () => {
  assert.deepEqual([0, 1, 2].map(best), [0, 1, 1]);
  assert.equal(errors(1, 50).loss, 4);
});
