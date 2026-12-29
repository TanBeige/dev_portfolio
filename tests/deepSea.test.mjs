import test from "node:test";
import assert from "node:assert/strict";
import { depths, swim, trench } from "../lib/deepSea.mjs";

test("the squid crosses to the right and lanternfish cross to the left, wrapping out of sight", () => {
  for (const [width, height] of [[320, 175], [1512, 425], [2560, 560]]) {
    for (const animal of [...trench, ...depths]) {
      const direction = animal.squid ? 1 : -1;
      let previous = swim(animal, 0, width, height);
      let crossings = 0;
      // Even at ten samples per second, the whole animal should be off
      // screen on both sides of the reset.
      for (let i = 1; i <= 1200; i++) {
        const next = swim(animal, i / 10, width, height);
        const advance = direction * (next.x - previous.x);
        assert.ok(next.y > 0 && next.y < height);
        if (advance < 0) {
          const [left, right] = direction > 0 ? [next, previous] : [previous, next];
          assert.ok(left.x + left.length / 2 < 0);
          assert.ok(right.x - right.length / 2 > width);
          crossings++;
        } else {
          assert.ok(advance > 0 && advance < 20);
        }
        previous = next;
      }
      assert.ok(crossings > 0);
    }
  }
});
