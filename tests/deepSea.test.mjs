import test from "node:test";
import assert from "node:assert/strict";
import { depths, swim, trench } from "../lib/deepSea.mjs";

test("the trench has six distinct swimmers, with the squid and anglerfish approaching each other", () => {
  assert.deepEqual(new Set(trench.map(a => a.species)),
    new Set(["anglerfish", "viperfish", "squid", "phantom", "gulper", "sixgill"]));
  const squid = trench.find(a => a.species === "squid");
  const angler = trench.find(a => a.species === "anglerfish");
  assert.ok(squid.x < angler.x && squid.speed > 0 && angler.speed < 0);
});

test("each swimmer crosses continuously and wraps out of sight", () => {
  for (const [width, trenchHeight] of [[320, 188], [1512, 425], [2560, 560]]) {
    for (const animal of [...trench, ...depths]) {
      const height = depths.includes(animal) ? Math.min(width * .13, 188) : trenchHeight;
      const direction = Math.sign(animal.speed);
      let previous = swim(animal, 0, width, height);
      let crossings = 0;
      // Even at ten samples per second, the whole animal should be off
      // screen on both sides of the reset.
      for (let i = 1; i <= 1200; i++) {
        const next = swim(animal, i / 10, width, height);
        const advance = direction * (next.x - previous.x);
        assert.ok(next.y > 0 && next.y < height);
        assert.ok(Number.isFinite(next.pitch) && next.length > 0);
        if (animal.species === "squid" && advance > 0) assert.ok(next.length < previous.length);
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
