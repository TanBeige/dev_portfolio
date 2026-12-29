import test from "node:test";
import assert from "node:assert/strict";
import { BREAK_AT, WIDTH, HEIGHT, GRAVITY, SWEEP_SECONDS, fracture, launch, pose, sweepPose } from "../lib/pottery.mjs";

function seeded() {
  let value = 7;
  return () => (value = value * 16807 % 2147483647) / 2147483647;
}

const center = { x: WIDTH / 2, y: HEIGHT / 2 };
const body = p => ((p.x - center.x) / 155) ** 2 + ((p.y - center.y) / 224) ** 2 <= 1;

test("four taps spread visible cracks from the impact before the fifth shatters the vase", () => {
  const point = { x: 250, y: 308 };
  const mesh = fracture(point, body, seeded());
  for (let hit = 1; hit < BREAK_AT; hit++) {
    const before = mesh.cracks.length;
    mesh.strike(point, hit);
    assert.ok(mesh.cracks.length > before);
    assert.ok(mesh.cracks.slice(before).every(crack => crack.points.some(body)));
  }
  assert.equal(BREAK_AT, 5);
  const first = mesh.cracks.filter(c => c.hit === 1);
  assert.ok(first.every(({ points: [p] }) => Math.hypot(p.x - point.x, p.y - point.y) < .01));
});

test("adjacent shards share their jagged boundaries without losing painted area", () => {
  for (const point of [center, { x: 8, y: 13 }, { x: 381, y: 491 }]) {
    const mesh = fracture(point, () => true, seeded());
    let area = 0;
    for (const { outline } of mesh.cells) {
      let a = outline.at(-1);
      for (const b of outline) {
        area += (a.x * b.y - b.x * a.y) / 2;
        a = b;
      }
    }
    assert.ok(Math.abs(area - WIDTH * HEIGHT) < .01);
  }
});

test("pieces launch from their painting and settle on a support at any frame rate", () => {
  const support = new Float32Array(WIDTH / 4).fill(HEIGHT);
  const random = seeded();
  const mesh = fracture(center, body, random);
  for (const { seed, outline } of mesh.cells) {
    const shard = launch({ seed, surface: [...outline.filter(body), seed] }, center, support, random);
    assert.deepEqual(pose(shard, 0), { ...seed, roll: 0, tilt: 0 });
    const resting = pose(shard, shard.settled);
    assert.deepEqual(resting, pose(shard, 10));
    assert.ok(Math.abs(resting.y - shard.floor) < 1e-6);
    assert.ok(Math.abs(resting.x - shard.landing) < 1e-6);
  }
});

test("rebounds lose energy without rewinding the slide or the spin", () => {
  const seed = { x: 260, y: 94 };
  const support = new Float32Array(WIDTH / 4).fill(HEIGHT);
  const piece = launch({ seed, surface: [seed] }, center, support, seeded());
  const contact = piece.delay + piece.flight;
  assert.ok(Math.abs(pose(piece, contact).y - piece.floor) < 1e-6);
  const peak = piece.rebound / GRAVITY;
  const first = pose(piece, contact + peak);
  const second = pose(piece, contact + 2.25 * peak);
  assert.ok(first.y < second.y && second.y < piece.floor);
  let previous = pose(piece, 0);
  for (let i = 1; i <= 240; i++) {
    const current = pose(piece, piece.settled * i / 240);
    assert.ok(current.y <= piece.floor + 1e-6);
    assert.ok(Math.abs(current.x - piece.landing) <= Math.abs(previous.x - piece.landing) + 1e-6);
    assert.ok(Math.abs(current.roll) >= Math.abs(previous.roll) - 1e-6);
    previous = current;
  }
});

test("a sweep carries both falling and settled shards away without jumping at handoff", () => {
  const support = new Float32Array(WIDTH / 4).fill(HEIGHT);
  const random = seeded();
  for (const { seed, outline } of fracture(center, body, random).cells) {
    const shard = launch({ seed, surface: [...outline.filter(body), seed] }, center, support, random);
    for (const start of [0, shard.flight / 2, shard.settled]) {
      assert.deepEqual(sweepPose(shard, start, 0), pose(shard, start));
      const end = sweepPose(shard, start + SWEEP_SECONDS, SWEEP_SECONDS);
      assert.ok(end.x > WIDTH + 60, "outside the canvas, including its gutter");
    }
  }
});
