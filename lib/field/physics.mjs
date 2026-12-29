import { cos, sin, atan2, length2D } from "./numeric.mjs";
import { confine, nearbyRock, travel } from "./ground.mjs";

// A planted line yields less ground to pressure. Riders have a longer
// footprint in the direction they face, so files can still ride abreast.
function inverseMass(u) {
  return u.group.horse ? 0.35 : u.group.braced ? 0.42 : 1;
}

function radius(u, nx, nz) {
  if (!u.group.horse) return 0.39;
  const along = nx * u.forwardX + nz * u.forwardZ;
  return 0.51 + 0.49 * along * along;
}

// Queue contact and recoil together. All attacks use the positions at the
// start of the tick, including a charge into a simultaneously bracing line.
export function impact(a, b, heading, charging, guarded) {
  const stop = guarded && b.arm === "pike" && b.group.braced;
  const force = charging ? (stop ? 2.1 : 4.6) : a.arm === "pike" ? 0.48 : 0.78;
  const x = sin(heading) * force,
    z = -cos(heading) * force;
  const recoil = charging && stop ? 2.1 : 0.34;
  a.impulseX -= x * recoil;
  a.impulseZ -= z * recoil;
  b.impulseX += x;
  b.impulseZ += z;
}

// Steering is acceleration-limited, especially on horseback. Preserve a
// little momentum on turns, but let an interrupted order brake immediately.
export function steerVelocity(u, dx, dz, fighting) {
  const horse = u.group.horse;
  const response = fighting ? (horse ? 0.29 : 0.41) : 0.53;
  const x = (dx - u.vx) * response,
    z = (dz - u.vz) * response;
  const max = fighting ? (horse ? 1.16 : 1.32) : 5.8;
  const factor = Math.min(1, max / (Math.sqrt(x * x + z * z) || 1));
  u.vx += x * factor;
  u.vz += z * factor;
}

function resolve(a, b, first) {
  const dx = b.x - a.x,
    dz = b.z - a.z;
  const d2 = dx * dx + dz * dz;
  if (d2 > (a.group.horse || b.group.horse ? 4 : 0.61)) return;
  const d = Math.sqrt(d2);
  const nx = d ? dx / d : 1,
    nz = d ? dz / d : 0;
  const overlap = radius(a, nx, nz) + radius(b, nx, nz) - d;
  if (overlap <= 0) return;
  const wa = a.mobility / (a.mobility + b.mobility),
    wb = 1 - wa;
  const correction = Math.min(0.28, overlap * 0.9);
  a.x -= nx * correction * wa;
  a.z -= nz * correction * wa;
  b.x += nx * correction * wb;
  b.z += nz * correction * wb;
  if (!first) return;
  // Cancel closing speed along the contact normal, keeping tangential
  // velocity. There is no spring or bounce in a dense crowd.
  const closing = ((a.vx - b.vx) * nx + (a.vz - b.vz) * nz) * 0.74;
  if (closing <= 0) return;
  a.vx -= nx * closing * wa;
  a.vz -= nz * closing * wa;
  b.vx += nx * closing * wb;
  b.vz += nz * closing * wb;
}

// Build candidate pairs once, then relax contacts in alternating directions.
// Reuse the targeting grid and a scratch list, never scan the whole army per
// soldier. The 3 m cells cover the longest mounted contact plus a margin.
export function integrate(sim, step, gridCell, neighbors) {
  const { soldiers, cells, next, pairs } = sim;
  cells.fill(-1);
  pairs.length = 0;
  for (const u of soldiers) {
    if (u.hp <= 0) continue;
    u.mobility = inverseMass(u);
    u.forwardX = sin(u.yaw);
    u.forwardZ = -cos(u.yaw);
    if (u.impulseX || u.impulseZ) {
      if (sim.hits[u.id]) u.knockYaw = atan2(-u.impulseX, u.impulseZ);
      const kick = Math.min(u.mobility, 3.6 / length2D(u.impulseX, u.impulseZ));
      u.vx += u.impulseX * kick;
      u.vz += u.impulseZ * kick;
      u.impulseX = u.impulseZ = 0;
    }
    u.lastX = u.x;
    u.lastZ = u.z;
    travel(u, step, nearbyRock(u.x, u.z));
    const cell = gridCell(u.x, u.z);
    for (const offset of neighbors) {
      for (let j = cells[cell + offset]; j >= 0; j = next[j]) {
        const v = soldiers[j];
        const dx = u.x - v.x,
          dz = u.z - v.z;
        if (dx * dx + dz * dz < (u.group.horse || v.group.horse ? 5 : 1.14)) pairs.push(u, v);
      }
    }
    next[u.id] = cells[cell];
    cells[cell] = u.id;
  }
  for (let i = 0; i < pairs.length; i += 2) resolve(pairs[i], pairs[i + 1], true);
  for (let i = pairs.length - 2; i >= 0; i -= 2) resolve(pairs[i], pairs[i + 1], false);
  for (let i = 0; i < pairs.length; i += 2) resolve(pairs[i], pairs[i + 1], false);
  for (const g of sim.groups) {
    if (!g.count) continue;
    let x = 0,
      z = 0;
    for (const u of g.troops) {
      if (u.hp <= 0) continue;
      confine(u, nearbyRock(u.x, u.z));
      const dx = u.x - u.lastX,
        dz = u.z - u.lastZ;
      const travelDistance = Math.sqrt(dx * dx + dz * dz);
      // Measure footfalls and charge distance on the ground. A rider
      // pushing against an obstruction can't build up a charge in place.
      if (g.horse && sim.started && sim.tick >= sim.ready) {
        const forward = dx * u.forwardX + dz * u.forwardZ;
        if (forward > 3 * step && sim.time - u.lastStrike > 0.6) u.runUp = Math.min(5, u.runUp + forward);
        else u.runUp = Math.max(0, u.runUp - step * 4);
      }
      u.stride += travelDistance * (g.horse ? 2.2 : 3.8);
      const gait = Math.min(1, travelDistance / (step * (g.horse ? 5 : 3.2)));
      u.gait += (gait - u.gait) * 0.41;
      x += u.x;
      z += u.z;
    }
    g.x = x / g.count;
    g.z = z / g.count;
  }
}
