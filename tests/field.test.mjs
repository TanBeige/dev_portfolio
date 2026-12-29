import test from "node:test";
import assert from "node:assert/strict";
import { parseOrder, groups, formations } from "../lib/field/orders.mjs";
import { makeBattle, order, tick, step, strength } from "../lib/field/simulation.mjs";
import { createMatch, encode, decode } from "../lib/field/replay.mjs";
import { frame, project, world, zoom, follow, pick } from "../lib/field/camera.mjs";

function run(match, ticks) {
  for (let i = 0; i < ticks && match.active; i++) match.step();
}

test("a formation assembles without starting combat or navigating", () => {
  for (const [text, id] of [
    ["Build me a Greek phalaynx formation", "phalanx"],
    ["Greek phalanx", "phalanx"],
    ["Roman legion formation", "legion"],
    ["Hannibal’s formation", "hannibal"],
    ["Double envelopment", "hannibal"],
  ]) {
    const m = createMatch();
    const orders = parseOrder(text);
    assert.deepEqual(orders, [{ type: "form", formation: id }]);
    const start = m.sim.soldiers[0].x;
    m.issue(orders[0]);
    assert.equal(m.sim.soldiers[0].x, start);
    run(m, 150);
    assert.equal(m.active, false);
    assert.equal(m.sim.time, 0);
    assert.equal(m.sim.started, false);
    assert.deepEqual(m.sim.counts, [256, 256]);
    assert.equal(m.sim.blue, id);
    for (const g of m.sim.groups.slice(0, 8)) {
      assert.ok(Math.hypot(g.x - g.baseX, g.z - g.baseZ) < 0.16);
    }
  }
});

test("short compound tasks map to specific independent orders", () => {
  assert.deepEqual(parseOrder("Hold the center, then flank with cavalry."), [
    { type: "hold", mask: groups.center },
    { type: "flank", mask: groups.cavalry },
    { type: "start" },
  ]);
  assert.deepEqual(parseOrder("Follow my cavalry as they flank"), [
    { type: "camera", mode: "follow", mask: 192 },
    { type: "flank", mask: 192 },
    { type: "start" },
  ]);
  assert.deepEqual(parseOrder("Pull the cavalry back."), [{ type: "withdraw", mask: 192 }]);
  assert.deepEqual(parseOrder("Brace the left wing"), [{ type: "hold", mask: groups.left }]);
  assert.deepEqual(parseOrder("Build a Roman legion and attack"), [
    { type: "form", formation: "legion" },
    { type: "advance", mask: 255 },
    { type: "start" },
  ]);
  assert.deepEqual(parseOrder("Do something unexpected."), []);
});

test("a rapid start allows the new ranks to form first", () => {
  const m = createMatch();
  for (const cmd of parseOrder("Build a phalanx and start the battle")) m.issue(cmd);
  run(m, 36);
  assert.equal(m.sim.time, 0);
  assert.ok(m.sim.groups.slice(0, 6).every((g) => g.troops.every((u) => u.arm === "pike")));
  assert.equal(m.sim.groups[2].troops.at(-1).rank, 4);
  run(m, 10);
  assert.ok(m.sim.time > 0);
  assert.ok(m.sim.soldiers[0].tilt > m.sim.soldiers[39].tilt);
});

test("the legion leaves gaps, Hannibal falls back and cavalry turns into the enemy rear", () => {
  const s = makeBattle("hannibal", "legion");
  assert.ok(s.groups[8].z > s.groups[9].z);
  order(s, { type: "start" });
  for (let i = 0; i < 48; i++) tick(s);
  const center = s.groups[2].z;
  for (let i = 0; i < 96; i++) tick(s);
  assert.ok(s.groups[2].z > center + 2);
  for (const g of [s.groups[6], s.groups[7]]) {
    assert.ok(g.z < 0 && Math.abs(g.x) < 19);
  }
});

test("movement is confined to the selected regiment and respects deployment boundaries", () => {
  const s = makeBattle();
  const unselected = s.groups[1].x;
  order(s, { type: "move", mask: 1, x: -34, z: -14 });
  for (let i = 0; i < 100; i++) tick(s);
  assert.ok(Math.abs(s.groups[0].x + 34) < 0.2);
  assert.ok(s.groups[0].z >= 4.4);
  assert.ok(Math.abs(s.groups[1].x - unselected) < 0.1);
  order(s, { type: "start" });
  order(s, { type: "advance", target: 12, mask: 1 });
  assert.equal(s.groups[0].target, 12);
  assert.equal(s.groups[1].target, -1);
});

test("all nine pairings reach combat, retain valid positions and resolve", () => {
  for (const a of formations)
    for (const b of formations) {
      const s = makeBattle(a.id, b.id);
      order(s, { type: "start" });
      for (let i = 0; i < 180 / step && !s.over; i++) tick(s);
      assert.ok(s.inContact && s.over, a.id + " vs " + b.id);
      assert.equal(Math.min(...s.counts), 0);
      for (const u of s.soldiers) {
        assert.ok(Math.abs(u.x) <= 42 && Math.abs(u.z) <= 32);
        assert.ok(Number.isFinite(u.hp) && Number.isFinite(u.yaw));
      }
      for (const [i, side] of [1, -1].entries()) {
        assert.equal(s.counts[i], s.soldiers.filter((u) => u.side === side && u.hp > 0).length);
        assert.ok(s.counts[i] < strength);
      }
      assert.equal(s.winner, Math.sign(s.counts[0] - s.counts[1]));
    }
});

test("timed decisions survive compression and produce identical replays", () => {
  const m = createMatch("hannibal");
  m.issue({ type: "form", formation: "legion" });
  run(m, 89);
  m.issue({ type: "move", mask: 128, x: 32.5832, z: 6.315 });
  run(m, 43);
  m.issue({ type: "start" });
  m.issue({ type: "flank", mask: 192 });
  run(m, 99);
  m.issue({ type: "advance", mask: 12, target: 14 });
  run(m, 17);
  m.issue({ type: "hold", mask: 3 });
  run(m, 2000);
  assert.ok(m.sim.over);
  const code = encode(m.sim.red, m.history);
  const parsed = decode(code);
  assert.deepEqual(parsed.log, m.history);
  const copy = createMatch(parsed.red, parsed.log);
  copy.issue({ type: "withdraw", mask: 255 });
  run(copy, 2400);
  assert.deepEqual(copy.sim.counts, m.sim.counts);
  assert.equal(copy.sim.tick, m.sim.tick);
  assert.deepEqual(
    copy.sim.soldiers.map((u) => [u.x, u.z, u.hp]),
    m.sim.soldiers.map((u) => [u.x, u.z, u.hp]),
  );
});

test("invalid and excessively long replay data is ignored", () => {
  for (const code of [
    "",
    "2~0.0.0",
    "3~0.6",
    "0~0.6~0.6",
    "1~0.6~1.1.5.w",
    "0~0.6~2.2.5.7",
    "1~0.6~a.7.3",
    "2~0.6~b.3.0",
    "2~0.6" + "~0.4.c".repeat(260),
  ]) {
    assert.equal(decode(code), null);
  }
});

test("ground projection and precise picking agree in landscape, portrait and follow cameras", () => {
  for (const [w, h] of [
    [1390, 570],
    [365, 567],
  ]) {
    const v = frame(w, h);
    const sim = makeBattle();
    const u = sim.soldiers[5];
    const center = project(v, u.x, u.z, 1.1);
    assert.equal(pick(sim, v, center.x, center.y)?.id, 0);
    zoom(v, 1.8, w * 0.4, h * 0.53);
    for (const cinematic of [false, true]) {
      if (cinematic) follow(v);
      const p = project(v, 3, 5);
      const position = world(v, p.x, p.y);
      assert.ok(Math.hypot(position.x - 3, position.z - 5) < 1e-8);
    }
  }
});

test("reforming under pressure preserves casualties and changes ranks without teleporting", () => {
  const m = createMatch();
  for (const cmd of parseOrder("Build a legion and begin")) m.issue(cmd);
  run(m, 240);
  const points = m.sim.soldiers.map((u) => [u.x, u.z, u.hp]);
  m.issue({ type: "form", formation: "phalanx" });
  assert.deepEqual(
    m.sim.soldiers.map((u) => [u.x, u.z, u.hp]),
    points,
  );
  assert.ok(m.sim.groups[2].rallyUntil > m.sim.time);
  assert.equal(m.sim.groups[2].troops[0].arm, "pike");
  run(m, 75);
  assert.ok(m.sim.groups[2].rallyUntil < m.sim.time);
  assert.ok(m.sim.soldiers.some((u, i) => u.hp < points[i][2]));
});

test("commands default to the chosen regiment unless they explicitly name a new group", () => {
  assert.deepEqual(parseOrder("Hold", 64), [{ type: "hold", mask: 64 }]);
  assert.deepEqual(parseOrder("Hold the center", 64), [{ type: "hold", mask: 12 }]);
  assert.deepEqual(parseOrder("Advance the entire army", 64), [
    { type: "advance", mask: 255 },
    { type: "start" },
  ]);
});

test("one request can set both sides without confusing the opponent for our formation", () => {
  assert.deepEqual(parseOrder("Build me a Greek phalanx against a Roman legion"), [
    { type: "opponent", formation: "legion" },
    { type: "form", formation: "phalanx" },
  ]);
});
