import test from "node:test";
import assert from "node:assert/strict";
import { makeBattle, order, step } from "../lib/field/simulation.mjs";
import { strike } from "../lib/field/combat.mjs";
import { rocks, blocked, nearbyRock, travel, cutsRock, elevation } from "../lib/field/ground.mjs";
import { frame, project, world, follow } from "../lib/field/camera.mjs";
import { layouts, validLayout, place, slotPoint } from "../lib/field/deployment.mjs";
import { plans, resolvePlan } from "../lib/field/plans.mjs";
import { createMatch, encode, decode } from "../lib/field/replay.mjs";

test("walking the same slope downhill is faster and the high side hits harder", () => {
  const walk = (vx) => {
    const u = { x: -10, z: 5, vx, vz: 0 };
    travel(u, step);
    return Math.abs(u.x + 10);
  };
  assert.ok(walk(-4) < 4 * step && walk(4) > 4 * step);
  const sim = makeBattle();
  const a = sim.groups[0].troops[0],
    b = sim.groups[8].troops[0];
  function hit(x, y) {
    a.x = x;
    b.x = y;
    a.z = b.z = 5;
    sim.hits[b.id] = 0;
    strike(sim, a, b, 1.4, 0);
    return sim.hits[b.id];
  }
  assert.ok(hit(-11, -9.6) > hit(-9.6, -11));
});

test("projected ridge points map back to the ground under both cameras", () => {
  const v = frame(1440, 780);
  v.x = -15;
  v.z = 6;
  for (const close of [false, true]) {
    if (close) follow(v);
    for (const [x, z] of [
      [-17, 5],
      [-12, 7],
      [-20, 1],
    ]) {
      assert.ok(elevation(x, z) > 0);
      const px = project(v, x, z),
        p = world(v, px.x, px.y);
      assert.ok(Math.hypot(p.x - x, p.z - z) < 1e-6);
    }
  }
});

test("rocks stop weapon contact, break charges and divert riders around the footprint", () => {
  const rock = rocks[0];
  assert.ok(blocked(rock.x, rock.z));
  assert.ok(cutsRock(rock, rock.x, rock.z - 4, 0, 8));
  assert.ok(!cutsRock(rock, rock.x + 5, rock.z - 4, 0, 8));
  const u = { id: 1, group: { horse: true }, x: rock.x, z: rock.z + 6, runUp: 5 };
  for (let i = 0; i < 100; i++) {
    const dx = rock.x - u.x,
      dz = rock.z - 7 - u.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.25) break;
    u.vx = (dx / d) * 7;
    u.vz = (dz / d) * 7;
    travel(u, step, nearbyRock(u.x, u.z));
    assert.ok(Math.hypot(u.x - rock.x, u.z - rock.z) >= rock.r + 0.66);
  }
  assert.equal(u.runUp, 0);
  assert.ok(u.z < rock.z - 6);
});

test("custom layout swaps are atomic, keep two cavalry, and dictate which units sweep", () => {
  const sim = makeBattle();
  const layout = place(layouts[2], 6, 0);
  assert.ok(validLayout(layout));
  assert.deepEqual(layout.slots, [6, 1, 2, 3, 4, 5, 0, 7]);
  order(sim, { type: "deploy", ...layout });
  for (let i = 0; i < 8; i++) {
    const g = sim.groups[i],
      pt = slotPoint(layout.slots[i]);
    assert.deepEqual([g.x, g.z], [pt.x, pt.z]);
    assert.equal(g.count, i >= 6 ? 8 : 40);
    assert.ok(g.troops.every((u) => u.arm === (i >= 6 ? "horse" : i === 2 || i === 3 ? "pike" : "sword")));
    assert.ok(g.troops.every((u) => !blocked(u.x, u.z)));
  }
  order(sim, { type: "start" });
  const sweep = resolvePlan(
    plans.find((p) => p.key === "j"),
    sim,
  );
  assert.equal(sweep.order.mask, 2 | 4 | 64);
  order(sim, { type: "deploy", ...layouts[0] });
  assert.deepEqual(sim.layout, layout);
});

test("layout replays validate the slots and reproduce combat down to zero", () => {
  const m = createMatch();
  m.issue({ type: "deploy", ...layouts[1] });
  m.issue({ type: "deploy", ...layouts[2] });
  assert.equal(m.history.length, 1);
  m.issue({ type: "start" });
  const saved = decode(encode(m.sim.red, m.history));
  assert.deepEqual(saved.log, m.history);
  const r = createMatch(saved.red, saved.log);
  for (let i = 0; i < 144 * 24 && !m.sim.over; i++) {
    m.step();
    r.step();
  }
  assert.equal(Math.min(...m.sim.counts), 0);
  assert.deepEqual(r.sim.counts, m.sim.counts);
  assert.equal(r.sim.tick, m.sim.tick);
  for (const bad of [
    { ...layouts[0], pikes: 64 },
    { ...layouts[1], slots: Array(8).fill(0) },
  ]) {
    assert.equal(validLayout(bad), false);
    assert.equal(
      decode(
        encode("legion", [
          { cmd: { type: "deploy", ...bad }, at: 0 },
          { cmd: { type: "start" }, at: 0 },
        ]),
      ),
      null,
    );
  }
});
