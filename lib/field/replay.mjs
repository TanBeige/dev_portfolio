import { formations } from "./orders.mjs";
import { makeBattle, order, tick } from "./simulation.mjs";
import { validLayout } from "./deployment.mjs";

const setups = formations.map((f) => f.id);
const actions = ["form", "move", "advance", "flank", "hold", "withdraw", "start", "deploy"];
const number = (n) => n.toString(36);
const maximum = 240;

// Only validated numeric orders are replayed. Camera, elapsed wall time and
// pauses have no influence on a match. Coordinates use tenths of a field unit.
export function encode(red, log) {
  let last = 0;
  const parts = [number(setups.indexOf(red))];
  for (const { at, cmd } of log) {
    const fields = [at - last, actions.indexOf(cmd.type)];
    if (cmd.type === "form") fields.push(setups.indexOf(cmd.formation));
    else if (cmd.type === "deploy") fields.push(cmd.pikes, ...cmd.slots);
    else if (cmd.type !== "start") fields.push(cmd.mask);
    if (cmd.type === "move") fields.push(Math.round(cmd.x * 10), Math.round(cmd.z * 10));
    if (cmd.translate) fields.push(1);
    if (cmd.type === "flank" && cmd.direction) fields.push(cmd.direction);
    if (cmd.type === "advance" && cmd.target != null) fields.push(cmd.target);
    parts.push(fields.map(number).join("."));
    last = at;
  }
  return parts.join("~");
}

export function decode(code) {
  if (!code || code.length > 5000 || !/^[0-9a-z~.\-]+$/.test(code)) return null;
  const chunks = code.split("~");
  const red = setups[Number(chunks.shift())];
  if (!red || chunks.length > maximum) return null;
  let at = 0,
    started = false;
  const log = [];
  for (const chunk of chunks) {
    const fields = chunk.split(".").map((n) => parseInt(n, 36));
    if (fields.some((n) => !Number.isSafeInteger(n))) return null;
    const [delta, index, value, x, z] = fields;
    const type = actions[index];
    if (delta < 0 || (!started && delta > 96) || !Number.isSafeInteger(at + delta) || !type) return null;
    const cmd = { type };
    if (type === "start") {
      if (started) return null;
      started = true;
    } else if (type === "deploy") {
      cmd.pikes = value;
      cmd.slots = fields.slice(3);
      if (started || !validLayout(cmd)) return null;
    } else if (type === "form") {
      if (!setups[value]) return null;
      cmd.formation = setups[value];
    } else {
      if (!(value > 0 && value <= 255)) return null;
      cmd.mask = value;
      if (type === "move") {
        if (!(Math.abs(x) <= 420 && Math.abs(z) <= 320)) return null;
        cmd.x = x / 10;
        cmd.z = z / 10;
        if (fields[5] === 1) cmd.translate = true;
      } else if (type === "flank" && x != null) {
        if (x !== -1 && x !== 1) return null;
        cmd.direction = x;
      } else if (type === "advance" && x != null) {
        if (x < 8 || x > 15) return null;
        cmd.target = x;
      }
    }
    at += delta;
    log.push({ at, cmd });
  }
  if (!started || encode(red, log) !== code) return null;
  return { red, log };
}

export function createMatch(red = "legion", log = null) {
  const sim = makeBattle("line", red);
  const history = log || [];
  let cursor = 0;
  let settle = 0;

  function playback() {
    while (cursor < history.length && history[cursor].at === sim.tick) {
      order(sim, history[cursor++].cmd);
    }
  }
  if (log) playback();
  return {
    sim,
    history,
    replay: Boolean(log),
    issue(cmd) {
      if (log || sim.over || (cmd.type === "start" && sim.started)) return;
      if (cmd.type === "deploy") {
        if (sim.started || !validLayout(cmd)) return;
        cmd = { type: "deploy", pikes: cmd.pikes, slots: cmd.slots.slice() };
        // Only the final layout is recorded. Reset both sides to the same
        // initial state as playback, including any motion from preset previews.
        if (history.length) Object.assign(sim, makeBattle("line", red));
        history.length = 0;
      }
      if (cmd.type === "move")
        cmd = { ...cmd, x: Math.round(cmd.x * 10) / 10, z: Math.round(cmd.z * 10) / 10 };
      history.push({ at: sim.tick, cmd });
      settle = sim.tick + 96;
      order(sim, cmd);
    },
    get active() {
      return !sim.over && (sim.started || Boolean(log) || sim.tick < settle);
    },
    get shareable() {
      return history.length <= maximum;
    },
    step() {
      if (!this.active) return;
      tick(sim);
      if (log) playback();
    },
  };
}
