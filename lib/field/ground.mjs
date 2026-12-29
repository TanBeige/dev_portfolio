import { length2D } from "./numeric.mjs";
// World coordinates are shared by rendering, picking, combat and replays.
// Opposite slopes give each army one favorable approach and one exposed climb.
export const ridges = [
  { x: -17, z: 5, height: 3.65, radius: 13 },
  { x: 17, z: -5, height: 3.65, radius: 13 },
];
export const rocks = [
  { x: -29, z: 0, r: 2.55 },
  { x: -8.5, z: -0.8, r: 1.85 },
  { x: 8.5, z: 0.8, r: 1.85 },
  { x: 29, z: 0, r: 2.55 },
  { x: -21, z: -26.5, r: 2.3 },
  { x: 21, z: 26.5, r: 2.3 },
];

export function elevation(x, z) {
  const hill = ridges[x < 0 ? 0 : 1];
  const dx = x - hill.x,
    dz = z - hill.z;
  const rise = 1 - (dx * dx + dz * dz) / (hill.radius * hill.radius);
  return rise > 0 ? hill.height * rise * rise : 0;
}

// A packed grid keeps collision and line-of-sight tests local. Rock influence
// extends four meters beyond the footprint, further than the longest pike.
const cells = new Array(96 * 80);
for (const stone of rocks) {
  const span = Math.ceil(stone.r + 4);
  for (let x = Math.floor(stone.x) - span; x <= stone.x + span; x++)
    for (let z = Math.floor(stone.z) - span; z <= stone.z + span; z++) cells[(z + 40) * 96 + x + 48] = stone;
}
export function nearbyRock(x, z) {
  return cells[(Math.floor(z) + 40) * 96 + Math.floor(x) + 48];
}
export function blocked(x, z) {
  const rock = nearbyRock(x, z);
  return Boolean(rock && (x - rock.x) ** 2 + (z - rock.z) ** 2 < (rock.r + 0.32) ** 2);
}
export function cutsRock(rock, x, z, dx, dz) {
  const rx = rock.x - x,
    rz = rock.z - z;
  const along = (rx * dx + rz * dz) / (dx * dx + dz * dz || 1);
  return along > 0 && along < 1 && (rx - dx * along) ** 2 + (rz - dz * along) ** 2 < rock.r * rock.r;
}

export function slopeSpeed(rise) {
  return Math.min(1.22, Math.max(0.57, 1 - rise * (rise > 0 ? 1.1 : 0.62)));
}
export function heightPower(advantage) {
  return Math.max(0.72, Math.min(1.32, 1 + advantage * 0.46));
}

// Slide along the nearest free tangent instead of stopping at a cliff face.
// The final constraint also covers close-range shoves and a change of orders.
export function travel(u, dt, rock) {
  const speed = length2D(u.vx, u.vz);
  const ground = elevation(u.x, u.z);
  if (speed > 0.01) {
    if (rock) {
      const x = u.x - rock.x,
        z = u.z - rock.z;
      const d = length2D(x, z) || 0.001;
      const margin = rock.r + (u.group.horse ? 0.67 : 0.38);
      const toward = -(u.vx * x + u.vz * z) / d;
      const cross = (u.vz * x - u.vx * z) / d;
      if (toward > 0 && d < margin + 1.8 && Math.abs(cross) * d < margin * speed) {
        const sign = Math.sign(cross) || (u.id % 2 ? 1 : -1);
        const lateral = sign * speed * Math.min(1, (margin + 0.24) / d);
        const inward = Math.sqrt(Math.max(0, speed * speed - lateral * lateral));
        u.vx = (-z * lateral - x * inward) / d;
        u.vz = (x * lateral - z * inward) / d;
        if (u.group.horse) u.runUp = 0;
      }
    }
    const rise = elevation(u.x + u.vx / speed, u.z + u.vz / speed) - ground;
    const scale = slopeSpeed(rise);
    u.x += dt * u.vx * scale;
    u.z += dt * u.vz * scale;
  }
  confine(u, rock);
}

export function confine(u, rock) {
  if (rock) {
    const dx = u.x - rock.x,
      dz = u.z - rock.z,
      margin = rock.r + (u.group.horse ? 0.67 : 0.38);
    if (dx * dx + dz * dz < margin * margin) {
      const amt = margin / (length2D(dx, dz) || 1);
      u.x = rock.x + (dx || (!dz ? 1 : 0)) * amt;
      u.z = rock.z + dz * amt;
    }
  }
  u.x = Math.max(-37.5, Math.min(37.5, u.x));
  u.z = Math.max(-30, Math.min(30, u.z));
}
