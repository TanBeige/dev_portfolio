import { step } from "./simulation.mjs";

// The renderer samples the last two completed physics ticks. Never project
// a velocity past a rock or a shield, and never write poses back to combat.
function makePose() {
  return { x: 0, z: 0, yaw: 0, stride: 0, gait: 0, tilt: 0, attack: 0, hit: 0, down: 0 };
}
const mix = (a, b, t) => a + (b - a) * t;
export function createMotion() {
  let source, tick, before, frame;

  function remember(sim) {
    if (sim !== source) {
      source = sim;
      before = { soldiers: sim.soldiers.map(makePose), groups: sim.groups.map(makePose) };
      frame = { soldiers: sim.soldiers.map(makePose), groups: sim.groups.map(makePose) };
    }
    tick = sim.tick;
    for (const u of sim.soldiers) {
      const p = before.soldiers[u.id];
      p.x = u.x;
      p.z = u.z;
      p.yaw = u.yaw;
      p.stride = u.stride;
      p.gait = u.gait;
      p.tilt = u.tilt;
      p.attack = u.attack;
      p.hit = u.hit;
      p.down = u.down;
    }
    for (const g of sim.groups) {
      before.groups[g.id].x = g.x;
      before.groups[g.id].z = g.z;
    }
  }

  function sample(sim, alpha, after = 0) {
    if (source !== sim || sim.tick !== tick + 1) return sim;
    frame.tick = tick + alpha + after / step;
    for (const u of sim.soldiers) {
      const a = before.soldiers[u.id],
        p = frame.soldiers[u.id];
      p.x = mix(a.x, u.x, alpha);
      p.z = mix(a.z, u.z, alpha);
      // Angles in the simulation are continuous, even across a full turn.
      p.yaw = mix(a.yaw, u.yaw, alpha);
      p.stride = mix(a.stride, u.stride, alpha);
      p.gait = mix(a.gait, u.gait, alpha);
      p.tilt = mix(a.tilt, u.tilt, alpha);
      p.attack = Math.max(0, mix(a.attack, u.attack, alpha) - after * 2.35);
      p.hit = Math.max(0, mix(a.hit, u.hit, alpha) - after * 4.5);
      p.down = u.hp > 0 ? 0 : Math.min(1, mix(a.down, u.down, alpha) + after * 1.95);
    }
    for (const g of sim.groups) {
      const a = before.groups[g.id],
        p = frame.groups[g.id];
      p.x = mix(a.x, g.x, alpha);
      p.z = mix(a.z, g.z, alpha);
    }
    return frame;
  }
  return { remember, sample };
}
