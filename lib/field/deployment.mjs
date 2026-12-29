// Slots are front 0–7 or reserve 8–15. A slot per regiment makes duplicate
// positions impossible. Bits 0–5 equip infantry, units 7 and 8 stay mounted.
export const layouts = [
  { name: "Pike center", slots: [1, 2, 3, 4, 5, 6, 8, 15], pikes: 30 },
  { name: "Ridge guard", slots: [1, 2, 3, 4, 13, 14, 0, 7], pikes: 7 },
  { name: "Cavalry right", slots: [0, 1, 2, 3, 4, 5, 6, 7], pikes: 12 },
];
export function validLayout(layout) {
  return (
    Number.isInteger(layout.pikes) &&
    layout.pikes >= 0 &&
    layout.pikes < 64 &&
    Array.isArray(layout.slots) &&
    layout.slots.length === 8 &&
    new Set(layout.slots).size === 8 &&
    layout.slots.every((n) => Number.isInteger(n) && n >= 0 && n < 16)
  );
}
export function slotName(slot) {
  return (slot < 8 ? "A" : "B") + ((slot % 8) + 1);
}
export function slotPoint(slot) {
  return { x: ((slot % 8) - 3.5) * 8.5, z: slot < 8 ? 8.5 : 18.5 };
}
export function place(layout, unit, slot) {
  const slots = layout.slots.slice();
  const other = slots.indexOf(slot);
  if (other !== -1) slots[other] = slots[unit];
  slots[unit] = slot;
  return { slots, pikes: layout.pikes };
}
export function layoutFrom(sim) {
  if (sim.layout) return sim.layout;
  const foot = sim.groups.slice(0, 6);
  return {
    slots:
      sim.blue === "legion"
        ? [1, 10, 3, 12, 5, 14, 0, 7]
        : sim.blue === "hannibal"
          ? [9, 2, 3, 4, 5, 14, 0, 7]
          : [1, 2, 3, 4, 5, 6, 0, 7],
    pikes: foot.reduce((mask, g) => (g.troops[0].arm === "pike" ? mask | (1 << g.index) : mask), 0),
  };
}
export function sectors(slots) {
  // Keep the outside infantry and cavalry on their deployed wing. This also
  // supports packing one side of the field without assigning empty orders.
  const sorted = slots
    .slice(0, 6)
    .map((slot, i) => ({ i, x: slot % 8 }))
    .sort((a, b) => a.x - b.x);
  let left = 0,
    right = 0,
    center = 0;
  for (const [n, { i }] of sorted.entries()) {
    if (n < 2) left |= 1 << i;
    else if (n >= 4) right |= 1 << i;
    else center |= 1 << i;
  }
  for (const i of [6, 7]) {
    if (slots[i] % 8 < 4) left |= 1 << i;
    else right |= 1 << i;
  }
  return { left, center, right };
}
