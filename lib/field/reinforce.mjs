import { length2D } from "./numeric.mjs";
// Attacked from two directions at once. Use actual weapon contacts,
// not the selected command or mere proximity of opposing regiments.
function surrounded(sim, defender) {
  const first = defender.side === 1 ? 8 : 0;
  const row = 16 * defender.id;
  for (let i = first; i < first + 8; i++) {
    if (!sim.contacts[row + i] || !sim.groups[i].count) continue;
    const ax = sim.groups[i].x - defender.x,
      az = sim.groups[i].z - defender.z;
    for (let j = i + 1; j < first + 8; j++) {
      if (!sim.contacts[row + j] || !sim.groups[j].count) continue;
      const bx = sim.groups[j].x - defender.x,
        bz = sim.groups[j].z - defender.z;
      if (ax * bx + az * bz < -0.25 * length2D(ax, az) * length2D(bx, bz)) return true;
    }
  }
  return false;
}

// Keep the decisions at regiment scale. Contacts are accumulated in the
// existing soldier collision pass, with no second scan for nearby soldiers.
export function release(g) {
  g.assist = -1;
  g.ally = -1;
}

export function coordinate(sim) {
  if (!sim.inContact) return;
  const { groups, time } = sim;
  for (const g of groups) {
    if (!g.count) continue;
    g.surrounded = surrounded(sim, g);
    if (g.engaged) g.lastContact = time;
    if (g.target >= 0 && !groups[g.target].count) g.target = -1;
    if (g.assist >= 0 && (!groups[g.assist].count || !groups[g.ally].count)) release(g);
    // A flank's center only needs to pin a live opponent. A player's
    // explicit Hold stays anchored even when the fight moves elsewhere.
    if (g.fixed && time - g.lastContact > 1.1) {
      g.fixed = g.pin = false;
      g.action = g.stage = "support";
    }
    if (g.action === "guard" && time >= g.availableAt) g.action = g.stage = "support";
  }
  if (sim.tick % 6) return;
  sim.cover.fill(0);
  for (const g of groups) {
    if (!g.count) continue;
    // Protect explicit orders, active engagements and the maneuver itself.
    if (
      g.target >= 0 ||
      g.pin ||
      g.circling ||
      time < g.rallyUntil ||
      (g.action !== "support" && g.action !== "auto" && g.action !== "advance" && g.stage !== "attack")
    )
      continue;
    if (time - g.lastContact < 0.65 || time - g.issued < 0.65 || time < 3.4) {
      release(g);
      continue;
    }
    let best = Infinity,
      ally = -1,
      target = -1;
    const own = g.side > 0 ? 0 : 8;
    for (let i = own; i < own + 8; i++) {
      const friend = groups[i];
      if (!friend.count || g === friend) continue;
      for (let j = 8 - own; j < 16 - own; j++) {
        const attackers = sim.contacts[i * 16 + j];
        if (!attackers || !groups[j].count) continue;
        const foe = groups[j];
        // Prefer a nearby fight that is going badly. Count incoming help
        // so the whole line doesn't collapse onto one opponent.
        const pressure = Math.min(1, attackers / friend.count);
        const outnumbered = foe.count / (foe.count + friend.count);
        const cost =
          length2D(foe.x - g.x, foe.z - g.z) +
          sim.cover[j] * 8 -
          pressure * 9 -
          outnumbered * 5 -
          (g.assist === j ? 6 : 0);
        if (cost < best) {
          best = cost;
          ally = i;
          target = j;
        }
      }
    }
    g.assist = target;
    g.ally = ally;
    if (target !== -1) sim.cover[target]++;
  }
}
