import test from "node:test";
import assert from "node:assert/strict";
import { parseOrder, groups, shiftOrder } from "../lib/field/orders.mjs";
import { makeBattle, order, tick, step } from "../lib/field/simulation.mjs";
import { createMatch, encode, decode } from "../lib/field/replay.mjs";
import { plans, resolvePlan } from "../lib/field/plans.mjs";

const seconds = (sim, n) => {
  for (let i = 0; i < n / step && !sim.over; i++) tick(sim);
};
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
function battle(time, formation = "phalanx") {
  const sim = makeBattle(formation, "legion");
  order(sim, { type: "start" });
  seconds(sim, time);
  return sim;
}

test("the seven-second flank pins the front while both wings pass, turn and fight", () => {
  const sim = battle(7);
  const center = sim.groups.slice(2, 4).map((g) => ({ x: g.x, z: g.z }));
  const wings = [sim.groups[0], sim.groups[5]];
  const stages = [new Set(), new Set()];
  order(sim, { type: "flank", mask: 255 });
  for (let i = 0; i < 10 / step; i++) {
    tick(sim);
    for (const [j, g] of wings.entries()) {
      stages[j].add(g.stage);
      if (g.stage === "pass") assert.ok(g.wing * (g.x - sim.groups[g.flank.edge].x) > 2);
      if (g.stage === "attack" && g.engaged) stages[j].add("contact");
    }
    for (const [j, original] of center.entries()) assert.ok(distance(original, sim.groups[j + 2]) < 1.25);
  }
  for (const sequence of stages)
    assert.deepEqual([...sequence], ["wide", "pass", "wheel", "attack", "contact"]);
});

test("a single unit can flank either side and its orders never leak to the rest", () => {
  for (const direction of [-1, 1]) {
    const sim = battle(3);
    const g = sim.groups[3],
      start = { x: g.x, z: g.z };
    order(sim, { type: "flank", direction, mask: 8 });
    assert.equal(g.flank.direction, direction);
    seconds(sim, 3);
    assert.ok((g.x - start.x) * direction > 6);
    assert.ok(g.z < start.z + 1.5);
    assert.ok(sim.groups.slice(0, 8).every((h) => h === g || h.action === "auto"));
    const first = g.flank;
    order(sim, { type: "flank", direction, mask: 8 });
    assert.equal(g.flank, first);
    order(sim, { type: "flank", direction: -direction, mask: 8 });
    assert.notEqual(g.flank, first);
    assert.equal(g.flank.direction, -direction);
  }
});

test("interrupting a flank during the pass clears the route, even between ticks", () => {
  const sim = battle(5),
    g = sim.groups[4];
  order(sim, { type: "flank", mask: 16 });
  for (let i = 0; i < 9 / step && g.stage !== "pass"; i++) tick(sim);
  assert.equal(g.stage, "pass");
  const original = { x: g.x, z: g.z };
  order(sim, { type: "hold", mask: 16 });
  assert.equal(g.flank, null);
  assert.equal(g.circling, false);
  seconds(sim, 2);
  assert.ok(distance(g, original) < 1);
  order(sim, { type: "advance", mask: 16, target: 9 });
  order(sim, { type: "withdraw", mask: 16 });
  assert.equal(g.target, -1);
  assert.equal(g.stage, "withdraw");
  assert.ok(g.destZ <= g.z + 4.5);
  order(sim, { type: "move", mask: 16, x: 8, z: 14 });
  assert.equal(g.action, "move");
  assert.deepEqual([g.destX, g.destZ], [8, 14]);
});

test("targeted advance breaks through melee to reach the ordered opponent", () => {
  const sim = battle(7);
  const g = sim.groups[3],
    foe = sim.groups[8];
  assert.ok(g.engaged && distance(g, foe) > 12);
  order(sim, { type: "advance", mask: 8, target: 8 });
  seconds(sim, 6);
  assert.ok(g.engaged && distance(g, foe) < 5);
});

test("cavalry sent to the back right help a friendly fight again after arrival", () => {
  const sim = battle(6, "line");
  order(sim, { type: "move", mask: 128, x: 30, z: 20 });
  seconds(sim, 4);
  order(sim, { type: "withdraw", mask: 32 });
  const cavalry = sim.groups[7];
  let reached = false,
    assisted = false,
    rejoined = false;
  for (let i = 0; i < 12 / step; i++) {
    tick(sim);
    if (cavalry.stage === "guard") reached = true;
    if (reached && cavalry.ally >= 0 && sim.groups[cavalry.ally].side === 1) assisted = true;
    if (assisted && cavalry.engaged && cavalry.z < 13) rejoined = true;
  }
  assert.ok(reached && assisted && rejoined);
  assert.equal(sim.groups[5].action, "support");
});

test("explicit Hold stays anchored while other units reinforce, multi-unit moves preserve spacing", () => {
  const sim = battle(1);
  order(sim, { type: "hold", mask: 64 });
  const g = sim.groups[6],
    pos = { x: g.x, z: g.z };
  order(sim, { type: "move", mask: 12, x: 32, z: 22 });
  assert.ok(sim.groups[3].destX - sim.groups[2].destX >= 6);
  assert.ok(sim.groups[3].destX <= 34);
  seconds(sim, 14);
  assert.ok(g.count && distance(pos, g) < 1);
  assert.equal(g.ally, -1);
  assert.equal(g.action, "hold");
});

test("compound tactics address numbered squadrons, group names and enemy targets independently", () => {
  assert.deepEqual(parseOrder("Hold the center, flank right with units 5 and 8."), [
    { type: "hold", mask: groups.center },
    { type: "flank", mask: 144, direction: 1 },
    { type: "start" },
  ]);
  assert.deepEqual(parseOrder("Select squadrons two and five, then flank left."), [
    { type: "select", mask: 18 },
    { type: "flank", mask: 18, direction: -1 },
    { type: "start" },
  ]);
  assert.deepEqual(parseOrder("Legion 3 hold and attack enemy 4 with unit 2"), [
    { type: "hold", mask: 4 },
    { type: "advance", mask: 2, target: 11 },
    { type: "start" },
  ]);
  assert.deepEqual(parseOrder("Move left.", 8, makeBattle()), [{ type: "move", mask: 8, x: -5.75, z: 13.3 }]);
  assert.deepEqual(parseOrder("Hold unit 9"), []);
});

test("direction, mid-turn overrides and reinforcement decisions replay identically", () => {
  const match = createMatch();
  match.issue({ type: "start" });
  for (let i = 0; i < 480; i++) {
    if (i === 20) match.issue({ type: "flank", mask: 24, direction: 1 });
    if (i === 72) match.issue({ type: "flank", mask: 16, direction: -1 });
    if (i === 96) match.issue({ type: "withdraw", mask: 8 });
    if (i === 126) match.issue({ type: "move", mask: 128, x: 27, z: 18 });
    match.step();
  }
  const saved = decode(encode(match.sim.red, match.history));
  assert.deepEqual(saved.log, match.history);
  const replay = createMatch(saved.red, saved.log);
  for (let i = 0; i < 480; i++) replay.step();
  const points = (m) => m.sim.soldiers.map((u) => [u.x, u.z, u.hp]);
  assert.deepEqual(points(replay), points(match));
  assert.equal(decode("1~0.6~0.3.1.2"), null);
});

test("Move left translates every selected unit and preserves the line in a replay", () => {
  const m = createMatch();
  m.issue({ type: "start" });
  const before = m.sim.groups.map((g) => [g.x, g.z]);
  m.issue(parseOrder("Move left.", groups.infantry, m.sim)[0]);
  for (let i = 0; i < 6; i++) {
    assert.equal(m.sim.groups[i].destX, before[i][0] - 10);
    assert.equal(m.sim.groups[i].destZ, before[i][1]);
  }
  assert.equal(m.sim.groups[6].action, "auto");
  assert.deepEqual(decode(encode(m.sim.red, m.history)).log, m.history);
});

test("one-key sweeps act independently and pincer and all attack replace both", () => {
  const sim = battle(4);
  const run = (key) =>
    order(
      sim,
      resolvePlan(
        plans.find((p) => p.key === key),
        sim,
      ).order,
    );
  run("j");
  run("l");
  for (const i of [0, 1, 6]) assert.equal(sim.groups[i].direction, -1);
  for (const i of [4, 5, 7]) assert.equal(sim.groups[i].direction, 1);
  assert.equal(sim.groups[3].action, "auto");
  run("k");
  assert.equal(sim.groups[3].pin, true);
  assert.equal(sim.groups[6].flank.direction, -1);
  assert.equal(sim.groups[7].flank.direction, 1);
  run("g");
  assert.ok(sim.groups.slice(0, 8).every((g) => g.action === "advance" && !g.flank && !g.pin));
});

test("Reinforce helps an engaged ally, respects Hold and records an explicit target", () => {
  const m = createMatch();
  m.issue({ type: "start" });
  const { sim } = m;
  const plan = plans.find((p) => p.key === "b");
  assert.equal(resolvePlan(plan, sim), null);
  sim.contacts[4 * 16 + 12] = 4;
  m.issue({ type: "hold", mask: 127 });
  const choice = resolvePlan(plan, sim);
  assert.equal(choice.detail, "Unit 8 → 5");
  assert.deepEqual(choice.order, { type: "advance", mask: 128, target: 12 });
  m.issue(choice.order);
  assert.equal(sim.groups[7].target, 12);
  assert.equal(resolvePlan(plan, sim), null);
  assert.deepEqual(decode(encode(sim.red, m.history)).log, m.history);
});

test("two immediate movement steps compose and replay after a long order gap", () => {
  const m = createMatch();
  m.issue({ type: "start" });
  const g = m.sim.groups[3],
    start = [g.x, g.z];
  m.issue(shiftOrder(groups.center, "left"));
  m.issue(shiftOrder(groups.center, "forward"));
  assert.deepEqual([g.destX, g.destZ], [start[0] - 10, start[1] - 8]);
  assert.equal(m.sim.groups[1].action, "auto");
  const log = [...m.history, { at: 2000, cmd: { type: "advance", mask: 255 } }];
  const parsed = decode(encode(m.sim.red, log));
  assert.deepEqual(parsed.log, log);
  const playback = createMatch(parsed.red, parsed.log);
  assert.equal(playback.sim.groups[3].destX, g.destX);
  assert.equal(playback.sim.groups[3].destZ, g.destZ);
});
