import { cos, sin, atan2, length2D } from "./numeric.mjs";
import { strike, resolveGuard } from "./combat.mjs";
import { integrate, steerVelocity } from "./physics.mjs";
import { nearbyRock, cutsRock } from "./ground.mjs";
import { coordinate, release } from "./reinforce.mjs";
import { groups } from "./orders.mjs";
import { destinations, startFlank, steerFlank } from "./maneuvers.mjs";
import { sectors, slotPoint, validLayout } from "./deployment.mjs";

export const step = 1 / 24;
export const strength = 256;
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const defaultWing = (index) => (index < 3 || index === 6 ? -1 : 1);
const gridWidth = 38;
const gridSize = 3;
const gridCell = (x, z) => Math.floor(x / gridSize + 19) + gridWidth * Math.floor(z / gridSize + 19);
const cellOffsets = [];
const neighbors = [];
for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) neighbors.push(x + y * gridWidth);
for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) cellOffsets.push(x + y * gridWidth);

// Coordinates in the commander's view. Negative Z points towards the opponent.
// Each doctrine specifies the ranks, files, equipment and initial placement.
function arrange(group, formation, layout = null) {
  const i = group.index,
    side = group.side,
    sign = group.wing;
  const mounted = group.horse;
  const outside = i === 0 || i === 5;
  let x, z, files, arm, spread;
  if (layout) {
    ({ x, z } = slotPoint(layout.slots[i]));
    files = mounted ? 4 : 8;
    spread = mounted ? 1.42 : 1;
    arm = mounted ? "horse" : layout.pikes & (1 << i) ? "pike" : "sword";
  } else if (mounted) {
    files = 4;
    x = sign * (formation === "hannibal" ? 24.5 : 28.8);
    z = formation === "phalanx" ? 13 : formation === "hannibal" ? 8.5 : 11;
    spread = 1.42;
    arm = "horse";
  } else if (formation === "phalanx") {
    files = 8;
    x = (i - 2.5) * 7.9;
    z = 11.5;
    spread = 0.96;
    arm = "pike";
  } else if (formation === "legion") {
    files = 10;
    x = (i - 2.5) * 7.7;
    z = i % 2 ? 15.25 : 8;
    spread = 1.09;
    arm = "sword";
  } else if (formation === "hannibal") {
    files = outside ? 5 : 10;
    x = outside ? sign * 25.4 : (i - 2.5) * 10.5;
    z = outside ? 15 : i === 1 || i === 4 ? 10.5 : 6.7;
    spread = 1;
    arm = outside ? "pike" : "sword";
  } else {
    files = 5;
    x = (i - 2.5) * 8.5;
    z = 13.3 + (outside ? -2 : 0);
    spread = 1.07;
    arm = "sword";
  }
  group.baseX = x * side;
  group.baseZ = z * side;
  group.action = "auto";
  group.target = -1;
  group.flank = null;
  group.stage = "auto";
  group.circling = false;
  group.yielding = false;
  group.pin = false;
  group.fixed = false;
  group.deploying = false;
  group.formedCount = group.count;
  group.lastContact = 0;
  group.issued = 0;
  release(group);
  group.direction = 0;
  group.meanX = group.meanZ = 0;
  group.files = files;
  group.spacing = spread;
  group.rallyUntil = 0;
  const rows = Math.ceil(group.troops.length / files);
  for (let j = 0; j < group.troops.length; j++) {
    const u = group.troops[j];
    u.arm = arm;
    u.rank = Math.floor(j / files);
    u.file = j % files;
    u.ox = (u.file - (files - 1) * 0.5) * spread;
    u.oz = (u.rank - (rows - 1) * 0.5) * (mounted ? 2.35 : arm === "pike" ? 0.97 : 1.12);
  }
}

export function makeBattle(blue = "line", red = "legion") {
  const sim = {
    blue,
    red,
    time: 0,
    tick: 0,
    ready: 0,
    started: false,
    over: false,
    winner: 0,
    inContact: false,
    event: null,
    eventUntil: 0,
    soldiers: [],
    pairs: [],
    groups: [],
    counts: [strength, strength],
    layout: null,
    sectors: groups,
    contacts: new Uint8Array(16 * 16),
    cover: new Uint8Array(16),
    cells: new Int16Array(gridWidth * gridWidth),
    next: new Int16Array(strength * 2),
    hits: new Float32Array(strength * 2),
  };
  for (const side of [1, -1]) {
    for (let i = 0; i < 8; i++) {
      const g = {
        side,
        index: i,
        id: sim.groups.length,
        wing: defaultWing(i),
        horse: i >= 6,
        troops: [],
        count: i >= 6 ? 8 : 40,
        x: 0,
        z: 0,
        yaw: side === 1 ? 0 : Math.PI,
        destX: 0,
        destZ: 0,
        focusX: 0,
        focusZ: 0,
        nearest: Infinity,
        engaged: false,
        shock: 0,
        brokenUntil: -1,
        broken: false,
        braced: false,
      };
      sim.groups.push(g);
      for (let j = 0; j < g.count; j++) {
        const id = sim.soldiers.length;
        const u = {
          id,
          group: g,
          side,
          hp: g.horse ? 630 : 350,
          x: 0,
          z: 0,
          yaw: g.yaw,
          vx: 0,
          vz: 0,
          knockYaw: 0,
          impulseX: 0,
          impulseZ: 0,
          stride: id * 2.4,
          gait: 0,
          attack: 0,
          runUp: 0,
          lastStrike: -1,
          tilt: 0,
          hit: 0,
          down: 0,
          delay: ((id * 13) % 23) / 23,
        };
        g.troops.push(u);
        sim.soldiers.push(u);
      }
      arrange(g, side === 1 ? blue : red);
      g.x = g.baseX;
      g.z = g.baseZ;
      for (const u of g.troops) {
        u.x = g.x + side * u.ox;
        u.z = g.z + side * u.oz;
      }
    }
  }
  return sim;
}

export function order(sim, cmd) {
  if (sim.over) return;
  if (cmd.type === "deploy") {
    if (sim.started || !validLayout(cmd)) return;
    sim.layout = { slots: cmd.slots.slice(), pikes: cmd.pikes };
    sim.sectors = { ...groups, ...sectors(cmd.slots) };
    sim.blue = "custom";
    sim.ready = 0;
    const files = cmd.slots.slice(0, 6).map((slot) => slot % 8);
    for (let i = 0; i < 8; i++) {
      const g = sim.groups[i];
      g.wing =
        sim.sectors.left & (1 << i) ? -1 : sim.sectors.right & (1 << i) ? 1 : cmd.slots[i] % 8 < 4 ? -1 : 1;
      g.outside = g.horse || files[i] === Math.min(...files) || files[i] === Math.max(...files);
      arrange(g, sim.blue, sim.layout);
      g.x = g.baseX;
      g.z = g.baseZ;
      g.yaw = 0;
      for (const u of g.troops) {
        u.x = g.x + u.ox;
        u.z = g.z + u.oz;
        u.vx = u.vz = u.gait = u.yaw = 0;
      }
    }
    return;
  }
  if (cmd.type === "start") {
    if (!sim.started) {
      for (const g of sim.groups) {
        if (g.action === "move") {
          g.baseX = g.destX;
          g.baseZ = g.destZ;
          // Complete the deployment before automatic orders take over.
          g.deploying = true;
        }
      }
    }
    sim.started = true;
    return;
  }
  const mask = cmd.mask ?? groups.all;
  if (cmd.type === "form") {
    sim.blue = cmd.formation;
    sim.layout = null;
    sim.sectors = groups;
    if (!sim.started) sim.ready = sim.tick + 40;
  }
  const selected = sim.groups.slice(0, 8).filter((g) => mask & (1 << g.index) && g.count);
  if (!selected.length) return;
  const middle = selected.reduce((sum, g) => sum + g.x, 0) / selected.length;
  const depth = selected.reduce((sum, g) => sum + g.z, 0) / selected.length;
  if (cmd.type === "move") destinations(selected, cmd, sim.started);
  const lanes = [0, 0];
  for (const g of selected) {
    if (cmd.type === "form") {
      g.wing = defaultWing(g.index);
      arrange(g, sim.blue);
      // Reform around the current line of battle. Units march back into
      // position and can still take damage while the ranks are moving.
      if (sim.started && sim.tick >= sim.ready) {
        g.baseX = clamp(g.baseX + middle, -34, 34);
        g.baseZ = clamp(g.baseZ + depth - 10, -24, 25);
        g.rallyUntil = sim.time + 2.8;
      }
      g.issued = g.rallyUntil || sim.time;
      continue;
    }
    const pin =
      mask === groups.all &&
      (cmd.direction
        ? g.wing !== cmd.direction || Boolean(sim.sectors.center & (1 << g.index))
        : sim.layout
          ? !g.outside
          : g.index >= 1 && g.index <= 4);
    if (cmd.type === "flank" && g.action === "flank" && g.direction === (cmd.direction || 0) && g.pin === pin)
      continue;
    release(g);
    g.rallyUntil = 0;
    g.deploying = false;
    g.circling = false;
    g.yielding = false;
    g.action = cmd.type;
    g.shifting = Boolean(cmd.translate);
    g.issued = sim.time;
    g.target = cmd.target ?? -1;
    g.flank = null;
    g.direction = cmd.direction || 0;
    g.stage = cmd.type;
    g.pin = false;
    g.fixed = false;
    g.goalX = g.x;
    g.goalZ = g.z;
    if (cmd.type === "flank") {
      // A general envelopment needs a center to fix the opposition in place.
      // A manual subset always maneuvers in full.
      g.pin = pin;
      if (g.pin) g.stage = "pin";
      else {
        const dir = cmd.direction || g.wing;
        startFlank(sim, g, dir, lanes[dir > 0 ? 1 : 0]++ * 1.1);
      }
    } else if (cmd.type === "hold") {
      g.destX = !sim.started && sim.tick < sim.ready ? g.baseX : g.x;
      g.destZ = !sim.started && sim.tick < sim.ready ? g.baseZ : g.z;
      g.facing = g.yaw;
    } else if (cmd.type === "withdraw") {
      // Rally locally, close gaps in the files, then brace. A second order
      // replaces this one immediately, including while the game is paused.
      g.destX = clamp(g.x, -34, 34);
      g.destZ = clamp(g.z + (g.horse ? 6 : 4.5), sim.started ? -27 : 4.5, 27);
      g.facing = 0;
      closeRanks(g);
    } else if (cmd.type === "move") g.facing = 0;
  }
}

// Survivors close the holes in depleted ranks instead of continuing
// to guard empty files on either side of a fight.
function closeRanks(g) {
  g.formedCount = g.count;
  const files = Math.min(g.files, Math.ceil(Math.sqrt(g.count * 1.55)));
  const rows = Math.ceil(g.count / files);
  let index = 0;
  for (const u of g.troops) {
    if (u.hp <= 0) continue;
    u.rank = Math.floor(index / files);
    u.file = index % files;
    u.ox = (u.file - (Math.min(files, g.count - u.rank * files) - 1) / 2) * g.spacing;
    u.oz = (u.rank - (rows - 1) / 2) * (g.horse ? 2.35 : 1.02);
    index++;
  }
  g.meanX = g.meanZ = 0;
}

// Regiments have distinct objectives. Positions and casualties in the actual
// battle determine when the front turns and which enemies remain reachable.
function steer(sim, g, time) {
  const side = g.side;
  const formation = side === 1 ? sim.blue : sim.red;
  if (g.count <= g.formedCount * 0.68) closeRanks(g);
  const spaced = g.action === "auto";
  const maneuverTime = time - (g.issued || 0);
  const wrap =
    (!g.pin && g.action === "flank") ||
    (spaced && (g.horse || (formation === "hannibal" && (g.index === 0 || g.index === 5))));
  const fighting = sim.started && sim.tick >= sim.ready && time >= g.rallyUntil;
  g.circling = false;
  g.yielding = false;
  if (wrap && fighting) {
    if (!g.flank) startFlank(sim, g, g.wing * side);
    g.circling = steerFlank(sim, g);
  }
  let best = Infinity,
    foe;
  for (let i = side === 1 ? 8 : 0, last = i + 8; i < last; i++) {
    const other = sim.groups[i];
    if (!other.count) continue;
    const dx = other.x - g.x,
      dz = other.z - g.z;
    const cavalryPenalty = other.horse && (wrap || !g.horse) ? (wrap ? 900 : 275) : 0;
    const behind = (g.action === "advance" || g.pin) && dz * side > 3 ? 320 : 0;
    const priority =
      g.target < 0 &&
      (i === g.assist || (g.stage === "attack" && i === g.flank.edge && time - g.flank.since < 2.5));
    // A wing coming out of its turn should hit the occupied line,
    // not chase an isolated guard back to the edge.
    const flankTarget = g.stage === "attack" && time - other.lastContact < 0.25;
    const score = priority ? -1 : (dx * dx + dz * dz) * (flankTarget ? 0.36 : 1) + cavalryPenalty + behind;
    if (i === g.target || score < best) {
      best = score;
      foe = other;
      if (i === g.target) break;
    }
  }
  if (!foe) return;
  g.nearest = length2D(foe.x - g.x, foe.z - g.z);
  if (g.target >= 0 && !sim.groups[g.target].count) g.target = -1;
  let x = g.baseX,
    z = g.baseZ,
    seek = false;
  if (g.pin && !g.fixed && fighting && (g.engaged || g.nearest < 4)) {
    g.fixed = true;
    g.lastContact = time;
    g.destX = g.x;
    g.destZ = g.z;
    g.facing = g.yaw;
  }
  if (
    g.fixed ||
    g.action === "hold" ||
    g.action === "guard" ||
    g.action === "move" ||
    g.action === "withdraw"
  ) {
    x = g.destX;
    z = g.destZ;
    if ((g.action === "move" || g.action === "withdraw") && length2D(x - g.x, z - g.z) < 0.75) {
      if (sim.started) {
        g.availableAt = time + (g.action === "withdraw" ? 1.6 : 1.25);
        g.action = g.deploying ? "auto" : "guard";
        g.stage = g.action;
        g.deploying = false;
      } else g.stage = "ready";
    }
  } else if (fighting) {
    if (g.circling) {
      x = g.goalX;
      z = g.goalZ;
    } else if (spaced && formation === "hannibal" && !wrap && maneuverTime < 6.4) {
      g.yielding = maneuverTime > 2.25 && g.z * side < 5.5;
      z = side * (maneuverTime < 2.25 ? 1.5 : 6.5);
    } else if (spaced && formation === "legion" && g.index % 2 && maneuverTime < 2.25 && !g.horse) {
      z = 10 * side;
    } else if (spaced && !g.horse && maneuverTime < 3.3 && g.nearest > 9) {
      z = -side * 4;
    } else {
      x = foe.x;
      z = foe.z;
      // Approach a threatened ally from its open side. Close directly
      // once in reach, so a tiny remnant can't orbit the fight forever.
      if (g.assist >= 0 && g.nearest > 5) {
        const ally = sim.groups[g.ally];
        const ex = foe.x - ally.x,
          ez = foe.z - ally.z;
        const lateral = (g.x - foe.x) * ez - (g.z - foe.z) * ex;
        const offset = (Math.sign(lateral) * Math.min(3, g.nearest - 5)) / Math.max(0.1, length2D(ex, ez));
        x = clamp(x + offset * ez, -36, 36);
        z = clamp(z - offset * ex, -30, 30);
      }
      seek = true;
    }
  }
  g.goalX = x;
  g.goalZ = z;
  const dx = x - g.x,
    dz = z - g.z;
  const d = length2D(dx, dz);
  const speed = g.horse ? 6.9 : g.action === "advance" ? 4.3 : g.circling ? 5.1 : 3.2;
  const slowing = g.engaged && !g.circling && g.target < 0;
  const advance = Math.min(seek ? Math.max(0, d - 2.1) : d, speed * step * (slowing ? 0.53 : 1));
  g.focusX = g.x + (dx / (d || 1)) * advance;
  g.focusZ = g.z + (dz / (d || 1)) * advance;
  let heading = side === 1 ? 0 : Math.PI;
  if (g.fixed || g.action === "hold" || g.action === "guard") heading = g.facing;
  else if (g.circling && !g.horse && g.nearest < 10) heading = atan2(foe.x - g.x, g.z - foe.z);
  else if ((seek || g.circling) && d > 1) heading = atan2(dx, -dz);
  const delta = heading - g.yaw;
  const turning = g.engaged && seek && g.target < 0 ? (g.surrounded ? 0.009 : 0.022) : 0.088;
  g.yaw += clamp(atan2(sin(delta), cos(delta)), -turning, turning);
  g.braced = !g.broken && !g.horse && (g.fixed || ((g.action === "hold" || g.action === "guard") && d < 1));
  g.engaged = false;
}

function moveGroup(sim, g) {
  let count = 0;
  let ox = 0,
    oz = 0;
  const cs = cos(g.yaw),
    sn = sin(g.yaw);
  const fighting = sim.started && sim.tick >= sim.ready;
  const forming = sim.time < g.rallyUntil;
  const directed = forming || g.action === "withdraw" || g.action === "move" || g.circling || g.yielding;
  const defend = g.action === "hold" || g.action === "guard";
  const isPike = g.troops[0].arm === "pike";
  const pushing = g.action === "advance" || g.stage === "attack" || g.assist >= 0 || g.action === "support";
  const speed = !fighting ? 10.8 : g.horse ? 7.6 : g.action === "advance" ? 4.65 : g.circling ? 5.45 : 3.65;
  for (let j = 0; j < g.troops.length; j++) {
    const u = g.troops[j];
    u.attack = Math.max(0, u.attack - step * 2.35);
    u.hit = Math.max(0, u.hit - step * 4.5);
    if (u.hp <= 0) {
      u.down = Math.min(1, u.down + step * 1.95);
      continue;
    }
    let near = -1,
      dist = 999,
      ax = 0,
      az = 0;
    const cell = gridCell(u.x, u.z);
    const rock = nearbyRock(u.x, u.z);
    const radius = g.horse ? 1.34 : 0.93;
    for (let k = 0; k < cellOffsets.length; k++) {
      for (let n = sim.cells[cell + cellOffsets[k]]; n >= 0; n = sim.next[n]) {
        if (n === u.id) continue;
        const b = sim.soldiers[n];
        const dx = b.x - u.x,
          dz = b.z - u.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < radius * radius && d2 > 0) {
          const d = Math.sqrt(d2);
          const push = ((radius - d) / d) * 4.5;
          ax -= dx * push;
          az -= dz * push;
        }
        if (fighting && b.side !== g.side && d2 < dist) {
          if (rock && cutsRock(rock, u.x, u.z, dx, dz)) continue;
          dist = d2;
          near = n;
        }
      }
    }
    const reach = isPike ? 3.38 : g.horse ? 2.13 : 1.5;
    // A specific attack stays committed to its target through a melee.
    // Troops can still strike a passerby without chasing it away from the order.
    const bypass = g.target >= 0 && near >= 0 && sim.soldiers[near].group.id !== g.target;
    const acquisition =
      defend || directed || bypass ? reach + 0.08 : pushing ? reach + 1.35 : g.horse ? 6.2 : 5.25;
    const inRange = near >= 0 && dist < acquisition * acquisition;
    // Center surviving files around the live centroid. Missing ranks must
    // never add a permanent sideways/backward velocity to the whole unit.
    const file = (u.ox - g.meanX) * (g.circling ? 0.78 : 1),
      rank = u.oz - g.meanZ;
    const sx = file * cs - rank * sn,
      sz = rank * cs + file * sn;
    const manual = g.fixed || g.action === "move" || g.action === "withdraw" || defend;
    let dx, dz;
    if (!fighting || forming || manual) {
      dx = (manual ? g.destX : g.baseX) + sx - u.x;
      dz = (manual ? g.destZ : g.baseZ) + sz - u.z;
    } else {
      dx = g.x + sx - u.x + (g.focusX - g.x) * 13;
      dz = g.z + sz - u.z + (g.focusZ - g.z) * 13;
    }
    if (fighting) u.delay -= step;
    let heading = g.yaw;
    if (inRange) {
      const b = sim.soldiers[near];
      const gap = Math.sqrt(dist) || 0.01;
      const ex = (b.x - u.x) / gap,
        ez = (b.z - u.z) / gap;
      heading = atan2(ex, -ez);
      const range = Math.max(-0.11, gap - reach * 0.82);
      if (!directed && !defend && !bypass) {
        const pull = g.fixed ? 0.36 : 0;
        dx = ex * range + dx * pull;
        dz = ez * range + dz * pull;
      }
      if (gap <= reach + 0.08) {
        g.engaged = true;
        sim.contacts[b.group.id * 16 + g.id]++;
        sim.inContact = true;
        if (u.delay <= 0 && cos(heading - u.yaw) > 0.52) {
          strike(sim, u, b, gap, heading);
        }
      }
    }
    const len = length2D(dx, dz);
    if (!inRange && len > 0.6 && (!fighting || (directed && !g.yielding && !g.circling) || g.horse))
      heading = atan2(dx, -dz);
    const turn = heading - u.yaw;
    const maxTurn = g.horse && fighting ? 0.18 : 0.275;
    u.yaw += clamp(atan2(sin(turn), cos(turn)), -maxTurn, maxTurn);
    const pace = Math.min(speed / (len || 1), fighting ? 3.4 : 6.2);
    const factor = Math.min(1, (speed * 1.12) / (length2D(dx * pace + ax, dz * pace + az) || 1));
    steerVelocity(u, (dx * pace + ax) * factor, (dz * pace + az) * factor, fighting);
    const level = inRange ? 1 : fighting || defend ? Math.max(0.24, 1 - u.rank * 0.19) : 0.04;
    u.tilt += (level - u.tilt) * 0.24;
    ox += u.ox;
    oz += u.oz;
    count++;
  }
  if (count) {
    g.meanX = ox / count;
    g.meanZ = oz / count;
  }
}

export function tick(sim) {
  if (sim.over) return;
  sim.tick++;
  if (sim.started && sim.tick >= sim.ready) sim.time += step;
  coordinate(sim);
  sim.contacts.fill(0);
  sim.cells.fill(-1);
  sim.hits.fill(0);
  for (let i = 0; i < sim.soldiers.length; i++) {
    const u = sim.soldiers[i];
    if (u.hp <= 0) continue;
    const cell = gridCell(u.x, u.z);
    sim.next[i] = sim.cells[cell];
    sim.cells[cell] = i;
  }
  for (let i = 0; i < sim.groups.length; i++) {
    const g = sim.groups[i];
    if (g.count) steer(sim, g, sim.time);
  }
  for (let i = 0; i < sim.groups.length; i++) moveGroup(sim, sim.groups[i]);
  integrate(sim, step, gridCell, neighbors);
  if (!sim.started || sim.tick < sim.ready) return;
  for (let i = 0; i < sim.hits.length; i++) {
    if (!sim.hits[i]) continue;
    const u = sim.soldiers[i];
    u.hit = 1;
    u.hp -= sim.hits[i];
    if (u.hp <= 0) {
      u.group.count--;
      sim.counts[u.side === 1 ? 0 : 1]--;
    }
  }
  for (const g of sim.groups) if (g.count) resolveGuard(sim, g, step);
  const [a, b] = sim.counts;
  if (a === 0 || b === 0) {
    sim.over = true;
    sim.winner = Math.sign(a - b);
  }
}
