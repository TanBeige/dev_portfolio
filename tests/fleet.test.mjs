import test from "node:test";
import assert from "node:assert/strict";
import { advanceFleet, createFleet, FORESHORTENING, lengthAt, setCourse, waterPoint } from "../lib/fleet.mjs";

const bay = { width: 1512, height: 121, rocks: [.82, .86, .22, .26] };
const mobile = { width: 390, height: 97, rocks: [.73, .76, .21, .25] };
const speed = boat => Math.hypot(boat.vx * bay.width, boat.vy * bay.height);

const atRest = (sea = bay) => createFleet(sea, { x: .37, y: .48 }, false);

test("the fleet sails in from outside the left edge to the first tap", () => {
  for (const sea of [bay, mobile]) {
    for (const goal of [{ x: .05, y: .09 }, { x: .62, y: .5 }, { x: .94, y: .87 }]) {
      const ships = createFleet(sea, goal);
      const entry = new Set();
      for (const boat of ships) {
        const bow = boat.x * sea.width + lengthAt(sea, boat.y) * boat.size * .55;
        assert.ok(bow < 0);
      }
      for (let i = 0; i < 840; i++) {
        const before = ships.map(b => b.x);
        advanceFleet(ships, sea, 1 / 120);
        ships.forEach((boat, j) => {
          assert.ok(boat.x >= before[j] - 1e-8);
          if (boat.x >= 0 && before[j] < 0) entry.add(i);
        });
      }
      assert.equal(entry.size, 3);
      assert.ok(ships.every(b => !b.voyage));
      assert.equal(ships[0].x, goal.x);
      assert.equal(ships[0].y, goal.y);
    }
  }
});

test("a tap during entry redirects the fleet without snapping it to the edge", () => {
  const ships = createFleet(bay, { x: .8, y: .65 });
  advanceFleet(ships, bay, .1);
  const [lead] = ships;
  const { x, vx } = lead;
  assert.ok(x < 0 && vx > 0);
  const target = { x: .42, y: .28 };
  setCourse(ships, bay, target, "sail");
  advanceFleet(ships, bay, .001);
  assert.ok(lead.x > x && lead.x < 0);
  assert.ok(Math.abs(lead.vx / vx - 1) < .02);
  for (let i = 0; i < 360; i++) advanceFleet(ships, bay, 1 / 60);
  assert.equal(lead.x, target.x);
  assert.equal(lead.y, target.y);
});

test("ships move forward along their original heading as they turn back", () => {
  for (const sea of [bay, mobile]) {
    const ships = atRest(sea);
    const start = atRest(sea);
    setCourse(ships, sea, { x: .07, y: .42 }, "sail");
    advanceFleet(ships, sea, .02);
    ships.forEach((boat, i) => {
      const dx = (boat.x - start[i].x) * sea.width;
      const dz = (boat.y - start[i].y) * sea.height / FORESHORTENING;
      assert.ok(dx > 0);
      assert.ok(Math.cos(Math.atan2(dz, dx) - start[i].heading) > .995);
      assert.notEqual(boat.heading, start[i].heading);
    });
    advanceFleet(ships, sea, .08);
    assert.ok((ships[0].x - start[0].x) * sea.width > 5);
    for (let i = 0; i < 55; i++) {
      advanceFleet(ships, sea, 1 / 120);
      for (const boat of ships) {
        const bearing = Math.atan2(boat.vy * sea.height / FORESHORTENING, boat.vx * sea.width);
        assert.ok(speed(boat) > 0);
        assert.ok(Math.cos(boat.heading - bearing) > .99);
      }
    }
    assert.ok(ships.every(boat => boat.vx < 0));
  }
});

test("a tap during the turn preserves the rotation and replaces the old destination", () => {
  const ships = atRest();
  const [lead] = ships;
  setCourse(ships, bay, { x: .1, y: .44 }, "sail");
  advanceFleet(ships, bay, .14);
  const { x, y, vx, vy, heading, yawRate } = lead;
  const target = { x: .74, y: .77 };
  setCourse(ships, bay, target, "sail");
  advanceFleet(ships, bay, .001);
  assert.ok(Math.abs((lead.x - x) / .001 - vx) < .005);
  assert.ok(Math.abs((lead.y - y) / .001 - vy) < .02);
  assert.ok(Math.abs((lead.heading - heading) / .001 - yawRate) < .25);
  for (let i = 0; i < 300; i++) advanceFleet(ships, bay, 1 / 60);
  assert.equal(lead.x, target.x);
  assert.equal(lead.y, target.y);
});

test("the flagship takes one shallow turn, then coasts all the way to the tap", () => {
  const ships = atRest();
  const [lead] = ships;
  const target = { x: .88, y: lead.y };
  const start = lead.x;
  setCourse(ships, bay, target, "sail");
  let bend = 0, previousSpeed = 0;
  for (let i = 1; i <= 600 && lead.voyage; i++) {
    const x = lead.x;
    advanceFleet(ships, bay, 1 / 120);
    bend = Math.max(bend, Math.abs(lead.y - target.y));
    assert.ok(lead.x >= x && lead.x <= target.x);
    if (i === 72) assert.ok(lead.x > start + .75 * (target.x - start));
    if (i === 120) assert.ok((target.x - lead.x) * bay.width > 10);
    if (i > 60) assert.ok(speed(lead) <= previousSpeed);
    if (!lead.voyage) assert.ok(previousSpeed < .01);
    previousSpeed = speed(lead);
  }
  assert.ok(bend > .01 && bend < .1);
  assert.equal(lead.voyage, null);
  assert.equal(lead.x, target.x);
  assert.equal(lead.y, target.y);
  assert.equal(speed(lead), 0);
});

test("each ship carries its own speed and heading through a mid-crossing reversal", () => {
  const ships = atRest();
  const target = { x: .9, y: .8 };
  setCourse(ships, bay, target, "sail");
  advanceFleet(ships, bay, .25);
  const motion = () => ships.map(({ x, y, vx, vy, heading, yawRate }) => ({ x, y, vx, vy, heading, yawRate }));
  const before = motion();
  assert.equal(new Set(ships.map(speed)).size, 3);
  const course = ships[0].voyage;
  setCourse(ships, bay, target, "sail");
  assert.equal(ships[0].voyage, course);
  setCourse(ships, bay, { x: .12, y: .24 }, "sail");
  assert.deepEqual(motion(), before);
  advanceFleet(ships, bay, 1 / 120);
  ships.forEach((boat, i) => {
    assert.ok(boat.x > before[i].x && boat.y > before[i].y);
    assert.ok(Math.abs(speed(boat) / speed(before[i]) - 1) < .025);
    assert.ok(Math.abs(boat.heading - before[i].heading) < .06);
  });
  for (let i = 0; i < 60; i++) advanceFleet(ships, bay, 1 / 120);
  assert.ok(ships.every(boat => boat.vx < 0));
});

test("steering repeatedly keeps the same trajectory at different refresh rates", () => {
  function sail(hz) {
    const ships = atRest();
    for (const [x, y] of [[.87, .8], [.17, .21], [.65, .44], [.35, .7]]) {
      setCourse(ships, bay, { x, y }, "sail");
      for (let i = 0; i < hz / 5; i++) advanceFleet(ships, bay, 1 / hz);
    }
    return ships;
  }
  const slow = sail(30);
  sail(120).forEach((ship, i) => {
    for (const key of ["x", "y", "vx", "vy", "heading", "yawRate"]) assert.ok(Math.abs(ship[key] - slow[i][key]) < 1e-9);
  });
});

test("the flagship follows a drag and the escorts settle in open water", () => {
  for (const sea of [bay, mobile]) {
    const ships = atRest(sea);
    for (const x of [0, .75, .2, 1, .3, .8, .06]) {
      const goal = { x, y: .04 };
      setCourse(ships, sea, goal, "drag");
      advanceFleet(ships, sea, 1 / 60);
      assert.deepEqual({ x: ships[0].x, y: ships[0].y }, waterPoint(sea, x, goal.y));
      assert.ok(ships.every(boat => boat.x >= 0 && boat.x <= 1));
    }
    for (let i = 0; i < 120; i++) advanceFleet(ships, sea, 1 / 60);
    assert.ok(ships.every(boat => !boat.voyage));
    assert.ok(ships[0].x < ships[1].x && ships[1].x < ships[2].x);
    assert.ok(lengthAt(sea, .12) < lengthAt(sea, .85));
    setCourse(ships, sea, { x: .76, y: .58 }, "jump");
    assert.equal(ships[0].x, .76);
    assert.equal(ships[0].y, .58);
    assert.ok(ships.every(boat => !boat.voyage && !speed(boat)));
  }
});
