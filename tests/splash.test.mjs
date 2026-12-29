import test from "node:test";
import assert from "node:assert/strict";
import { createInkSea, createSplashes, MAX_SPLASHES } from "../lib/splash.mjs";

test("the current carries foam toward shore independently of the spray clock", () => {
  const sea = createSplashes();
  sea.add(.5, .25, 12, 3);
  sea.add(.5, .75, 12, 3);
  assert.equal(sea.advance(.25, 12, 3, 10), 2);
  const [x, y, age] = sea.uniforms;
  assert.deepEqual([x, y, age], [.5, .25, .25]);
  sea.advance(0, 13, 3, 10);
  const [farX, farY, farAge, , nearX, nearY] = sea.uniforms;
  assert.ok(farY > y && nearY - .75 > farY - y);
  assert.ok(nearX < farX && farX < x);
  assert.equal(farAge, age);
});

test("camera travel follows the water projection and resizing does not age a hit", () => {
  const sea = createSplashes();
  sea.add(.5, .5, 0, 4);
  sea.advance(.25, 0, 5, 8);
  assert.equal(sea.uniforms[0], .5 - .5 ** 2 / 8);
  sea.advance(0, 0, 5, 4);
  assert.equal(sea.uniforms[0], .5 - .5 ** 2 / 4);
  assert.equal(sea.uniforms[2], .25);
});

test("overlapping taps retain distinct spray and replace only the oldest hit", () => {
  const sea = createSplashes();
  const seeds = () => Array.from(sea.uniforms.filter((_, i) => i % 4 === 3));
  for (let i = 0; i < MAX_SPLASHES; i++) sea.add(.5, .5, 0, 0);
  assert.equal(sea.advance(.8, 1, 1, 8), MAX_SPLASHES);
  assert.equal(sea.spraying, false);
  const first = seeds();
  assert.equal(new Set(first).size, MAX_SPLASHES);
  sea.add(.2, .4, 1, 1);
  assert.equal(sea.advance(0, 1, 1, 8), MAX_SPLASHES);
  assert.deepEqual(seeds().slice(0, -1), first.slice(1));
  assert.equal(sea.spraying, true);
  assert.equal(sea.advance(1.7, 2, 2, 8), 1);
  assert.equal(sea.spraying, false);
  assert.equal(sea.advance(.8, 3, 3, 8), 0);
});

test("taps at the horizon and beyond the surf start in the water", () => {
  const sea = createSplashes();
  sea.add(.3, 0, 0, 0);
  sea.add(.3, 1, 0, 0);
  sea.advance(0, 0, 0, 10);
  assert.ok(sea.uniforms[1] > 0 && sea.uniforms[1] < .1);
  assert.ok(sea.uniforms[5] > .8 && sea.uniforms[5] < .9);
});

test("the 2D sea adds spray when tapped and returns to ambient crests", () => {
  let strokes = 0;
  const ctx = {
    setTransform() {},
    clearRect() { strokes = 0; },
    fillRect() { strokes++; },
  };
  const sea = createInkSea({ width: 780, height: 202, getContext: () => ctx });
  sea.resize(true);
  sea.draw(0, .35);
  const crests = strokes;
  assert.ok(crests > 0);
  sea.splash(.4, .55);
  sea.draw(.17, .35, 0, .17);
  assert.ok(sea.spraying && strokes > crests);
  sea.draw(3, .35, 0, 2.83);
  assert.equal(strokes, crests);
  sea.destroy();
  assert.equal(strokes, 0);
});
