import { groups } from "./orders.mjs";

// Fixed targets for pointer, keyboard and screen-based agents. Each plan
// resolves to an ordinary recorded order at the instant it is issued.
export const plans = [
  {
    key: "j",
    name: "Sweep left",
    detail: "Units 1, 2, 7",
    order: { type: "flank", mask: groups.left, direction: -1 },
  },
  { key: "k", name: "Pincer", detail: "Pin + flank both sides", order: { type: "flank", mask: groups.all } },
  {
    key: "l",
    name: "Sweep right",
    detail: "Units 5, 6, 8",
    order: { type: "flank", mask: groups.right, direction: 1 },
  },
  { key: "b", name: "Reinforce", detail: "No call for help" },
  { key: "g", name: "All attack", detail: "All survivors", order: { type: "advance", mask: groups.all } },
];

// Estimate urgency from actual attackers. Favor mobile reserves and don't
// empty a held position or redirect troops already hitting the same enemy.
export function reinforcement(sim) {
  let best = -Infinity,
    choice = null;
  for (let i = 0; i < 8; i++) {
    const ally = sim.groups[i];
    if (!ally.count) continue;
    for (let j = 8; j < 16; j++) {
      const hits = sim.contacts[16 * i + j];
      const foe = sim.groups[j];
      if (!foe.count || !hits) continue;
      const pressure =
        (ally.broken ? 8 : 0) +
        Math.min(1, hits / ally.count) * 10 +
        (foe.count / (ally.count + foe.count)) * 5;
      for (let k = 0; k < 8; k++) {
        const unit = sim.groups[k];
        if (
          !unit.count ||
          k === i ||
          unit.action === "hold" ||
          unit.broken ||
          unit.target === j ||
          sim.contacts[16 * j + k]
        )
          continue;
        const travel = Math.hypot(foe.x - unit.x, foe.z - unit.z) / (unit.horse ? 6.9 : 4.3);
        const score = pressure - travel - (unit.engaged ? 9 : 0) - (unit.pin || unit.circling ? 4 : 0);
        if (score > best) {
          best = score;
          choice = { unit: k, ally: i, target: j };
        }
      }
    }
  }
  return choice;
}

export function resolvePlan(plan, sim) {
  if (!sim.started || sim.over) return null;
  if (plan.order) {
    if (sim.layout && plan.order.direction) {
      const mask = plan.order.direction < 0 ? sim.sectors.left : sim.sectors.right;
      const units = sim.groups.slice(0, 8).filter((g) => g.count && mask & (1 << g.index));
      if (!units.length) return null;
      return { order: { ...plan.order, mask }, detail: "Units " + units.map((g) => g.index + 1).join(", ") };
    }
    const { mask } = plan.order;
    if (!sim.groups.some((g) => g.side === 1 && g.count && mask & (1 << g.index))) return null;
    return { order: plan.order, detail: plan.detail };
  }
  const help = reinforcement(sim);
  if (!help) return null;
  return {
    order: { type: "advance", mask: 1 << help.unit, target: help.target },
    detail: "Unit " + (help.unit + 1) + " → " + (help.ally + 1),
  };
}
