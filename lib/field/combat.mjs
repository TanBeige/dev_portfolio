import { cos, sin, length2D } from "./numeric.mjs";
import { impact } from "./physics.mjs";
import { elevation, heightPower } from "./ground.mjs";

// Resolve the direction of contact against the formation. A soldier turning
// to hit back does not instantly turn the whole shield wall with him.
export function aspect(attacker, defender, heading) {
  const dx = attacker.x - defender.x,
    dz = attacker.z - defender.z;
  const separation = length2D(dx, dz);
  const local = -cos(heading - defender.yaw);
  const facing =
    separation < 1.5
      ? local
      : (0.75 * (dx * sin(defender.yaw) - dz * cos(defender.yaw))) / separation + 0.25 * local;
  return facing > 0.54 ? "front" : facing < -0.47 ? "rear" : "side";
}

// The same matchup applies to both armies, regardless of which command
// brought them into contact. A charge only counts on the first impact.
export function power(arm, opponent, gap, angle, charging, braced, broken) {
  const front = angle === "front" && !broken;
  let damage;
  if (arm === "pike") {
    damage = gap < 1.85 ? 11 : opponent === "horse" ? 48 : 17;
  } else if (arm === "sword") {
    damage = opponent === "pike" ? 31 : opponent === "horse" ? 18 : 23;
  } else {
    if (opponent === "pike" && front) return braced ? 9 : 17;
    damage = charging ? 58 : 26;
  }
  if (front && opponent === "sword") damage *= braced ? 0.54 : 0.79;
  if (front && opponent === "pike" && braced) damage *= 0.68;
  if (angle === "side") damage *= 1.6;
  if (angle === "rear") damage *= 2.15;
  return damage;
}

export function strike(sim, u, b, gap, heading) {
  const attacker = u.group,
    defender = b.group;
  const angle = aspect(attacker, defender, heading);
  const charge = u.arm === "horse" && u.runUp >= 3.2;
  impact(u, b, heading, charge, angle === "front" && !defender.broken);
  const hit = power(u.arm, b.arm, gap, angle, charge, defender.braced, defender.broken);
  const encircled = defender.surrounded && angle !== "front";
  const exposed = encircled ? 1.75 : 1;
  // A long pike cannot be swung over the rear ranks at full reach.
  const alignment = cos(heading - attacker.yaw);
  const leverage = u.arm === "pike" && alignment < 0.3 ? 0.44 : 1;
  const incline = heightPower(elevation(u.x, u.z) - elevation(b.x, b.z));
  sim.hits[b.id] += hit * exposed * leverage * incline * (attacker.broken ? 0.7 : 1);
  if (u.arm === "horse") {
    u.runUp = 0;
    u.lastStrike = sim.time;
  }
  if (angle !== "front" && (defender.surrounded || angle === "rear" || charge)) {
    defender.shock += (angle === "rear" ? 1.7 : 1) * (charge ? 2.5 : 1);
    defender.struckBy = attacker.id;
    defender.angle = angle;
  }
  u.attack = 1;
  u.delay = 0.96 + ((u.id * 17) % 13) * 0.023;
}

// Resolve disruption after both armies attack. Several side hits in quick
// succession (or a strong rear charge) open the guard to allied infantry.
export function resolveGuard(sim, g, dt) {
  if (g.broken && sim.time >= g.brokenUntil) g.broken = false;
  if (g.broken || sim.time < g.brokenUntil + 1) {
    g.shock = 0;
    return;
  }
  if (g.shock >= Math.max(2, Math.min(4, g.count * 0.15))) {
    g.broken = true;
    g.brokenUntil = sim.time + 2;
    g.shock = 0;
    if (sim.time >= sim.eventUntil) {
      sim.event = { attacker: g.struckBy, defender: g.id, angle: g.angle };
      sim.eventUntil = sim.time + 1.8;
    }
  } else g.shock = Math.max(0, g.shock - dt * 2.8);
}
