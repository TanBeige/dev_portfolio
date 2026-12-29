import { rocks } from "./ground.mjs";

// Field coordinates are shared by the simulation, map previews and replay.
// Direction is a world-space X sign. Depth is measured towards our own end.
const bound = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const halfWidth = 34;
const halfDepth = 27;

function edgeUnit(sim, group, direction) {
  let edge = null;
  const first = group.side === 1 ? 8 : 0;
  for (let i = first; i < first + 8; i++) {
    const other = sim.groups[i];
    if (!other.count) continue;
    // Use the body of the army, ignoring riders already behind our lines.
    if (
      !edge ||
      (edge.horse && !other.horse) ||
      (edge.horse === other.horse && direction * (other.x - edge.x) > 0)
    )
      edge = other;
  }
  return edge;
}

// Screen the lateral leg against the nearest part of the enemy line along
// this route. A recessed outside cohort must not pull us through the middle.
function frontDepth(sim, g, dir, edge) {
  let front = g.side * edge.z;
  for (const other of sim.groups) {
    if (other.side === g.side || !other.count || other.horse || (other.x - g.x) * dir < -3) continue;
    front = Math.max(front, g.side * other.z);
  }
  return front;
}

// Clear the outermost file, but turn onto a committed regiment.
// A detached guard or a cohort in reserve is a poor place to spend a charge.
function shoulder(sim, g, dir, edge) {
  if (!sim.inContact || edge.horse) return edge;
  let target = edge,
    best = -Infinity;
  for (const foe of sim.groups) {
    if (foe.side === g.side || !foe.count || foe.horse) continue;
    const active = sim.time - foe.lastContact < 0.5;
    const score = foe.x * dir * 0.84 + foe.z * g.side + (active ? 5 : 0) + Math.min(foe.count * 0.2, 4);
    if (score > best) {
      target = foe;
      best = score;
    }
  }
  return target;
}

// Pick a clear path for the width of the mounted column before the turn.
// If both paths are open, pass on the rider's right to avoid a head-on jam.
function laneFor(g, edge, dir, margin) {
  const desired = edge.x + dir * margin;
  if (g.horse) {
    for (const stone of rocks) {
      if (Math.abs(stone.z) > 2 || Math.abs(stone.x - desired) > stone.r + 2.25) continue;
      const inside = stone.x - dir * (stone.r + 2.25);
      const open = (inside - edge.x) * dir > 4.3;
      if (open && (g.side !== dir || (g.x - inside) * dir < 1)) return inside;
      return bound(stone.x + dir * (stone.r + 2.25), -halfWidth, halfWidth);
    }
  }
  return bound(desired, -halfWidth, halfWidth);
}

export function startFlank(sim, g, direction, spacing = 0) {
  const side = g.side;
  const edge = edgeUnit(sim, g, direction);
  if (!edge) return;
  const margin = (g.horse ? 7.7 : 6.2) + spacing;
  const depth = side * g.z;
  const target = shoulder(sim, g, direction, edge);
  const back = side * target.z;
  g.flank = {
    direction,
    margin,
    edge: target.id,
    lane: laneFor(g, edge, direction, margin),
    approach: Math.min(depth, frontDepth(sim, g, direction, edge) + 5.2),
    rear: Math.max(-halfDepth, Math.min(depth, back - (g.horse ? 5.5 : 4.2))),
    cut: target.x - direction * (g.horse ? 6 : 2),
    since: sim.time,
  };
  // A squadron already in the enemy rear can turn in immediately.
  g.stage = depth <= back - 2.3 && (g.x - edge.x) * direction >= -4 ? "wheel" : "wide";
  g.goalX = g.flank.lane;
  g.goalZ = g.flank.approach * side;
}

// Advance through one-way gates. A moving enemy can shift the next gate,
// but cannot drag a unit back through one it has already passed.
export function steerFlank(sim, g) {
  const f = g.flank;
  if (!f || g.stage === "attack") return false;
  const side = g.side,
    dir = f.direction;
  const edge = edgeUnit(sim, g, dir);
  if (!edge) return false;
  const target = shoulder(sim, g, dir, edge);
  const offset = side * target.z;
  if (g.stage !== "wheel") {
    f.edge = target.id;
    f.cut = bound(target.x - dir * (g.horse ? 6 : 2), -halfWidth, halfWidth);
    f.rear = bound(Math.min(g.z * side, offset - (g.horse ? 5.5 : 4.2)), -halfDepth, halfDepth);
  }
  if (g.stage === "wide") {
    const wanted = laneFor(g, edge, dir, f.margin);
    f.lane += bound(wanted - f.lane, -0.055, 0.055);
    f.approach = Math.min(f.approach, g.z * side, Math.max(-halfDepth, frontDepth(sim, g, dir, edge) + 5.2));
    if ((f.lane - g.x) * dir <= 1.15) {
      g.stage = "pass";
      f.since = sim.time;
      // Never turn back towards the center while passing the outer files.
      if (!g.horse) f.lane = dir * Math.max(dir * g.x, dir * f.lane);
    }
  }
  if (g.stage === "pass") {
    if (g.z * side <= f.rear + 0.95 || (sim.time - f.since > 7 && g.z * side < offset)) {
      g.stage = "wheel";
      f.since = sim.time;
      f.rear = g.z * side;
    }
  }
  if (g.stage === "wheel") {
    if ((g.x - f.cut) * dir < 1.25 || sim.time - f.since > 3.1) {
      f.since = sim.time;
      g.stage = "attack";
      return false;
    }
    g.goalX = f.cut;
    g.goalZ = f.rear * side;
  } else {
    g.goalX = f.lane;
    g.goalZ = side * (g.stage === "wide" ? f.approach : f.rear);
  }
  return true;
}

// Preserve a line's spacing on a group move. Compact widely separated wings
// around the requested point instead of stacking their ranks at the map edge.
export function destinations(selected, cmd, started) {
  if (cmd.translate) {
    for (const g of selected) {
      // A bot can issue several steps before the first physics tick.
      const chain = g.action === "move" && g.shifting;
      g.destX = bound((chain ? g.destX : g.x) + cmd.x, -halfWidth, halfWidth);
      g.destZ = bound((chain ? g.destZ : g.z) + cmd.z, started ? -halfDepth : 4.5, halfDepth);
    }
    return;
  }
  if (selected.length === 1) {
    selected[0].destX = bound(cmd.x, -34, 34);
    selected[0].destZ = bound(cmd.z, started ? -27 : 4.5, 27);
    return;
  }
  const units = selected.slice().sort((a, b) => a.x - b.x);
  const span = Math.min(units.at(-1).x - units[0].x, (units.length - 1) * 8.3);
  const width = Math.max(span, (units.length - 1) * 6.8);
  const x = bound(cmd.x, -halfWidth + width / 2, halfWidth - width / 2);
  const avg = units.reduce((sum, g) => sum + g.z, 0) / units.length;
  for (const [i, g] of units.entries()) {
    g.destX = x + width * (i / (units.length - 1) - 0.5);
    g.destZ = bound(cmd.z + bound(g.z - avg, -3, 3), started ? -halfDepth : 4.5, halfDepth);
  }
}
