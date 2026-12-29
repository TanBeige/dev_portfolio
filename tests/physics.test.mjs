import test from "node:test";
import assert from "node:assert/strict";
import { createMotion } from "../lib/field/motion.mjs";
import { impact, steerVelocity } from "../lib/field/physics.mjs";
import { makeBattle, order, tick, step } from "../lib/field/simulation.mjs";
import { createMatch, decode, encode } from "../lib/field/replay.mjs";
import { layouts } from "../lib/field/deployment.mjs";

test("a change of orders brakes riders and foot soldiers without instantly reversing them", () => {
  const foot = { group: { horse: false }, vx: 4, vz: 0 };
  const rider = { group: { horse: true }, vx: 4, vz: 0 };
  for (const u of [foot, rider]) {
    steerVelocity(u, -4, 0, true);
    assert.ok(u.vx > 0 && u.vx < 4);
  }
  assert.ok(rider.vx > foot.vx);
  for (let i = 0; i < 8; i++) steerVelocity(rider, -4, 0, true);
  assert.ok(rider.vx < -3);
});

test("braced pikes absorb a frontal charge and send more recoil back to the rider", () => {
  const charge = (braced) => {
    const rider = { impulseX: 0, impulseZ: 0 };
    const pike = { arm: "pike", group: { braced }, impulseX: 0, impulseZ: 0 };
    impact(rider, pike, 0, true, true);
    return [rider.impulseZ, pike.impulseZ];
  };
  const [halted, held] = charge(true);
  const [moving, displaced] = charge(false);
  assert.ok(halted > moving && moving > 0);
  assert.ok(displaced < held && held < 0);
});

function duel(distance) {
  const sim = makeBattle();
  sim.counts = [1, 1];
  for (const g of sim.groups) {
    g.count = 0;
    for (const u of g.troops) u.hp = 0;
  }
  const pair = [sim.groups[3], sim.groups[11]].map((g) => {
    g.count = 1;
    const u = g.troops[0];
    u.x = g.x = 0;
    u.z = g.z = distance * g.side * 0.5;
    u.delay = 10;
    u.hp = 1;
    return u;
  });
  order(sim, { type: "start" });
  return { sim, pair };
}

test("coincident soldiers separate without NaNs or a sustained bounce", () => {
  const {
    sim,
    pair: [a, b],
  } = duel(0);
  for (let i = 0; i < 20; i++) {
    tick(sim);
    const distance = Math.hypot(a.x - b.x, a.z - b.z);
    assert.ok(distance > 0.72 && distance < 1.6);
  }
});

test("a dense 512-soldier pincer preserves personal space in the central melee", () => {
  const sim = makeBattle("line", "legion");
  order(sim, { type: "start" });
  let peak = 0;
  for (let i = 0; i < 20 / step; i++) {
    if (i === 7 / step) order(sim, { type: "flank", mask: 255 });
    tick(sim);
    if (i % 12) continue;
    let close = 0;
    for (const a of sim.soldiers) {
      if (a.hp <= 0) continue;
      for (let j = 0; j < a.id; j++) {
        const b = sim.soldiers[j];
        if (b.hp > 0 && (a.x - b.x) ** 2 + (a.z - b.z) ** 2 < 0.6 ** 2) close++;
      }
    }
    peak = Math.max(peak, close);
  }
  assert.ok(sim.inContact && sim.counts.every((n) => n < 256));
  assert.ok(peak < 30, "Close pairs in one sample: " + peak);
});

test("interpolating formations and footfalls never advances the simulation", () => {
  const sim = makeBattle(),
    motion = createMotion();
  order(sim, { type: "start" });
  const u = sim.soldiers[0],
    g = u.group;
  const start = [u.z, u.stride, g.z];
  motion.remember(sim);
  tick(sim);
  const end = [u.z, u.stride, g.z];
  assert.notDeepEqual(start, end);
  for (const t of [0, 0.5, 1]) {
    const pose = motion.sample(sim, t);
    const p = pose.soldiers[u.id];
    assert.deepEqual(
      [p.z, p.stride, pose.groups[g.id].z],
      start.map((v, i) => v + (end[i] - v) * t),
    );
    assert.deepEqual([u.z, u.stride, g.z], end);
  }
  const next = makeBattle();
  assert.equal(motion.sample(next, 0.5), next);
});

test("the last hit finishes its fall after the simulation has stopped", () => {
  const {
    sim,
    pair: [a, b],
  } = duel(1.2);
  const motion = createMotion();
  a.delay = 0;
  motion.remember(sim);
  tick(sim);
  assert.ok(sim.over && b.hp <= 0);
  assert.equal(motion.sample(sim, 1).soldiers[b.id].down, 0);
  const last = motion.sample(sim, 1, 0.6).soldiers[b.id];
  assert.equal(last.down, 1);
  assert.equal(last.hit, 0);
  assert.equal(sim.tick, 1);
  assert.equal(b.down, 0);
});

test("switching to a custom army after a moving preset preview matches a fresh replay", () => {
  const match = createMatch("hannibal");
  match.issue({ type: "form", formation: "phalanx" });
  for (let i = 0; i < 57; i++) match.step();
  match.issue({ type: "deploy", ...layouts[1] });
  match.issue({ type: "start" });
  const { red, log } = decode(encode(match.sim.red, match.history));
  const replay = createMatch(red, log);
  for (let i = 0; i < 120; i++) {
    match.step();
    replay.step();
  }
  const poses = (m) => m.sim.soldiers.map((u) => [u.x, u.z, u.hp, u.stride, u.yaw]);
  assert.deepEqual(poses(match), poses(replay));
});
