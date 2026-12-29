import test from "node:test";
import assert from "node:assert/strict";
import { swim, waters } from "../lib/deepSea.mjs";

test("only jellyfish swim in the upper ruins, with predators spread from the temple to the wreck", () => {
  assert.ok(waters.ruins.length > 0 && waters.ruins.every(a => a.species === "phantom"));
  assert.deepEqual(waters.temple.map(a => a.species), ["squid", "ketos", "viperfish"]);
  assert.ok(waters.temple[0].speed > 0);
  assert.deepEqual(waters.experience.map(a => a.species), ["sixgill"]);
  assert.deepEqual(waters.timeline.map(a => a.species), ["gulper"]);
  assert.deepEqual(waters.wreck.map(a => a.species), ["anglerfish"]);
  assert.ok(waters.wreck[0].speed < 0);
});

// Sample the available water on narrow phones, laptops and wide monitors.
const layouts = [
  { width: 320, ruins: 188, temple: 117, experience: 56, timeline: 42, wreck: 53 },
  { width: 1512, ruins: 425, temple: 259, experience: 136, timeline: 49, wreck: 252 },
  { width: 2560, ruins: 560, temple: 278, experience: 164, timeline: 80, wreck: 427 },
];

test("the temple monster is the only large silhouette, even on narrow screens", () => {
  const monster = waters.temple.find(a => a.species === "ketos");
  for (const layout of layouts) {
    const { length } = swim(monster, 0, layout.width, layout.temple);
    assert.ok(length <= layout.width * .4);
    for (const [zone, animals] of Object.entries(waters)) {
      for (const animal of animals) {
        if (animal === monster) continue;
        assert.ok(swim(animal, 0, layout.width, layout[zone]).length < length * .6);
      }
    }
  }
});

test("swimmers sharing the same water stay vertically separated throughout repeated crossings", () => {
  for (const layout of layouts) {
    for (const zone of ["ruins", "temple"]) {
      const height = layout[zone];
      for (let i = 0; i <= 1200; i++) {
        const positions = waters[zone].map(a => swim(a, i / 10, layout.width, height));
        for (let j = 1; j < positions.length; j++) {
          assert.ok(positions[j].y - positions[j - 1].y > height * .15);
        }
      }
    }
  }
});

test("each swimmer crosses continuously and wraps out of sight", () => {
  for (const layout of layouts) {
    for (const [zone, animals] of Object.entries(waters)) {
      for (const animal of animals) checkCrossing(animal, layout.width, layout[zone]);
    }
  }
});

function checkCrossing(animal, width, height) {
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
