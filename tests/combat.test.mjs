import test from "node:test";
import assert from "node:assert/strict";
import { aspect, power, strike, resolveGuard } from "../lib/field/combat.mjs";
import { makeBattle, order, tick, step } from "../lib/field/simulation.mjs";

test("formation facing, including rotated and mirrored formations, determines the attack angle", () => {
  for (const yaw of [0, Math.PI * 0.2, Math.PI, -Math.PI / 2]) {
    const defender = { x: 3, z: 8, yaw };
    for (const [turn, expected] of [
      [0, "front"],
      [Math.PI / 2, "side"],
      [-Math.PI / 2, "side"],
      [Math.PI, "rear"],
    ]) {
      const a = yaw + turn;
      assert.equal(
        aspect({ x: 3 + 6 * Math.sin(a), z: 8 - 6 * Math.cos(a) }, defender, a + Math.PI),
        expected,
      );
    }
  }
});

test("pikes counter a frontal cavalry charge, swords win inside pike reach, and riders punish exposed swords", () => {
  const charge = (target, angle) => power("horse", target, 2, angle, true, true, false);
  assert.ok(charge("pike", "front") < charge("sword", "front"));
  assert.ok(charge("pike", "rear") > charge("pike", "front") * 4);
  assert.ok(power("pike", "horse", 3, "front") > power("pike", "sword", 3, "front"));
  assert.ok(power("sword", "pike", 1, "front") > power("pike", "sword", 1, "front"));
  assert.ok(charge("sword", "side") > power("horse", "sword", 2, "side", false));
  assert.ok(charge("sword", "rear") > charge("sword", "side"));
  assert.ok(
    power("sword", "sword", 1, "front", false, true, true) >
      power("sword", "sword", 1, "front", false, true, false),
  );
});

test("a rear charge spends momentum and breaks the guard temporarily", () => {
  const sim = makeBattle();
  const rider = sim.groups[7].troops[0],
    defender = sim.groups[8],
    soldier = defender.troops[0];
  rider.group.x = defender.x;
  rider.group.z = defender.z - 6;
  rider.runUp = 4;
  strike(sim, rider, soldier, 2, Math.PI);
  const initial = sim.hits[soldier.id];
  assert.equal(rider.runUp, 0);
  resolveGuard(sim, defender, step);
  assert.equal(defender.broken, true);
  assert.deepEqual(sim.event, { attacker: 7, defender: 8, angle: "rear" });
  strike(sim, rider, soldier, 2, Math.PI);
  assert.ok(sim.hits[soldier.id] - initial < initial);
  sim.time = 2.1;
  resolveGuard(sim, defender, step);
  assert.equal(defender.broken, false);
});

test("both armies can break guard through combat and a well-timed flank beats a frontal engagement", () => {
  function fight(flank) {
    const sim = makeBattle("phalanx", "phalanx");
    order(sim, { type: "start" });
    let blue = false,
      red = false,
      caught = false;
    while (!sim.over && sim.time < 180) {
      if (flank && sim.tick === 7 / step) order(sim, { type: "flank", mask: 255 });
      tick(sim);
      for (const g of sim.groups) {
        if (!g.broken) continue;
        if (g.side === 1) blue = true;
        else red = true;
        if (g.surrounded && g.side === -1) caught = true;
      }
    }
    assert.ok(sim.over);
    assert.ok(blue && red);
    if (flank) assert.ok(caught);
    return sim.counts[0] - sim.counts[1];
  }
  assert.ok(fight(true) > fight(false));
});

test("the last two soldiers continue past 70 seconds until a real kill", () => {
  const sim = makeBattle("line", "legion");
  for (const g of sim.groups) {
    g.count = g.index === 3 ? 1 : 0;
    for (const u of g.troops) u.hp = 0;
    if (!g.count) continue;
    const soldier = g.troops[0];
    soldier.hp = g.side === 1 ? 350 : 8;
    soldier.x = g.x = 0;
    soldier.z = g.z = 12 * g.side;
  }
  sim.counts = [1, 1];
  sim.time = 71;
  order(sim, { type: "start" });
  tick(sim);
  assert.equal(sim.over, false);
  for (let i = 0; i < 30 / step && !sim.over; i++) tick(sim);
  assert.equal(sim.over, true);
  assert.deepEqual(sim.counts, [1, 0]);
  assert.equal(sim.winner, 1);
});
